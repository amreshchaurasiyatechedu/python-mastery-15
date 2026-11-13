update public.badges
set icon = case code
  when 'first_section' then 'sparkles'
  when 'first_code' then 'code'
  when 'streak_3' then 'flame'
  when 'streak_7' then 'star'
  when 'streak_14' then 'sun'
  when 'loop_master' then 'repeat'
  when 'perfect_quiz' then 'circle-check'
  when 'no_hint_solver' then 'lightbulb'
  when 'bug_hunter' then 'bug'
  when 'day_7_halfway' then 'flag'
  when 'three_solutions' then 'list-checks'
  when 'quiz_trio' then 'list-checks'
  when 'day_14_complete' then 'trophy'
  when 'exam_passed' then 'award'
end
where code in (
  'first_section',
  'first_code',
  'streak_3',
  'streak_7',
  'streak_14',
  'loop_master',
  'perfect_quiz',
  'no_hint_solver',
  'bug_hunter',
  'day_7_halfway',
  'three_solutions',
  'quiz_trio',
  'day_14_complete',
  'exam_passed'
);
