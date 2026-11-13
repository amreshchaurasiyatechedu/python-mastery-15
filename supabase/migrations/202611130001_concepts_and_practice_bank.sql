create table public.concepts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null check (length(title) between 1 and 160),
  difficulty text not null check (difficulty in ('Beginner', 'Intermediate', 'Advanced')),
  track text not null default 'core' check (track in ('core', 'beyond')),
  day_number smallint check (day_number between 1 and 14),
  summary text not null,
  explanation text not null,
  analogy text not null,
  syntax_code text not null,
  syntax_notes jsonb not null default '[]'::jsonb check (jsonb_typeof(syntax_notes) = 'array'),
  common_mistakes jsonb not null default '[]'::jsonb check (jsonb_typeof(common_mistakes) = 'array'),
  published boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((track = 'core' and day_number is not null) or (track = 'beyond' and day_number is null))
);

create index concepts_track_day_position_idx
  on public.concepts(track, day_number, position);

create table public.concept_examples (
  id uuid primary key default gen_random_uuid(),
  concept_id uuid not null references public.concepts(id) on delete cascade,
  title text not null,
  code text not null,
  stdin text not null default '',
  expected_output text not null,
  runnable boolean not null default true,
  run_local_note text,
  position integer not null default 0,
  unique (concept_id, position),
  check (runnable or run_local_note is not null)
);

create table public.concept_quiz_questions (
  id uuid primary key default gen_random_uuid(),
  concept_id uuid not null references public.concepts(id) on delete cascade,
  prompt text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  correct_index smallint not null check (correct_index between 0 and 3),
  explanation text not null,
  position integer not null default 0,
  unique (concept_id, position)
);

create table public.practice_problems (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  concept_id uuid not null references public.concepts(id) on delete cascade,
  track text not null check (track in ('core', 'beyond')),
  day_number smallint check (day_number between 1 and 14),
  title text not null check (length(title) between 1 and 160),
  statement text not null,
  input_format text not null,
  output_format text not null,
  constraints text not null,
  difficulty text not null check (difficulty in ('Easy', 'Medium', 'Hard')),
  starter_code text not null default '',
  hint_ladder jsonb not null check (jsonb_typeof(hint_ladder) = 'array' and jsonb_array_length(hint_ladder) = 3),
  reference_solution text not null,
  published boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  check ((track = 'core' and day_number is not null) or (track = 'beyond' and day_number is null))
);

create index practice_problems_concept_position_idx
  on public.practice_problems(concept_id, position);

create table public.practice_test_cases (
  id uuid primary key default gen_random_uuid(),
  problem_id uuid not null references public.practice_problems(id) on delete cascade,
  stdin text not null,
  expected_stdout text not null,
  is_visible boolean not null default false,
  position integer not null,
  unique (problem_id, position)
);

create index practice_test_cases_problem_visible_idx
  on public.practice_test_cases(problem_id, is_visible, position);

create table public.user_concept_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  concept_id uuid not null references public.concepts(id) on delete cascade,
  solved_problem_ids uuid[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, concept_id)
);

create or replace function public.record_concept_practice_solve(requested_user uuid, requested_problem uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_concept uuid;
begin
  select concept_id into target_concept
  from public.practice_problems
  where id = requested_problem and published = true;

  if requested_user is null or target_concept is null then
    raise exception 'Published practice problem and user are required.';
  end if;

  insert into public.user_concept_progress (user_id, concept_id, solved_problem_ids, updated_at)
  values (requested_user, target_concept, array[requested_problem], now())
  on conflict (user_id, concept_id) do update
  set solved_problem_ids = (
        select array_agg(distinct solved_problem_id)
        from unnest(
          public.user_concept_progress.solved_problem_ids || excluded.solved_problem_ids
        ) as solved(solved_problem_id)
      ),
      updated_at = now();
end;
$$;

revoke all on function public.record_concept_practice_solve(uuid, uuid) from public, anon, authenticated;
grant execute on function public.record_concept_practice_solve(uuid, uuid) to service_role;

alter table public.concepts enable row level security;
alter table public.concept_examples enable row level security;
alter table public.concept_quiz_questions enable row level security;
alter table public.practice_problems enable row level security;
alter table public.practice_test_cases enable row level security;
alter table public.user_concept_progress enable row level security;

create policy "Learners can read published concepts"
  on public.concepts for select to authenticated
  using (
    published = true
    and (track = 'beyond' or public.user_can_access_day(day_number))
  );
create policy "Learners can read examples for published concepts"
  on public.concept_examples for select to authenticated
  using (exists (
    select 1 from public.concepts c
    where c.id = concept_id and c.published = true
      and (c.track = 'beyond' or public.user_can_access_day(c.day_number))
  ));
create policy "Learners can read quizzes for published concepts"
  on public.concept_quiz_questions for select to authenticated
  using (exists (
    select 1 from public.concepts c
    where c.id = concept_id and c.published = true
      and (c.track = 'beyond' or public.user_can_access_day(c.day_number))
  ));
create policy "Learners can read published practice problems"
  on public.practice_problems for select to authenticated
  using (
    published = true
    and (track = 'beyond' or public.user_can_access_day(day_number))
  );
create policy "Learners can read visible practice tests"
  on public.practice_test_cases for select to authenticated
  using (
    is_visible = true and exists (
      select 1 from public.practice_problems p
      where p.id = problem_id and p.published = true
        and (p.track = 'beyond' or public.user_can_access_day(p.day_number))
    )
  );
create policy "Learners can read their concept progress"
  on public.user_concept_progress for select to authenticated
  using (user_id = auth.uid());

revoke all on public.concepts, public.concept_examples, public.concept_quiz_questions,
  public.practice_problems, public.practice_test_cases, public.user_concept_progress
  from anon, authenticated;
grant select on public.concepts, public.concept_examples, public.concept_quiz_questions,
  public.practice_test_cases, public.user_concept_progress to authenticated;
grant select (id, slug, concept_id, track, day_number, title, statement, input_format,
  output_format, constraints, difficulty, starter_code, hint_ladder, published, position)
  on public.practice_problems to authenticated;
grant all on public.concepts, public.concept_examples, public.concept_quiz_questions,
  public.practice_problems, public.practice_test_cases, public.user_concept_progress
  to service_role;
