-- One profile per Better Auth user. Fields match the contract in docs/design.md.
create table profiles (
    user_id text primary key,
    profile_type text not null check (profile_type in ('student', 'alumnus')),
    student_year text,
    graduation_year integer check (graduation_year between 1900 and 2100),
    major text not null default '',
    industry text not null default '',
    job_title text not null default '',
    goals text[] not null check (cardinality(goals) > 0),
    goal_details text not null default '',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- No policies, so Supabase's Data API can't read or write profiles. FastAPI connects
-- as the table owner, which row-level security doesn't apply to.
alter table profiles enable row level security;
