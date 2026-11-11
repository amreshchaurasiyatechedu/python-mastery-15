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
  if requested_day is not null and (requested_day < 1 or requested_day > 14) then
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
