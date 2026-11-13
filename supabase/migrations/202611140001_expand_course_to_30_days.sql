alter table public.days
  drop constraint if exists days_day_number_check;
alter table public.days
  add constraint days_day_number_check check (day_number between 1 and 29);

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

alter table public.concepts
  drop constraint if exists concepts_day_number_check;
alter table public.concepts
  add constraint concepts_day_number_check
  check (day_number between 1 and 29);

alter table public.practice_problems
  drop constraint if exists practice_problems_day_number_check;
alter table public.practice_problems
  add constraint practice_problems_day_number_check
  check (day_number between 1 and 29);

create or replace function public.is_day_unlocked(requested_user uuid, requested_day smallint)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select requested_user is not null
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

insert into public.badges(code, title, description, icon) values
  ('day_15_halfway', 'Halfway There', 'Complete Day 15 of the 29 learning days.', 'flag'),
  ('day_29_complete', 'Course Finisher', 'Complete all activities in Day 29.', 'trophy')
on conflict (code) do update
set title = excluded.title,
    description = excluded.description,
    icon = excluded.icon;

update public.badges
set title = 'Day 14 Milestone',
    description = 'Complete all activities in Day 14.',
    icon = 'flag'
where code = 'day_14_complete';

update public.badges
set title = 'First Week',
    description = 'Complete all activities in Day 7.',
    icon = 'flag'
where code = 'day_7_halfway';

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

notify pgrst, 'reload schema';
