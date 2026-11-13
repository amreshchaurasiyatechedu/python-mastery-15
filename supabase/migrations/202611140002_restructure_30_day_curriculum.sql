alter table public.days
  add column if not exists curriculum_version smallint not null default 1,
  add column if not exists week_number smallint not null default 1,
  add column if not exists is_checkpoint boolean not null default false,
  add column if not exists today_goal text not null default '',
  add column if not exists build_summary text not null default '',
  add column if not exists warmup_minutes smallint not null default 10,
  add column if not exists theory_minutes smallint not null default 25,
  add column if not exists examples_minutes smallint not null default 20,
  add column if not exists coding_minutes smallint not null default 30,
  add column if not exists quiz_minutes smallint not null default 15,
  add column if not exists day_test_minutes smallint not null default 10,
  add column if not exists assignment_minutes smallint not null default 10,
  add column if not exists estimated_minutes smallint not null default 120;

alter table public.days
  drop constraint if exists days_course_plan_minutes_check;
alter table public.days
  add constraint days_course_plan_minutes_check check (
    warmup_minutes >= 0 and theory_minutes >= 0 and examples_minutes >= 0
    and coding_minutes >= 0 and quiz_minutes >= 0 and day_test_minutes >= 0
    and assignment_minutes >= 0
    and estimated_minutes between 100 and 140
    and estimated_minutes = warmup_minutes + theory_minutes + examples_minutes
      + coding_minutes + quiz_minutes + day_test_minutes + assignment_minutes
  );

alter table public.lessons
  add column if not exists curriculum_version smallint not null default 1;
alter table public.lessons
  drop constraint if exists lessons_day_number_position_key;
alter table public.lessons
  drop constraint if exists lessons_day_version_position_key;
alter table public.lessons
  add constraint lessons_day_version_position_key
  unique (day_number, curriculum_version, position);

alter table public.lesson_sections
  add column if not exists estimated_minutes smallint not null default 5,
  add column if not exists in_short text not null default '',
  add column if not exists analogy text not null default '',
  add column if not exists syntax_code text not null default '',
  add column if not exists syntax_notes jsonb not null default '[]'::jsonb,
  add column if not exists common_mistakes jsonb not null default '[]'::jsonb,
  add column if not exists why_it_matters text not null default '';
alter table public.lesson_sections
  drop constraint if exists lesson_sections_estimated_minutes_check;
alter table public.lesson_sections
  add constraint lesson_sections_estimated_minutes_check check (estimated_minutes between 1 and 60);
alter table public.lesson_sections
  drop constraint if exists lesson_sections_learning_content_check;
alter table public.lesson_sections
  add constraint lesson_sections_learning_content_check check (
    jsonb_typeof(syntax_notes) = 'array' and jsonb_typeof(common_mistakes) = 'array'
  );

alter table public.quizzes
  add column if not exists curriculum_version smallint not null default 1,
  add column if not exists recap_day_number smallint,
  add column if not exists estimated_minutes smallint not null default 15,
  add column if not exists timer_minutes smallint;
alter table public.quizzes
  drop constraint if exists quizzes_quiz_type_check;
alter table public.quizzes
  add constraint quizzes_quiz_type_check check (quiz_type in ('warmup', 'quiz', 'day_test'));
alter table public.quizzes
  drop constraint if exists quizzes_day_number_quiz_type_position_key;
alter table public.quizzes
  drop constraint if exists quizzes_day_version_type_position_key;
alter table public.quizzes
  add constraint quizzes_day_version_type_position_key
  unique (day_number, curriculum_version, quiz_type, position);
alter table public.quizzes
  drop constraint if exists quizzes_estimated_minutes_check;
alter table public.quizzes
  add constraint quizzes_estimated_minutes_check check (
    estimated_minutes between 1 and 120
    and (timer_minutes is null or timer_minutes between 1 and 120)
    and ((quiz_type = 'warmup' and recap_day_number = day_number - 1)
      or (quiz_type <> 'warmup' and recap_day_number is null))
  );

alter table public.concepts
  add column if not exists course_day_number smallint;
alter table public.practice_problems
  add column if not exists course_day_number smallint;
update public.concepts
set course_day_number = day_number
where track = 'core' and course_day_number is null;
update public.practice_problems
set course_day_number = day_number
where track = 'core' and course_day_number is null;
alter table public.concepts
  drop constraint if exists concepts_course_day_number_check;
alter table public.concepts
  add constraint concepts_course_day_number_check check (
    (track = 'core' and course_day_number is not null and course_day_number between 1 and 29)
    or (track = 'beyond' and course_day_number is null)
  );
alter table public.practice_problems
  drop constraint if exists practice_problems_course_day_number_check;
alter table public.practice_problems
  add constraint practice_problems_course_day_number_check check (
    (track = 'core' and course_day_number is not null and course_day_number between 1 and 29)
    or (track = 'beyond' and course_day_number is null)
  );
create index if not exists concepts_track_course_day_position_idx
  on public.concepts(track, course_day_number, position);
create index if not exists practice_problems_track_course_day_idx
  on public.practice_problems(track, course_day_number, position);

create table if not exists public.course_day_examples (
  id uuid primary key default gen_random_uuid(),
  day_number smallint not null references public.days(day_number) on delete cascade,
  curriculum_version smallint not null default 2,
  concept_example_id uuid not null references public.concept_examples(id) on delete restrict,
  position smallint not null check (position > 0),
  estimated_minutes smallint not null default 20 check (estimated_minutes between 1 and 60),
  unique (day_number, curriculum_version, position),
  unique (day_number, curriculum_version, concept_example_id)
);

create table if not exists public.user_course_example_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  course_day_example_id uuid not null references public.course_day_examples(id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, course_day_example_id)
);

create table if not exists public.course_day_challenges (
  id uuid primary key default gen_random_uuid(),
  day_number smallint not null references public.days(day_number) on delete cascade,
  curriculum_version smallint not null default 2,
  practice_problem_id uuid not null references public.practice_problems(id) on delete restrict,
  position smallint not null check (position > 0),
  estimated_minutes smallint not null default 10 check (estimated_minutes between 1 and 60),
  unique (day_number, curriculum_version, position),
  unique (day_number, curriculum_version, practice_problem_id)
);

create unique index if not exists course_day_challenges_problem_version_idx
  on public.course_day_challenges(practice_problem_id, curriculum_version);

create table if not exists public.course_challenge_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_day_challenge_id uuid not null references public.course_day_challenges(id) on delete cascade,
  source_code text not null check (length(source_code) between 1 and 20000),
  passed boolean not null,
  submitted_at timestamptz not null default now()
);
create index if not exists course_challenge_submissions_user_challenge_idx
  on public.course_challenge_submissions(user_id, course_day_challenge_id, submitted_at desc);

create table if not exists public.course_hints_used (
  user_id uuid not null references auth.users(id) on delete cascade,
  course_day_challenge_id uuid not null references public.course_day_challenges(id) on delete cascade,
  hint_level smallint not null check (hint_level between 1 and 3),
  used_at timestamptz not null default now(),
  primary key (user_id, course_day_challenge_id, hint_level)
);

create table if not exists public.lesson_assignments (
  id uuid primary key default gen_random_uuid(),
  day_number smallint not null references public.days(day_number) on delete cascade,
  curriculum_version smallint not null default 2,
  title text not null,
  prompt text not null,
  checklist jsonb not null default '[]'::jsonb check (jsonb_typeof(checklist) = 'array'),
  cheat_sheet text not null,
  estimated_minutes smallint not null default 10 check (estimated_minutes between 1 and 60),
  published boolean not null default false,
  unique (day_number, curriculum_version)
);

create table if not exists public.user_assignment_submissions (
  user_id uuid not null references auth.users(id) on delete cascade,
  assignment_id uuid not null references public.lesson_assignments(id) on delete cascade,
  response text not null check (length(response) between 1 and 20000),
  submitted_at timestamptz not null default now(),
  primary key (user_id, assignment_id)
);

alter table public.course_day_examples enable row level security;
alter table public.user_course_example_progress enable row level security;
alter table public.course_day_challenges enable row level security;
alter table public.course_challenge_submissions enable row level security;
alter table public.course_hints_used enable row level security;
alter table public.lesson_assignments enable row level security;
alter table public.user_assignment_submissions enable row level security;

drop policy if exists "Learners can read course day examples" on public.course_day_examples;
create policy "Learners can read course day examples"
  on public.course_day_examples for select to authenticated
  using (
    curriculum_version = 2
    and exists (
      select 1 from public.days d
      where d.day_number = course_day_examples.day_number
        and d.published and d.curriculum_version = course_day_examples.curriculum_version
        and public.user_can_access_day(d.day_number)
    )
  );
drop policy if exists "Learners can read their course example progress" on public.user_course_example_progress;
create policy "Learners can read their course example progress"
  on public.user_course_example_progress for select to authenticated
  using (user_id = auth.uid());
drop policy if exists "Learners can read course day challenges" on public.course_day_challenges;
create policy "Learners can read course day challenges"
  on public.course_day_challenges for select to authenticated
  using (
    curriculum_version = 2
    and exists (
      select 1 from public.days d
      where d.day_number = course_day_challenges.day_number
        and d.published and d.curriculum_version = course_day_challenges.curriculum_version
        and public.user_can_access_day(d.day_number)
    )
  );
drop policy if exists "Learners can read their course challenge submissions" on public.course_challenge_submissions;
create policy "Learners can read their course challenge submissions"
  on public.course_challenge_submissions for select to authenticated
  using (user_id = auth.uid());
drop policy if exists "Learners can read their course hint usage" on public.course_hints_used;
create policy "Learners can read their course hint usage"
  on public.course_hints_used for select to authenticated
  using (user_id = auth.uid());
drop policy if exists "Learners can read unlocked lesson assignments" on public.lesson_assignments;
create policy "Learners can read unlocked lesson assignments"
  on public.lesson_assignments for select to authenticated
  using (
    published and curriculum_version = 2
    and exists (
      select 1 from public.days d
      where d.day_number = lesson_assignments.day_number
        and d.published and d.curriculum_version = lesson_assignments.curriculum_version
        and public.user_can_access_day(d.day_number)
    )
  );
drop policy if exists "Learners can read their assignment submissions" on public.user_assignment_submissions;
create policy "Learners can read their assignment submissions"
  on public.user_assignment_submissions for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Learners can read published concepts" on public.concepts;
create policy "Learners can read published concepts"
  on public.concepts for select to authenticated
  using (
    published = true
    and (track = 'beyond' or public.user_can_access_day(course_day_number))
  );
drop policy if exists "Learners can read examples for published concepts" on public.concept_examples;
create policy "Learners can read examples for published concepts"
  on public.concept_examples for select to authenticated
  using (exists (
    select 1 from public.concepts c
    where c.id = concept_id and c.published = true
      and (c.track = 'beyond' or public.user_can_access_day(c.course_day_number))
  ));
drop policy if exists "Learners can read quizzes for published concepts" on public.concept_quiz_questions;
create policy "Learners can read quizzes for published concepts"
  on public.concept_quiz_questions for select to authenticated
  using (exists (
    select 1 from public.concepts c
    where c.id = concept_id and c.published = true
      and (c.track = 'beyond' or public.user_can_access_day(c.course_day_number))
  ));
drop policy if exists "Learners can read published practice problems" on public.practice_problems;
create policy "Learners can read published practice problems"
  on public.practice_problems for select to authenticated
  using (
    published = true
    and (track = 'beyond' or public.user_can_access_day(course_day_number))
  );
drop policy if exists "Learners can read visible practice tests" on public.practice_test_cases;
create policy "Learners can read visible practice tests"
  on public.practice_test_cases for select to authenticated
  using (
    is_visible = true and exists (
      select 1 from public.practice_problems p
      where p.id = problem_id and p.published = true
        and (p.track = 'beyond' or public.user_can_access_day(p.course_day_number))
    )
  );

grant select on public.course_day_examples, public.user_course_example_progress,
  public.course_day_challenges, public.course_challenge_submissions, public.course_hints_used,
  public.lesson_assignments, public.user_assignment_submissions
  to authenticated;
grant all on public.course_day_examples, public.user_course_example_progress,
  public.course_day_challenges, public.course_challenge_submissions, public.course_hints_used,
  public.lesson_assignments, public.user_assignment_submissions
  to service_role;
grant select (course_day_number) on public.concepts to authenticated;
grant select (course_day_number) on public.practice_problems to authenticated;

drop policy if exists "Users read unlocked lessons" on public.lessons;
create policy "Users read unlocked lessons"
  on public.lessons for select to authenticated
  using (
    published and curriculum_version = 2
    and exists (
      select 1 from public.days d
      where d.day_number = lessons.day_number and d.curriculum_version = lessons.curriculum_version
        and d.published and public.user_can_access_day(d.day_number)
    )
  );
drop policy if exists "Users read unlocked lesson sections" on public.lesson_sections;
create policy "Users read unlocked lesson sections"
  on public.lesson_sections for select to authenticated
  using (
    published and exists (
      select 1 from public.lessons lesson
      join public.days d on d.day_number = lesson.day_number
      where lesson.id = lesson_id and lesson.published and lesson.curriculum_version = 2
        and d.curriculum_version = lesson.curriculum_version and d.published
        and public.user_can_access_day(lesson.day_number)
    )
  );
drop policy if exists "Users read unlocked quizzes" on public.quizzes;
create policy "Users read unlocked quizzes"
  on public.quizzes for select to authenticated
  using (
    published and curriculum_version = 2
    and exists (
      select 1 from public.days d
      where d.day_number = quizzes.day_number and d.curriculum_version = quizzes.curriculum_version
        and d.published and public.user_can_access_day(d.day_number)
    )
  );

update public.days
set published = false,
    curriculum_version = 2,
    is_checkpoint = day_number in (11, 20, 29);
update public.lessons set published = false;
update public.lesson_sections set published = false;
update public.quizzes set published = false;
update public.questions set published = false;
update public.coding_problems set published = false;

create or replace function public.day_completion_percent(requested_user uuid, requested_day smallint)
returns integer
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with active_day as (
    select day_number, curriculum_version, is_checkpoint
    from public.days
    where day_number = requested_day and published
  ),
  activity_counts as (
    select
      d.day_number,
      d.is_checkpoint,
      (select count(*) from public.lesson_sections s
       join public.lessons l on l.id = s.lesson_id
       where l.day_number = d.day_number and l.curriculum_version = d.curriculum_version
         and l.published and s.published) as sections_total,
      (select count(*) from public.user_section_progress p
       join public.lesson_sections s on s.id = p.section_id
       join public.lessons l on l.id = s.lesson_id
       where p.user_id = requested_user and l.day_number = d.day_number
         and l.curriculum_version = d.curriculum_version and l.published and s.published) as sections_done,
      (select count(*) from public.course_day_examples e
       where e.day_number = d.day_number and e.curriculum_version = d.curriculum_version) as examples_total,
      (select count(*) from public.user_course_example_progress p
       join public.course_day_examples e on e.id = p.course_day_example_id
       where p.user_id = requested_user and e.day_number = d.day_number
         and e.curriculum_version = d.curriculum_version) as examples_done,
      (select count(*) from public.course_day_challenges c
       where c.day_number = d.day_number and c.curriculum_version = d.curriculum_version) as challenges_total,
      (select count(distinct s.course_day_challenge_id) from public.course_challenge_submissions s
       join public.course_day_challenges c on c.id = s.course_day_challenge_id
       where s.user_id = requested_user and s.passed and c.day_number = d.day_number
         and c.curriculum_version = d.curriculum_version) as challenges_done,
      (select count(*) from public.quizzes q
       where q.day_number = d.day_number and q.curriculum_version = d.curriculum_version
         and q.published and q.quiz_type in ('warmup', 'quiz', 'day_test')) as assessments_total,
      (select count(distinct q.id) from public.quizzes q
       join public.quiz_attempts a on a.quiz_id = q.id
       where a.user_id = requested_user and a.passed and q.day_number = d.day_number
         and q.curriculum_version = d.curriculum_version and q.published
         and q.quiz_type in ('warmup', 'quiz', 'day_test')) as assessments_done,
      (select count(*) from public.quizzes q
       where q.day_number = d.day_number and q.curriculum_version = d.curriculum_version
         and q.published and q.quiz_type = 'warmup') as warmups_total,
      (select count(*) from public.quizzes q
       where q.day_number = d.day_number and q.curriculum_version = d.curriculum_version
         and q.published and q.quiz_type = 'quiz') as quizzes_total,
      (select count(*) from public.quizzes q
       where q.day_number = d.day_number and q.curriculum_version = d.curriculum_version
         and q.published and q.quiz_type = 'day_test') as day_tests_total,
      (select count(*) from public.lesson_assignments a
       where a.day_number = d.day_number and a.curriculum_version = d.curriculum_version
         and a.published) as assignments_total,
      (select count(*) from public.user_assignment_submissions s
       join public.lesson_assignments a on a.id = s.assignment_id
       where s.user_id = requested_user and a.day_number = d.day_number
         and a.curriculum_version = d.curriculum_version and a.published) as assignments_done
    from active_day d
  )
  select coalesce((
    select case
      when sections_total < case when is_checkpoint then 0 else 4 end
        or examples_total < 1 or challenges_total <> 3
        or (day_number = (select min(day_number) from public.days where published) and warmups_total <> 0)
        or (day_number > (select min(day_number) from public.days where published) and warmups_total <> 1)
        or quizzes_total <> 1 or day_tests_total <> 1
        or assignments_total <> 1 then 0
      else floor(
        100.0 * (
          sections_done + examples_done + challenges_done + assessments_done + assignments_done
        ) / nullif(
          sections_total + examples_total + challenges_total + assessments_total + assignments_total,
          0
        )
      )::integer
    end
    from activity_counts
  ), 0);
$$;

create or replace function public.refresh_day_progress_from_course_example()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare target_day smallint;
begin
  select day_number into target_day
  from public.course_day_examples where id = new.course_day_example_id;
  if target_day is not null then perform public.refresh_day_progress(new.user_id, target_day); end if;
  return new;
end;
$$;

drop trigger if exists user_course_example_progress_refresh on public.user_course_example_progress;
create trigger user_course_example_progress_refresh
after insert or update on public.user_course_example_progress
for each row execute function public.refresh_day_progress_from_course_example();

create or replace function public.refresh_day_progress_from_course_challenge()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare target_day smallint;
begin
  select day_number into target_day
  from public.course_day_challenges where id = new.course_day_challenge_id;
  if target_day is not null then perform public.refresh_day_progress(new.user_id, target_day); end if;
  return new;
end;
$$;

drop trigger if exists course_challenge_submissions_refresh on public.course_challenge_submissions;
create trigger course_challenge_submissions_refresh
after insert or update on public.course_challenge_submissions
for each row execute function public.refresh_day_progress_from_course_challenge();

create or replace function public.claim_course_hint_credit(
  requested_user uuid,
  requested_challenge uuid,
  requested_level smallint
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare current_xp bigint;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Only the server can spend hint credits' using errcode = '42501';
  end if;
  if requested_level not between 1 and 3 then
    raise exception 'Invalid hint level' using errcode = '22023';
  end if;
  if not exists (select 1 from public.course_day_challenges where id = requested_challenge) then
    raise exception 'Challenge not found' using errcode = 'P0002';
  end if;

  perform 1 from public.profiles where user_id = requested_user for update;
  if not found then raise exception 'Learner not found' using errcode = 'P0002'; end if;
  if exists (
    select 1 from public.course_hints_used
    where user_id = requested_user and course_day_challenge_id = requested_challenge
      and hint_level = requested_level
  ) then return false; end if;

  select coalesce(sum(amount), 0) into current_xp
  from public.xp_events where user_id = requested_user;
  if current_xp < 5 then
    raise exception 'At least 5 XP is needed to reveal this hint' using errcode = 'P0001';
  end if;

  insert into public.course_hints_used(user_id, course_day_challenge_id, hint_level)
  values (requested_user, requested_challenge, requested_level);
  insert into public.xp_events(user_id, event_type, activity_key, amount)
  values (requested_user, 'hint_used', 'course:' || requested_challenge::text || ':' || requested_level::text, -5)
  on conflict (user_id, event_type, activity_key) do nothing;
  return true;
end;
$$;

create or replace function public.award_course_challenge_rewards()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  problem_key text;
  solved_count integer;
  failed_count integer;
begin
  select practice_problem_id::text into problem_key
  from public.course_day_challenges where id = new.course_day_challenge_id;
  if new.passed then
    insert into public.xp_events(user_id, event_type, activity_key, amount)
    values (new.user_id, 'coding_solved', 'course:' || problem_key, 25)
    on conflict (user_id, event_type, activity_key) do nothing;
    select count(*) into solved_count
    from public.xp_events where user_id = new.user_id and event_type = 'coding_solved';
    if solved_count = 1 then perform public.award_user_badge(new.user_id, 'first_code'); end if;
    if solved_count >= 3 then perform public.award_user_badge(new.user_id, 'three_solutions'); end if;
    if not exists (
      select 1 from public.course_hints_used
      where user_id = new.user_id and course_day_challenge_id = new.course_day_challenge_id
    ) then perform public.award_user_badge(new.user_id, 'no_hint_solver'); end if;
  else
    select count(*) into failed_count
    from public.course_challenge_submissions
    where user_id = new.user_id and not passed;
    if failed_count >= 5 then perform public.award_user_badge(new.user_id, 'bug_hunter'); end if;
  end if;
  return new;
end;
$$;

drop trigger if exists course_challenge_submissions_award on public.course_challenge_submissions;
create trigger course_challenge_submissions_award
after insert on public.course_challenge_submissions
for each row execute function public.award_course_challenge_rewards();

create or replace function public.refresh_day_progress_from_assignment()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare target_day smallint;
begin
  select day_number into target_day
  from public.lesson_assignments where id = new.assignment_id;
  if target_day is not null then perform public.refresh_day_progress(new.user_id, target_day); end if;
  return new;
end;
$$;

drop trigger if exists user_assignment_submissions_refresh on public.user_assignment_submissions;
create trigger user_assignment_submissions_refresh
after insert or update on public.user_assignment_submissions
for each row execute function public.refresh_day_progress_from_assignment();

create or replace function public.admin_reset_student_progress(
  requested_actor uuid,
  requested_user uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Only the server can reset student progress' using errcode = '42501';
  end if;
  if requested_actor is null or requested_user is null then
    raise exception 'An administrator and student are required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where user_id = requested_actor and role = 'admin') then
    raise exception 'Administrator role is required' using errcode = '42501';
  end if;
  if requested_actor = requested_user then
    raise exception 'Administrators cannot reset their own progress' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where user_id = requested_user and role = 'student') then
    raise exception 'Student not found' using errcode = 'P0002';
  end if;

  insert into public.admin_audit_log(actor_user_id, subject_user_id, action, details)
  values (requested_actor, requested_user, 'student_progress_reset',
    jsonb_build_object('scope', 'learning_practice_exam_and_gamification'));

  delete from public.certificates where user_id = requested_user;
  delete from public.exam_attempts where user_id = requested_user;
  delete from public.practice_submissions where user_id = requested_user;
  delete from public.mini_project_submissions where user_id = requested_user;
  delete from public.course_challenge_submissions where user_id = requested_user;
  delete from public.course_hints_used where user_id = requested_user;
  delete from public.user_assignment_submissions where user_id = requested_user;
  delete from public.user_course_example_progress where user_id = requested_user;
  delete from public.user_concept_progress where user_id = requested_user;
  delete from public.quiz_attempts where user_id = requested_user;
  delete from public.coding_submissions where user_id = requested_user;
  delete from public.user_section_progress where user_id = requested_user;
  delete from public.learning_sessions where user_id = requested_user;
  delete from public.revision_cards where user_id = requested_user;
  delete from public.hints_used where user_id = requested_user;
  delete from public.xp_events where user_id = requested_user;
  delete from public.user_badges where user_id = requested_user;
  delete from public.daily_goals where user_id = requested_user;
  delete from public.streaks where user_id = requested_user;
  delete from public.day_progress where user_id = requested_user;
end;
$$;

revoke all on function public.refresh_day_progress_from_course_example() from public, anon, authenticated;
revoke all on function public.refresh_day_progress_from_course_challenge() from public, anon, authenticated;
revoke all on function public.refresh_day_progress_from_assignment() from public, anon, authenticated;
revoke all on function public.claim_course_hint_credit(uuid, uuid, smallint) from public, anon, authenticated;
revoke all on function public.award_course_challenge_rewards() from public, anon, authenticated;
revoke all on function public.admin_reset_student_progress(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_reset_student_progress(uuid, uuid) to service_role;
grant execute on function public.claim_course_hint_credit(uuid, uuid, smallint) to service_role;

update public.day_progress
set completion_percent = 0, completed_at = null, updated_at = now();

notify pgrst, 'reload schema';
