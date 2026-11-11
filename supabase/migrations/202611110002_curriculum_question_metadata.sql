alter table public.questions
  add column difficulty text not null default 'medium'
    check (difficulty in ('easy', 'medium', 'hard')),
  add column explanation text not null default '';
