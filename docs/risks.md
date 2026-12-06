# BeaverLink Risk Register

**Objective:** a walking skeleton deployed by fall week 10 that recommends who to meet at an OSU Alumni Association event, using only data we are allowed to hold. Impact is rated against this objective.

This is the only risk register for BeaverLink. Risks are listed in rank order. Review the top of this file at every sprint planning, and update it in the same PR as any change that affects a risk. When a trigger fires, the risk becomes an issue on the board.

## Ranking

Rank 1 is the risk to work on first. Open risks are ranked by likelihood times impact, then by how soon the trigger can fire.

| Rank | Risk | Category | Likelihood | Impact | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R10. Walking skeleton not end to end | Technical | High | High | Andy Nguyen | Triggered 2026-12-06 |
| 2 | R2. No data-use terms | Business | High | High | Andy Nguyen | Open |
| 3 | R3. OSU Connections data unavailable | Technical | High | Medium | Andy Nguyen | Open |
| 4 | R4. Alumni cannot use OSU login | Technical | High | Medium | Andy Nguyen | Open |
| 5 | R5. User accounts locked to one vendor | Technical | Medium | High | Benjamin Smithynunta | Open |
| 6 | R9. Password reset email delivery is not configured | Technical | Medium | High | Benjamin Smithynunta | Open |
| 7 | R7. Branch protection not enforced | Technical | Medium | Medium | Tyler Quach | Partly mitigated |
| 8 | R6. Embeddings do not help or leak text | Technical | Medium | Medium | Tyler Quach | Open |
| 9 | R8. Inconsistent code from heavy AI use | Team | Medium | Medium | Brady Hanna | Open |
| — | R1. No partner email for hosting accounts | Business | Low | High | Benjamin Smithynunta | Resolved 2026-11-26 |

## Risks

### R10. Walking skeleton not end to end

- **Statement:** if sign-up, the FastAPI token check, and profile save don't work together on `dev`, production can't be configured (env vars, auth service deploy), and the fall walking skeleton isn't met.
- **Category:** Technical
- **Likelihood:** High, because #48, #49, #64, and #69 are open as of 2026-12-06, and #49 and #69 build the profile form on different contracts.
- **Impact:** High, because deployment is the fall milestone.
- **Owner:** Andy Nguyen
- **Response:** decide which profile form ships, which fields the API takes, and the merge order (#70). Then release `dev` to `main` (#68), deploy auth (#62), set up production Supabase (#57), and test rollback (#13).
- **Trigger:** fall week 10 ends without sign-up and profile save working on `dev`.
- **Status:** triggered on 2026-12-06. Production serves the frontend and `/health` only.

### R2. No data-use terms

- **Statement:** if we get no data-use terms for student and alumni data, we cannot test with or store real profiles.
- **Category:** Business
- **Likelihood:** High, because no terms exist yet.
- **Impact:** High, because matching quality depends on real data.
- **Owner:** Andy Nguyen
- **Response:** use fake seed data only, and ask the partner for terms once profile data access is close.
- **Trigger:** profile features are ready but no terms have arrived.

### R3. OSU Connections data unavailable

- **Statement:** if OSU does not enable the Graduway API, or Gravyty legal does not allow storing its data, profiles cannot be imported.
- **Category:** Technical
- **Likelihood:** High, because early answers suggest the API returns job title and company but not the fields matching needs.
- **Impact:** Medium, because manual profile entry still works.
- **Owner:** Andy Nguyen
- **Response:** build manual entry first. The profile data RFC (accepted 2026-11-08) does not use the Graduway API for now; it stays an optional later source.
- **Trigger:** no API access by the time profile features start.

### R4. Alumni cannot use OSU login

- **Statement:** because ONID accounts are deleted one year after graduation, alumni cannot rely on OSU sign-in.
- **Category:** Technical
- **Likelihood:** High, because this is OSU policy.
- **Impact:** Medium, because other sign-in options exist.
- **Owner:** Andy Nguyen
- **Response:** plan Google and LinkedIn sign-in.
- **Trigger:** a sign-in design that depends only on OSU accounts.

### R5. User accounts locked to one vendor

- **Statement:** if user accounts live in Supabase Auth, moving hosts later means rewriting auth and re-importing users.
- **Category:** Technical
- **Likelihood:** Medium, because Supabase is in the draft tech stack.
- **Impact:** High, because the partner inherits the lock-in.
- **Owner:** Benjamin Smithynunta
- **Response:** keep users in our own database (RFC: Supabase with Better Auth).
- **Trigger:** a PR imports `@supabase/supabase-js` in the frontend or references `auth.uid()`.

### R9. Password reset email delivery is not configured

- **Statement:** if SMTP is missing or misconfigured, password reset requests cannot deliver reset links, despite otherwise valid account recovery requests.
- **Category:** Technical
- **Likelihood:** Medium for new deployments, low once deployment configuration is reviewed.
- **Impact:** High, because users cannot recover accounts.
- **Owner:** Benjamin Smithynunta
- **Response:** use Mailpit for local testing; configure SMTP variables only through environment configuration in deployed environments. The auth service reports missing configuration locally and rejects production reset requests without logging tokens or links.
- **Trigger:** a valid reset request completes without an email in a mail-testing inbox or production mail-provider dashboard.

### R7. Branch protection not enforced

- **Statement:** if GitHub rules do not enforce CONTRIBUTING.md, changes can reach `dev` or `main` without review.
- **Category:** Technical
- **Likelihood:** Medium. Checked on 2026-12-06: `dev` and `main` require a PR with one approval and block force pushes, but no CI check is required to merge, and repo admins can bypass the rules.
- **Impact:** Medium, because the checkpoint grades history.
- **Owner:** Tyler Quach
- **Response:** add the backend, frontend, and auth CI jobs as required status checks on `dev` and `main` (#17). Until then, a PR merged with red CI states its reason at the top (CONTRIBUTING.md).
- **Trigger:** any commit on `dev` or `main` that did not come from a PR.

### R6. Embeddings do not help or leak text

- **Statement:** if embeddings are added without evaluation, matching may not improve, or free text may reach a third party.
- **Category:** Technical
- **Likelihood:** Medium, because no real data exists to evaluate on.
- **Impact:** Medium, because structured scoring still works.
- **Owner:** Tyler Quach
- **Response:** local model, separate table, off by default until evaluated (RFC: embeddings).
- **Trigger:** a PR adds a vector column to the profile table or calls a hosted embedding API.

### R8. Inconsistent code from heavy AI use

- **Statement:** with four people and AI tools writing code, inconsistent patterns may get merged.
- **Category:** Team
- **Likelihood:** Medium, because AI tools copy whatever pattern they see first.
- **Impact:** Medium, because rework costs sprint time.
- **Owner:** Brady Hanna
- **Response:** AGENTS.md points agents at these docs; one approval and green CI to merge.
- **Trigger:** two PRs solve the same problem in different ways.

### R1. No partner email for hosting accounts

- **Statement:** if the partner does not give us an email to register the hosting accounts with, we cannot set up production in a way the partner owns, and the week 10 deployment may slip.
- **Category:** Business
- **Likelihood:** Low, because the email arrived on 2026-11-26.
- **Impact:** High, because deployment is the fall milestone.
- **Owner:** Benjamin Smithynunta
- **Response:** asked the partner on 2026-11-06 and picked the host (#10). The partner sent the request to the OSU Foundation, whose Systems team reviewed it. Followed up with the Foundation on 2026-11-19, asking for the email by 2026-11-30. The Foundation created a shared mailbox on 2026-11-26; it forwards to the owner's ONID email, and the partner contact has it in Outlook.
- **Trigger:** no email by 2026-11-08.
- **Status:** triggered on 2026-11-08, resolved on 2026-11-26. #9 is closed, and #12 and #13 are unblocked.

## External Prerequisites

| Prerequisite | Needed for | Owner | Asked of | Asked or start-by | Status |
| --- | --- | --- | --- | --- | --- |
| Agreement to host on free cloud plans | Week 10 deployment | Whole team | OSU Alumni Association (partner) | Asked 2026-10-16 (in-person meeting) | Agreed |
| Partner email to register hosting accounts | Week 10 deployment | Benjamin Smithynunta | OSU Alumni Association (partner) | Asked 2026-11-06 (partner meeting) | Received 2026-11-26 (shared mailbox from the OSU Foundation) |
| Data-use terms for student and alumni data | Any real data | Andy Nguyen | OSU Alumni Association (partner) | Start by 2026-11-29 | Open |
| OSU enables Graduway API access | Profile import | Andy Nguyen | OSU Connections admin (via Gravyty contact) | Asked 2026-10-22 | In progress; early answers suggest the API lacks the fields matching needs |
| Gravyty legal approval to store profile data | Profile import | Andy Nguyen | Gravyty | Asked 2026-10-22 | Pending |
| A pilot event and its date | Spring real-user pilot (Definition of Shipped) | Benjamin Smithynunta | OSU Alumni Association (partner) | Start by winter week 1 | Not asked |
| Eventbrite registrant export for the pilot event, and a BeaverLink link on its registration page | Survey completion metric; reaching attendees | Andy Nguyen | OSU Alumni Association (partner) | Start by winter week 6 | Not asked |
| Production SMTP provider account on the partner's mailbox | Password reset email in production (R9) | Benjamin Smithynunta | SMTP provider | Start by winter week 1 | Not started |
| At least 5 students and alumni for the winter real-user sessions | NFR-4 timing; winter real-user sessions | Brady Hanna | OSU student organizations; alumni through the partner | Start by winter week 2 | Not started |

## Staging and Rollback Plan

- **Staging (where changes are tried before users see them):** every PR runs CI, and Vercel builds a preview deployment of the frontend and API for every branch and PR, including `dev`. Vercel Authentication limits previews to team members. `dev` is checked on its preview before it is released to `main`, and each push to `main` deploys production. Owner: Benjamin Smithynunta. A preview with the auth service and a separate preview database waits on R10 (#12, #62).
- **Rollback (how a bad change is undone):** in each Vercel project (`beaverlink`, `beaverlink-api`), use Instant Rollback to put the previous production deployment back, then revert the merge on `main` with a PR so the code matches what runs. Schema changes ship as migrations with a tested down step. Owner: Benjamin Smithynunta. Not rehearsed yet (#13).
