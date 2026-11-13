alter table public.learning_sessions
  add column if not exists ended_at timestamptz;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'learning_sessions_ended_at_after_start'
      and conrelid = 'public.learning_sessions'::regclass
  ) then
    alter table public.learning_sessions
      add constraint learning_sessions_ended_at_after_start
      check (ended_at is null or ended_at >= started_at);
  end if;
end;
$$;

update public.learning_sessions
set ended_at = last_heartbeat_at
where ended_at is null
  and last_heartbeat_at <= clock_timestamp() - interval '5 minutes';

create index if not exists learning_sessions_user_started_at_idx
  on public.learning_sessions(user_id, started_at desc);

create or replace function public.record_learning_heartbeat_v2(
  requested_session uuid,
  requested_user uuid,
  requested_day smallint
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  now_time timestamptz := clock_timestamp();
  existing_user uuid;
  existing_ended_at timestamptz;
  existing_heartbeat_at timestamptz;
  active_session uuid;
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

  update public.learning_sessions
  set ended_at = last_heartbeat_at
  where user_id = requested_user
    and ended_at is null
    and last_heartbeat_at <= now_time - interval '5 minutes';

  select user_id, ended_at, last_heartbeat_at
  into existing_user, existing_ended_at, existing_heartbeat_at
  from public.learning_sessions
  where session_id = requested_session
  for update;

  if found then
    if existing_user <> requested_user then
      raise exception 'Learning session belongs to another user' using errcode = '42501';
    end if;
    if existing_ended_at is not null
      or existing_heartbeat_at <= now_time - interval '5 minutes' then
      update public.learning_sessions
      set ended_at = coalesce(ended_at, last_heartbeat_at)
      where session_id = requested_session;
      active_session := gen_random_uuid();
    else
      active_session := requested_session;
    end if;
  else
    active_session := requested_session;
  end if;

  insert into public.learning_sessions(session_id, user_id, day_number)
  values (active_session, requested_user, requested_day)
  on conflict (session_id) do update
  set active_seconds = public.learning_sessions.active_seconds
        + least(
          90,
          greatest(
            0,
            floor(extract(epoch from (now_time - public.learning_sessions.last_heartbeat_at)))::integer
          )
        ),
      last_heartbeat_at = now_time,
      day_number = coalesce(excluded.day_number, public.learning_sessions.day_number)
  where public.learning_sessions.user_id = excluded.user_id
    and public.learning_sessions.ended_at is null
  returning active_seconds into recorded_seconds;

  if recorded_seconds is null then
    raise exception 'Could not continue the learning session' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'sessionId', active_session,
    'activeSeconds', recorded_seconds
  );
end;
$$;

revoke all on function public.record_learning_heartbeat_v2(uuid, uuid, smallint)
  from public, anon, authenticated;
grant execute on function public.record_learning_heartbeat_v2(uuid, uuid, smallint)
  to service_role;

create or replace function public.get_student_learning_sessions(
  requested_user uuid,
  range_start timestamptz,
  range_end timestamptz
)
returns table (
  session_id uuid,
  day_number smallint,
  started_at timestamptz,
  ended_at timestamptz,
  last_heartbeat_at timestamptz,
  active_seconds integer
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if requested_user is null or range_start is null or range_end is null
    or range_end <= range_start
    or range_end - range_start > interval '93 days' then
    raise exception 'A valid analytics date range is required' using errcode = '22023';
  end if;
  if coalesce(auth.role(), '') <> 'service_role'
    and auth.uid() is distinct from requested_user then
    raise exception 'Not authorized to read these learning sessions' using errcode = '42501';
  end if;

  update public.learning_sessions
  set ended_at = last_heartbeat_at
  where user_id = requested_user
    and ended_at is null
    and last_heartbeat_at <= clock_timestamp() - interval '5 minutes';

  return query
  select sessions.session_id,
         sessions.day_number,
         sessions.started_at,
         sessions.ended_at,
         sessions.last_heartbeat_at,
         sessions.active_seconds
  from public.learning_sessions sessions
  where sessions.user_id = requested_user
    and sessions.started_at >= range_start
    and sessions.started_at < range_end
  order by sessions.started_at;
end;
$$;

revoke all on function public.get_student_learning_sessions(uuid, timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.get_student_learning_sessions(uuid, timestamptz, timestamptz)
  to service_role;

create or replace function public.get_student_learning_session_summary(
  requested_user uuid,
  requested_time_zone text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  total_active_seconds bigint;
  active_days bigint;
  day_totals jsonb;
begin
  if requested_user is null or requested_time_zone is null
    or not exists (
      select 1 from pg_timezone_names where name = requested_time_zone
    ) then
    raise exception 'A valid user and time zone are required' using errcode = '22023';
  end if;
  if coalesce(auth.role(), '') <> 'service_role'
    and auth.uid() is distinct from requested_user then
    raise exception 'Not authorized to read these learning sessions' using errcode = '42501';
  end if;

  update public.learning_sessions
  set ended_at = last_heartbeat_at
  where user_id = requested_user
    and ended_at is null
    and last_heartbeat_at <= clock_timestamp() - interval '5 minutes';

  select coalesce(sum(sessions.active_seconds), 0)
  into total_active_seconds
  from public.learning_sessions sessions
  where sessions.user_id = requested_user;

  select count(distinct (sessions.started_at at time zone requested_time_zone)::date)
  into active_days
  from public.learning_sessions sessions
  where sessions.user_id = requested_user
    and sessions.active_seconds > 0;

  select coalesce(
    jsonb_agg(jsonb_build_object(
      'dayNumber', day_totals.day_number,
      'activeSeconds', day_totals.active_seconds
    ) order by day_totals.day_number),
    '[]'::jsonb
  )
  into day_totals
  from (
    select sessions.day_number, sum(sessions.active_seconds)::bigint as active_seconds
    from public.learning_sessions sessions
    where sessions.user_id = requested_user
      and sessions.day_number is not null
    group by sessions.day_number
  ) day_totals;

  return jsonb_build_object(
    'totalActiveSeconds', total_active_seconds,
    'activeDays', active_days,
    'dayTotals', day_totals
  );
end;
$$;

revoke all on function public.get_student_learning_session_summary(uuid, text)
  from public, anon, authenticated;
grant execute on function public.get_student_learning_session_summary(uuid, text)
  to service_role;

notify pgrst, 'reload schema';
