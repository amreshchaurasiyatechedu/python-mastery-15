alter table public.exam_results
  add column details jsonb not null default '{}'::jsonb
  check (jsonb_typeof(details) = 'object');

update public.exam_results
set details = jsonb_build_object(
  'percentage', score,
  'sections', '[]'::jsonb,
  'review', '[]'::jsonb,
  'weakAreas', '[]'::jsonb
)
where details = '{}'::jsonb;

drop function public.finish_exam_submission(uuid, uuid, smallint);

create function public.finish_exam_submission(
  requested_attempt uuid,
  requested_user uuid,
  final_score smallint,
  result_details jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  final_passed boolean := final_score >= 40;
  result_id uuid;
begin
  if final_score < 0 or final_score > 100 then
    raise exception 'Exam score is outside the valid range' using errcode = '22023';
  end if;
  if result_details is null or jsonb_typeof(result_details) <> 'object' then
    raise exception 'Exam result details must be a JSON object' using errcode = '22023';
  end if;
  if coalesce((result_details->>'percentage')::integer, -1) <> final_score
     or jsonb_typeof(result_details->'sections') <> 'array'
     or jsonb_typeof(result_details->'review') <> 'array'
     or jsonb_typeof(result_details->'weakAreas') <> 'array' then
    raise exception 'Exam result details are incomplete or inconsistent' using errcode = '22023';
  end if;

  update public.exam_attempts
  set state = 'submitted', submitted_at = now(), score = final_score, passed = final_passed
  where id = requested_attempt and user_id = requested_user and state = 'grading';
  if not found then
    if exists (
      select 1 from public.exam_attempts
      where id = requested_attempt and user_id = requested_user and state = 'submitted'
    ) then
      return;
    end if;
    raise exception 'Exam attempt is not being graded' using errcode = 'P0001';
  end if;

  insert into public.exam_results(attempt_id, user_id, score, passed, details)
  values (requested_attempt, requested_user, final_score, final_passed, result_details)
  on conflict (attempt_id) do nothing
  returning id into result_id;

  if final_passed and result_id is not null then
    insert into public.certificates(user_id, exam_result_id)
    values (requested_user, result_id)
    on conflict (exam_result_id) do nothing;
  end if;
end;
$$;

revoke all on function public.finish_exam_submission(uuid, uuid, smallint, jsonb) from public, anon, authenticated;
grant execute on function public.finish_exam_submission(uuid, uuid, smallint, jsonb) to service_role;
