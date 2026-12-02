# BeaverLink Risk Register

**Objective:** a walking skeleton deployed by fall week 10 that recommends who to meet at an OSU Alumni Association event, using only data we are allowed to hold. Impact is rated against this objective.

This is the only risk register for BeaverLink. Risks are sorted with high-high first. Review the top of this file at every sprint planning, and update it in the same PR as any change that affects a risk. When a trigger fires, the risk becomes an issue on the board.

## Risks

### R1. No partner email for hosting accounts

- **Statement:** if the partner does not give us an email to register the hosting accounts with, we cannot set up production in a way the partner owns, and the week 10 deployment may slip.
- **Category:** Business
- **Likelihood:** High, because the trigger fired and the email now needs OSU Foundation security approval, with Thanksgiving week before the week 10 deadline.
- **Impact:** High, because deployment is the fall milestone.
- **Owner:** Benjamin Smithynunta
- **Response:** asked the partner on 2026-11-06 and picked the host (#10). The partner sent the request to the OSU Foundation, whose Systems team is reviewing it. Followed up with the Foundation on 2026-11-19, asking for the email by 2026-11-30. Code work continues on personal Supabase projects or Docker Postgres. On 2026-12-02 `main` was deployed to the team's BeaverLink Vercel account so the week 10 milestone does not wait; the projects transfer to a partner-owned account if the email arrives for a different one.
- **Trigger:** no email by 2026-11-08.
- **Status:** triggered on 2026-11-08. Tracked in #9, and blocks #12 and #13.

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
- **Response:** build manual entry first; the API is an optional source (RFC: profile data source).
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

### R6. Embeddings do not help or leak text

- **Statement:** if embeddings are added without evaluation, matching may not improve, or free text may reach a third party.
- **Category:** Technical
- **Likelihood:** Medium, because no real data exists to evaluate on.
- **Impact:** Medium, because structured scoring still works.
- **Owner:** Tyler Quach
- **Response:** local model, separate table, off by default until evaluated (RFC: embeddings).
- **Trigger:** a PR adds a vector column to the profile table or calls a hosted embedding API.

### R7. Branch protection not enforced

- **Statement:** if GitHub rules do not enforce CONTRIBUTING.md, changes can reach `dev` or `main` without review.
- **Category:** Technical
- **Likelihood:** Medium, because the rules have not been checked against CONTRIBUTING.md.
- **Impact:** Medium, because the checkpoint grades history.
- **Owner:** Tyler Quach
- **Response:** confirm the rulesets match CONTRIBUTING.md.
- **Trigger:** any commit on `dev` or `main` that did not come from a PR.

### R8. Inconsistent code from heavy AI use

- **Statement:** with four people and AI tools writing code, inconsistent patterns may get merged.
- **Category:** Team
- **Likelihood:** Medium, because AI tools copy whatever pattern they see first.
- **Impact:** Medium, because rework costs sprint time.
- **Owner:** Brady Hanna
- **Response:** AGENTS.md points agents at these docs; one approval and green CI to merge.
- **Trigger:** two PRs solve the same problem in different ways.

### R9. Password reset email delivery is not configured

- **Statement:** if SMTP is missing or misconfigured, password reset requests cannot deliver reset links, despite otherwise valid account recovery requests.
- **Category:** Technical
- **Likelihood:** Medium for new deployments, low once deployment configuration is reviewed.
- **Impact:** High, because users cannot recover accounts.
- **Owner:** Benjamin Smithynunta
- **Response:** use Mailpit for local testing; configure SMTP variables only through environment configuration in deployed environments. The auth service reports missing configuration locally and rejects production reset requests without logging tokens or links.
- **Trigger:** a valid reset request completes without an email in a mail-testing inbox or production mail-provider dashboard.

## External Prerequisites

| Prerequisite | Needed for | Owner | Asked of | Asked or start-by | Status |
| --- | --- | --- | --- | --- | --- |
| Agreement to host on free cloud plans | Week 10 deployment | Whole team | OSU Alumni Association (partner) | Asked 2026-10-16 (in-person meeting) | Agreed |
| Partner email to register hosting accounts | Week 10 deployment | Benjamin Smithynunta | OSU Alumni Association (partner) | Asked 2026-11-06 (partner meeting) | Waiting on OSU Foundation security approval |
| Data-use terms for student and alumni data | Any real data | Andy Nguyen | OSU Alumni Association (partner) | Start by 2026-11-29 | Open |
| OSU enables Graduway API access | Profile import | Andy Nguyen | OSU Connections admin (via Gravyty contact) | Asked 2026-10-22 | In progress; early answers suggest the API lacks the fields matching needs |
| Gravyty legal approval to store profile data | Profile import | Andy Nguyen | Gravyty | Asked 2026-10-22 | Pending |

## Staging and Rollback Plan

- **Staging (where changes are tried before users see them):** every PR runs CI and is tested locally. Vercel gets two environments: `dev` deploys to staging (preview deployments), and `main` deploys to production after it is checked on staging. Production from `main` is live; `dev` previews start once the Vercel GitHub app is installed on the `beaverlink` org. Owner: Benjamin Smithynunta. Lands by 2026-12-04 (fall week 10).
- **Rollback (how a bad change is undone):** use the host's rollback to the previous production deployment (both Vercel and Cloudflare offer one), then revert the merge on `main` with a PR so the code matches. Schema changes ship as migrations with a tested down step. Vercel rollback is available now that production is deployed. Owner: Benjamin Smithynunta. Lands by 2026-12-04 (fall week 10).
