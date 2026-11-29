# RFC: Recommendation Data Model for BeaverLink

| Field | Value |
| --- | --- |
| Author | Brady Hanna |
| Original date | October 25, 2026 |
| Revised | November 19, 2026 |
| Status | Accepted |
| Decision recorded | November 29, 2026 |
| Recorded by | Brady Hanna |

## Problem and Context

BeaverLink is a networking platform for Oregon State University students and alumni. It helps participants find relevant contacts before and during events. Participants describe interests, career goals, and preferred conversations; the system combines these with event participation to recommend introductions. Useful recommendations require trustworthy profiles, not merely a matching formula.

The team plans to use React for the website, FastAPI for application endpoints and matching features, PostgreSQL hosted through Supabase for persistence, and a separate Better Auth service for authentication. The authentication/database connection has progressed during fall development, but that does not establish that the recommendation-domain schema described here has been implemented or validated [6]. This RFC concerns how those application records should be modeled, not whether PostgreSQL or Better Auth should be replaced.

Some relationships are predictable: people register for events and share controlled interests. Others are unsettled: surveys may change, and OSU Connections data permissions are unconfirmed. We must choose which attributes belong in relational tables, which may use flexible documents, and how matching features are extracted consistently.

This decision is needed before persistent workflows spread through the API. Without it, scoring prototypes can use synthetic JSON, but cannot test real database constraints, migrations, or event queries. A rigid schema risks repeated migrations; unconstrained documents risk inconsistent recommendations. With personal data stored, reversal requires coordinated API, migration, and deletion changes. Another team is working on the product, strengthening the need for a shared contract.

## Options

### Option A: Normalized Relational Schema

Create related tables for profiles, events, registrations, interests, survey definitions, and typed answers. Primary and foreign keys protect relationships; uniqueness constraints can prevent duplicate registrations. A survey could use question, survey_version, and answer records rather than a new column for every question.

Benefits: Stable types, straightforward joins, clear field ownership, and integrity checks [2]. Costs: New answer formats may require migrations or more complicated question-and-answer tables; joins increase implementation work. Relational modeling is flexible but deliberate.

Appropriate if: The partner settles on a stable questionnaire and matching features early, with most values repeatedly filtered, counted, or compared across users and events.

### Option B: Mostly JSONB Documents

Keep profiles and survey responses mainly as JSONB objects, with only minimal relational identifiers. PostgreSQL can store, search, and selectively index JSONB contents [1, 3].

Benefits: Optional questions can change without changing tables; documents can be retrieved by survey version. Costs: JSON validity is not domain validity. Required keys, types, categories, and relationships need separate enforcement. Divergent documents complicate feature extraction; broad indexes increase storage and write overhead.

Appropriate if: Profiles are genuinely heterogeneous, attributes are rarely joined across participants, and the application can maintain strong versioned validation. BeaverLink's expected cross-user matching makes this a poor default for core fields.

### Option C: Defer Persistent Recommendation Modeling

Continue experimenting with synthetic Python dictionaries or JSON fixtures while product requirements are clarified. Authentication and other independent infrastructure work can proceed without committing to recommendation tables.

Benefits: Avoids assumptions about survey questions and data permissions. Costs: Postpones attendee queries, integrity tests, persistence integration, and migration rehearsal; mocks may hide missing or invalid responses.

Appropriate if: A decisive partner requirement is expected immediately and recommendation persistence is not on the next sprint's critical path. It is a credible short pause, not a sustainable implementation plan.

### Option D: Hybrid Relational and JSONB Schema

Represent people, events, registrations, controlled interests, networking-goal categories, and standardized scoring inputs relationally. Keep versioned, optional, experimental survey responses in validated JSONB, associated with a relational profile or survey submission.

For example, an event registration belongs in a relational table because the platform must enforce who can attend which event. A selected interest such as "data engineering" should reference a controlled category so two respondents do not create slightly different labels. An exploratory free-text prompt such as "What would you enjoy discussing at this event?" can remain in a JSONB response with a declared survey version. An unapproved OSU Connections attribute should not be stored in either place.

Benefits: Preserves relationships and repeatable features while supporting experiments. Costs: Requires promotion rules, validation, and one authoritative source per field. Appropriate if: Core entities are known but surveys and integrations remain uncertain, as with BeaverLink.

## Analysis

Integrity and correctness. Duplicate registrations can repeat attendees; orphaned interests can distort scores. PostgreSQL's key, unique, and check constraints protect stable relationships [2]. JSONB syntax validation cannot guarantee a valid interest code or required response [1]. Options A and D retain database guarantees; B requires additional application checks. C delays discovery of database failures.

Where the relational/JSONB line falls. A field belongs relationally when its definition is stable and it drives joins, authorization, filters, reports, or common scoring. Event membership and controlled goals meet that test. JSONB fits optional, versioned prompts mainly read as complete submissions. Every document needs a version, allowed types, size limit, and FastAPI validation. When an experimental answer becomes a common filter or score, migrate it into a typed field or answer table. No fact should be independently editable in both places; derived features should identify source and version.

Query performance. BeaverLink first filters candidates by event, then compares interests and goals. Relational joins and indexes support this. JSONB offers containment operators and GIN indexes, whose value depends on query and data distribution [1, 3]. Indexes consume space and write time. No comparative benchmarks exist. Synthetic tests must measure retrieval plus extraction, using EXPLAIN (ANALYZE, BUFFERS) [7], particularly for time-sensitive event use.

Change and migration cost. A normalized answer system can add questions without new tables, although new types still require changes. JSONB absorbs evolving shapes while shifting work to validation, backfills, and analytics. PostgreSQL alterations can require locks [4]. Option D pilots optional prompts without changing registrations and promotes stabilized fields by migration; maintaining that boundary costs effort.

Recommendation quality and explainability. "Machine learning" and "ML" need deliberate normalization to be comparable. Controlled interests and typed goals enable reproducible matching and explanations. Approved free text may support later semantic experiments, but embeddings are outside scope. FastAPI extraction must distinguish unanswered, inapplicable, and negative choices, with a versioned contract so storage changes cannot silently alter scores.

Privacy, security, and operational cost. Both tables and JSONB can hold personal data; document storage is not a privacy exemption. Optional fields can be particularly risky because an unconstrained response may include information the platform did not intend to collect. Collection must be limited to approved purposes, visibility must be checked on server endpoints, and deletion must reach raw answers and derived features. The existing Better Auth service authenticates users, while FastAPI still must authorize access to application data; authentication alone cannot protect one user's profile from another [6]. PostgreSQL has a permissive open-source license [5], so the deciding costs here are implementation effort, operational validation, and migration risk rather than a new database-license fee. Hosting and third-party data terms remain separate constraints.

Cross-team integration and reversibility. The online team may implement screens or endpoints assuming different field definitions. Shared schema proposals, survey versions, and API contracts reduce this risk; migration ownership and breaking-change notices remain necessary. Option D is easy to revise before real records but later needs backfills and a controlled cutover. Option C postpones learning; B can increase extraction work as documents become scoring sources.

Option D best fits current evidence. Its main risk is an ambiguous boundary, addressed by explicit rules and tests.

## Recommendation and Verification Plan

The selected design is Option D: hybrid relational storage with strictly bounded JSONB. The first schema should include relational profiles, events, registrations, controlled interests, goal categories, survey definitions and versions, and a submission record containing optional validated JSONB answers. The service should expose one tested transformation from stored responses to typed matching features. Survey versions and feature-extractor versions should be recorded so results can be reproduced.

The boundary is governed by three rules: (1) identifiers, permissions, event membership, and regularly compared values are relational; (2) evolving prompts may use JSONB only with an explicit version and validated shape; and (3) a field promoted into standardized matching must receive a reviewed migration and one authoritative source. The proposed acceptance tests below are future work, not results already obtained.

1. Schema and authorization tests. Seed 1,000 synthetic profiles across several events. Attempt duplicate registrations, invalid interest IDs, mismatched user references, oversized payloads, malformed answers, and unauthorized reads. Pass: Database constraints reject invalid relationships; every malformed document is rejected with a useful API error; users cannot retrieve protected profile or answer fields through another account.

2. Feature reproducibility tests. Prepare fixtures covering matching answers, spelling variants mapped to one interest code, unanswered questions, deleted answers, and two survey versions. Run extraction repeatedly and compare expected vectors. Pass: Identical inputs and versions yield identical features; every missing/invalid case has a documented outcome; no unapproved optional data silently becomes a ranking feature.

3. Performance comparison. Seed datasets of 1,000 and 10,000 synthetic profiles with events containing up to 500 participants. Measure end-to-end retrieval plus feature preparation over at least 100 representative requests, separately recording database plans and API timings. Provisional pass target: p95 under 500 ms for a 500-person event in the documented test environment, with no missing or duplicate candidates. The team should confirm the budget with the partner before acceptance. Report actual values rather than treating this proposed target as a measured result.

4. Schema-evolution and migration rehearsal. Add a new optional prompt, then promote one approved and frequently queried field from JSONB into a typed relational representation on a copy of synthetic data. Compare row counts, keyed identifiers, and normalized value checksums before and after cutover. Pass: Zero unexpected row loss, all prior survey versions remain readable, and rollback instructions restore the original state if verification fails.

5. Privacy and cross-team review. Produce a field inventory naming purpose, source, sensitivity, visibility, and retention expectations; have both development teams review the schema and example API payloads. Pass: Partner approval exists before importing real external data, unauthorized endpoints fail tests, ownership of migrations is recorded, and both teams sign off on one versioned contract.

The evidence for implementation acceptance should include migration files, automated test output, recorded plans/latencies, API fixtures, and partner sign-off. Failing any integrity or privacy check blocks adoption regardless of speed. If nearly every response becomes stable, reconsider Option A; if approved external data becomes unusually heterogeneous, reconsider the JSONB boundary through a superseding RFC.

## Constraints

Personal data and authorization. Profiles concern real students and alumni. Use synthetic information until the partner authorizes collection, hosting, and visibility. Only collect fields needed for networking; apply access control to both JSONB documents and relational rows; document retention and deletion behavior before production. These requirements rule out an unrestricted "store every possible attribute" interpretation of Option B and constrain Option D's optional fields.

External data and intellectual property. Access to OSU Connections, its data types, and reuse permissions are not confirmed. No design may assume a bulk profile import or use scraped fields as a reliable feature source. The team must examine partner agreements and external terms before changing this restriction. PostgreSQL's license permits the intended use, subject to its notice requirements [5]; other services' terms must be reviewed independently.

Parallel-team coordination. An online team is also working on the product, as noted in instructor feedback. Before shared database or API changes, the two teams should identify schema and migration ownership, coordinate field naming and versioning, agree on backward-compatible payload changes, and review any breaking modification. Their precise division of work still needs confirmation. This constraint favors an explicit hybrid data contract over undocumented per-team conventions.

Scope and hosting. The RFC does not select a cloud provider, change the Better Auth boundary, or approve a particular ranking algorithm. The team currently plans Supabase-hosted PostgreSQL through ordinary database connections. A future host change should preserve schema and migration portability rather than make the recommendation model depend on a provider-only data interface.

## Delegation and Validation

I used ChatGPT to organize this RFC, compare relational and JSONB approaches, propose example storage boundaries, and draft verification criteria. I supplied BeaverLink's intended matching and event workflows, the planned React/FastAPI/PostgreSQL/Better Auth architecture, the original RFC, the peer-review comments, and the assignment rubric. I did not provide real student or alumni profiles, partner credentials, database contents, or confidential OSU Connections exports. No AI-generated benchmark or fabricated peer opinion is presented as project evidence.

I validated the underlying database claims against PostgreSQL's official documentation for JSONB behavior, constraints, indexing, table changes, query analysis, and licensing [1-5, 7]. I compared the recommendation with team development status notes, which describe progress on authentication/database connectivity but do not establish that recommendation tables or performance baselines have been tested [6]. I specifically rechecked integrity assumptions because orphaned records would affect ranking, the validation boundary because inconsistent answers would change features, and authorization assumptions because personal-data exposure would be the highest-cost failure.

The practical validation gate is still ahead: the team must review a concrete schema migration and FastAPI payload examples, run synthetic integration and authorization tests, inspect measured query plans, and obtain partner approval on collected fields. I cannot claim those checks passed from a written design alone. The peer reviewer supported the four-option framing and identified the relational/JSONB boundary as the strongest improvement. I incorporated concrete examples and migration rules. Instructor comments prompted the parallel-team constraint and access dates. No second peer review was available to me during this revision, so none is invented.

## Decision

**Accepted — Option D (Hybrid Relational + JSONB).** Use relational PostgreSQL tables for authoritative entities and standardized scoring attributes, and versioned, validated JSONB only for optional or evolving survey responses. Any materially different future choice should supersede this RFC rather than silently edit its decision history.

## References

[1] PostgreSQL Global Development Group. JSON Types (PostgreSQL 18 documentation). https://www.postgresql.org/docs/18/datatype-json.html. Accessed November 19, 2026.

[2] PostgreSQL Global Development Group. Constraints (PostgreSQL 18 documentation). https://www.postgresql.org/docs/18/ddl-constraints.html. Accessed November 19, 2026.

[3] PostgreSQL Global Development Group. GIN Indexes (PostgreSQL 18 documentation). https://www.postgresql.org/docs/18/gin.html. Accessed November 19, 2026.

[4] PostgreSQL Global Development Group. ALTER TABLE (PostgreSQL 18 documentation). https://www.postgresql.org/docs/18/sql-altertable.html. Accessed November 19, 2026.

[5] PostgreSQL Global Development Group. PostgreSQL License. https://www.postgresql.org/about/licence/. Accessed November 19, 2026.

[6] BeaverLink team development context reported by author, October-November 2026, including authentication integration status discussed November 17; implementation files referenced in team reports include auth/src/auth.integration.test.ts and auth/src/server.ts. These status reports were not treated as audited recommendation-schema evidence.

[7] PostgreSQL Global Development Group. Using EXPLAIN (PostgreSQL 18 documentation). https://www.postgresql.org/docs/18/using-explain.html. Accessed November 19, 2026.
