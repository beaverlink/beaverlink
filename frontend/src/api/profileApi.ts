import { authClient } from '../auth/authClient'

// Like the auth service, the API runs separately from Vite in development.
const apiURL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? 'http://localhost:8000' : undefined)

// The profile in the API's shape. See "Profile" in docs/design.md.
export type ApiProfile = {
  profile_type: 'student' | 'alumnus'
  student_year: string | null
  graduation_year: number | null
  major: string
  industry: string
  job_title: string
  goals: string[]
  goal_details: string
}

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  if (!apiURL) throw new Error('VITE_API_URL must be configured')

  const { data, error } = await authClient.token()
  if (error || !data) throw new ApiError(401, 'You need to sign in again.')

  return fetch(`${apiURL}${path}`, {
    ...init,
    headers: {
      ...init.headers,
      Authorization: `Bearer ${data.token}`,
      'Content-Type': 'application/json',
    },
  })
}

// Returns null when the user hasn't created a profile yet.
export async function getMyProfile(): Promise<ApiProfile | null> {
  const res = await request('/profiles/me')
  if (res.status === 404) return null
  if (!res.ok) throw new ApiError(res.status, 'Could not load your profile.')
  return res.json()
}

export async function saveMyProfile(profile: ApiProfile): Promise<ApiProfile> {
  const res = await request('/profiles/me', {
    method: 'PUT',
    body: JSON.stringify(profile),
  })
  if (!res.ok) throw new ApiError(res.status, 'Could not save your profile.')
  return res.json()
}
