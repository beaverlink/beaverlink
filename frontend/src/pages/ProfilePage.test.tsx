// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ProfilePage from './ProfilePage.tsx'
import { getMyProfile, saveMyProfile, type ApiProfile } from '../api/profileApi.ts'

vi.mock('../api/profileApi.ts', () => ({
  getMyProfile: vi.fn(),
  saveMyProfile: vi.fn(),
}))

const savedAlum: ApiProfile = {
  profile_type: 'alumnus',
  student_year: null,
  graduation_year: 2015,
  major: '',
  industry: 'Aviation',
  job_title: 'Pilot',
  goals: ['Mentor students'],
  goal_details: '',
}

// Waits for the saved profile to load before the form appears.
async function renderPage() {
  render(<ProfilePage />)
  await screen.findByLabelText('I am a')
}

function fillIn(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

function toggle(label: string) {
  fireEvent.click(screen.getByLabelText(label))
}

function submit() {
  fireEvent.click(screen.getByRole('button', { name: 'Save profile' }))
}

function fillStudent() {
  fillIn('I am a', 'student')
  fillIn('Year', 'Third year')
  fillIn('Major', 'Computer Science')
  toggle('Find a mentor')
}

function fillAlum() {
  fillIn('I am a', 'alum')
  fillIn('Graduation year', '2015')
  fillIn('Industry', 'Healthcare')
  toggle('Mentor students')
}

describe('ProfilePage', () => {
  afterEach(cleanup)

  beforeEach(() => {
    vi.mocked(getMyProfile).mockReset().mockResolvedValue(null)
    vi.mocked(saveMyProfile)
      .mockReset()
      .mockImplementation(async (profile) => profile)
  })

  it('asks for a role before showing other fields', async () => {
    await renderPage()
    expect(screen.queryByRole('group', { name: 'Goals' })).toBeNull()

    submit()
    expect(screen.getByText('Choose student or alum.')).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('shows student fields only for students', async () => {
    await renderPage()
    fillIn('I am a', 'student')

    expect(screen.getByLabelText('Year')).toBeTruthy()
    expect(screen.queryByLabelText('Graduation year')).toBeNull()
    expect(screen.queryByLabelText('Industry')).toBeNull()
  })

  it('shows alum fields only for alumni', async () => {
    await renderPage()
    fillIn('I am a', 'alum')

    expect(screen.getByLabelText('Graduation year')).toBeTruthy()
    expect(screen.getByLabelText('Industry')).toBeTruthy()
    expect(screen.queryByLabelText('Year')).toBeNull()
  })

  it('requires the student fields', async () => {
    await renderPage()
    fillIn('I am a', 'student')
    submit()

    expect(screen.getByText('Choose your year.')).toBeTruthy()
    expect(screen.getByText('Enter your major.')).toBeTruthy()
    expect(screen.getByText('Choose at least one goal.')).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('requires the alum fields', async () => {
    await renderPage()
    fillIn('I am a', 'alum')
    submit()

    expect(screen.getByText('Enter a valid four-digit year.')).toBeTruthy()
    expect(screen.getByText('Choose your industry.')).toBeTruthy()
    expect(screen.getByText('Choose at least one goal.')).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('accepts a complete student profile', async () => {
    await renderPage()
    fillStudent()
    submit()

    expect(screen.queryAllByRole('alert')).toHaveLength(0)
    expect(await screen.findByText('Profile saved.')).toBeTruthy()
  })

  it('accepts an alum profile without the optional fields', async () => {
    await renderPage()
    fillAlum()
    submit()

    expect(screen.queryAllByRole('alert')).toHaveLength(0)
    expect(await screen.findByText('Profile saved.')).toBeTruthy()
  })

  it.each(['abcd', '15', '1899', String(new Date().getFullYear() + 1)])(
    'rejects %s as a graduation year',
    async (year) => {
      await renderPage()
      fillAlum()
      fillIn('Graduation year', year)
      submit()

      expect(screen.getByText('Enter a valid four-digit year.')).toBeTruthy()
      expect(screen.queryByRole('status')).toBeNull()
    },
  )

  it('rejects required fields that only contain spaces', async () => {
    await renderPage()
    fillStudent()
    fillIn('Major', '   ')
    submit()

    expect(screen.getByText('Enter your major.')).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('shows the industry text box only when Other is selected', async () => {
    await renderPage()
    fillIn('I am a', 'alum')
    expect(screen.queryByLabelText('Your industry')).toBeNull()

    fillIn('Industry', 'Other')
    expect(screen.getByLabelText('Your industry')).toBeTruthy()

    fillIn('Industry', 'Healthcare')
    expect(screen.queryByLabelText('Your industry')).toBeNull()
  })

  it('requires the industry text box when Other is selected', async () => {
    await renderPage()
    fillAlum()
    fillIn('Industry', 'Other')
    submit()

    expect(screen.getByText('Enter your industry.')).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()

    fillIn('Your industry', '   ')
    submit()
    expect(screen.getByText('Enter your industry.')).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('accepts Other once an industry is typed', async () => {
    await renderPage()
    fillAlum()
    fillIn('Industry', 'Other')
    fillIn('Your industry', 'Aviation')
    submit()

    expect(screen.queryAllByRole('alert')).toHaveLength(0)
    expect(await screen.findByText('Profile saved.')).toBeTruthy()
  })

  it('ignores the industry text box after switching away from Other', async () => {
    await renderPage()
    fillAlum()
    fillIn('Industry', 'Other')
    fillIn('Industry', 'Healthcare')
    submit()

    expect(screen.queryAllByRole('alert')).toHaveLength(0)
    expect(await screen.findByText('Profile saved.')).toBeTruthy()
  })

  it('tells the user they can enter their own major', async () => {
    await renderPage()
    fillIn('I am a', 'student')

    expect(screen.getByPlaceholderText('Start typing or enter your own')).toBeTruthy()
  })

  it('filters major suggestions as the user types', async () => {
    await renderPage()
    fillIn('I am a', 'student')
    fillIn('Major', 'comp')

    expect(screen.getByRole('option', { name: 'Computer Science' })).toBeTruthy()
    expect(screen.queryByRole('option', { name: 'Accountancy' })).toBeNull()
  })

  it('fills in the major when a suggestion is clicked', async () => {
    await renderPage()
    fillIn('I am a', 'student')
    fillIn('Major', 'comp')
    fireEvent.click(screen.getByRole('option', { name: 'Computer Science' }))

    const major = screen.getByLabelText('Major') as HTMLInputElement
    expect(major.value).toBe('Computer Science')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('picks a suggestion with the keyboard without submitting the form', async () => {
    await renderPage()
    fillIn('I am a', 'student')
    fillIn('Major', 'computer science')

    const major = screen.getByLabelText('Major') as HTMLInputElement
    fireEvent.keyDown(major, { key: 'ArrowDown' })
    fireEvent.keyDown(major, { key: 'Enter' })

    expect(major.value).toBe('Computer Science')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('closes the suggestions on Escape and when focus leaves', async () => {
    await renderPage()
    fillIn('I am a', 'student')
    const major = screen.getByLabelText('Major')

    fireEvent.focus(major)
    expect(screen.getByRole('listbox')).toBeTruthy()
    fireEvent.keyDown(major, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()

    fireEvent.focus(major)
    fireEvent.blur(major)
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('accepts a major that is not in the suggestions', async () => {
    await renderPage()
    fillStudent()
    fillIn('Major', 'Retired Program Name')
    submit()

    expect(screen.queryAllByRole('alert')).toHaveLength(0)
    expect(await screen.findByText('Profile saved.')).toBeTruthy()
  })

  it('shows goal options for the selected role', async () => {
    await renderPage()
    fillIn('I am a', 'student')
    expect(screen.getByLabelText('Find a mentor')).toBeTruthy()
    expect(screen.queryByLabelText('Recruit or hire')).toBeNull()

    fillIn('I am a', 'alum')
    expect(screen.getByLabelText('Recruit or hire')).toBeTruthy()
    expect(screen.queryByLabelText('Find a mentor')).toBeNull()
  })

  it('clears selected goals when the role changes', async () => {
    await renderPage()
    fillIn('I am a', 'student')
    toggle('Grow my network')

    fillIn('I am a', 'alum')
    const shared = screen.getByLabelText('Grow my network') as HTMLInputElement
    expect(shared.checked).toBe(false)
  })

  it('requires a goal again after unchecking the only one', async () => {
    await renderPage()
    fillStudent()
    toggle('Find a mentor')
    submit()

    expect(screen.getByText('Choose at least one goal.')).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('clears errors when the role changes', async () => {
    await renderPage()
    fillIn('I am a', 'student')
    submit()
    expect(screen.queryAllByRole('alert')).not.toHaveLength(0)

    fillIn('I am a', 'alum')
    expect(screen.queryAllByRole('alert')).toHaveLength(0)
  })

  it('fills the form with the saved profile', async () => {
    vi.mocked(getMyProfile).mockResolvedValue(savedAlum)
    await renderPage()

    expect(screen.getByLabelText('I am a')).toHaveValue('alum')
    expect(screen.getByLabelText('Graduation year')).toHaveValue('2015')
    // An industry outside the list comes back as Other plus the typed text.
    expect(screen.getByLabelText('Industry')).toHaveValue('Other')
    expect(screen.getByLabelText('Your industry')).toHaveValue('Aviation')
    expect(screen.getByLabelText('Job title (optional)')).toHaveValue('Pilot')
    expect(screen.getByLabelText('Mentor students')).toBeChecked()
  })

  it('sends a student profile in the API shape', async () => {
    await renderPage()
    fillStudent()
    submit()

    await screen.findByText('Profile saved.')
    expect(saveMyProfile).toHaveBeenCalledWith({
      profile_type: 'student',
      student_year: 'Third year',
      graduation_year: null,
      major: 'Computer Science',
      industry: '',
      job_title: '',
      goals: ['Find a mentor'],
      goal_details: '',
    })
  })

  it('sends an alum profile with the typed industry and a numeric year', async () => {
    await renderPage()
    fillAlum()
    fillIn('Industry', 'Other')
    fillIn('Your industry', ' Aviation ')
    submit()

    await screen.findByText('Profile saved.')
    expect(saveMyProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        profile_type: 'alumnus',
        student_year: null,
        graduation_year: 2015,
        industry: 'Aviation',
      }),
    )
  })

  it('does not call the API when the form is invalid', async () => {
    await renderPage()
    fillIn('I am a', 'student')
    submit()

    expect(screen.getByText('Enter your major.')).toBeTruthy()
    expect(saveMyProfile).not.toHaveBeenCalled()
  })

  it('shows an error when saving fails', async () => {
    vi.mocked(saveMyProfile).mockRejectedValue(new Error('Could not save your profile.'))
    await renderPage()
    fillStudent()
    submit()

    expect(await screen.findByText('Could not save your profile.')).toBeTruthy()
    expect(screen.queryByText('Profile saved.')).toBeNull()
  })

  it('shows an error when loading fails', async () => {
    vi.mocked(getMyProfile).mockRejectedValue(new Error('Could not load your profile.'))
    await renderPage()

    expect(screen.getByText('Could not load your profile.')).toBeTruthy()
  })

  it('clears the confirmation when a field changes after submitting', async () => {
    await renderPage()
    fillStudent()
    submit()
    expect(await screen.findByText('Profile saved.')).toBeTruthy()

    toggle('Grow my network')
    expect(screen.queryByRole('status')).toBeNull()
  })
})
