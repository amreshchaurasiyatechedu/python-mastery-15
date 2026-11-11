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
