# BeaverLink

BeaverLink recommends who OSU students and alumni should meet at OSU Alumni Association networking events, and explains why each match makes sense.

Status: a user can sign up, sign in, sign out, and reset a password through the Better Auth service. The FastAPI backend serves `GET /health`. The profile form validates input but does not save it, and the role dashboards show fake fixture data. Production serves the frontend at https://beaverlink.vercel.app and the API at https://beaverlink-api.vercel.app/health; the auth service is not deployed yet (see [docs/risks.md](docs/risks.md), R10). See [docs/requirements.md](docs/requirements.md) and [docs/design.md](docs/design.md).

## Quickstart

Needs Git, Node.js 22 or newer, Python 3.10 or newer, and Docker (for the local database).

Clone the repo and start PostgreSQL 17 in Docker (`supabase db start` runs only the database, not the rest of the local Supabase stack):

```bash
git clone https://github.com/beaverlink/beaverlink.git
cd beaverlink
npx supabase db start
```

The database runs at `postgresql://postgres:postgres@127.0.0.1:54322/postgres`. Stop it later with `npx supabase stop`.

### Auth service

In a new terminal, from the repo root, write `auth/.env`, create the auth tables, and start the service on port 3000:

```bash
cd auth
cat > .env <<EOF
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres
DATABASE_SSL_MODE=disable
BETTER_AUTH_SECRET=$(openssl rand -base64 32)
BETTER_AUTH_URL=http://localhost:3000
FRONTEND_URL=http://localhost:5173
EOF
npm ci
npm run migrate
npm run dev
```

[auth/.env.example](auth/.env.example) lists every variable, including optional SMTP settings.

### Frontend

In a new terminal, from the repo root:

```bash
cd frontend
cp .env.example .env.local
npm ci
npm run dev
```

Open http://localhost:5173, choose **Sign in**, then **Create account**. Sign up with a made-up email and a password of 12 to 128 characters. Do not use real personal data during development.

### API

In a new terminal, from the repo root:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Open http://127.0.0.1:8000/health. It should show `{"status":"ok"}`.

## Checks

These are the commands CI runs (`.github/workflows/ci.yml`).

Backend, in `backend/` with the virtual environment active:

```bash
pytest
ruff check .
ruff format --check .
```

Frontend, in `frontend/`:

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
```

Auth, in `auth/`:

```bash
npm run typecheck
npm run build
```

### Auth service tests

The auth integration tests wipe and recreate the auth tables, so point them at a disposable local database, never Supabase. They refuse to run unless `DATABASE_URL` is on localhost and `ALLOW_AUTH_TEST_DB_RESET=true`. With the quickstart database running:

```bash
cd auth
docker exec supabase_db_beaverlink createdb -U postgres beaverlink_auth_test
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/beaverlink_auth_test \
DATABASE_SSL_MODE=disable \
ALLOW_AUTH_TEST_DB_RESET=true \
BETTER_AUTH_SECRET=local-test-secret-with-at-least-32-characters \
BETTER_AUTH_URL=http://127.0.0.1:3000 \
FRONTEND_URL=http://127.0.0.1:5173 \
NODE_ENV=test \
npm test
```

The suite uses synthetic users, the real migration SQL, and real Better Auth HTTP endpoints. SMTP is disabled, so no email is sent. CI runs the same suite against a temporary `postgres:17-alpine` container and never connects to Supabase.

### Password reset email

Reset emails go through an SMTP adapter. To see them locally, run [Mailpit](https://github.com/axllent/mailpit) and add to `auth/.env`:

```dotenv
SMTP_HOST=127.0.0.1
SMTP_PORT=1025
SMTP_SECURE=false
SMTP_FROM=BeaverLink <noreply@example.local>
```

Without `SMTP_HOST`, `SMTP_PORT`, and `SMTP_FROM`, the auth service sends nothing and logs a warning. It never logs reset tokens or links. Production SMTP credentials go only in the host's environment variables, never in the repo or the frontend build.

## Docs

- [Requirements](docs/requirements.md)
- [Design](docs/design.md)
- [Risks](docs/risks.md)
- [Contributing](CONTRIBUTING.md)
