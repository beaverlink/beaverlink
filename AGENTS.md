# AGENTS.md

BeaverLink recommends who OSU students and alumni should meet at events. Workflow rules are in [CONTRIBUTING.md](CONTRIBUTING.md).

- Write readable, maintainable code that matches existing code convention.
- Comments should be brief and not large blocks of text. 
- Use fake seed data only in development. Profiles are real people's personal data.
- Stack: React frontend in `frontend/`, Better Auth service in `auth/`, FastAPI backend in `backend/`. Setup and commands are in README.md.
- Database access: the browser never talks to the database. The frontend calls the auth service or FastAPI, and they connect to Postgres directly with `DATABASE_URL` (`pg` in `auth/`, `psycopg` in `backend/`). Supabase is only hosted Postgres.
- Never add `@supabase/supabase-js`, call Supabase's REST or GraphQL endpoints, or use a Supabase anon or service key. The Data API is off in production because it would expose `better_auth.jwks` (the token signing key) and `better_auth.account` (password hashes). See the "Supabase Data API" paragraph in docs/design.md.
- Recent commits are concise and often use Conventional prefixes such as `chore:`. Keep PRs scoped and include verification. Never merge a PR without explicit user permission; stop after pushing and creating the PR until the user says "merge it" or equivalent.
- Read docs/requirements.md, docs/design.md, and docs/risks.md before changing behavior, and update them in the same PR when the code changes.
