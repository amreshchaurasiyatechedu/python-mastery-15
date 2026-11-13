create extension if not exists pgcrypto;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.days (
  day_number smallint primary key check (day_number between 1 and 29),
  title text not null,
  summary text not null default '',
  published boolean not null default false,
  created_at timestamptz not null default now()
);

insert into public.days(day_number, title, summary, published) values
  (15, 'Reliable Records and Dataclasses', 'Shape related data with nested dictionaries, dataclasses, and explicit validation.', false),
  (16, 'Properties and Object Invariants', 'Protect object state with properties and use class and static methods deliberately.', false),
  (17, 'Composition and Polymorphism', 'Build flexible object models by composing behavior and sharing simple interfaces.', false),
  (18, 'Iterators and Generators', 'Understand Python iteration and produce values lazily when data may be large.', false),
  (19, 'Decorators and Function Wrappers', 'Wrap functions to add reusable timing, validation, or logging behavior.', false),
  (20, 'Context Managers and Resource Safety', 'Use context managers to acquire and release resources reliably.', false),
  (21, 'Type Hints and Clear Contracts', 'Annotate functions and data structures so interfaces are easier to use and review.', false),
  (22, 'Unit Testing and Boundary Cases', 'Test focused functions with unittest or pytest-style assertions and meaningful edge cases.', false),
  (23, 'Debugging and Safe Logging', 'Reproduce bugs, inspect state, and record useful diagnostics without exposing sensitive data.', false),
  (24, 'Modules, Packages, and Command-Line Tools', 'Organize reusable Python code and parse command-line inputs with a clear project structure.', false),
  (25, 'Persistence with CSV, JSON, and SQLite', 'Choose a suitable local storage format and protect database operations with parameters.', false),
  (26, 'HTTP APIs and JSON Responses', 'Understand request and response structure and handle API data and errors explicitly.', false),
  (27, 'Regular Expressions and Text Validation', 'Use regular expressions for focused text matching and validate whole inputs deliberately.', false),
  (28, 'Algorithm Design and Complexity', 'Select algorithms from their constraints and test behavior with duplicates and empty inputs.', false),
  (29, 'Application Capstone and Final Review', 'Plan and deliver a complete command-line program with clear contracts and tested edge cases.', false)
on conflict (day_number) do nothing;

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  day_number smallint not null references public.days(day_number) on delete cascade,
  title text not null,
  summary text not null default '',
  position smallint not null check (position > 0),
  published boolean not null default false,
  unique (day_number, position),
  unique (id, day_number)
);

create table public.lesson_sections (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  day_number smallint not null,
  title text not null,
  body text not null,
  position smallint not null check (position > 0),
  published boolean not null default false,
  foreign key (lesson_id, day_number)
    references public.lessons(id, day_number) on delete cascade,
  unique (lesson_id, position)
);

create table public.user_section_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  section_id uuid not null references public.lesson_sections(id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, section_id)
);

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  day_number smallint not null references public.days(day_number) on delete cascade,
  quiz_type text not null check (quiz_type in ('quiz', 'day_test')),
  title text not null,
  pass_percent smallint not null default 70 check (pass_percent between 1 and 100),
  position smallint not null default 1 check (position > 0),
  published boolean not null default false,
  unique (day_number, quiz_type, position)
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  position smallint not null check (position > 0),
  prompt text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array'),
  correct_answer jsonb not null,
  points smallint not null default 1 check (points > 0),
  published boolean not null default false,
  unique (quiz_id, position)
);

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  quiz_id uuid not null references public.quizzes(id),
  score_percent smallint not null check (score_percent between 0 and 100),
  passed boolean not null,
  submitted_at timestamptz not null default now()
);

create index quiz_attempts_user_quiz_idx
  on public.quiz_attempts(user_id, quiz_id, submitted_at desc);

create table public.coding_problems (
  id uuid primary key default gen_random_uuid(),
  day_number smallint not null references public.days(day_number) on delete cascade,
  title text not null,
  prompt text not null,
  starter_code text not null default '',
  difficulty text not null default 'Easy' check (difficulty in ('Easy', 'Medium', 'Hard')),
  input_format text not null default 'Read standard input as described in the problem statement.',
  output_format text not null default 'Print the requested result to standard output.',
  position smallint not null check (position > 0),
  published boolean not null default false,
  unique (day_number, position)
);

create table public.exam_questions (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('mcq', 'variables', 'collections', 'logic', 'coding')),
  prompt text not null,
  options jsonb,
  correct_answer jsonb,
  published boolean not null default false,
  check (options is null or jsonb_typeof(options) = 'array'),
  check (
    (category = 'coding' and correct_answer is null and options is null)
    or (category <> 'coding' and correct_answer is not null and options is not null)
  )
);

create table public.test_cases (
  id uuid primary key default gen_random_uuid(),
  coding_problem_id uuid references public.coding_problems(id) on delete cascade,
  exam_question_id uuid references public.exam_questions(id) on delete cascade,
  stdin text not null default '',
  expected_stdout text not null,
  position smallint not null check (position > 0),
  is_visible boolean not null default false,
  unique (coding_problem_id, position),
  unique (exam_question_id, position),
  check (num_nonnulls(coding_problem_id, exam_question_id) = 1)
);

create table public.coding_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  coding_problem_id uuid not null references public.coding_problems(id),
  source_code text not null check (length(source_code) <= 20000),
  passed boolean not null,
  submitted_at timestamptz not null default now()
);

create index coding_submissions_user_problem_idx
  on public.coding_submissions(user_id, coding_problem_id, submitted_at desc);

create table public.day_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  day_number smallint not null references public.days(day_number) on delete cascade,
  completion_percent smallint not null default 0
    check (completion_percent between 0 and 100),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, day_number),
  check ((completion_percent = 100) = (completed_at is not null))
);

create table public.streaks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= current_streak),
  last_activity_date date,
  updated_at timestamptz not null default now()
);

create table public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  state text not null default 'in_progress'
    check (state in ('in_progress', 'grading', 'submitted')),
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  grading_started_at timestamptz,
  submitted_at timestamptz,
  score smallint check (score between 0 and 100),
  passed boolean,
  check (ends_at = started_at + interval '90 minutes'),
  check (
    (state = 'submitted' and submitted_at is not null and score is not null and passed is not null)
    or (state <> 'submitted' and submitted_at is null and score is null and passed is null)
  ),
  check (passed is null or passed = (score >= 40))
);

create table public.exam_attempt_questions (
  attempt_id uuid not null references public.exam_attempts(id) on delete cascade,
  question_id uuid not null references public.exam_questions(id),
  position smallint not null check (position between 1 and 47),
  primary key (attempt_id, question_id),
  unique (attempt_id, position)
);

create table public.exam_answers (
  attempt_id uuid not null,
  question_id uuid not null,
  answer text not null check (length(answer) <= 20000),
  saved_at timestamptz not null default now(),
  primary key (attempt_id, question_id),
  foreign key (attempt_id, question_id)
    references public.exam_attempt_questions(attempt_id, question_id) on delete cascade
);

create table public.exam_results (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null unique references public.exam_attempts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  score smallint not null check (score between 0 and 100),
  passed boolean not null,
  graded_at timestamptz not null default now(),
  check (passed = (score >= 40))
);

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_result_id uuid not null unique references public.exam_results(id),
  certificate_code text not null unique default upper(encode(gen_random_bytes(12), 'hex')),
  issued_at timestamptz not null default now()
);

create index lessons_day_published_idx
  on public.lessons(day_number, position) where published;
create index lesson_sections_day_published_idx
  on public.lesson_sections(day_number, position) where published;
create index quizzes_day_published_idx
  on public.quizzes(day_number, quiz_type, position) where published;
create index questions_quiz_published_idx
  on public.questions(quiz_id, position) where published;
create index coding_problems_day_published_idx
  on public.coding_problems(day_number, position) where published;
create index test_cases_problem_idx
  on public.test_cases(coding_problem_id, position) where coding_problem_id is not null;
create index test_cases_exam_question_idx
  on public.test_cases(exam_question_id, position) where exam_question_id is not null;
create index exam_questions_category_published_idx
  on public.exam_questions(category) where published;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at
before update on public.profiles
for each row execute function public.touch_updated_at();

create trigger streaks_touch_updated_at
before update on public.streaks
for each row execute function public.touch_updated_at();

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles(user_id, display_name)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'display_name', '')
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

create or replace function public.touch_user_streak(requested_user uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  activity_day date := (now() at time zone 'utc')::date;
begin
  insert into public.streaks(user_id, current_streak, longest_streak, last_activity_date)
  values (requested_user, 1, 1, activity_day)
  on conflict (user_id) do update
  set current_streak = case
        when public.streaks.last_activity_date = activity_day then public.streaks.current_streak
        when public.streaks.last_activity_date = activity_day - 1 then public.streaks.current_streak + 1
        else 1
      end,
      longest_streak = greatest(
        public.streaks.longest_streak,
        case
          when public.streaks.last_activity_date = activity_day then public.streaks.current_streak
          when public.streaks.last_activity_date = activity_day - 1 then public.streaks.current_streak + 1
          else 1
        end
      ),
      last_activity_date = greatest(public.streaks.last_activity_date, activity_day);
end;
$$;

create or replace function public.record_section_streak()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.touch_user_streak(new.user_id);
  return new;
end;
$$;

create trigger user_section_progress_streak
after insert on public.user_section_progress
for each row execute function public.record_section_streak();

create or replace function public.record_passed_activity_streak()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.passed then
    perform public.touch_user_streak(new.user_id);
  end if;
  return new;
end;
$$;

create trigger coding_submissions_streak
after insert on public.coding_submissions
for each row execute function public.record_passed_activity_streak();

create trigger quiz_attempts_streak
after insert on public.quiz_attempts
for each row execute function public.record_passed_activity_streak();

create or replace function public.day_completion_percent(requested_user uuid, requested_day smallint)
returns integer
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with section_activities as (
    select section.id,
      exists (
        select 1 from public.user_section_progress progress
        where progress.user_id = requested_user and progress.section_id = section.id
      ) as done
    from public.lessons lesson
    join public.lesson_sections section on section.lesson_id = lesson.id
    where lesson.day_number = requested_day
      and lesson.published and section.published
  ),
  coding_activities as (
    select problem.id,
      exists (
        select 1 from public.coding_submissions submission
        where submission.user_id = requested_user
          and submission.coding_problem_id = problem.id
          and submission.passed
      ) as done
    from public.coding_problems problem
    where problem.day_number = requested_day and problem.published
  ),
  quiz_activities as (
    select quiz.id, quiz.quiz_type,
      exists (
        select 1 from public.quiz_attempts attempt
        where attempt.user_id = requested_user
          and attempt.quiz_id = quiz.id
          and attempt.passed
      ) as done
    from public.quizzes quiz
    where quiz.day_number = requested_day and quiz.published
  ),
  activity_counts as (
    select
      (select count(*) from section_activities) as sections_total,
      (select count(*) filter (where done) from section_activities) as sections_done,
      (select count(*) from coding_activities) as coding_total,
      (select count(*) filter (where done) from coding_activities) as coding_done,
      (select count(*) from quiz_activities) as quizzes_total,
      (select count(*) filter (where done) from quiz_activities) as quizzes_done,
      (select count(*) from quiz_activities where quiz_type = 'quiz') as regular_quizzes,
      (select count(*) from quiz_activities where quiz_type = 'day_test') as day_tests
  )
  select case
    when sections_total = 0 or coding_total = 0
      or regular_quizzes = 0 or day_tests = 0 then 0
    else floor(
      100.0 * (sections_done + coding_done + quizzes_done)
      / (sections_total + coding_total + quizzes_total)
    )::integer
  end
  from activity_counts;
$$;

create or replace function public.is_day_unlocked(requested_user uuid, requested_day smallint)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    requested_user is not null
    and (requested_user = auth.uid() or coalesce(auth.role(), '') = 'service_role')
    and exists (
      select 1
      from public.days current_day
      where current_day.day_number = requested_day
        and current_day.published
    )
    and (
      requested_day = 1
      or public.day_completion_percent(
        requested_user, (requested_day - 1)::smallint
      ) = 100
    );
$$;

create or replace function public.is_exam_unlocked(requested_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select requested_user is not null
    and (requested_user = auth.uid() or coalesce(auth.role(), '') = 'service_role')
    and (select count(*) > 0 and min(day_number) = 1 and max(day_number) = count(*) from public.days)
    and not exists (
      select 1
      from public.days required_day
      where not required_day.published
        or public.day_completion_percent(requested_user, required_day.day_number) < 100
    );
$$;

create or replace function public.user_can_access_day(requested_day smallint)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.is_day_unlocked(auth.uid(), requested_day);
$$;

create or replace function public.refresh_day_progress(requested_user uuid, requested_day smallint)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  new_percent integer;
begin
  new_percent := public.day_completion_percent(requested_user, requested_day);
  insert into public.day_progress(user_id, day_number, completion_percent, completed_at, updated_at)
  values (
    requested_user,
    requested_day,
    new_percent,
    case when new_percent = 100 then now() else null end,
    now()
  )
  on conflict (user_id, day_number) do update
  set completion_percent = excluded.completion_percent,
      completed_at = case
        when excluded.completion_percent = 100
          then coalesce(public.day_progress.completed_at, now())
        else null
      end,
      updated_at = now();
  return new_percent;
end;
$$;

create or replace function public.refresh_day_progress_from_section()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_day smallint;
begin
  select lesson.day_number into target_day
  from public.lesson_sections section
  join public.lessons lesson on lesson.id = section.lesson_id
  where section.id = new.section_id;
  perform public.refresh_day_progress(new.user_id, target_day);
  return new;
end;
$$;

create trigger section_progress_refresh_day
after insert on public.user_section_progress
for each row execute function public.refresh_day_progress_from_section();

create or replace function public.refresh_day_progress_from_coding()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_day smallint;
begin
  select problem.day_number into target_day
  from public.coding_problems problem
  where problem.id = new.coding_problem_id;
  perform public.refresh_day_progress(new.user_id, target_day);
  return new;
end;
$$;

create trigger coding_submission_refresh_day
after insert on public.coding_submissions
for each row execute function public.refresh_day_progress_from_coding();

create or replace function public.refresh_day_progress_from_quiz()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_day smallint;
begin
  select quiz.day_number into target_day
  from public.quizzes quiz
  where quiz.id = new.quiz_id;
  perform public.refresh_day_progress(new.user_id, target_day);
  return new;
end;
$$;

create trigger quiz_attempt_refresh_day
after insert on public.quiz_attempts
for each row execute function public.refresh_day_progress_from_quiz();

create or replace function public.start_final_exam(requested_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  new_attempt public.exam_attempts%rowtype;
begin
  if requested_user is null
     or (requested_user <> auth.uid() and coalesce(auth.role(), '') <> 'service_role') then
    raise exception 'User is not authorized to start this exam' using errcode = '42501';
  end if;
  if not public.is_exam_unlocked(requested_user) then
    raise exception 'Days 1 through 29 must be complete' using errcode = '42501';
  end if;
  if exists (
    select expected.category
    from (values ('mcq', 20), ('variables', 10), ('collections', 10), ('logic', 5), ('coding', 2))
      as expected(category, amount)
    left join public.exam_questions question
      on question.category = expected.category
        and question.published
        and (
          question.category <> 'coding'
          or exists (
            select 1 from public.test_cases test
            where test.exam_question_id = question.id
          )
        )
    group by expected.category, expected.amount
    having count(question.id) < expected.amount
  ) then
    raise exception 'The published exam bank does not meet the required question counts'
      using errcode = 'P0001';
  end if;

  insert into public.exam_attempts(user_id, state, started_at, ends_at)
  values (requested_user, 'in_progress', now(), now() + interval '90 minutes')
  returning * into new_attempt;

  with expected(category, amount, first_position) as (
    values ('mcq', 20, 1), ('variables', 10, 21), ('collections', 10, 31),
           ('logic', 5, 41), ('coding', 2, 46)
  ),
  selected as (
    select expected.first_position + row_number() over (
      partition by expected.category order by random()
    )::smallint - 1 as position, chosen.id as question_id
    from expected
    cross join lateral (
      select id
      from public.exam_questions
      where category = expected.category
        and published
        and (
          expected.category <> 'coding'
          or exists (
            select 1 from public.test_cases test
            where test.exam_question_id = exam_questions.id
          )
        )
      order by random()
      limit expected.amount
    ) chosen
  )
  insert into public.exam_attempt_questions(attempt_id, question_id, position)
  select new_attempt.id, selected.question_id, selected.position
  from selected;

  return jsonb_build_object('id', new_attempt.id, 'endsAt', new_attempt.ends_at);
end;
$$;

create or replace function public.save_exam_response(
  requested_attempt uuid,
  requested_user uuid,
  requested_question uuid,
  submitted_answer text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  attempt_row public.exam_attempts%rowtype;
begin
  if length(submitted_answer) > 20000 then
    raise exception 'Answer is too long' using errcode = '22001';
  end if;

  select * into attempt_row
  from public.exam_attempts
  where id = requested_attempt and user_id = requested_user
  for update;
  if not found then
    raise exception 'Exam attempt not found' using errcode = 'P0002';
  end if;
  if attempt_row.state <> 'in_progress' or attempt_row.ends_at <= clock_timestamp() then
    raise exception 'The exam is no longer accepting answers' using errcode = 'P0001';
  end if;

  insert into public.exam_answers(attempt_id, question_id, answer, saved_at)
  values (requested_attempt, requested_question, submitted_answer, clock_timestamp())
  on conflict (attempt_id, question_id)
  do update set answer = excluded.answer, saved_at = excluded.saved_at;
end;
$$;

create or replace function public.claim_exam_submission(
  requested_attempt uuid,
  requested_user uuid,
  force_submit boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  attempt_row public.exam_attempts%rowtype;
  question_rows jsonb;
begin
  select * into attempt_row
  from public.exam_attempts
  where id = requested_attempt and user_id = requested_user
  for update;
  if not found then
    raise exception 'Exam attempt not found' using errcode = 'P0002';
  end if;
  if attempt_row.state = 'submitted' then
    return jsonb_build_object('state', 'submitted');
  end if;
  if attempt_row.state = 'in_progress'
     and attempt_row.ends_at > clock_timestamp()
     and not force_submit then
    raise exception 'Exam time has not expired' using errcode = 'P0001';
  end if;
  if attempt_row.state = 'grading'
     and attempt_row.grading_started_at > now() - interval '10 minutes' then
    return jsonb_build_object('state', 'grading');
  end if;

  update public.exam_attempts
  set state = 'grading', grading_started_at = now()
  where id = requested_attempt;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', question.id,
    'category', question.category,
    'correctAnswer', question.correct_answer,
    'hiddenTests', coalesce((
      select jsonb_agg(jsonb_build_object(
        'stdin', test.stdin,
        'expected_stdout', test.expected_stdout
      ) order by test.position)
      from public.test_cases test
      where test.exam_question_id = question.id
    ), '[]'::jsonb),
    'answer', answer.answer
  ) order by selected.position), '[]'::jsonb)
  into question_rows
  from public.exam_attempt_questions selected
  join public.exam_questions question on question.id = selected.question_id
  left join public.exam_answers answer
    on answer.attempt_id = selected.attempt_id and answer.question_id = question.id
  where selected.attempt_id = requested_attempt;

  return jsonb_build_object('state', 'grading', 'questions', question_rows);
end;
$$;

create or replace function public.finish_exam_submission(
  requested_attempt uuid,
  requested_user uuid,
  final_score smallint
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  final_passed boolean := final_score >= 40;
  result_id uuid;
begin
  if final_score < 0 or final_score > 100 then
    raise exception 'Exam score is outside the valid range' using errcode = '22023';
  end if;

  update public.exam_attempts
  set state = 'submitted', submitted_at = now(), score = final_score, passed = final_passed
  where id = requested_attempt and user_id = requested_user and state = 'grading';
  if not found then
    if exists (
      select 1 from public.exam_attempts
      where id = requested_attempt and user_id = requested_user and state = 'submitted'
    ) then
      return;
    end if;
    raise exception 'Exam attempt is not being graded' using errcode = 'P0001';
  end if;

  insert into public.exam_results(attempt_id, user_id, score, passed)
  values (requested_attempt, requested_user, final_score, final_passed)
  on conflict (attempt_id) do nothing
  returning id into result_id;

  if final_passed and result_id is not null then
    insert into public.certificates(user_id, exam_result_id)
    values (requested_user, result_id)
    on conflict (exam_result_id) do nothing;
  end if;
end;
$$;

alter table public.profiles enable row level security;
alter table public.days enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_sections enable row level security;
alter table public.user_section_progress enable row level security;
alter table public.quizzes enable row level security;
alter table public.questions enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.coding_problems enable row level security;
alter table public.test_cases enable row level security;
alter table public.coding_submissions enable row level security;
alter table public.day_progress enable row level security;
alter table public.streaks enable row level security;
alter table public.exam_questions enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.exam_attempt_questions enable row level security;
alter table public.exam_answers enable row level security;
alter table public.exam_results enable row level security;
alter table public.certificates enable row level security;

create policy "Users read own profile"
  on public.profiles for select to authenticated
  using (user_id = auth.uid());
create policy "Users update own profile"
  on public.profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Users read unlocked days"
  on public.days for select to authenticated
  using (published and public.user_can_access_day(day_number));
create policy "Users read unlocked lessons"
  on public.lessons for select to authenticated
  using (published and public.user_can_access_day(day_number));
create policy "Users read unlocked lesson sections"
  on public.lesson_sections for select to authenticated
  using (
    published and exists (
      select 1 from public.lessons lesson
      where lesson.id = lesson_id and lesson.published
        and public.user_can_access_day(lesson.day_number)
    )
  );
create policy "Users read their section progress"
  on public.user_section_progress for select to authenticated
  using (user_id = auth.uid());
create policy "Users read unlocked quizzes"
  on public.quizzes for select to authenticated
  using (published and public.user_can_access_day(day_number));
create policy "Users read their quiz attempts"
  on public.quiz_attempts for select to authenticated
  using (user_id = auth.uid());
create policy "Users read unlocked coding problems"
  on public.coding_problems for select to authenticated
  using (published and public.user_can_access_day(day_number));
create policy "Users read their coding submissions"
  on public.coding_submissions for select to authenticated
  using (user_id = auth.uid());
create policy "Users read their computed day progress"
  on public.day_progress for select to authenticated
  using (user_id = auth.uid());
create policy "Users read their streak"
  on public.streaks for select to authenticated
  using (user_id = auth.uid());
create policy "Users read their exam status"
  on public.exam_attempts for select to authenticated
  using (user_id = auth.uid());
create policy "Users read their exam result"
  on public.exam_results for select to authenticated
  using (user_id = auth.uid());
create policy "Users read their certificates"
  on public.certificates for select to authenticated
  using (user_id = auth.uid());

revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles, public.days, public.lessons, public.lesson_sections,
  public.user_section_progress, public.quizzes, public.quiz_attempts,
  public.coding_problems, public.coding_submissions, public.streaks,
  public.exam_attempts, public.exam_results, public.certificates
  to authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;

create or replace view public.user_day_progress
with (security_barrier = true)
as
select auth.uid() as user_id,
  day.day_number,
  public.day_completion_percent(auth.uid(), day.day_number)::smallint as completion_percent,
  public.day_completion_percent(auth.uid(), day.day_number) = 100 as is_complete
from public.days day
where auth.uid() is not null
  and day.published
  and public.is_day_unlocked(auth.uid(), day.day_number);

grant select on public.user_day_progress to authenticated;
revoke all on public.user_day_progress from public, anon;

revoke all on public.questions, public.test_cases, public.exam_questions,
  public.exam_attempt_questions, public.exam_answers
  from anon, authenticated;
revoke all on public.day_progress from anon, authenticated;

revoke all on function public.day_completion_percent(uuid, smallint) from public, anon, authenticated;
revoke all on function public.is_day_unlocked(uuid, smallint) from public, anon, authenticated;
revoke all on function public.is_exam_unlocked(uuid) from public, anon, authenticated;
revoke all on function public.user_can_access_day(smallint) from public, anon, authenticated;
revoke all on function public.touch_updated_at() from public, anon, authenticated;
revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
revoke all on function public.touch_user_streak(uuid) from public, anon, authenticated;
revoke all on function public.record_section_streak() from public, anon, authenticated;
revoke all on function public.record_passed_activity_streak() from public, anon, authenticated;
revoke all on function public.refresh_day_progress_from_section() from public, anon, authenticated;
revoke all on function public.refresh_day_progress_from_coding() from public, anon, authenticated;
revoke all on function public.refresh_day_progress_from_quiz() from public, anon, authenticated;
revoke all on function public.refresh_day_progress(uuid, smallint) from public, anon, authenticated;
revoke all on function public.start_final_exam(uuid) from public, anon, authenticated;
revoke all on function public.save_exam_response(uuid, uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.claim_exam_submission(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.finish_exam_submission(uuid, uuid, smallint) from public, anon, authenticated;
grant execute on function public.day_completion_percent(uuid, smallint) to service_role;
grant execute on function public.is_day_unlocked(uuid, smallint) to authenticated, service_role;
grant execute on function public.is_exam_unlocked(uuid) to authenticated, service_role;
grant execute on function public.refresh_day_progress(uuid, smallint) to service_role;
grant execute on function public.start_final_exam(uuid) to service_role;
grant execute on function public.save_exam_response(uuid, uuid, uuid, text) to service_role;
grant execute on function public.claim_exam_submission(uuid, uuid, boolean) to service_role;
grant execute on function public.finish_exam_submission(uuid, uuid, smallint) to service_role;
grant execute on function public.user_can_access_day(smallint) to authenticated, service_role;

grant usage, select on all sequences in schema public to service_role;



alter table public.questions
  add column difficulty text not null default 'medium'
    check (difficulty in ('easy', 'medium', 'hard')),
  add column explanation text not null default '';



create table public.learning_sessions (
  session_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  day_number smallint references public.days(day_number) on delete set null,
  started_at timestamptz not null default clock_timestamp(),
  last_heartbeat_at timestamptz not null default clock_timestamp(),
  active_seconds integer not null default 0 check (active_seconds >= 0)
);

create index learning_sessions_user_idx
  on public.learning_sessions(user_id);

alter table public.learning_sessions enable row level security;
revoke all on public.learning_sessions from anon, authenticated;

create or replace function public.record_learning_heartbeat(
  requested_session uuid,
  requested_user uuid,
  requested_day smallint
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  recorded_seconds integer;
begin
  if requested_session is null or requested_user is null then
    raise exception 'A learning session and user are required' using errcode = '22023';
  end if;
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Not authorized to record learning time' using errcode = '42501';
  end if;
  if requested_day is not null and (requested_day < 1 or requested_day > 29) then
    raise exception 'Invalid learning day' using errcode = '22023';
  end if;

  insert into public.learning_sessions(session_id, user_id, day_number)
  values (requested_session, requested_user, requested_day)
  on conflict (session_id) do update
  set active_seconds = public.learning_sessions.active_seconds
        + least(
          90,
          greatest(
            0,
            floor(extract(epoch from (clock_timestamp() - public.learning_sessions.last_heartbeat_at)))::integer
          )
        ),
      last_heartbeat_at = clock_timestamp(),
      day_number = coalesce(excluded.day_number, public.learning_sessions.day_number)
  where public.learning_sessions.user_id = excluded.user_id
  returning active_seconds into recorded_seconds;

  if recorded_seconds is null then
    raise exception 'Learning session belongs to another user' using errcode = '42501';
  end if;
  return recorded_seconds;
end;
$$;

revoke all on function public.record_learning_heartbeat(uuid, uuid, smallint)
  from public, anon, authenticated;
grant execute on function public.record_learning_heartbeat(uuid, uuid, smallint)
  to service_role;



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



update public.quizzes
set pass_percent = 70
where quiz_type = 'quiz' and pass_percent <> 70;

alter table public.quizzes
  add constraint quizzes_quiz_pass_mark_check
  check (quiz_type <> 'quiz' or pass_percent = 70);



alter table public.exam_results
  add column details jsonb not null default '{}'::jsonb
  check (jsonb_typeof(details) = 'object');

update public.exam_results
set details = jsonb_build_object(
  'percentage', score,
  'sections', '[]'::jsonb,
  'review', '[]'::jsonb,
  'weakAreas', '[]'::jsonb
)
where details = '{}'::jsonb;

drop function public.finish_exam_submission(uuid, uuid, smallint);

create function public.finish_exam_submission(
  requested_attempt uuid,
  requested_user uuid,
  final_score smallint,
  result_details jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  final_passed boolean := final_score >= 40;
  result_id uuid;
begin
  if final_score < 0 or final_score > 100 then
    raise exception 'Exam score is outside the valid range' using errcode = '22023';
  end if;
  if result_details is null or jsonb_typeof(result_details) <> 'object' then
    raise exception 'Exam result details must be a JSON object' using errcode = '22023';
  end if;
  if coalesce((result_details->>'percentage')::integer, -1) <> final_score
     or jsonb_typeof(result_details->'sections') <> 'array'
     or jsonb_typeof(result_details->'review') <> 'array'
     or jsonb_typeof(result_details->'weakAreas') <> 'array' then
    raise exception 'Exam result details are incomplete or inconsistent' using errcode = '22023';
  end if;

  update public.exam_attempts
  set state = 'submitted', submitted_at = now(), score = final_score, passed = final_passed
  where id = requested_attempt and user_id = requested_user and state = 'grading';
  if not found then
    if exists (
      select 1 from public.exam_attempts
      where id = requested_attempt and user_id = requested_user and state = 'submitted'
    ) then
      return;
    end if;
    raise exception 'Exam attempt is not being graded' using errcode = 'P0001';
  end if;

  insert into public.exam_results(attempt_id, user_id, score, passed, details)
  values (requested_attempt, requested_user, final_score, final_passed, result_details)
  on conflict (attempt_id) do nothing
  returning id into result_id;

  if final_passed and result_id is not null then
    insert into public.certificates(user_id, exam_result_id)
    values (requested_user, result_id)
    on conflict (exam_result_id) do nothing;
  end if;
end;
$$;

revoke all on function public.finish_exam_submission(uuid, uuid, smallint, jsonb) from public, anon, authenticated;
grant execute on function public.finish_exam_submission(uuid, uuid, smallint, jsonb) to service_role;



alter table public.profiles
  add column role text not null default 'student'
  check (role in ('student', 'admin'));

create table public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references auth.users(id),
  subject_user_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('student_progress_reset')),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now()
);

alter table public.admin_audit_log enable row level security;
revoke all on public.admin_audit_log from anon, authenticated;
grant all on public.admin_audit_log to service_role;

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
  if not exists (
    select 1 from public.profiles
    where user_id = requested_user and role = 'student'
  ) then
    raise exception 'Student not found' using errcode = 'P0002';
  end if;

  insert into public.admin_audit_log(actor_user_id, subject_user_id, action, details)
  values (requested_actor, requested_user, 'student_progress_reset',
    jsonb_build_object('scope', 'learning_practice_and_exam_including_certificates'));

  delete from public.certificates
  where user_id = requested_user;
  delete from public.exam_attempts
  where user_id = requested_user;
  delete from public.practice_submissions
  where user_id = requested_user;
  delete from public.quiz_attempts
  where user_id = requested_user;
  delete from public.coding_submissions
  where user_id = requested_user;
  delete from public.user_section_progress
  where user_id = requested_user;
  delete from public.learning_sessions
  where user_id = requested_user;
  delete from public.streaks
  where user_id = requested_user;
  delete from public.day_progress
  where user_id = requested_user;
end;
$$;

revoke all on function public.admin_reset_student_progress(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_reset_student_progress(uuid, uuid) to service_role;



alter table public.profiles
  add column leaderboard_opt_out boolean not null default false;

alter table public.streaks
  add column freeze_week_start date,
  add column freeze_date date;

alter table public.coding_problems
  add column hint_nudge text,
  add column hint_bigger text,
  add column hint_solution text;

create table public.xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in (
    'section_completed', 'quiz_passed', 'coding_solved', 'day_completed',
    'exam_passed', 'badge_bonus', 'hint_used'
  )),
  activity_key text not null,
  amount integer not null check (amount <> 0),
  created_at timestamptz not null default now(),
  unique (user_id, event_type, activity_key)
);

create index xp_events_user_created_idx on public.xp_events(user_id, created_at desc);

create table public.badges (
  code text primary key,
  title text not null,
  description text not null,
  icon text not null
);

create table public.user_badges (
  user_id uuid not null references auth.users(id) on delete cascade,
  badge_code text not null references public.badges(code) on delete cascade,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, badge_code)
);

create table public.daily_goals (
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_date date not null,
  coding_problem_ids uuid[] not null default '{}',
  coding_problems_solved integer not null default 0 check (coding_problems_solved >= 0),
  activity_count integer not null default 0 check (activity_count >= 0),
  active_seconds integer not null default 0 check (active_seconds >= 0),
  completed_at timestamptz,
  primary key (user_id, goal_date)
);

create table public.hints_used (
  user_id uuid not null references auth.users(id) on delete cascade,
  coding_problem_id uuid not null references public.coding_problems(id) on delete cascade,
  hint_level smallint not null check (hint_level between 1 and 3),
  used_at timestamptz not null default now(),
  primary key (user_id, coding_problem_id, hint_level)
);

create table public.revision_cards (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  due_at timestamptz not null default now(),
  interval_days smallint not null default 0 check (interval_days >= 0),
  repetitions integer not null default 0 check (repetitions >= 0),
  last_quality text check (last_quality in ('again', 'got_it')),
  updated_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

create index revision_cards_due_idx on public.revision_cards(user_id, due_at);

create table public.mini_projects (
  id uuid primary key default gen_random_uuid(),
  day_number smallint not null unique check (day_number in (5, 9, 14)),
  title text not null,
  instructions text not null,
  starter_code text not null,
  test_cases jsonb not null check (jsonb_typeof(test_cases) = 'array'),
  published boolean not null default true
);

create table public.mini_project_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mini_project_id uuid not null references public.mini_projects(id) on delete cascade,
  source_code text not null check (length(source_code) <= 20000),
  passed boolean not null,
  submitted_at timestamptz not null default now()
);

create index mini_project_submissions_user_idx
  on public.mini_project_submissions(user_id, mini_project_id, submitted_at desc);

insert into public.badges(code, title, description, icon) values
  ('first_section', 'First Step', 'Complete your first theory section.', 'sparkles'),
  ('first_code', 'First Code', 'Pass your first coding challenge.', 'code'),
  ('streak_3', 'Three-Day Spark', 'Keep a three-day learning streak.', 'flame'),
  ('streak_7', 'Week of Wins', 'Keep a seven-day learning streak.', 'star'),
  ('streak_14', 'Two-Week Flame', 'Keep a fourteen-day learning streak.', 'sun'),
  ('loop_master', 'Loop Master', 'Pass a quiz on loops and repetition.', 'repeat'),
  ('perfect_quiz', 'Perfect Quiz', 'Earn 100% on a quiz.', 'circle-check'),
  ('no_hint_solver', 'No-Hint Solver', 'Pass a coding challenge without using hints.', 'lightbulb'),
  ('bug_hunter', 'Bug Hunter', 'Record five unsuccessful coding attempts.', 'bug'),
  ('day_7_halfway', 'Halfway There', 'Complete Day 7.', 'flag'),
  ('three_solutions', 'Problem Solver', 'Pass three different coding challenges.', 'list-checks'),
  ('quiz_trio', 'Quiz Streak', 'Pass three different quizzes.', 'list-checks'),
  ('day_14_complete', 'Day 14 Milestone', 'Complete all activities in Day 14.', 'flag'),
  ('exam_passed', 'Python Pro', 'Pass the final examination.', 'award');

insert into public.badges(code, title, description, icon) values
  ('day_15_halfway', 'Halfway There', 'Complete Day 15 of the 29 learning days.', 'flag'),
  ('day_29_complete', 'Course Finisher', 'Complete all activities in Day 29.', 'trophy')
on conflict (code) do update
set title = excluded.title,
    description = excluded.description,
    icon = excluded.icon;

update public.badges
set title = 'First Week',
    description = 'Complete all activities in Day 7.',
    icon = 'flag'
where code = 'day_7_halfway';

insert into public.mini_projects(day_number, title, instructions, starter_code, test_cases) values
  (5, 'Number Guessing Game',
   'Implement check_guess(secret, guess). Return "correct", "too low", or "too high". Keep the comparison logic in the function so it can be tested.',
   $code$def check_guess(secret, guess):
    # Return "correct", "too low", or "too high".
    pass

secret = int(input())
guess = int(input())
print(check_guess(secret, guess))
$code$,
   '[{"stdin":"7\\n7","expected_stdout":"correct"},{"stdin":"7\\n3","expected_stdout":"too low"},{"stdin":"4\\n9","expected_stdout":"too high"}]'::jsonb),
  (9, 'Calculator',
   'Implement calculate(left, operator, right) for +, -, *, and /. Raise ValueError for unsupported operators and ZeroDivisionError for division by zero.',
   $code$def calculate(left, operator, right):
    # Return the result for +, -, *, or /.
    pass

left = float(input())
operator = input().strip()
right = float(input())
print(calculate(left, operator, right))
$code$,
   '[{"stdin":"8\\n+\\n2","expected_stdout":"10.0"},{"stdin":"8\\n/\\n2","expected_stdout":"4.0"},{"stdin":"3\\n*\\n4","expected_stdout":"12.0"}]'::jsonb),
  (14, 'To-Do App',
   'Implement add_task(tasks, title), complete_task(tasks, index), and pending_tasks(tasks). Read commands from standard input: "add <title>", "done <index>", and "list". Keep task state in a list of dictionaries.',
   $code$import sys

tasks = []
for line in sys.stdin:
    parts = line.strip().split(" ", 1)
    if not parts:
        continue
    command = parts[0]
    if command == "add" and len(parts) == 2:
        add_task(tasks, parts[1])
    elif command == "done" and len(parts) == 2:
        complete_task(tasks, int(parts[1]))
    elif command == "list":
        print("\n".join(pending_tasks(tasks)))
$code$,
   '[{"stdin":"add buy milk\\nlist\\n","expected_stdout":"buy milk"},{"stdin":"add buy milk\\ndone 0\\nlist\\n","expected_stdout":""}]'::jsonb);

create or replace function public.touch_user_streak(requested_user uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  activity_day date := (now() at time zone 'utc')::date;
  streak_row public.streaks%rowtype;
  next_streak integer;
begin
  insert into public.streaks(user_id, current_streak, longest_streak, last_activity_date)
  values (requested_user, 0, 0, null)
  on conflict (user_id) do nothing;

  select * into streak_row
  from public.streaks
  where user_id = requested_user
  for update;

  if streak_row.last_activity_date = activity_day then
    return;
  elsif streak_row.last_activity_date = activity_day - 1 then
    next_streak := streak_row.current_streak + 1;
  elsif streak_row.last_activity_date = activity_day - 2
        and streak_row.freeze_date = activity_day - 1 then
    next_streak := streak_row.current_streak + 1;
  else
    next_streak := 1;
  end if;

  update public.streaks
  set current_streak = next_streak,
      longest_streak = greatest(longest_streak, next_streak),
      last_activity_date = activity_day,
      freeze_date = case when freeze_date = activity_day - 1 then null else freeze_date end
  where user_id = requested_user;
end;
$$;

create or replace function public.use_streak_freeze(requested_user uuid)
returns date
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  today_utc date := (now() at time zone 'utc')::date;
  week_start date := date_trunc('week', now() at time zone 'utc')::date;
  streak_row public.streaks%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Only the server can use a streak freeze' using errcode = '42501';
  end if;

  select * into streak_row
  from public.streaks
  where user_id = requested_user
  for update;
  if not found or streak_row.current_streak < 1
     or streak_row.last_activity_date <> today_utc - 1 then
    raise exception 'A streak freeze is available only before the current streak expires' using errcode = 'P0001';
  end if;
  if streak_row.freeze_week_start = week_start then
    raise exception 'Only one streak freeze is available each week' using errcode = 'P0001';
  end if;

  update public.streaks
  set freeze_week_start = week_start, freeze_date = today_utc
  where user_id = requested_user;
  return today_utc;
end;
$$;

create or replace function public.award_user_badge(requested_user uuid, requested_badge text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.user_badges(user_id, badge_code)
  select requested_user, badge.code
  from public.badges badge
  where badge.code = requested_badge
  on conflict (user_id, badge_code) do nothing;

  if not found then
    return false;
  end if;

  insert into public.xp_events(user_id, event_type, activity_key, amount)
  values (requested_user, 'badge_bonus', requested_badge, 25)
  on conflict (user_id, event_type, activity_key) do nothing;
  return true;
end;
$$;

create or replace function public.award_section_xp()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.xp_events(user_id, event_type, activity_key, amount)
  values (new.user_id, 'section_completed', new.section_id::text, 10)
  on conflict (user_id, event_type, activity_key) do nothing;

  if (select count(*) from public.user_section_progress where user_id = new.user_id) = 1 then
    perform public.award_user_badge(new.user_id, 'first_section');
  end if;
  return new;
end;
$$;

create trigger section_progress_award_xp
after insert on public.user_section_progress
for each row execute function public.award_section_xp();

create or replace function public.award_coding_xp_and_badges()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  solved_count integer;
  failed_count integer;
begin
  if new.passed then
    insert into public.xp_events(user_id, event_type, activity_key, amount)
    values (new.user_id, 'coding_solved', new.coding_problem_id::text, 25)
    on conflict (user_id, event_type, activity_key) do nothing;

    select count(*) into solved_count
    from public.xp_events
    where user_id = new.user_id and event_type = 'coding_solved';

    if solved_count >= 1 then perform public.award_user_badge(new.user_id, 'first_code'); end if;
    if solved_count >= 3 then perform public.award_user_badge(new.user_id, 'three_solutions'); end if;
    if not exists (
      select 1 from public.hints_used
      where user_id = new.user_id and coding_problem_id = new.coding_problem_id
    ) then
      perform public.award_user_badge(new.user_id, 'no_hint_solver');
    end if;
  else
    select count(*) into failed_count
    from public.coding_submissions
    where user_id = new.user_id and not passed;
    if failed_count >= 5 then perform public.award_user_badge(new.user_id, 'bug_hunter'); end if;
  end if;
  return new;
end;
$$;

create trigger coding_submission_award_xp
after insert on public.coding_submissions
for each row execute function public.award_coding_xp_and_badges();

create or replace function public.award_quiz_xp_and_badges()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  quiz_day smallint;
  passed_quiz_count integer;
begin
  if new.passed then
    insert into public.xp_events(user_id, event_type, activity_key, amount)
    values (new.user_id, 'quiz_passed', new.quiz_id::text, 50)
    on conflict (user_id, event_type, activity_key) do nothing;

    if new.score_percent = 100 then
      perform public.award_user_badge(new.user_id, 'perfect_quiz');
    end if;
    select day_number into quiz_day from public.quizzes where id = new.quiz_id;
    if quiz_day = 4 then perform public.award_user_badge(new.user_id, 'loop_master'); end if;
    select count(*) into passed_quiz_count
    from public.xp_events where user_id = new.user_id and event_type = 'quiz_passed';
    if passed_quiz_count >= 3 then perform public.award_user_badge(new.user_id, 'quiz_trio'); end if;
  end if;
  return new;
end;
$$;

create trigger quiz_attempt_award_xp
after insert on public.quiz_attempts
for each row execute function public.award_quiz_xp_and_badges();

create or replace function public.award_day_completion_xp()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.completion_percent = 100 then
    if tg_op = 'UPDATE' then
      if old.completion_percent = 100 then return new; end if;
    end if;
    insert into public.xp_events(user_id, event_type, activity_key, amount)
    values (new.user_id, 'day_completed', new.day_number::text, 100)
    on conflict (user_id, event_type, activity_key) do nothing;
    if new.day_number = 7 then perform public.award_user_badge(new.user_id, 'day_7_halfway'); end if;
    if new.day_number = 14 then perform public.award_user_badge(new.user_id, 'day_14_complete'); end if;
    if new.day_number = 15 then perform public.award_user_badge(new.user_id, 'day_15_halfway'); end if;
    if new.day_number = 29 then perform public.award_user_badge(new.user_id, 'day_29_complete'); end if;
  end if;
  return new;
end;
$$;

create trigger day_progress_award_xp
after insert or update of completion_percent on public.day_progress
for each row execute function public.award_day_completion_xp();

create or replace function public.award_streak_badges()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.current_streak >= 3 then perform public.award_user_badge(new.user_id, 'streak_3'); end if;
  if new.current_streak >= 7 then perform public.award_user_badge(new.user_id, 'streak_7'); end if;
  if new.current_streak >= 14 then perform public.award_user_badge(new.user_id, 'streak_14'); end if;
  return new;
end;
$$;

create trigger streak_award_badges
after insert or update of current_streak on public.streaks
for each row execute function public.award_streak_badges();

create or replace function public.award_exam_pass_badge()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.passed then
    insert into public.xp_events(user_id, event_type, activity_key, amount)
    values (new.user_id, 'exam_passed', new.attempt_id::text, 200)
    on conflict (user_id, event_type, activity_key) do nothing;
    perform public.award_user_badge(new.user_id, 'exam_passed');
  end if;
  return new;
end;
$$;

create trigger exam_result_award_xp
after insert on public.exam_results
for each row execute function public.award_exam_pass_badge();

create or replace function public.update_daily_goal_from_coding()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  goal_day date := (now() at time zone 'utc')::date;
begin
  if new.passed then
    insert into public.daily_goals(user_id, goal_date)
    values (new.user_id, goal_day)
    on conflict (user_id, goal_date) do nothing;
    update public.daily_goals
    set coding_problems_solved = coding_problems_solved
          + case when new.coding_problem_id = any(coding_problem_ids) then 0 else 1 end,
        coding_problem_ids = case
          when new.coding_problem_id = any(coding_problem_ids) then coding_problem_ids
          else array_append(coding_problem_ids, new.coding_problem_id)
        end,
        activity_count = activity_count + 1,
        completed_at = case
          when coding_problems_solved + case when new.coding_problem_id = any(coding_problem_ids) then 0 else 1 end >= 1
            or active_seconds >= 1200 then coalesce(completed_at, now())
          else completed_at
        end
    where user_id = new.user_id and goal_date = goal_day;
  end if;
  return new;
end;
$$;

create trigger daily_goal_from_coding
after insert on public.coding_submissions
for each row execute function public.update_daily_goal_from_coding();

create or replace function public.update_daily_goal_from_learning_time()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  seconds_delta integer := greatest(0, new.active_seconds - old.active_seconds);
  goal_day date := (now() at time zone 'utc')::date;
begin
  if seconds_delta > 0 then
    insert into public.daily_goals(user_id, goal_date)
    values (new.user_id, goal_day)
    on conflict (user_id, goal_date) do nothing;
    update public.daily_goals
    set active_seconds = active_seconds + seconds_delta,
        activity_count = activity_count + 1,
        completed_at = case
          when active_seconds + seconds_delta >= 1200 or coding_problems_solved >= 1
            then coalesce(completed_at, now())
          else completed_at
        end
    where user_id = new.user_id and goal_date = goal_day;
  end if;
  return new;
end;
$$;

create trigger daily_goal_from_learning_time
after update of active_seconds on public.learning_sessions
for each row execute function public.update_daily_goal_from_learning_time();

create or replace function public.record_daily_goal_activity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.daily_goals(user_id, goal_date, activity_count)
  values (new.user_id, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, goal_date) do update
  set activity_count = public.daily_goals.activity_count + 1;
  return new;
end;
$$;

create trigger daily_goal_from_section
after insert on public.user_section_progress
for each row execute function public.record_daily_goal_activity();

create trigger daily_goal_from_quiz
after insert on public.quiz_attempts
for each row execute function public.record_daily_goal_activity();

create or replace function public.claim_hint_credit(
  requested_user uuid,
  requested_problem uuid,
  requested_level smallint
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_xp bigint;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Only the server can spend hint credits' using errcode = '42501';
  end if;
  if requested_level not between 1 and 3 then
    raise exception 'Invalid hint level' using errcode = '22023';
  end if;

  perform 1 from public.profiles where user_id = requested_user for update;
  if not found then raise exception 'Learner not found' using errcode = 'P0002'; end if;

  if exists (
    select 1 from public.hints_used
    where user_id = requested_user and coding_problem_id = requested_problem and hint_level = requested_level
  ) then
    return false;
  end if;

  select coalesce(sum(amount), 0) into current_xp
  from public.xp_events where user_id = requested_user;
  if current_xp < 5 then
    raise exception 'At least 5 XP is needed to reveal this hint' using errcode = 'P0001';
  end if;

  insert into public.hints_used(user_id, coding_problem_id, hint_level)
  values (requested_user, requested_problem, requested_level);
  insert into public.xp_events(user_id, event_type, activity_key, amount)
  values (requested_user, 'hint_used', requested_problem::text || ':' || requested_level::text, -5)
  on conflict (user_id, event_type, activity_key) do nothing;
  return true;
end;
$$;

create or replace function public.get_total_xp(requested_user uuid)
returns bigint
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(sum(amount), 0)::bigint
  from public.xp_events
  where user_id = requested_user;
$$;

create or replace function public.get_admin_learning_analytics(requested_actor uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  response jsonb;
begin
  if coalesce(auth.role(), '') <> 'service_role'
     or not exists (
       select 1 from public.profiles
       where user_id = requested_actor and role = 'admin'
     ) then
    raise exception 'Administrator authorization is required' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'activeUsers', (
      select count(distinct user_id)::integer
      from public.learning_sessions
      where last_heartbeat_at >= now() - interval '7 days'
    ),
    'dayDropoff', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'dayNumber', day_number,
        'completedLearners', completed_learners,
        'droppedAfterDay', dropped_after_day
      ) order by day_number), '[]'::jsonb)
      from (
        select day.day_number,
          count(progress.user_id) filter (where progress.completion_percent = 100)::integer as completed_learners,
          count(progress.user_id) filter (
            where progress.completion_percent = 100
              and coalesce(next_progress.completion_percent, 0) < 100
          )::integer as dropped_after_day
        from public.days day
        left join public.day_progress progress
          on progress.day_number = day.day_number
        left join public.day_progress next_progress
          on next_progress.user_id = progress.user_id
            and next_progress.day_number = day.day_number + 1
        where day.published
        group by day.day_number
      ) day_metrics
    ),
    'averageQuizScore', (
      select coalesce(round(avg(score_percent)), 0)::integer
      from public.quiz_attempts
      join public.quizzes on quizzes.id = quiz_attempts.quiz_id
      where quizzes.quiz_type = 'quiz'
    ),
    'hardestQuestions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'questionId', question_id,
        'prompt', question.prompt,
        'misses', miss_count
      ) order by miss_count desc), '[]'::jsonb)
      from (
        select question_id, count(*)::integer as miss_count
        from public.revision_cards
        group by question_id
        order by count(*) desc
        limit 10
      ) misses
      join public.questions question on question.id = misses.question_id
    ),
    'examPassRate', (
      select coalesce(round(100.0 * count(*) filter (where passed) / nullif(count(*), 0)), 0)::integer
      from public.exam_results
    )
  ) into response;

  return response;
end;
$$;

create or replace view public.weekly_leaderboard
with (security_barrier = true)
as
select
  rank() over (order by sum(event.amount) desc)::integer as rank,
  'Learner-' || substr(profile.user_id::text, 1, 4) as username,
  case
    when (
      select coalesce(sum(lifetime.amount), 0)
      from public.xp_events lifetime where lifetime.user_id = profile.user_id
    ) >= 1000 then 'Python Pro'
    when (
      select coalesce(sum(lifetime.amount), 0)
      from public.xp_events lifetime where lifetime.user_id = profile.user_id
    ) >= 650 then 'Problem Solver'
    when (
      select coalesce(sum(lifetime.amount), 0)
      from public.xp_events lifetime where lifetime.user_id = profile.user_id
    ) >= 300 then 'Coder'
    when (
      select coalesce(sum(lifetime.amount), 0)
      from public.xp_events lifetime where lifetime.user_id = profile.user_id
    ) >= 100 then 'Learner'
    else 'Beginner'
  end as level,
  sum(event.amount)::integer as weekly_xp
from public.xp_events event
join public.profiles profile on profile.user_id = event.user_id
where event.created_at >= date_trunc('week', now() at time zone 'utc') at time zone 'utc'
  and not profile.leaderboard_opt_out
group by profile.user_id
having sum(event.amount) > 0;

alter table public.xp_events enable row level security;
alter table public.badges enable row level security;
alter table public.user_badges enable row level security;
alter table public.daily_goals enable row level security;
alter table public.hints_used enable row level security;
alter table public.revision_cards enable row level security;
alter table public.mini_projects enable row level security;
alter table public.mini_project_submissions enable row level security;

create policy "Learners read own XP events"
  on public.xp_events for select to authenticated using (user_id = auth.uid());
create policy "Signed-in learners read badge definitions"
  on public.badges for select to authenticated using (true);
create policy "Learners read own badges"
  on public.user_badges for select to authenticated using (user_id = auth.uid());
create policy "Learners read own daily goals"
  on public.daily_goals for select to authenticated using (user_id = auth.uid());
create policy "Learners read own hint usage"
  on public.hints_used for select to authenticated using (user_id = auth.uid());
create policy "Learners read own revision cards"
  on public.revision_cards for select to authenticated using (user_id = auth.uid());
create policy "Learners read published mini projects for unlocked days"
  on public.mini_projects for select to authenticated
  using (published and public.user_can_access_day(day_number));
create policy "Learners read own mini project submissions"
  on public.mini_project_submissions for select to authenticated using (user_id = auth.uid());

revoke select on public.coding_problems from authenticated;
grant select (id, day_number, title, prompt, starter_code, position, published)
  on public.coding_problems to authenticated;
revoke all on public.xp_events, public.badges, public.user_badges, public.daily_goals,
  public.hints_used, public.revision_cards, public.mini_projects, public.mini_project_submissions
  from anon, authenticated;
grant select on public.xp_events, public.badges, public.user_badges, public.daily_goals,
  public.hints_used, public.revision_cards, public.mini_projects, public.mini_project_submissions
  to authenticated;
grant all on public.xp_events, public.badges, public.user_badges, public.daily_goals,
  public.hints_used, public.revision_cards, public.mini_projects, public.mini_project_submissions
  to service_role;
grant select on public.weekly_leaderboard to authenticated;
revoke all on public.weekly_leaderboard from public, anon;

revoke all on function public.use_streak_freeze(uuid) from public, anon, authenticated;
revoke all on function public.claim_hint_credit(uuid, uuid, smallint) from public, anon, authenticated;
grant execute on function public.use_streak_freeze(uuid) to service_role;
grant execute on function public.claim_hint_credit(uuid, uuid, smallint) to service_role;
revoke all on function public.get_total_xp(uuid) from public, anon, authenticated;
grant execute on function public.get_total_xp(uuid) to service_role;
revoke all on function public.get_admin_learning_analytics(uuid) from public, anon, authenticated;
grant execute on function public.get_admin_learning_analytics(uuid) to service_role;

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
  if not exists (
    select 1 from public.profiles
    where user_id = requested_user and role = 'student'
  ) then
    raise exception 'Student not found' using errcode = 'P0002';
  end if;

  insert into public.admin_audit_log(actor_user_id, subject_user_id, action, details)
  values (requested_actor, requested_user, 'student_progress_reset',
    jsonb_build_object('scope', 'learning_practice_exam_and_gamification'));

  delete from public.certificates where user_id = requested_user;
  delete from public.exam_attempts where user_id = requested_user;
  delete from public.practice_submissions where user_id = requested_user;
  delete from public.mini_project_submissions where user_id = requested_user;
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

revoke all on function public.admin_reset_student_progress(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_reset_student_progress(uuid, uuid) to service_role;



create table public.concepts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null check (length(title) between 1 and 160),
  difficulty text not null check (difficulty in ('Beginner', 'Intermediate', 'Advanced')),
  track text not null default 'core' check (track in ('core', 'beyond')),
  day_number smallint check (day_number between 1 and 29),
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
  day_number smallint check (day_number between 1 and 29),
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



