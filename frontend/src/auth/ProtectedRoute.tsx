import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from './useAuth'

// Guards routes such as /home, which are registered in ../App.tsx. While the
// session is being restored, show a status instead of flashing the login page.
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-paper text-sm text-stone-500"
        role="status"
        aria-live="polite"
      >
        Loading your session…
      </div>
    )
  }

  if (!user) {
    // An expired or missing cookie sends the visitor back through login.
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}
