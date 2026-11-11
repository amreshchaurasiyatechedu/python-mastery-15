create table public.practice_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_key text not null check (challenge_key ~ '^[a-z0-9-]{1,60}$'),
  source_code text not null check (length(source_code) between 1 and 20000),
  test_results jsonb not null
    check (jsonb_typeof(test_results) = 'array' and jsonb_array_length(test_results) between 1 and 10),
  passed_tests smallint not null check (passed_tests >= 0),
  total_tests smallint not null check (total_tests between 1 and 10),
  execution_status text not null check (execution_status in ('completed', 'timed_out', 'error')),
  submitted_at timestamptz not null default now(),
  check (passed_tests <= total_tests),
  check (jsonb_array_length(test_results) = total_tests)
);

create index practice_submissions_user_date_idx
  on public.practice_submissions(user_id, submitted_at desc);

alter table public.practice_submissions enable row level security;
revoke all on public.practice_submissions from anon, authenticated;
grant all on public.practice_submissions to service_role;
