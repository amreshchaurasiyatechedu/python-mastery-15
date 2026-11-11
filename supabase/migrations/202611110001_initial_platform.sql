create extension if not exists pgcrypto;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.days (
  day_number smallint primary key check (day_number between 1 and 14),
  title text not null,
  summary text not null default '',
  published boolean not null default false,
  created_at timestamptz not null default now()
);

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
  select case
    when requested_user is null or requested_day < 1 or requested_day > 14 then false
    when requested_user <> auth.uid() and coalesce(auth.role(), '') <> 'service_role' then false
    when requested_day = 1 then true
    else public.day_completion_percent(
      requested_user, (requested_day - 1)::smallint
    ) = 100
  end;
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
    and not exists (
      select 1
      from generate_series(1, 14) required_day(day_number)
      where public.day_completion_percent(requested_user, required_day.day_number::smallint) < 100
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
    raise exception 'Days 1 through 14 must be complete' using errcode = '42501';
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
