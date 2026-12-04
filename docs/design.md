# BeaverLink Technical Design

## What Exists at This Commit

A FastAPI backend in `backend/` with `GET /health` and the profile endpoints (`GET` and `PUT /profiles/me`), which store profiles in PostgreSQL. The profile endpoints accept a Better Auth bearer token and return `401` without a valid one. A Vite + React + TypeScript frontend in `frontend/` provides a real Better Auth login and signup flow backed by the separate Node.js auth service. The role-based demo dashboards remain role-based UI demonstrations with fake in-memory fixtures in `src/data/` (people, events, attendees, and computed matches). Authentication identity is separate from application profile types; authenticated users without a profile remain in an incomplete-profile state until a profile model provides an authoritative type. `supabase/config.toml` configures local PostgreSQL 17 for development, and CI uses the same major version. CI (`.github/workflows/ci.yml`) runs `ruff` and `pytest` for the backend and `tsc`, `eslint`, Vitest, and `vite build` for the frontend, on every pull request to `dev` and `main`.

The profile form at `/profile` requires sign-in, loads the user's saved profile, and saves it with `PUT /profiles/me` (`frontend/src/api/profileApi.ts`).

## Context

Zoom level: system context (BeaverLink as one box).

Students and alumni use BeaverLink before and during OSU Alumni Association events. Later, profiles may also be filled from OSU Connections (Gravyty's Graduway API).

```mermaid
flowchart LR
  S[Student] --> BL[BeaverLink]
  A[Alum] --> BL
  ST[Alumni Association<br/>event staff] --> BL
  BL -.later.-> GW[OSU Connections<br/>Graduway API]
  BL -.sign-in.-> ID[Better Auth<br/>email and password]
```

## Containers

Zoom level: containers (the parts inside BeaverLink).

```mermaid
flowchart LR
  U[Browser] --> FE[React frontend<br/>demo UI, mock data]
  FE -.not yet.-> API[FastAPI backend<br/>profile API]
  API --> DB[(PostgreSQL + pgvector<br/>profiles table)]
  FE -.cookie sessions.-> AUTH[Better Auth Node service]
```

## Interfaces and Contracts

| Endpoint | Status | Contract |
| --- | --- | --- |
| `GET /health` | Built | Returns `200` with `{"status": "ok"}`. Tested by `backend/tests/test_health.py`. |
| `POST /api/auth/request-password-reset` | Built | Better Auth endpoint returns the same success payload for known and unknown emails. `sendResetPassword` uses the configured SMTP adapter. |
| `POST /api/auth/reset-password` | Built | Better Auth validates the one-use token and 12–128-character password, resets the credential, and revokes existing sessions. |
| `GET /profiles/me` | Built | Returns `200` with the signed-in user's profile, or `404` if they have not created one yet. Tested by `backend/tests/test_profiles.py`. |
| `PUT /profiles/me` | Built | Creates or replaces the signed-in user's profile. Returns `200` with the saved profile, or `422` with the invalid fields. Tested by `backend/tests/test_profiles.py`. |
| `PUT /events/{event_id}/survey` | Planned | Saves the signed-in user's survey answers for one event. Answers can be edited until the event starts (FR-3). Fields are not decided yet. |
| `GET /events/{event_id}/matches` | Planned | Returns the signed-in user's ranked matches for one event, highest score first (see the match shape below). |
| `POST /events/{event_id}/check-in` | Planned | Marks the signed-in user as arrived, so live matching can skip no-shows. |

Rule: all data goes through FastAPI; the frontend never queries the database directly. FastAPI allows CORS only from `FRONTEND_URL`, for `GET` and `PUT` with the `Authorization` and `Content-Type` headers.

### FastAPI authentication contract

The Better Auth JWT plugin provides the token that FastAPI should accept for
protected API requests. The backend (`backend/app/auth.py`, tested by
`backend/tests/test_auth.py`):

- Reads the token from `Authorization: Bearer <token>`.
- Verifies its signature with the cached JWKS document at
  `${BETTER_AUTH_URL}/api/auth/jwks`. Refetches the JWKS when a token references
  an unknown `kid`.
- Requires `iss` (issuer) and `aud` (audience) to equal the configured
  `BETTER_AUTH_URL`.
- Treats `sub` as the Better Auth user ID. Never treats the email or a
  frontend-provided profile field as the identity.
- Rejects expired, malformed, incorrectly signed, or otherwise mismatched
  tokens with `401 Unauthorized`. Returns `503` if the JWKS can't be fetched.
- Accepts only the algorithm of the JWKS key the token names (EdDSA by
  default), so a token can't choose `none` or a weaker one.

The frontend gets a token from the authenticated Better Auth session with
`authClient.token()` (the `jwtClient()` plugin is configured in
[`frontend/src/auth/authClient.ts`](../frontend/src/auth/authClient.ts)). It
then sends that token to FastAPI on each protected request:

```ts
const { data, error } = await authClient.token()
if (error || !data) throw new Error('Unable to authenticate API request')

await fetch('/profiles/me', {
  headers: { Authorization: `Bearer ${data.token}` },
})
```

The Better Auth session cookie is separate from this JWT. The browser uses the
cookie with the auth service, while FastAPI verifies the bearer token locally
from the public JWKS and does not need the auth database for every request.
Users can only read or edit their own profile, because no profile endpoint
takes another user's ID. A body that isn't valid JSON gets `422` before the
token is checked.

**Profile.** JSON fields use snake_case. A student's `PUT` body:

```json
{
  "profile_type": "student",
  "student_year": "Third year",
  "graduation_year": null,
  "major": "Computer Science",
  "industry": "",
  "job_title": "",
  "goals": ["Find a mentor"],
  "goal_details": "Interested in healthcare software."
}
```

Responses return the same fields plus `updated_at`, which the server sets.

- `profile_type` is `student` or `alumnus`. `guest` is planned (see Data Model) once its fields are agreed. Someone who is both (an OSU grad now in an OSU grad program) picks how they want to be matched and can change it later. Event roles and admin rights are not part of the profile; they get their own table when events are built.
- Students need `student_year` (`First year` through `Fifth year or later`, or `Graduate student`) and `major`. Alumni need `graduation_year` (four digits, not in the future) and `industry`. Fields for the other profile type are cleared, not stored.
- `goals` needs 1 to 10 entries. `job_title` and `goal_details` are optional.
- Text is trimmed. Fields are limited to 100 characters, except `goal_details`, which allows 1000.
- When a user picks "Other" for industry, `industry` holds the text they typed.

**Match.** Per FR-5, the factor scores add up to the match score, and the weights add up to 100. Each match includes a short summary of the other person so the list can show who they are. Which fields that summary may show is decided in #39.

```json
{
  "person": {
    "name": "Jordan Lee",
    "profile_type": "alumnus",
    "major": "Computer Science",
    "industry": "Healthcare",
    "job_title": "Software Engineer"
  },
  "score": 82,
  "factors": [
    { "key": "shared-interests", "label": "Shared interests", "weight": 35, "score": 30, "explanation": "You both listed machine learning and healthcare." },
    { "key": "career-goals", "label": "Career direction", "weight": 25, "score": 20, "explanation": "They work in the industry you want to explore." },
    { "key": "major-industry", "label": "Major ↔ industry", "weight": 20, "score": 16, "explanation": "Computer Science graduates often work in their industry." },
    { "key": "complementary-goals", "label": "Complementary goals", "weight": 20, "score": 16, "explanation": "You want a mentor and they mentor students." }
  ]
}
```

## Data Model

**Built:** `profiles`, one row per user, keyed by the Better Auth user ID. Its columns match the profile fields above, and it has no foreign key to Better Auth's `user` table because that table lives in the auth service's schema. Row-level security is on with no policies, so Supabase's Data API can't read or write it; FastAPI connects as the table owner, which the rule doesn't apply to. Schema changes are SQL files in `backend/migrations/`, each with a down step, applied with `python -m app.migrate up` and rolled back with `python -m app.migrate down`. Backend tests apply them to a separate test database (`TEST_DATABASE_URL`) and roll every migration back and forward again.

**Planned tables:** events, event roles (attendee or organizer, per event), surveys, matches. If embeddings are adopted, they go in a separate `profile_embeddings` table so they can be dropped without touching anything else. Profiles and surveys are personal data (see [`docs/requirements.md`](requirements.md), C-1).

The `profiles.profile_type` field is the source of truth for application roles (`student`, `alumnus`, or `guest`); Better Auth owns identity and credentials only. The frontend may show a null role while the profile is incomplete or before the profile has loaded, but it must not accept a client-supplied role as authoritative.

## Deployment

**Production target.** The walking skeleton (sign in, fill a profile, see one ranked match list) will run as a hosted web app serving requests at a public URL by fall week 10. It runs on free cloud plans, on Vercel (picked in #10 on 2026-11-15) with Supabase as hosted PostgreSQL only (RFC accepted 2026-11-18), so it does not wait on OSU hosting. The partner, the OSU Alumni Association, agreed to free cloud hosting when the whole team asked at the in-person meeting on 2026-10-16. The accounts are registered to an email the partner provides, so the partner owns them and the team has access during the project. We asked for that email on 2026-11-06; the OSU Foundation is reviewing the request, so production waits on it (risk R1, #9). Owner: Benjamin Smithynunta.

**Supabase Data API.** Nothing calls Supabase's REST or GraphQL endpoints, so the Data API must be off before real data goes in. If the `better_auth` schema were exposed through it, `jwks` would leak the token signing key (anyone could forge tokens FastAPI accepts) and `account` would leak password hashes. `supabase/config.toml` still has `[api] enabled = true` for local development.

**Today.** The backend runs only locally (see README.md). Staging and rollback are planned in `docs/risks.md`.

## Decisions Deferred on Purpose

Database host and login library are decided: Supabase as hosted Postgres with Better Auth (accepted, `docs/rfcs/2026-10-25-supabase-benjamin-s.md`). The rest each have a proposed RFC, either in `docs/rfcs/` or in an open pull request:

- Profile data source and sign-in method (hybrid with swappable sources, proposed).
- Whether v1 matching uses stored embeddings (local model, separate table, off by default, proposed).

## Open Technical Questions

- Can Vercel's free plan run the Node auth service next to FastAPI? Untested until the RFC's spike (by 2026-12-06).
- Which OAuth providers can alumni use (Google, LinkedIn, OSU)?
- Does the CI Postgres image need extra extensions once migrations exist?

## Testing architecture

Frontend authentication behavior is tested with Vitest and Testing Library.
Browser auth calls are mocked at the Better Auth client boundary; protected
routes, validation, and password recovery UI behavior run as React components.

The auth service is tested over HTTP against a disposable plain PostgreSQL
database. These tests apply the SQL migrations twice, exercise Better Auth
signup/login/logout/session/reset endpoints, and inspect synthetic database
rows. SMTP delivery is disabled in integration tests; reset tokens are read
only from the temporary verification table to complete the real reset flow.

GitHub Actions runs frontend, FastAPI, and auth checks in separate jobs. The
auth job provisions `postgres:17-alpine`, waits for readiness, and supplies
test-only environment variables with SSL disabled.
