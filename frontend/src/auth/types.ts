// Roles are application data owned by a BeaverLink profile, not by the
// Better Auth identity. AuthProvider leaves this null until profile data is
// loaded.
export type Role = 'student' | 'alumnus' | 'admin'

export interface User {
  id: string
  name: string
  email: string
  role: Role | null
}

// This is the small API exposed to pages through ../auth/useAuth.ts. Keeping
// it separate from Better Auth prevents UI components from depending on the
// auth library's response shapes.
export interface AuthContextValue {
  user: User | null
  isLoading: boolean
  login: (email: string, password: string) => Promise<void>
  signup: (name: string, email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}
