update public.quizzes
set pass_percent = 70
where quiz_type = 'quiz' and pass_percent <> 70;

alter table public.quizzes
  add constraint quizzes_quiz_pass_mark_check
  check (quiz_type <> 'quiz' or pass_percent = 70);
