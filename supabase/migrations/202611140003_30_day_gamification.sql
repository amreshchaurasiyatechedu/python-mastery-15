alter table public.badges
  add column if not exists active boolean not null default true;

insert into public.badges(code, title, description, icon, active) values
  ('week_1_complete', 'Week 1 Complete', 'Complete all learning activities in Days 1–6.', 'week-check', true),
  ('week_2_complete', 'Week 2 Complete', 'Complete all learning activities, including Checkpoint 1, in Days 7–11.', 'layers', true),
  ('week_3_complete', 'Week 3 Complete', 'Complete all learning activities in Days 12–16.', 'chart', true),
  ('week_4_complete', 'Week 4 Complete', 'Complete all learning activities, including Checkpoint 2, in Days 17–21.', 'repeat', true),
  ('week_5_complete', 'Week 5 Complete', 'Complete all learning activities in Days 22–26.', 'search', true),
  ('week_6_complete', 'Week 6 Complete', 'Complete all learning activities, including Checkpoint 3, in Days 27–29.', 'trophy', true),
  ('day_15_halfway', 'Halfway There', 'Complete all learning activities in Day 15 of the 29-day learning path.', 'flag', true),
  ('course_finisher', 'Course Finisher', 'Complete Days 1–29 and pass the Day 30 final exam.', 'award', true)
on conflict (code) do update
set title = excluded.title,
    description = excluded.description,
    icon = excluded.icon,
    active = excluded.active;

update public.badges
set active = false
where code in ('day_7_halfway', 'day_14_complete', 'day_29_complete');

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
    and badge.active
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

    if new.day_number = 6 then perform public.award_user_badge(new.user_id, 'week_1_complete'); end if;
    if new.day_number = 11 then perform public.award_user_badge(new.user_id, 'week_2_complete'); end if;
    if new.day_number = 15 then perform public.award_user_badge(new.user_id, 'day_15_halfway'); end if;
    if new.day_number = 16 then perform public.award_user_badge(new.user_id, 'week_3_complete'); end if;
    if new.day_number = 21 then perform public.award_user_badge(new.user_id, 'week_4_complete'); end if;
    if new.day_number = 26 then perform public.award_user_badge(new.user_id, 'week_5_complete'); end if;
    if new.day_number = 29 then perform public.award_user_badge(new.user_id, 'week_6_complete'); end if;
  end if;
  return new;
end;
$$;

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
    if public.is_exam_unlocked(new.user_id) then
      perform public.award_user_badge(new.user_id, 'course_finisher');
    end if;
  end if;
  return new;
end;
$$;

notify pgrst, 'reload schema';
