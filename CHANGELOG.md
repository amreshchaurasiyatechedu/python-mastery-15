# Changelog

All notable changes to this project are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versioning follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Added a separate, server-graded Complete Course track foundation: module/topic navigation and search, isolated module progress, RLS-protected progress, answer-free quiz responses, and a validated M7 content batch (6 topics, 15 documented examples, 30 practice questions, 24 topic questions, 12 module-test questions).
- Added the forward-only `202611180001_complete_course_track.sql` migration and idempotent `seed:complete-course` command; the new track does not affect the 30-day course or its rewards/exam.
- Expanded the sequential-unlock tests through Day 29 and updated the opt-in E2E fixture to create version-2 activity evidence, reject client-supplied completion values, and retain exam/certificate checks.
- Updated the API and database guides with curriculum-v2 activity routes, shared day constants, informational time plans, migration order, and safe test-account reset guidance.
- Reworked the course into the exact 29-day learning plan and Day 30 final exam; shared `LEARNING_DAYS` / `EXAM_DAY` constants remain the TypeScript source of truth.
- Added versioned course activity tables and RLS in a new forward-only migration. It resets derived completion snapshots while retaining raw activity history and leaving the separate Complete Course / Modules track untouched.
- Added server-tracked example review, three-hidden-test challenge submissions, assignment submissions, warm-up recaps, and per-activity completion calculation for the new course.
- Added the 29-day curriculum seed plan with 3 challenges per day, 10-question quizzes, five-question recaps, regular completion tests, larger checkpoint tests, and validated 100–140 minute time plans.
- Added six independently validated/upserted curriculum seed batches and a separate idempotent Day 30 exam-bank seed with a minimum 3× question pool per section and 36 hidden coding tests.
- Rebuilt the Day workspace around the versioned payload with the complete activity checklist, recap, theory sections, runnable/local examples, challenges, assessment, mini assignment, and estimated-time timeline.
- Day pages show a learning goal, estimated time, build outcome, server-progress encouragement, and a Theory → Practice → Quiz → Day test mini-map.
- A persistent dark/light theme toggle with contrast-focused color overrides and responsive signed-in navigation.
- Focused tests for quiz question progression, server-returned feedback/results, and badge SVG icon mapping.
- Authenticated Concepts workspace with search, day/difficulty/concept/status filters, paginated problem listing, Monaco examples, quiz feedback, and Pyodide execution in a worker.
- Concept/practice API and database migration with RLS; learner responses omit reference solutions and non-visible test cases.
- Server-side Judge0 regrading for concept-practice history, separate from course completion.
- Admin CRUD for concepts, examples, concept quizzes, practice problems, and practice tests.
- Validated six concept batches with 47 concepts, 188 quick-quiz questions, and 235 practice problems; every concept has one Easy, two Medium, and two Hard problems, and every runnable example/reference solution passes.
- Reused the validated 47-concept, 235-problem Concept Library across the new course-day map; Beyond concepts remain outside course completion and unlocking.
- Beyond concepts and problems are explicitly stored outside the sequential core-day track; local-only examples display instructions instead of a browser Run button.
- Grouped the 29 learning days into collapsible, progress-ring roadmap weeks with checkpoint and estimated-time markers.
- Added the Dashboard’s server-confirmed “Today’s plan” schedule and activity checklist; the daily-goal copy no longer presents elapsed time as a requirement.
- Added a forward-only migration for weekly completion badges, a Day 15 halfway badge, and a Course Finisher badge awarded only after exam pass and eligibility checks.
- Expanded student-only analytics with activity and day-completion summaries, 7/30/90-day study charts, cumulative progress, quiz trends, per-day status, weak-topic review, private session history, and a local-time study heatmap.
- Added a forward-only learning-session analytics migration with session end timestamps, five-minute inactivity closure, expired-session rotation, and an ownership-checked analytics RPC. All study time remains informational.
- Added focused server tests for timezone-aware session grouping, session timeline activity, and date-window filtering, plus client normalization and loading-state coverage.
- Reworked Day pages for a wider three-column learning layout, a fixed keyboard-accessible To-do drawer, clearer lesson text colors, and subtle reduced-motion-aware depth styling.
- Added the dedicated private Calendar with month/week views, study and reminder markers, searchable tagged notes, pins, optional lesson/concept links, and a Dashboard pinned/upcoming-notes widget.
- Added `student_notes` with owner-only RLS, validated server-mediated CRUD/search/upcoming routes, and a forward-only migration named `202611170001_student_notes.sql`.
- Added lazy-loaded original 3D accents for the public/auth hero, Dashboard progress, and achievement celebrations, with WebGL/reduced-motion/small-screen/low-power fallbacks and capped rendering.
- Added focused note validation and date-bound tests plus an opt-in two-student integration test for note and study-session isolation.


## [1.0.0] - 2026-11-12

### Added

- React, Vite, TypeScript, and Tailwind client with Supabase Auth flows, dashboard, roadmap, daily learning, playground, quizzes, exam experience, certificates, and admin workspace.
- Express API with token validation, sequential unlock checks, server-calculated day progress, assessment grading, Judge0 integration, exam lifecycle, and certificate endpoints.
- Supabase schema migrations with Row Level Security, progress/exam functions, audit logging, and learner data tables.
- Server-owned XP and five levels, 14 badges, daily goals, streak freezes, an anonymous opt-out leaderboard, hint credits, quiz revision cards, and optional mini projects on Days 5, 9, and 14.
- Learner gamification UI, English/Hinglish traceback explanations, a bounded educational code visualizer, and admin learning analytics.
- Motivation feature API routes and focused tests for reward-input rejection, streak transitions, error explanations, and code visualization.
- Seed curriculum for Days 1–29, including lessons, quizzes, completion tests, coding challenges, and their test cases.
- API/domain unit tests, client API-helper tests, and an opt-in live Supabase/Judge0 acceptance suite.
- ESLint configuration and GitHub Actions CI for lint, typecheck, build, and tests.
- Project, architecture, API, database, contribution, conduct, security, and setup documentation.

### Notes

- No hosted demo, screenshot assets, deployment manifests, or public exam-bank seed are included.
- Day 14 mock exam, onboarding tour/quiz, percentile and personalized exam study plan, shareable progress image, certificate QR, reminder email, and PWA/offline reading remain planned.
- The new motivation migration has not been applied to a live Supabase project; live database/Judge0 behavior remains environment-dependent.
- The live Supabase/Judge0 E2E suite requires a separately configured disposable environment and has not been run as part of local verification.
- Curriculum v2 has been validated offline but its migration and seed have not been applied to a live Supabase project in this workspace.
- Replace the copyright placeholders in `LICENSE` before redistribution.
