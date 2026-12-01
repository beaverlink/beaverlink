# BeaverLink Technical Design

## What Exists at This Commit

A FastAPI backend in `backend/` with `GET /health` and the profile endpoints (`GET` and `PUT /profiles/me`), which store profiles in PostgreSQL. The profile endpoints reject every request with `401` until FastAPI checks Better Auth tokens. A Vite + React + TypeScript frontend in `frontend/` with a front-end-only demo login (hardcoded accounts in `src/auth/demoUsers.ts`) and a role-based demo experience: a public landing page, and per-role dashboards (student, alumnus, organizer) that illustrate the planned recommendation flow — ranked matches with per-factor "why" breakdowns, event check-ins, and organizer matching-health views. All of it runs on fake in-memory fixtures in `src/data/` (people, events, attendees, computed matches); the frontend does not call the backend yet, and there is no real authentication. `supabase/config.toml` configures local PostgreSQL 17 for development, and CI uses the same major version. CI (`.github/workflows/ci.yml`) runs `ruff` and `pytest` for the backend and `tsc`, `eslint`, Vitest, and `vite build` for the frontend, on every pull request to `dev` and `main`; the frontend job activates now that `frontend/package-lock.json` exists.

The profile form at `/profile` validates student and alumni input but is not connected to the profile API yet.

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
  FE -.sign-in.-> AUTH[Better Auth service<br/>in review, PRs #42, #43, #45]
```

## Interfaces and Contracts

| Endpoint | Status | Contract |
| --- | --- | --- |
| `GET /health` | Built | Returns `200` with `{"status": "ok"}`. Tested by `backend/tests/test_health.py`. |
| `GET /profiles/me` | Built, returns `401` until the token check exists | Returns `200` with the signed-in user's profile, or `404` if they have not created one yet. Tested by `backend/tests/test_profiles.py`. |
| `PUT /profiles/me` | Built, returns `401` until the token check exists | Creates or replaces the signed-in user's profile. Returns `200` with the saved profile, or `422` with the invalid fields. Tested by `backend/tests/test_profiles.py`. |
| `PUT /events/{event_id}/survey` | Planned | Saves the signed-in user's survey answers for one event. Answers can be edited until the event starts (FR-3). Fields are not decided yet. |
| `GET /events/{event_id}/matches` | Planned | Returns the signed-in user's ranked matches for one event, highest score first (see the match shape below). |
| `POST /events/{event_id}/check-in` | Planned | Marks the signed-in user as arrived, so live matching can skip no-shows. |

Planned rule: all data goes through FastAPI; the frontend never queries the database directly.

Every endpoint except `/health` requires a JWT from Better Auth's JWT plugin in `Authorization: Bearer <token>`, not the session cookie. FastAPI checks it against Better Auth's public keys. A missing or invalid token gets `401`, except that a body that isn't valid JSON gets `422` first. Users can only read or edit their own profile, because no profile endpoint takes another user's ID.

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

- `profile_type` is `student` or `alumnus`. Someone who is both (an OSU grad now in an OSU grad program) picks how they want to be matched and can change it later. Event roles and admin rights are not part of the profile; they get their own table when events are built.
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

**Planned tables:** events, event roles (attendee or organizer, per event), surveys, matches. If embeddings are adopted, they go in a separate `profile_embeddings` table so they can be dropped without touching anything else. Profiles and surveys are personal data (see `docs/requirements.md`, C-1).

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
