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
  ('day_14_complete', 'Course Finisher', 'Complete all activities in Day 14.', 'trophy'),
  ('exam_passed', 'Python Pro', 'Pass the final examination.', 'award');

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
        where day.day_number between 1 and 14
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
