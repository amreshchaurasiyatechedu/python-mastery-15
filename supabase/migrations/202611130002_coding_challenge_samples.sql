alter table public.coding_problems
  add column difficulty text not null default 'Easy'
    check (difficulty in ('Easy', 'Medium', 'Hard')),
  add column input_format text not null
    default 'Read standard input as described in the problem statement.',
  add column output_format text not null
    default 'Print the requested result to standard output.';

alter table public.test_cases
  add column is_visible boolean not null default false;

update public.coding_problems
set difficulty = case
  when day_number = 1 then 'Easy'
  when day_number <= 5 and position = 1 then 'Easy'
  when day_number <= 5 then 'Medium'
  when position = 1 then 'Medium'
  else 'Hard'
end;

update public.test_cases
set is_visible = true
where coding_problem_id is not null
  and position <= 3;
