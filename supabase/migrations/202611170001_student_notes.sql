create table if not exists public.student_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  note_date date not null,
  title text not null check (length(btrim(title)) between 1 and 120),
  body text not null check (length(btrim(body)) between 1 and 6000),
  tag text not null check (tag in ('Important', 'Revision', 'Doubt', 'Exam', 'Other')),
  pinned boolean not null default false,
  reminder_date date,
  linked_day smallint references public.days(day_number) on delete set null,
  linked_concept_slug text references public.concepts(slug) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_notes_linked_day_range
    check (linked_day is null or linked_day between 1 and 29),
  constraint student_notes_one_learning_link
    check (linked_day is null or linked_concept_slug is null)
);

create index if not exists student_notes_user_date_idx
  on public.student_notes(user_id, note_date desc);
create index if not exists student_notes_user_reminder_idx
  on public.student_notes(user_id, reminder_date)
  where reminder_date is not null;
create index if not exists student_notes_user_pinned_idx
  on public.student_notes(user_id, pinned, note_date desc)
  where pinned;

alter table public.student_notes enable row level security;
revoke all on public.student_notes from public, anon, authenticated;
grant select on public.student_notes to authenticated;
grant all on public.student_notes to service_role;

drop policy if exists "Students manage their own study notes"
  on public.student_notes;
create policy "Students manage their own study notes"
  on public.student_notes
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

notify pgrst, 'reload schema';
