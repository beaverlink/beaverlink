import { createAuthClient } from 'better-auth/react'
import { jwtClient } from 'better-auth/client/plugins'

// In development the auth service runs separately from Vite. Production must
// provide VITE_BETTER_AUTH_URL because Vite only exposes VITE_ variables.
const baseURL =
  import.meta.env.VITE_BETTER_AUTH_URL ||
  (import.meta.env.DEV ? 'http://localhost:3000' : undefined)

if (!baseURL) {
  throw new Error('VITE_BETTER_AUTH_URL must be configured')
}

export const authClient = createAuthClient({
  baseURL,
  // Enables authClient.token(), which returns a JWKS-verifiable token for
  // requests to the FastAPI API. See docs/design.md.
  plugins: [jwtClient()],
  fetchOptions: {
    // Better Auth uses its session cookie for browser authentication.
    credentials: 'include',
  },
})