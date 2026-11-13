# Database Design

The schema is managed by ordered Supabase SQL migrations in `supabase/migrations/`. Apply them from the repository root with `npx supabase db push` after linking the intended project.

## Entity groups

The canonical entity relationship diagram is in the root [README](../README.md#database-er-diagram).

| Group | Tables | Purpose |
|---|---|---|
| Identity and course | `profiles`, `days`, `lessons`, `lesson_sections` | Supabase user profile and published course content. |
| Learning progress | `user_section_progress`, `day_progress`, `streaks`, `learning_sessions` | Section completion, derived day percentage snapshots, activity streaks, and server-recorded visible time with session start/end timestamps. |
| Assessments | `quizzes`, `questions`, `quiz_attempts` | Course quiz/day-test definitions, answer bank, and server-recorded attempts. |
| Course coding | `coding_problems`, `test_cases`, `coding_submissions` | Course challenges with difficulty/input/output metadata, visible sample cases, hidden grader-held cases, and server-graded attempts. |
| Versioned course activity | `course_day_examples`, `user_course_example_progress`, `course_day_challenges`, `course_challenge_submissions`, `course_hints_used`, `lesson_assignments`, `user_assignment_submissions` | Curriculum-v2 examples, three linked challenges per day, XP-gated hints, assignments, and learner activity. |
| Motivation | `xp_events`, `badges`, `user_badges`, `daily_goals`, `hints_used` | Deduplicated server-awarded XP, active badge definitions/unlocks, daily goals, and hint-use records used to debit XP. `streaks` also stores the weekly freeze state. |
| Student-only study aids | `student_calendar_notes`, `student_notes` | Legacy body-only and tagged calendar notes, each private to its owner; notes and analytics do not participate in course completion or rewards. |
| Revision and projects | `revision_cards`, `mini_projects`, `mini_project_submissions` | Wrong quiz answers scheduled for review and optional Days 5, 9, and 14 mini-project submissions. |
| Playground | `practice_submissions` | Allowlisted challenge run history and normalized client-visible test outcomes; not used for unlocks. |
| Concept library | `concepts`, `concept_examples`, `concept_quiz_questions` | Published, data-driven concept content, runnable examples, and quick quizzes. |
| Concept practice | `practice_problems`, `practice_test_cases`, `user_concept_progress` | Practice bank; `reference_solution` and non-visible tests are excluded from learner grants and API projections. Successful progress is recorded from server-regraded visible tests. |
| Final exam | `exam_questions`, `exam_attempts`, `exam_attempt_questions`, `exam_answers`, `exam_results` | Published question bank, one randomized attempt per user, assigned questions, saved answers, and finalized score/details. |
| Certificates and audit | `certificates`, `admin_audit_log` | Pass-only certificate records and administrator progress-reset audit entries. |

`weekly_leaderboard` is a read-only view over the current UTC week's XP events. It emits only a generated `Learner-xxxx` handle, rank, level, and weekly XP; opted-out profiles are excluded. It never selects email or display name.

`profiles.user_id` and all learner ownership foreign keys refer to `auth.users.id`. Days 1–29 are stored in `days`; Day 30 is the exam and is not a row in `days`.

The shared contracts package defines `LEARNING_DAYS = 29`, `EXAM_DAY = 30`, and `CURRICULUM_VERSION = 2` for the TypeScript API and client. SQL unlock and exam-eligibility functions derive the contiguous learning range from the published day rows.

## Completion and unlock rules

`day_completion_percent(requested_user, requested_day)` counts each required published activity as one equally weighted item. Curriculum v2 completion includes:

- A `user_section_progress` row for every published theory section (regular days only).
- A completed record for each linked example.
- A server-graded pass for all three course challenges.
- A passing `quiz_attempts` row for each published warm-up, quiz, or day test. Day 1 has no warm-up; each later day has one.
- A saved response for the day's published mini assignment.

The function returns zero while required content is missing or inconsistent, including when a day has fewer than four theory sections outside a checkpoint, not exactly three challenges, or missing assessments/assignment. Checkpoint Days 11, 20, and 29 have no new theory and use larger mixed tests. Otherwise it floors `100 * completed activities / all activities`.

`refresh_day_progress` stores a derived snapshot in `day_progress`; activity triggers refresh it after section, example, challenge, assignment, or assessment activity. The snapshot is not the source of truth for unlock decisions: callers use `day_completion_percent`, `is_day_unlocked`, and `is_exam_unlocked`.

`is_day_unlocked` opens published Day 1 and gates each later published day on exactly 100% completion of the previous day. `is_exam_unlocked` derives the required contiguous learning-day range from `days` and requires every row to be published and at 100%. Express endpoints also check locks because the API uses a service-role Supabase client.

The standard 120-minute plan is 10 minutes recap, 25 theory, 20 examples, 30 coding, 15 quiz, 10 day test, and 10 assignment. Day 1 is 115 minutes (no recap); checkpoint Days 11 and 20 are 130 minutes; Day 29 is 135 minutes. Seed validation enforces a 100–140 minute total for every day. No time value participates in completion or unlock functions.

## Exam lifecycle

- `start_final_exam` checks eligibility and required published question counts, creates an account-level unique 90-minute attempt, selects the randomized question set, and assigns positions.
- `save_exam_response` accepts answers only for assigned questions while the attempt is active.
- `claim_exam_submission` atomically claims grading and returns private answer keys and hidden tests for server grading.
- `finish_exam_submission` stores the server-calculated score and result details. The database enforces pass at 40/100 and creates a certificate only for a passing result.
- `admin_reset_student_progress` verifies admin role and target, writes an audit entry, then removes the selected learner's activity, exam, and certificate history.
- The same admin reset also removes the learner's XP history, badge unlocks, streak/daily-goal counters, revision cards, hint usage, and mini-project submissions.
- `record_learning_heartbeat` records active seconds through the service-role API, caps each interval at 90 seconds, and rejects session reuse by a different user.

Security-definer functions use a restricted `search_path` and have execution grants limited to the required roles.

## Row Level Security

RLS is enabled for application tables. Authenticated browser access is intentionally narrow:

- Learners can read their own profile and update only `display_name` and `avatar_url`.
- Learners can read published days, lessons, sections, quizzes, and coding problems only when the day-access policy allows it.
- Learners can read only unlocked v2 examples, challenges, assignments, and their own activity records. Challenge tests are graded using hidden cases on the server; example content and sample tests remain learner-visible.
- Learners can read published concepts and related content only when the mapped day is unlocked; Beyond concepts are not gated by course completion.
- Learners can read only published course coding problems and test cases marked `is_visible`; the day API projects only these cases for sample runs. Submission grading continues to use all test cases server-side.
- Learners can select only published practice problem columns that omit `reference_solution`, and only visible test cases. The API also selects an explicit learner-safe column list.
- Learners can read their own section progress, quiz/coding history, computed day progress, streak, exam status/results, and certificate.
- Learners can select, insert, update, and delete only their own `student_calendar_notes` rows; the Express note routes also scope every read/write/delete to the authenticated user.
- Learners can select only their own `student_notes` rows. Writes go through the Express API, which sanitizes and validates every field and scopes all operations to the authenticated user; service-role writes do not bypass the API's ownership check.
- Learners can read published Complete Course modules/topics and only their own Complete Course topic progress and module attempts. Quiz question answer keys and all direct client writes to Complete Course progress are revoked; Express grades submissions and persists them using the authenticated user ID.
- Answer-key tables, hidden test cases, exam question assignments, raw exam answers, day-progress snapshots, learning sessions, practice submissions, and admin audit logs are not exposed through browser-role grants.
- Server operations use the service-role client and must enforce their own user/role/ownership checks.

RLS is defense in depth; it does not replace Express authorization.

## Rewards and retention

The `xp_events` table is append-only for application clients: authenticated users can read their own events but cannot insert, update, or delete them. SQL triggers create one event per user/activity key for section reads (10 XP), first quiz pass (50), first coding-problem pass (25), completed day (100), and passed final exam (200). Badge unlocks add a one-time 25 XP bonus. Unique constraints prevent duplicate rewards on retakes.

The database maintains level thresholds (Beginner 0, Learner 100, Coder 300, Problem Solver 650, Python Pro 1,000 XP). Daily goal counters are refreshed by persisted coding passes, learning-time heartbeats, and learning activity. The goal is complete after one coding-problem pass or 1,200 recorded active seconds.

Week-completion badges are awarded server-side after Days 6, 11, 16, 21, 26, and 29. The halfway badge is earned on Day 15. The Course Finisher badge requires a passing exam result and the database exam-unlock check; historical Day 7/14/29 milestone definitions are retained but inactive.

`use_streak_freeze` is service-role-only, locks the learner's streak row, and allows one freeze in a UTC week when the previous activity was yesterday. `touch_user_streak` applies the stored freeze only to a one-day gap. The client never submits streak counts or freeze dates.

Wrong quiz answers are inserted into `revision_cards` by the API. Review quality is accepted as `again` or `got_it`, but the server computes each next interval and caps it at 30 days. Hint spending is recorded per learner/problem/tier; the database atomically checks the XP balance and debits a fixed 5 XP. Hint columns are not selectable by browser roles; hints are returned only through the authenticated, unlock-checked API.

Mini projects are optional enrichment. Their records and server-graded submissions do not enter `day_completion_percent`, so the sequential 100% unlock rule is unchanged.

## Migration history

| Migration | Change |
|---|---|
| `202611110001_initial_platform.sql` | Core course, learner, quiz, coding, exam, result, certificate, trigger, function, grant, and RLS definitions. |
| `202611110002_curriculum_question_metadata.sql` | Adds MCQ difficulty and explanation fields. |
| `202611110003_learning_time_tracking.sql` | Adds learning sessions and heartbeat recording. |
| `202611110004_practice_submissions.sql` | Adds playground practice submission history. |
| `202611110005_quiz_pass_mark.sql` | Enforces a fixed 70% pass mark for regular quizzes. |
| `202611110006_exam_result_details.sql` | Persists exam section/review/weak-area JSON and ties certificate issuance to finalization. |
| `202611110007_admin_roles_and_reset.sql` | Adds profile roles, reset audit log, and authorized progress reset function. |
| `202611120001_motivation_features.sql` | Adds server-owned XP/badges, goals, streak freezes, revision, mini projects, leaderboard privacy, hint credits, and admin analytics. |
| `202611130001_concepts_and_practice_bank.sql` | Adds concept content, practice problems/tests, learner concept progress, and day-aware RLS. Reuses the existing RLS-protected `practice_submissions` table without altering it. |
| `202611130002_coding_challenge_samples.sql` | Adds coding challenge difficulty and input/output formats, plus hidden-by-default visibility for test cases; marks the first three existing coding samples visible. |
| `202611140001_expand_course_to_30_days.sql` | Adds unpublished Day 15–29 records, expands day validation, derives SQL unlocks from course rows, and moves course milestone badges while preserving learning-time, XP, streak, and exam behavior. |
| `202611140002_restructure_30_day_curriculum.sql` | Adds versioned course activity and RLS, maps concepts to the new days, recalculates completion from v2 activities, and resets derived progress snapshots without deleting raw learner activity. |
| `202611140003_30_day_gamification.sql` | Adds week-completion badges, keeps the Day 15 halfway badge, awards Course Finisher only after a passing and unlocked final exam, and marks superseded course milestones inactive. |
| `202611150001_student_analytics_calendar.sql` | Adds private calendar notes with authenticated owner-only RLS for the student calendar. |
| `202611160001_learning_session_analytics.sql` | Adds `ended_at`, idle-session closure, ownership-checked session detail and aggregate RPCs, and a heartbeat RPC that rotates expired session IDs. |
| `202611170001_student_notes.sql` | Adds tagged personal notes, reminders, optional lesson/concept links, indexes, owner-only RLS, and authenticated read-only grants; note writes are mediated by validated Express routes. |
| `202611180001_complete_course_track.sql` | Adds separate Complete Course modules/topics, server-only quiz answer tables, owner-only topic progress and module attempts, and RLS. It does not modify 30-day progress, unlock, reward, streak, or exam tables/functions. |

For student analytics and private notes, apply `202611150001_student_analytics_calendar.sql`, `202611160001_learning_session_analytics.sql`, and `202611170001_student_notes.sql` as new migrations, in order, only if they are not already recorded as applied. If applying manually, paste each pending file's full contents into the Supabase SQL Editor; each ends with `notify pgrst, 'reload schema';`. The session detail RPC returns only the requested student's sessions; the aggregate RPC provides total time, active days in the requested time zone, and day totals without exposing other learners' data. Both close sessions idle for five minutes. Notes and analytics do not affect progress, XP, streaks, unlocking, or exam eligibility.

Apply the new `202611180001_complete_course_track.sql` migration only if it is not already applied. For manual application, paste the complete file into the Supabase SQL Editor; it ends with `notify pgrst, 'reload schema';`. The migration creates new tables only and contains no application-row delete statement.

Apply pending 30-day migrations in order: `202611140001_expand_course_to_30_days.sql` (only if not already applied), `202611140002_restructure_30_day_curriculum.sql`, then `202611140003_30_day_gamification.sql`. Do not edit or rerun applied migrations. For manual application, paste each pending file's full contents into the Supabase SQL Editor; each ends with `notify pgrst, 'reload schema';`. Reconcile migration history before returning to `supabase db push`.

The curriculum migration resets the derived `day_progress` snapshot so it is recalculated from version-2 activities; it does not delete raw activity rows. Seeds also upsert content without deleting learner history. If a disposable test account needs to be cleared, use the admin progress-reset endpoint documented in [the API guide](./api.md#admin-endpoints). **That reset permanently removes the selected account's learning, practice, exam, certificate, streak, and reward history and is audited; do not use it for an active learner.**

## Seeding

`supabase/seeds/curriculum_plan_30_days.json` defines the 29-day plan, and `supabase/seeds/concept_course_days.json` maps the shared Concept Library to it. Use `npm run seed:curriculum -- --batch=N --validate-only` for batches 1–6 (Days 1–5, 6–10, 11–15, 16–20, 21–25, and 26–29); the validator checks the complete plan plus the selected batch's theory sections, example links, activity counts, assessment sizes, challenge links, recap counts, and 100–140 minute estimates without connecting to Supabase. A full validation reports 29 days, 660 assessment questions, and 87 linked challenges.

Apply `202611140002_restructure_30_day_curriculum.sql` after the earlier migrations. It is forward-only and ends with `notify pgrst, 'reload schema';`. To use the SQL Editor, paste the complete contents of that file. The migration resets derived `day_progress` only; raw activity history is preserved, and learning-time tracking remains informational. The separate Complete Course / Modules track is not modified.

After applying the curriculum migration, apply `202611140003_30_day_gamification.sql` in the SQL Editor by pasting its complete contents. It is repeat-safe, preserves historical badge unlock rows, and ends with `notify pgrst, 'reload schema';`.

The Concept Library contains 47 concepts, 188 quick-quiz questions, and 235 practice problems (one Easy, two Medium, and two Hard per concept). Beyond concepts use `track: "beyond"` and no course-day mapping, so they do not participate in course unlocking.

Run `npm run seed:concepts -- --validate-only` to execute all runnable examples and reference solutions against all six tests without connecting to Supabase. For batch-by-batch checks, use `npm run seed:concepts -- --validate-only --course-batch=N`; it executes examples and reference tests for concepts linked to that day batch. Run `npm run seed:concepts` to validate and idempotently upsert the content. Reference solutions and non-visible tests remain server-side.

Seed in this order after applying migrations: seed concepts, then validate and seed each curriculum batch with `--batch=N`, then validate and run `npm run seed:exam-bank`. The exam bank data lives in `supabase/seeds/exam_bank_30_days.json`; it is safely upserted by deterministic IDs and provides at least three times the drawn count per section (92 MCQ, 32 variables, 32 collections, 16 logic, and six coding questions). Six coding prompts each have six hidden test cases. The final exam remains 47 questions, 100 marks, 90 minutes, with a 40-point pass threshold. Correct answers and hidden tests remain private during the exam.

Each learning day has three linked challenges, a 10-question quiz, five recap questions except on Day 1, and an assignment. Regular days have five-question completion tests; checkpoint tests contain 25 questions on Days 11 and 20 and 50 on Day 29. Time estimates are informational and never gate completion. Concept practice remains separate from course completion and the final exam.

The Complete Course module catalog is in `supabase/seeds/complete_course_modules.json`. The validated M7 batch is `supabase/seeds/complete_course_m7.json`. Run `npm run seed:complete-course -- --module=M7 --validate-only` to execute all runnable examples and verify section/question counts and Run locally guidance without connecting to Supabase. After applying the new migration and ensuring concepts are seeded, run `npm run seed:complete-course -- --module=M7` to idempotently upsert the batch. M7 currently contains 6 topics, 15 examples, 30 practice questions, 24 topic quiz questions, and 12 module-test questions. Other modules are listed as Coming next; they are not yet published.

The content seeds are not general destructive resets and do not delete learner activity. Mini project content for Days 5, 9, and 14 is inserted by the motivation migration. Hint text is optional and must be authored through the admin coding-problem editor. The E2E test creates temporary exam fixtures only in its explicitly configured disposable project.
