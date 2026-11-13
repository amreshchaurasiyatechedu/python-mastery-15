# API Reference

The Express API is mounted at `/api`, except `GET /health`. Protected routes require:

```http
Authorization: Bearer <supabase-access-token>
Content-Type: application/json
```

Validation errors generally return `400`; errors use `{ "error": "message" }`. Authentication is provided by Supabase's browser SDK; there are no custom Express auth endpoints.

## Authentication

| Supabase SDK call | Input | Behavior |
|---|---|---|
| `signUp` | `{ email, password }` | Creates an account. If confirmation is enabled, the UI instructs the learner to confirm their email. |
| `signInWithPassword` | `{ email, password }` | Returns the session whose access token is sent to protected API routes. |
| `signOut` | Current session | Clears the browser session. |
| `resetPasswordForEmail` | `{ email, redirectTo: window.location.origin }` | Sends a recovery email when eligible; UI confirmation does not disclose account existence. |
| `updateUser` | `{ password }` in a recovery session | Sets a new password. |

## Learner and roadmap

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `GET` | `/health` | No | None | `{ status: "ok" }`. |
| `GET` | `/api/roadmap` | Yes | None | Published learning days with `dayNumber`, `title`, `summary`, `unlocked`, `completionPercent`, `week`, `isCheckpoint`, and `estimatedMinutes`. `examAvailable: true` appears only after all 29 days are complete. |
| `GET` | `/api/dashboard` | Yes | None | Server-derived current day, progress, streak, unique passed problems, quiz average/attempts, learning time, exam status/score, and certificate ID. |
| `GET` | `/api/day/:dayNumber` | Yes | Integer 1–30 | Learning-day goal, time plan, theory sections, examples, three coding challenges with visible tests, assignment, and caller activity progress. Day 30 is not a lesson; use the exam endpoints. `400` invalid number; `403` locked day; `404` unpublished day or non-lesson day. |
| `POST` | `/api/learning-time/heartbeat` | Yes | `{ sessionId: UUID, dayNumber?: 1..29 \| null }` | `{ activeSeconds }`. The server caps each recorded interval at 90 seconds. Time is informational and does not affect completion or unlocks. |
| `GET` | `/api/analytics/progress?from=YYYY-MM-DD&to=YYYY-MM-DD&timeZone=Area/City` | Yes | Optional valid date range (at most 90 days) and IANA time zone | Returns server-derived `summary`, `activityBreakdown`, `dayProgress`, `cumulativeProgress`, `quizScores`, `weakestTopics`, and personal study-session timeline, daily minutes, and weekday/hour heatmap. Invalid ranges or time zones return `400`. Session times are formatted by the client in the requested time zone. |
| `GET` | `/api/calendar/notes?from=YYYY-MM-DD&to=YYYY-MM-DD` | Yes | Optional valid date range, at most 93 days | `{ notes: [{ note_date, note, updated_at }] }`. Only the caller's notes are returned. |
| `PUT` | `/api/calendar/notes/:date` | Yes | Valid `YYYY-MM-DD` path and `{ note: string }` (1–2,000 trimmed characters) | `{ note: { note_date, note, updated_at } }`; creates or updates the caller's private note. |
| `DELETE` | `/api/calendar/notes/:date` | Yes | Valid `YYYY-MM-DD` path | `{ deleted: true }`; deletes only the caller's note for that date. |

Calendar notes and analytics are personal study aids. They do not update completion, XP, badges, streaks, unlocks, or exam eligibility. The `student_calendar_notes` table has owner-only RLS; API operations also filter by the authenticated user ID. Analytics session rows are returned by `get_student_learning_sessions`, which verifies the requested owner and accepts service-role execution only through the API. Learning time remains informational.

### Tagged private notes calendar

The newer Calendar page uses `student_notes`, separate from the legacy one-body-per-date `student_calendar_notes` feature above. The Express API sanitizes text and filters each operation by the authenticated user ID; browser-role direct writes are not granted. Notes remain personal study aids and never affect progress, XP, streaks, unlocks, or exam eligibility.

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `GET` | `/api/student-notes?month=YYYY-MM` | Yes | Calendar month | `{ notes: StudentNote[] }`; includes notes dated in the month and reminders scheduled in it. |
| `GET` | `/api/student-notes/search?q=text` | Yes | 2–100 characters | `{ notes: StudentNote[] }`; searches only the caller's note titles and bodies. |
| `GET` | `/api/student-notes/upcoming` | Yes | None | `{ notes: StudentNote[] }`; pinned notes and upcoming reminders for the Dashboard. |
| `GET` | `/api/student-notes/highlights` | Yes | None | `{ notes: StudentNote[] }`; pinned or Important notes for Calendar quick access. |
| `POST` | `/api/student-notes` | Yes | `{ noteDate, title, body, tag, pinned, reminderDate?, linkedDay?, linkedConceptSlug? }` | `201 { note }`; title is limited to 120 characters, body to 6,000, and one optional lesson/concept link is allowed. |
| `PUT` | `/api/student-notes/:id` | Yes | Same as create; UUID path | `{ note }`; updates only an owned note. A foreign or missing note returns `404`. |
| `DELETE` | `/api/student-notes/:id` | Yes | UUID path | `{ deleted: true }`; deletes only an owned note. A foreign or missing note returns `404`. |

## Progress

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `POST` | `/api/progress/section` | Yes | `{ sectionId: UUID }` | `{ completionPercent }`; the server derives completion. `403` if the section's day is locked; `404` if missing/unpublished. |
| `POST` | `/api/progress/example` | Yes | `{ exampleId: UUID }` | Marks a linked example reviewed and returns server-calculated `{ completionPercent }`. |
| `POST` | `/api/progress/course-challenge` | Yes | `{ challengeId: UUID, code: string }` | Grades the source against three server-held hidden tests and returns `{ passed, completionPercent }`. `403` locked; `502` grader unavailable. |
| `POST` | `/api/progress/assignment` | Yes | `{ assignmentId: UUID, response: string }` | Saves a non-empty assignment response and returns server-calculated `{ completionPercent }`. |

Progress request schemas are strict: clients cannot include `completionPercent` or any other unrecognized field to set or influence the server's calculation.

## Rewards, streaks, and revision

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `GET` | `/api/gamification` | Yes | None | `{ totalXp, level, streak, dailyGoal, calendar, badges, leaderboardOptOut }`; `500` on database failure. Calendar includes the last 35 days. |
| `GET` | `/api/leaderboard` | Yes | None | `{ entries: [{ rank, username, level, weekly_xp }] }`; up to 50 generated-handle entries. `500` on database failure. |
| `POST` | `/api/settings/leaderboard` | Yes | `{ optOut: boolean }` | `{ leaderboardOptOut }`; strict schema rejects extra reward values. `400` invalid body; `500` update failure. |
| `POST` | `/api/streak/freeze` | Yes | `{}` | `{ freezeDate }`; uses one server-validated freeze per UTC week if eligible. `400` invalid body; `409` unavailable/already used. |
| `GET` | `/api/revision` | Yes | None | `{ cards: [{ questionId, dayNumber, prompt, options, answer, explanation, dueAt, intervalDays, repetitions }] }`; due cards only. |
| `POST` | `/api/revision/:questionId/review` | Yes | `{ result: "again" \| "got_it" }` | `{ questionId, dueAt, intervalDays }`; server computes intervals, capped at 30 days. `400` invalid input; `404` no owned card. |

XP is not accepted from any request. Database triggers award deduplicated XP for persisted section completion, first quiz pass, first coding-problem pass, day completion, exam pass, and badge unlock. Hints cost a fixed server-side 5 XP per problem/tier.

## Quiz

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `GET` | `/api/day/:dayNumber/assessments` | Yes | Day number 1–29 | `{ assessments: [...] }` containing published warm-up, quiz, and day-test questions, choices, difficulty, and pass mark; no correct answers. Day 1 has no warm-up. Regular quizzes use a 70% pass mark; checkpoint day tests are larger mixed assessments. `400` invalid number; `403` locked. |
| `POST` | `/api/progress/quiz/answer` | Yes | `{ quizId: UUID, questionId: UUID, answer: string }` | `{ questionId, correct, correctAnswer, explanation }` immediate answer feedback. `400` answer not among options; `403` locked. |
| `POST` | `/api/progress/quiz` | Yes | `{ quizId: UUID, answers: { [questionId]: string } }` | `{ scorePercent, passed, passPercent, completionPercent, review }`; score and pass are computed and stored by the server. Regular quizzes use 70%. `400` incomplete/foreign answers; `403` locked. |

## Coding and playground

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `POST` | `/api/progress/coding` | Yes | `{ codingProblemId: UUID, code: string }` | `{ passed, completionPercent }`; hidden tests run via Judge0. `403` locked; `502` grader unavailable. |
| `POST` | `/api/practice/submissions` | Yes | `{ challengeKey, code, executionStatus, testResults }` | `201 { id, passedTests, totalTests, executionStatus, submittedAt }`. Challenge key must be one of `greeting`, `two-number-sum`, `factorial`; exactly three results are expected. Practice results do not unlock course days. |
| `GET` | `/api/concepts` | Yes | None | `{ concepts }` contains published concept summaries and unlock state. |
| `GET` | `/api/concepts/:slug` | Yes | Lowercase concept slug | `{ concept }` includes explanation, analogy, syntax, examples, quiz questions, and related practice problems with visible tests only. `403` if the concept's course day is locked; `404` if unpublished or unknown. |
| `GET` | `/api/search?q=text` | Yes | `q` is 2–100 trimmed characters | `{ results }` searches published days, unlocked lesson sections, published concepts, Complete Course topics, and examples. Results include type/title/description and navigation metadata; locked days and concepts are labeled locked. |
| `GET` | `/api/practice/problems?page=N&pageSize=N&day=N&concept=slug&difficulty=Easy&status=solved&track=core&search=text` | Yes | Optional filters; page size 1–50 | `{ items, page, pageSize, total, solvedCount, conceptProgress }`; only published problems for unlocked days are listed. |
| `GET` | `/api/practice/problems/:id` | Yes | UUID or slug | `{ problem }` with prompt, input/output format, constraints, starter code, hints, and visible tests only. Reference solutions and extra test cases are never selected. `403` locked; `404` unknown. |
| `POST` | `/api/practice/submissions` | Yes | Concept problem: `{ problemId: UUID, code }`. Legacy playground requests keep their existing `{ challengeKey, code, executionStatus, testResults }` shape. | For concept problems, `201 { submissionId, submittedAt, passedTests, totalTests, passed, testResults }`. The API independently reruns the code against visible tests in Judge0 and stores history; this does not change course completion. `403` locked; `502` sandbox unavailable. |
| `POST` | `/api/coding/:problemId/hint` | Yes | `{ level: 1 \| 2 \| 3 }` | `{ level, hint, xpCost }`; fixed 5 XP charged once per problem/tier. `400` invalid body; `403` locked day; `404` missing problem/hint; `409` insufficient XP. |
| `GET` | `/api/day/:dayNumber/mini-project` | Yes | Day 5, 9, or 14 | `{ id, dayNumber, title, instructions, starterCode, testCases, passed }`; `403` locked; `404` no project for day. |
| `POST` | `/api/mini-projects/:projectId/submissions` | Yes | `{ code: string }` | `201 { id, passed, submittedAt }`; executed through Judge0. `400` invalid code; `403` locked; `404` missing project; `502` grader unavailable. Mini projects do not change course completion. |

## Complete Course

The Complete Course is a separate, authenticated track. Its progress never participates in day completion, sequential unlocking, XP, badges, streaks, certificates, or final-exam eligibility. Topic and module answer keys are read by the Express service only and are omitted from learner responses.

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `GET` | `/api/complete-course/modules` | Yes | None | `{ modules }` includes availability, topic progress, module-test pass status, and progress percentage for each module. Unpublished modules are presented as coming next. |
| `GET` | `/api/complete-course/modules/:slug` | Yes | Module slug | `{ module }` contains published topics and answer-free test questions; `404` when a module is not published. |
| `GET` | `/api/complete-course/topics/:slug` | Yes | Topic slug | `{ topic }` contains lesson content, examples, practice questions, and answer-free quiz choices, plus the caller's progress. |
| `POST` | `/api/complete-course/topics/:slug/quiz` | Yes | `{ answers: [{ questionId: UUID, answerIndex: 0..3 }] }` | `{ score, passed, topicCompleted, feedback }`; the server validates exact question ownership and computes the 70% pass result before writing the authenticated learner's progress. |
| `POST` | `/api/complete-course/modules/:slug/test` | Yes | `{ answers: [{ questionId: UUID, answerIndex: 0..3 }] }` | `{ score, passed, feedback }`; requires at least ten questions and stores the server-graded module attempt. |

Complete Course seed commands:

```powershell
npm run seed:complete-course -- --module=M7 --validate-only
npm run seed:complete-course -- --module=M7
```

The first command validates the local batch without Supabase credentials; the second safely upserts module metadata, M7 topics, and server-held question answers.

## Exam

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `GET` | `/api/exams/final/eligibility` | Yes | None | `{ eligible, completedDays, totalDays, remainingProgressPercent, remainingDays }`; no exam questions. |
| `POST` | `/api/exams/final/start` | Yes | None | `201` with attempt ID, expiry, randomized prompts/options, saved answers, and no correct answers. `403` incomplete course; `409` attempt already used; `503` incomplete published question bank. |
| `GET` | `/api/exams/final/current` | Yes | None | `{ attempt: null }` or caller's attempt. Checks timed-out attempts and resumes server-side grading when necessary. |
| `PUT` | `/api/exams/final/:attemptId/answers` | Yes | `{ questionId: UUID, answer: string }` | `{ saved: true }`. `400` question not assigned; `404` unknown attempt; `409` attempt submitted/expired. |
| `POST` | `/api/exams/final/:attemptId/submit` | Yes | None | `{ attempt }` containing the server-computed score, pass status, section marks, review, coding test totals, weak areas, and certificate ID on pass. `404` unknown attempt; `409` not ready. |

## Certificates

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `GET` | `/api/verify/:certificateId` | No | 24-character hexadecimal ID | `{ verified: false }` or `{ verified, certificateId, studentName, score, issuedAt }`; invalid/missing certificates return `{ verified: false }`. |
| `GET` | `/api/certificates/:certificateId/pdf` | Owner or admin | 24-character hexadecimal ID | PDF attachment. `403` caller is neither owner nor admin; `404` certificate is not a passed result. |

The public frontend route is `/verify/:certificateId`.

## Admin content request shapes

Admin paths require a valid session and `profiles.role = 'admin'`. IDs must be UUIDs.

| Resource | Required fields and constraints |
|---|---|
| Lesson | `{ day_number, title, summary, position, published }` |
| Lesson section | `{ lesson_id, day_number, title, body, position, published }` |
| Quiz | `{ day_number, quiz_type, title, pass_percent, position, published }`; `quiz_type` is `quiz` or `day_test`; `quiz` uses 70%. |
| Course question | `{ quiz_id, position, prompt, options, correct_answer, points, difficulty, explanation, published }`; four options and answer must match one. |
| Exam question | `{ category, prompt, options, correct_answer, published }`; objective questions need four options and matching answer; coding questions require null options and answer. |
| Coding problem | `{ day_number, title, prompt, starter_code, position, published }`; day is 1–29. |
| Test case | `{ coding_problem_id, exam_question_id, stdin, expected_stdout, position }`; exactly one parent ID is non-null. |
| Concept | `{ slug, title, difficulty, track, day_number, summary, explanation, analogy, syntax_code, syntax_notes, common_mistakes, published, position }`; core concepts need a day, beyond concepts use a null day. |
| Concept example | `{ concept_id, title, code, stdin, expected_output, runnable, run_local_note, position }`. |
| Concept quiz question | `{ concept_id, prompt, options, correct_index, explanation, position }`; exactly four options. |
| Practice problem | Includes problem statement/format/constraints, concept and track/day, three hints, `reference_solution`, publication, and position. The solution may be supplied in admin JSON writes but is write-only: no admin or learner response returns it. |
| Practice test case | `{ problem_id, stdin, expected_stdout, is_visible, position }`; learner routes return only rows marked visible. |

## Admin endpoints

Every listed route is under `/api/admin` and requires admin authorization.

| Method | Path | Request | Response and errors |
|---|---|---|---|
| `GET` | `/api/admin/session` | None | `{ isAdmin: true }` for administrators or `{ isAdmin: false }` for authenticated non-admins. Other admin routes remain protected and return `403` to non-admins. |
| `GET` | `/api/admin/analytics` | None | Active learners (7 days), day-completion drop-off, average quiz score, commonly missed questions, and exam pass rate. |
| `GET` | `/api/admin/content` | None | Days and all managed learning/exam content. |
| `GET` | `/api/admin/students?page=N` | Optional page 1–1000 | Page of up to 100 account summaries. |
| `GET` | `/api/admin/students/:userId/progress` | User UUID | Profile, all day progress, streak, learning time, quiz/coding history, exam attempt; `404` missing student. |
| `POST` | `/api/admin/students/:userId/reset` | Empty JSON object | Destructive progress/history/certificate reset and audit record; cannot target self or admin. `400`, `403`, or `404` on invalid/unauthorized/missing target. |
| `GET` | `/api/admin/exam-results?page=N` | Optional page 1–1000 | Page of up to 100 exam results. |
| `POST` | `/api/admin/lessons` | Lesson body | `201 { item }`. |
| `PUT` / `DELETE` | `/api/admin/lessons/:id` | Lesson body for `PUT`; no body for `DELETE` | Updated/deleted resource. |
| `POST` | `/api/admin/lesson-sections` | Lesson-section body | `201 { item }`. |
| `PUT` / `DELETE` | `/api/admin/lesson-sections/:id` | Section body for `PUT`; no body for `DELETE` | Updated/deleted resource. |
| `POST` | `/api/admin/quizzes` | Quiz body | `201 { item }`. |
| `PUT` / `DELETE` | `/api/admin/quizzes/:id` | Quiz body for `PUT`; no body for `DELETE` | Updated/deleted resource. |
| `POST` | `/api/admin/questions` | Course-question body | `201 { item }`. |
| `PUT` / `DELETE` | `/api/admin/questions/:id` | Question body for `PUT`; no body for `DELETE` | Updated/deleted resource. |
| `POST` | `/api/admin/exam-questions` | Exam-question body | `201 { item }`. |
| `PUT` / `DELETE` | `/api/admin/exam-questions/:id` | Exam-question body for `PUT`; no body for `DELETE` | Updated/deleted resource. |
| `POST` | `/api/admin/coding-problems` | Coding-problem body | `201 { item }`. |
| `PUT` / `DELETE` | `/api/admin/coding-problems/:id` | Problem body for `PUT`; no body for `DELETE` | Updated/deleted resource. |
| `POST` | `/api/admin/test-cases` | Test-case body | `201 { item }`. |
| `PUT` / `DELETE` | `/api/admin/test-cases/:id` | Test-case body for `PUT`; no body for `DELETE` | Updated/deleted resource. |
| `POST` | `/api/admin/concepts`, `/api/admin/concept-examples`, `/api/admin/concept-quiz-questions`, `/api/admin/practice-problems`, `/api/admin/practice-test-cases` | Matching content body | `201 { item }`. |
| `PUT` / `DELETE` | The same resource paths with `/:id` | Matching body for `PUT`; no body for `DELETE` | Updated/deleted resource. Practice reference solutions can be submitted as write-only fields but are omitted from all browser responses. |

Create/update/delete validation and database constraint errors return a client error; unexpected API failures return `500`.

## Error behavior

| Status | Typical cause |
|---:|---|
| `400` | Invalid JSON, body, UUID, answer, or content schema |
| `401` | Missing, invalid, or expired Supabase bearer token |
| `403` | Locked day, ineligible exam start, or non-admin access |
| `404` | Unknown/unpublished resource or unknown attempt |
| `409` | Duplicate attempt or answer write after submission/expiry |
| `413` | Request JSON exceeds the 64 KB Express body limit |
| `502` | Judge0-compatible grader is unavailable or rejects a submission |
| `503` | Assessment/exam bank lacks required published content |
| `500` | Unexpected server or database failure |
