create table public.complete_course_modules (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null check (length(title) between 1 and 160),
  summary text not null,
  position integer not null unique,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.complete_course_topics (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.complete_course_modules(id) on delete cascade,
  concept_id uuid references public.concepts(id) on delete set null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null check (length(title) between 1 and 180),
  summary text not null,
  content jsonb not null default '{}'::jsonb check (jsonb_typeof(content) = 'object'),
  position integer not null,
  published boolean not null default false,
  unique (module_id, position),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index complete_course_topics_module_position_idx
  on public.complete_course_topics(module_id, position)
  where published = true;

create table public.complete_course_topic_questions (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.complete_course_topics(id) on delete cascade,
  prompt text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  correct_index smallint not null check (correct_index between 0 and 3),
  explanation text not null,
  position integer not null,
  unique (topic_id, position)
);

create table public.complete_course_module_questions (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.complete_course_modules(id) on delete cascade,
  prompt text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  correct_index smallint not null check (correct_index between 0 and 3),
  explanation text not null,
  position integer not null,
  unique (module_id, position)
);

create table public.complete_course_topic_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  topic_id uuid not null references public.complete_course_topics(id) on delete cascade,
  best_score smallint not null default 0 check (best_score between 0 and 100),
  attempts integer not null default 0 check (attempts >= 0),
  passed boolean not null default false,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, topic_id),
  check ((passed and completed_at is not null) or (not passed))
);

create table public.complete_course_module_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  module_id uuid not null references public.complete_course_modules(id) on delete cascade,
  score smallint not null check (score between 0 and 100),
  passed boolean not null,
  submitted_at timestamptz not null default now()
);

create index complete_course_module_attempts_user_module_idx
  on public.complete_course_module_attempts(user_id, module_id, submitted_at desc);

alter table public.complete_course_modules enable row level security;
alter table public.complete_course_topics enable row level security;
alter table public.complete_course_topic_questions enable row level security;
alter table public.complete_course_module_questions enable row level security;
alter table public.complete_course_topic_progress enable row level security;
alter table public.complete_course_module_attempts enable row level security;

create policy "Learners can read published complete course modules"
  on public.complete_course_modules for select to authenticated
  using (published = true);
create policy "Learners can read published complete course topics"
  on public.complete_course_topics for select to authenticated
  using (
    published = true and exists (
      select 1 from public.complete_course_modules m
      where m.id = module_id and m.published = true
    )
  );
create policy "Learners can read their complete course topic progress"
  on public.complete_course_topic_progress for select to authenticated
  using (user_id = auth.uid());
create policy "Learners can read their complete course test attempts"
  on public.complete_course_module_attempts for select to authenticated
  using (user_id = auth.uid());

revoke all on public.complete_course_modules, public.complete_course_topics,
  public.complete_course_topic_questions, public.complete_course_module_questions,
  public.complete_course_topic_progress, public.complete_course_module_attempts
  from anon, authenticated;
grant select on public.complete_course_modules, public.complete_course_topics,
  public.complete_course_topic_progress, public.complete_course_module_attempts
  to authenticated;
grant all on public.complete_course_modules, public.complete_course_topics,
  public.complete_course_topic_questions, public.complete_course_module_questions,
  public.complete_course_topic_progress, public.complete_course_module_attempts
  to service_role;

notify pgrst, 'reload schema';
