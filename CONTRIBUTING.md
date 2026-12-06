# Contributing to BeaverLink

## Development setup

Follow the README.md quickstart first. Beyond it:

- Local services: PostgreSQL 17 in Docker (`npx supabase db start`, port 54322), the auth service (port 3000), the frontend (port 5173), and the API (port 8000).
- Environment variables: `auth/.env` (every variable is in `auth/.env.example`; the README quickstart writes the local values) and `frontend/.env.local` (copied from `frontend/.env.example`). The backend needs none yet. Both files are gitignored; never commit them. Production values live only in Vercel's environment settings.
- The backend virtual environment lives in `backend/.venv` (gitignored).
- Optional: run Mailpit to see password reset emails locally (README, "Password reset email").
- Use fake seed data only. Profiles are real people's personal data.

## Local checks

Run these in `backend/` before opening a PR. CI runs the same commands.

- Tests: `pytest`
- Lint: `ruff check .`
- Format: `ruff format .` (CI runs `ruff format --check .`)

For auth and frontend PRs, also run:

```bash
cd frontend
npm ci
npx tsc --noEmit
npm run lint
npm test
npm run build

cd ../auth
npm ci
npm run typecheck
npm run build
npm test
```

The auth `npm test` wipes its database, so it needs a disposable local database and test-only environment variables; the README's "Auth service tests" section has the exact command. It never uses hosted Supabase or live email.

## Branches and commits

- The default branch is `main`. Feature work branches off `dev` and PRs back into `dev`.
- Name branches `<type>/<short-description>` (`feat/`, `fix/`, `chore/`, `docs/`), e.g. `feat/match-scoring`.
- Commits use the matching prefix and say what changed and why, e.g. `feat: add match scoring for event surveys`.
- `dev` merges into `main` by PR once `dev` is validated on its Vercel preview deployment and reviewed. Each push to `main` deploys production.
- No direct pushes or force-pushes to `dev` or `main`.

## Pull requests and review

- Every PR links its GitHub Projects item.
- Say somewhere on your PR that you manually reviewed and tested the code, on top of any agent validating it.
- One approval to merge. CI must pass. If it fails and you have a reason to merge anyway, put the reason at the top of the PR description.
- Review a requested PR within 3 days. Check open PRs daily, and ping in Discord if yours is waiting.
- Prefix optional suggestions with `nit:`. Everything else blocks merge.
- Squash-merge a PR with many commits for one change. A PR with a handful of clear commits can use a regular merge.

## Definition of Done

Each check names what enforces it.

- Meets the Projects item's acceptance criteria. Enforced by the reviewer's approval: branch protection on `dev` and `main` requires one approval.
- CI passes: backend lint, format, and tests; frontend typecheck, lint, tests, and build; auth typecheck, build, and integration tests. Enforced by `.github/workflows/ci.yml` on every PR. Not yet a merge gate: branch protection does not require the CI checks to pass (#17, risk R7, owner Tyler Quach), so a red CI needs the written reason above until it is.
- Tested manually, and for frontend or API changes, checked on the PR's Vercel preview deployment. Enforced by review: the PR says how it was tested.
- Docs in `docs/` updated in the same PR if behavior changed. Enforced by review.
- No secrets or real personal data in the diff. `.gitignore` keeps `.env` files out; review checks the rest.
- Merged into `dev` through the PR. Branch protection on `dev` and `main` requires a PR and blocks force pushes. Repo admins can technically bypass it.

## Where other work lives

- Tasks and sprint items: the team's GitHub Projects board.
- Non-code work (assignments, notes, charter, retrospectives): the shared CS46x team folder in Google Drive. A designated teammate accepts it and submits it to Canvas when an assignment needs it.

## Contribution norms

- Blocked or behind? Say so in Discord the same day.
- You own AI-generated code in your PR the same as code you typed.

## Getting help

- Ask in the team Discord. Expect a reply within 24 hours on weekdays.
- Weekend replies are not required, but help when work is due is appreciated, and the team covers for anyone unavailable.
- Scope questions go to the project partner.
