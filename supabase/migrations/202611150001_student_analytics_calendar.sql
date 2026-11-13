create table if not exists public.student_calendar_notes (
  user_id uuid not null references auth.users(id) on delete cascade,
  note_date date not null,
  note text not null check (length(btrim(note)) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, note_date)
);

create index if not exists student_calendar_notes_user_date_idx
  on public.student_calendar_notes(user_id, note_date desc);

alter table public.student_calendar_notes enable row level security;
revoke all on public.student_calendar_notes from public, anon, authenticated;
grant select, insert, update, delete on public.student_calendar_notes to authenticated;
grant all on public.student_calendar_notes to service_role;

drop policy if exists "Students manage their own calendar notes"
  on public.student_calendar_notes;
create policy "Students manage their own calendar notes"
  on public.student_calendar_notes
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

notify pgrst, 'reload schema';
