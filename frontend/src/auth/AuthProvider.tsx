import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { User } from './types'
import { AuthContext } from './useAuth'
import { authClient } from './authClient'

// Better Auth errors can have different shapes, so keep the UI-facing
// message extraction in one place and use a safe fallback when needed.
function getErrorMessage(error: unknown, fallback: string): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message
  }

  return fallback
}

// Convert Better Auth's identity into BeaverLink's application-level user.
// The role stays null until the profile/dashboard model assigns one.
function toUser(
  sessionUser:
    | {
        id: string
        name: string
        email: string
      }
    | null
    | undefined,
): User | null {
  if (!sessionUser) return null

  return {
    id: sessionUser.id,
    name: sessionUser.name,
    email: sessionUser.email,
    role: null,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // useSession restores the cookie-backed session when the app loads or
  // refetches after a login, signup, or logout.
  const {
    data: session,
    isPending,
    refetch,
  } = authClient.useSession()

  const [isSubmitting, setIsSubmitting] = useState(false)

  const user = useMemo(
    () => toUser(session?.user),
    [session?.user],
  )

  // Include both session restoration and an active auth request so buttons
  // remain disabled throughout the complete operation.
  const isLoading = isPending || isSubmitting

  const login = useCallback(
    async (email: string, password: string) => {
      setIsSubmitting(true)

      try {
        // Trimming belongs here at the auth boundary so every caller sends
        // the same normalized email to Better Auth.
        const { error } = await authClient.signIn.email({
          email: email.trim(),
          password,
        })

        if (error) {
          throw new Error(
            getErrorMessage(error, 'Incorrect email or password.'),
          )
        }

        // Refresh the session before the caller navigates to protected UI.
        await refetch()
      } finally {
        setIsSubmitting(false)
      }
    },
    [refetch],
  )

  const signup = useCallback(
    async (name: string, email: string, password: string) => {
      setIsSubmitting(true)

      try {
        const { error } = await authClient.signUp.email({
          name: name.trim(),
          email: email.trim(),
          password,
        })

        if (error) {
          throw new Error(
            getErrorMessage(error, 'Unable to create account.'),
          )
        }

        // Signup may create a session immediately, so read it back just like
        // login does instead of constructing a user locally.
        await refetch()
      } finally {
        setIsSubmitting(false)
      }
    },
    [refetch],
  )

  const logout = useCallback(async () => {
    setIsSubmitting(true)

    try {
      const { error } = await authClient.signOut()

      if (error) {
        throw new Error(
          getErrorMessage(error, 'Unable to sign out.'),
        )
      }

      // Clearing the provider state comes from the server-backed session.
      await refetch()
    } finally {
      setIsSubmitting(false)
    }
  }, [refetch])

  const value = useMemo(
    () => ({ user, isLoading, login, signup, logout }),
    [user, isLoading, login, signup, logout],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}