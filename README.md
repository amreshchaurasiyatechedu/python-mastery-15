# Python Mastery — 15 Days to Python Pro

**Learn Python one day at a time. Practice with code. Earn access to a server-graded final exam.**

[![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06b6d4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-20.19%2B%20%7C%2022.12%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20Auth-3ecf8e?logo=supabase&logoColor=white)](https://supabase.com/)
[![License](https://img.shields.io/badge/license-not--specified-lightgrey.svg)](#license)

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
  - [Learning](#learning)
  - [Practice](#practice)
  - [Exam](#exam)
  - [Admin](#admin)
  - [Security](#security)
- [15-Day Curriculum](#15-day-curriculum)
- [How the Unlock System Works](#how-the-unlock-system-works)
- [Final Exam Details](#final-exam-details)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Getting Started on Windows](#getting-started-on-windows)
- [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [API Reference](#api-reference)
- [Testing](#testing)
- [Security Notes](#security-notes)
- [Screenshots](#screenshots)
- [Deployment](#deployment)
- [Roadmap and Future Improvements](#roadmap-and-future-improvements)
- [Contributing](#contributing)
- [License](#license)
- [Author](#author)

## Overview

Python Mastery is a web learning and examination platform for people who are new to Python or want a structured refresher. It organizes lessons, practice, quizzes, and a final examination into a 15-day path. Learners work through Days 1–14 in order; a day becomes complete only when its required published activities are passed. Completing all 14 days makes the final exam available.

The project is a working full-stack application, not a hosted course service. You provide the Supabase project, publish course content, configure a Judge0-compatible Python grader, and deploy the web app and API.

## Key Features

### Learning

- Responsive learning dashboard with course progress, streak, passed coding challenges, quiz average, learning time, and exam status.
- Roadmap showing server-reported completion and locked/unlocked course days.
- Day pages with objectives, theory sections, examples, practice prompts, coding challenges, a quiz, and a completion test.
- Section reads, quiz passes, coding passes, and day completion are recorded in the database and reflected in server-calculated progress.

### Practice

- Monaco-based Python editor with three built-in practice challenges, instructions, visible test cases, starter/sample code, output, and errors.
- Pyodide runs in a browser Web Worker. The worker is terminated after five seconds of user-code execution.
- Practice history is recorded through the API. These client-run practice results do **not** count toward course-day completion.
- Day coding challenges and exam coding questions are graded by the configured Judge0-compatible service, not by the API process.

### Exam

- Final-exam eligibility is based on 100% completion for every course day.
- Starting an exam creates one account-level attempt with a 90-minute server-side expiry and a randomized question set.
- Answers are saved through the API, with client autosave on changes and a 30-second backup interval.
- Expired attempts are submitted by the server's periodic expiry worker.
- Server grading returns a total, section marks, per-question review, hidden-test results, and weak areas.
- A PDF certificate is issued only when the final score is at least 40/100. The certificate holder can download it; anyone can check its public verification page.

### Admin

- Database-backed `profiles.role` checks protect the admin API.
- Admins can create, edit, and delete lessons, lesson sections, quizzes, course questions, exam questions, coding problems, and test cases.
- Admin views provide paginated account summaries, detailed learner progress, exam results, and an audited progress reset.
- The first administrator must be promoted manually using trusted SQL. There is no self-service role assignment or user-role editing screen.

### Security

- Supabase Auth issues learner sessions; the Express API validates bearer tokens.
- PostgreSQL Row Level Security restricts browser-role access, and course reads are additionally checked by the API.
- Day completion and exam eligibility are calculated by SQL functions; clients cannot submit completion percentages, scores, or pass flags to earn course progress.
- Exam answers and hidden test cases are not included in the exam payload. Correct exam answers are used only during server-side grading.
- The Supabase service-role key is for the server and seed script only. It must never be exposed in a `VITE_` variable or browser bundle.

## 15-Day Curriculum

The seed file contains Days 1–14. The fifteenth day is the final examination rather than a lesson.

| Day | Topic | Key concepts |
|---:|---|---|
| 1 | Python Foundations | Interpreter, scripts, `print()`, comments, variables, names, strings, integers, floats, booleans |
| 2 | Input, Conversion, and Expressions | `input()`, type conversion, arithmetic, comparisons, logical operators, f-strings, rounding |
| 3 | Decisions and Boolean Logic | `if`/`elif`/`else`, truthiness, compound conditions, assignment versus equality |
| 4 | Loops and Repetition | `for`, `while`, `range()`, accumulation, `break`, `continue` |
| 5 | Strings and Text Processing | Indexing, slicing, string methods, immutability, normalization, `join()` |
| 6 | Lists and Mutable Sequences | List operations, mutation, sorting, aliasing, copying |
| 7 | Tuples, Sets, and Dictionaries | Choosing collections, keys, set operations, counting and grouping |
| 8 | Functions and Reusable Logic | Parameters, return values, defaults, function design, mutable-default pitfalls |
| 9 | Errors, Exceptions, and Modules | Error categories, specific exceptions, `else`/`finally`, imports |
| 10 | Files and Data Formats | `pathlib`, context managers, encoding, CSV, JSON |
| 11 | Comprehensions and Iteration Tools | List/set/dictionary comprehensions, `enumerate`, `zip`, `any`, `all`, generators |
| 12 | Object-Oriented Programming | Classes, instances, `__init__`, `self`, methods, composition |
| 13 | Searching, Sorting, and Complexity | Linear/binary search, sorting, deterministic output, practical time complexity |
| 14 | Integration, Testing, and Capstone | Problem decomposition, boundary/invalid-case tests, refactoring |
| 15 | Final Examination | Randomized 100-mark capstone exam; available after Days 1–14 are complete |

Each seeded course day currently contains three theory sections, five practice prompts within the theory content, a 10-question quiz, a five-question day test, and two coding challenges with at least three test cases each.

## How the Unlock System Works

Day 1 is open by default. Day N+1 unlocks only when Day N reaches exactly 100% completion. The API returns `403 Forbidden` when an authenticated learner requests a locked day directly; database RLS policies also apply the unlock rule to browser-role course reads.

The SQL function `day_completion_percent(user_id, day_number)` calculates progress from the learner's **published** activity:

- Each published theory section counts as one activity and is complete when marked read.
- Each published coding problem counts as one activity and is complete after a passing server-graded submission.
- Each published quiz or day test counts as one activity and is complete after a passing server-recorded attempt.

These activities have equal weight in the percentage. The function rounds down to a whole-number percentage and reports 0% if a day lacks a published section, coding problem, regular quiz, or day test. Reading theory alone therefore cannot unlock the next day. Practice prompts and the standalone playground are instructional/practice features; they do not add completion credit.

The final exam remains unavailable until **all** Days 1–14 are 100%. The roadmap omits exam availability until eligibility is met, and the exam start endpoint independently checks eligibility.

## Final Exam Details

The exam has 47 randomized questions and a total of exactly 100 marks. Objective questions earn marks only for a correct answer; each coding question earns its 10 marks only when all its hidden test cases pass.

| Section | Questions | Marks per question | Section marks |
|---|---:|---:|---:|
| Multiple choice | 20 | 1 | 20 |
| Variables, conditions, and loops | 10 | 2 | 20 |
| Lists, strings, and functions | 10 | 2 | 20 |
| Searching, sorting, and logic | 5 | 4 | 20 |
| Coding questions | 2 | 10 | 20 |
| **Total** | **47** | — | **100** |

- **Time limit:** 90 minutes, determined by the server.
- **Pass mark:** 40/100.
- **Attempts:** one attempt per learner account, enforced by the database.
- **Coding:** hidden tests run through Judge0; Piston is not currently configured.
- **Certificate:** created by the database finalization function only after a passing score.

The final exam question bank is **not included** in the Days 1–14 curriculum seed file. An administrator must add and publish sufficient questions in all five sections, and add hidden tests for coding questions, before exam start succeeds.

## Tech Stack

| Area | Technology | Use |
|---|---|---|
| Frontend | React 19, TypeScript, Vite 7 | Single-page learning application |
| Styling and motion | Tailwind CSS 3, custom CSS, Framer Motion | Responsive theme and transitions |
| Code editor | Monaco Editor | Python editing in lessons and playground |
| Browser practice runtime | Pyodide 0.27.7 in a Web Worker | Runs visible-test practice in the learner's browser |
| Backend | Node.js, TypeScript, Express 5 | Authentication checks, progress, content, and exam APIs |
| Database and authentication | Supabase PostgreSQL, Supabase Auth, RLS | User accounts, course content, progress, and results |
| Server-side Python grading | Judge0-compatible API | Course coding challenges and exam hidden tests |
| PDF generation | PDFKit | Passed-exam certificate downloads |
| Validation | Zod | API request and admin-content validation |

## Architecture

```mermaid
flowchart LR
  Learner[Browser learner]
  Client[React + Vite client]
  Auth[Supabase Auth]
  API[Express API]
  DB[(Supabase PostgreSQL<br/>RLS + progress functions)]
  Worker[Pyodide Web Worker<br/>practice only]
  Judge[Judge0-compatible service<br/>server-graded code]
  Piston[Piston alternative<br/>Planned]

  Learner --> Client
  Client <--> Auth
  Client -->|Bearer token and API requests| API
  API -->|Validate user token| Auth
  API --> DB
  Client -->|Local visible-test practice| Worker
  API -->|Course/exam coding submissions| Judge
  Piston -. Not currently integrated .-> API
```

The API uses the Supabase service-role client for trusted database operations, so it performs its own authentication, role, day-unlock, and input checks. Browser access is separately constrained by RLS. The browser's Pyodide worker is only for practice; server-graded course and exam code is sent to Judge0.

## Project Structure

```text
python-mastery/
├── client/                 # React/Vite app, browser worker, and public client configuration
│   ├── src/                # Screens, editor, API helpers, styles, and practice challenges
│   └── .env.example        # Browser-visible Vite environment variable template
├── server/                 # Express API workspace and server-only configuration
│   ├── src/                # Routes, auth, progress, grading, certificates, and tests
│   ├── scripts/            # Supabase curriculum seed script
│   └── .env.example        # API secrets and optional integration-test settings
├── packages/
│   └── contracts/          # Shared TypeScript API contracts
├── supabase/
│   ├── migrations/         # PostgreSQL schema, RLS, functions, and incremental changes
│   ├── seeds/              # Days 1–14 curriculum JSON
│   └── config.toml         # Supabase CLI project configuration
├── docs/
│   └── screenshots/        # Screenshot capture checklist; images are not included yet
├── .env.example            # Legacy API/seed fallback template; prefer workspace-specific templates
├── package.json            # npm workspace and root scripts
└── README.md
```

## Getting Started on Windows

### Prerequisites

- Windows 10/11 and PowerShell.
- Node.js **20.19+ or 22.12+** and npm. Node 22 LTS is recommended.
- A Supabase project and the Supabase CLI (the remote-project commands below use `npx supabase`).
- A Judge0-compatible endpoint for server-graded coding. An API key is required only if your provider requires one.

### Clone and install

```powershell
$repositoryUrl = Read-Host "Enter the Git URL for your Python Mastery repository"
git clone $repositoryUrl python-mastery
Set-Location python-mastery
npm install
```

The root `npm install` installs the client, API, and shared contracts workspaces from the root lockfile.

### Create Supabase project and apply the schema

Create a Supabase project in the Supabase dashboard. Copy its project reference, project URL, anon/publishable key, and service-role key. Keep the service-role key private.

```powershell
npx supabase login
$projectRef = Read-Host "Enter your Supabase project reference"
npx supabase link --project-ref $projectRef
npx supabase db push
```

`db push` applies the ordered SQL migrations in `supabase/migrations/`, including the schema, RLS policies, progress functions, exam functions, and admin reset function.

In Supabase Auth settings, configure email/password sign-up as desired and add `http://localhost:5173` to the allowed redirect URLs for password-reset links.

### Configure environment files

```powershell
Copy-Item client\.env.example client\.env
Copy-Item server\.env.example server\.env
notepad client\.env
notepad server\.env
```

Set both Supabase URLs and public anon/publishable keys to the same project. Set `SUPABASE_SERVICE_ROLE_KEY` and Judge0 settings in `server\.env` only. Do not copy the service-role key into `client\.env`.

### Seed Days 1–14

The seed command reads `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from `server\.env` (or, for backwards compatibility, the root `.env`):

```powershell
npm run seed:curriculum
```

The script validates and publishes the 14-day course curriculum from `supabase/seeds/curriculum.json`. It does **not** seed the final-exam question bank. See [Final Exam Details](#final-exam-details) before expecting an eligible learner to start an exam.

### Start the API and frontend

Run both development servers together:

```powershell
npm run dev
```

The Vite client listens at `http://localhost:5173`, and the Express API listens at `http://localhost:3001`. To run them in separate PowerShell windows:

```powershell
npm run dev:server
```

```powershell
npm run dev:client
```

The frontend reads `client/.env`; the API and seed script read `server/.env`. The API also supports the legacy root `.env` as a fallback.

### Bootstrap the first administrator

After the user has signed up and their profile exists, identify the intended administrator's UUID in Supabase Auth and run this trusted SQL in the Supabase SQL editor:

```sql
update public.profiles
set role = 'admin'
where user_id = 'REPLACE_WITH_TRUSTED_USER_UUID'
  and role = 'student';
```

There is deliberately no public role-promotion endpoint.

## Environment Variables

Templates are provided in [`client/.env.example`](client/.env.example) and [`server/.env.example`](server/.env.example). Values beginning with `VITE_` are compiled into the browser and must be public values only.

| Name | Where used | Description |
|---|---|---|
| `VITE_API_URL` | Client | Base URL for the Express API; defaults to `http://localhost:3001`. |
| `VITE_SUPABASE_URL` | Client | Supabase project URL for browser authentication. |
| `VITE_SUPABASE_ANON_KEY` | Client | Public Supabase anon/publishable key; never use the service-role key here. |
| `SUPABASE_URL` | Server, seed script, E2E setup | Supabase project URL. |
| `SUPABASE_ANON_KEY` | Server | Public key used by the API's Supabase Auth client to validate access tokens. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server, seed script, E2E setup | Private server-side key for trusted database/auth-admin operations. |
| `API_PORT` | Server; integration test overrides it | Express listen port; defaults to `3001`. |
| `WEB_ORIGIN` | Server; integration test overrides it | Allowed browser origin for CORS; defaults to `http://localhost:5173`. |
| `JUDGE0_URL` | Server | Judge0-compatible Python submissions endpoint. |
| `JUDGE0_API_KEY` | Server | Optional provider API key. |
| `JUDGE0_RAPIDAPI_HOST` | Server | Optional RapidAPI host header. |
| `JUDGE0_PYTHON_LANGUAGE_ID` | Server | Judge0 language ID; defaults to `71`. |
| `E2E_DEDICATED_SUPABASE_PROJECT` | E2E tests only | Must equal `YES` to enable tests that create/delete users and exam content. Use only a disposable project. |
| `E2E_SUPABASE_URL` | E2E tests only | URL of the isolated Supabase test project. |
| `E2E_SUPABASE_ANON_KEY` | E2E tests only | Public key for signing in disposable test accounts. |
| `E2E_SUPABASE_SERVICE_ROLE_KEY` | E2E tests only | Private key used to create/delete disposable accounts and prepare server-side fixtures. |
| `E2E_JUDGE0_URL` | E2E tests only | Judge0-compatible endpoint used by live coding tests. |
| `E2E_JUDGE0_API_KEY` | E2E tests only | Optional API key for the test grader. |
| `E2E_JUDGE0_RAPIDAPI_HOST` | E2E tests only | Optional RapidAPI host for the test grader. |

The browser practice runtime loads Pyodide 0.27.7 from jsDelivr; its URL is currently fixed in `client/src/python.worker.ts`, not configured through an environment variable.

## Available Scripts

Run root scripts from the repository root. Workspace scripts can be run with `npm run <script> --workspace <workspace-name>`.

| Workspace | Command | What it does |
|---|---|---|
| Root | `npm run dev` | Starts API and Vite client together; stops both if either exits. |
| Root | `npm run dev:server` | Starts the Express API in watch mode. |
| Root | `npm run dev:client` | Starts the Vite development server. |
| Root | `npm run start:server` | Starts the compiled API from `server/dist`. Build first. |
| Root | `npm run seed:curriculum` | Seeds and publishes Days 1–14 in the configured Supabase project. |
| Root | `npm run build` | Builds shared contracts, API, and frontend. |
| Root | `npm run typecheck` | Builds contracts and type-checks API and frontend. |
| Root | `npm test` | Runs the API unit/domain test suite. |
| Root | `npm run test:e2e` | Runs the gated Supabase/Judge0 integration suite; skips without test configuration. |
| Client | `npm run dev --workspace @python-mastery/web` | Starts Vite on `127.0.0.1:5173`. |
| Client | `npm run build --workspace @python-mastery/web` | Type-checks and builds the client. |
| Client | `npm run typecheck --workspace @python-mastery/web` | Type-checks the client. |
| API | `npm run dev --workspace @python-mastery/api` | Starts the API in watch mode. |
| API | `npm run build --workspace @python-mastery/api` | Compiles the API TypeScript. |
| API | `npm run start --workspace @python-mastery/api` | Starts the compiled API. |
| API | `npm run typecheck --workspace @python-mastery/api` | Type-checks the API. |
| API | `npm test --workspace @python-mastery/api` | Runs API unit/domain tests. |
| API | `npm run test:e2e --workspace @python-mastery/api` | Runs the opt-in live integration suite. |
| API | `npm run seed:curriculum --workspace @python-mastery/api` | Seeds the Days 1–14 curriculum. |
| Contracts | `npm run build --workspace @python-mastery/contracts` | Builds shared TypeScript contracts and declarations. |
| Contracts | `npm run typecheck --workspace @python-mastery/contracts` | Type-checks shared contracts. |

There is no root `npm start` script, no frontend test script, and no UI/browser automation test suite at present.

## API Reference

All routes in the tables are Express routes, prefixed with `/api` unless a different prefix is shown. Authenticated endpoints require `Authorization: Bearer <Supabase access token>`. Request bodies are JSON. Invalid request data normally returns `400`; errors use `{ "error": "message" }`.

### Auth

Authentication is implemented by the Supabase browser SDK, not by custom Express auth endpoints.

| Method / SDK call | Path | Auth required | Request | Response / errors |
|---|---|---:|---|---|
| `signUp` | Supabase Auth | No | `{ email, password }` | Creates the account; if email confirmation is enabled, the UI asks the learner to confirm before signing in. Supabase returns provider errors for invalid credentials or account state. |
| `signInWithPassword` | Supabase Auth | No | `{ email, password }` | Returns a Supabase session used as the API bearer token; invalid credentials are reported by Supabase. |
| `signOut` | Supabase Auth | Yes | Current Supabase session | Clears the browser session; Supabase errors are shown in the UI. |
| `resetPasswordForEmail` | Supabase Auth | No | `{ email, redirectTo: window.location.origin }` | Sends a reset link if the account is eligible; UI uses a non-enumerating confirmation message. |
| `updateUser` | Supabase Auth | Recovery session | `{ password }` | Updates the password; provider validation errors are shown in the UI. |

### Roadmap

| Method | Path | Auth required | Request | Response / errors |
|---|---|---:|---|---|
| `GET` | `/api/roadmap` | Yes | None | `{ days: [{ dayNumber, title, summary, unlocked, completionPercent }], examAvailable?: true }`. `examAvailable` is omitted until all 14 days are complete. |
| `GET` | `/api/dashboard` | Yes | None | Server-derived current day, completion, streak, unique passed problems, quiz average, active learning time, exam status/score, and certificate ID. |
| `GET` | `/api/day/:dayNumber` | Yes | Day number 1–15 | Day details, published theory sections and coding problems, plus the caller's progress. `400` for an invalid day number; `403` if locked; `404` if unpublished/not a course day. |
| `POST` | `/api/learning-time/heartbeat` | Yes | `{ sessionId: UUID, dayNumber?: 1..14 \| null }` | `{ activeSeconds }`; server computes elapsed time and caps each heartbeat interval at 90 seconds. |

### Progress

| Method | Path | Auth required | Request | Response / errors |
|---|---|---:|---|---|
| `POST` | `/api/progress/section` | Yes | `{ sectionId: UUID }` | `{ completionPercent }`; `404` for an unpublished/missing section; `403` if its day is locked. |

### Quiz

| Method | Path | Auth required | Request | Response / errors |
|---|---|---:|---|---|
| `GET` | `/api/day/:dayNumber/assessments` | Yes | Day number; course content uses 1–14 | Published quiz/day-test questions, choices, difficulty, and pass mark; no correct answers. `400` for an invalid day number; `403` if locked. |
| `POST` | `/api/progress/quiz/answer` | Yes | `{ quizId: UUID, questionId: UUID, answer: string }` | Immediate `{ questionId, correct, correctAnswer, explanation }` feedback for that course quiz answer. `400` for an option not in the question; `403` if its day is locked. |
| `POST` | `/api/progress/quiz` | Yes | `{ quizId: UUID, answers: { [questionId]: answer } }` | `{ scorePercent, passed, passPercent, completionPercent, review }`; the server grades and records attempts. Regular quizzes use a fixed 70% pass mark. `400` for incomplete/foreign answers; `403` if locked. |

### Coding

| Method | Path | Auth required | Request | Response / errors |
|---|---|---:|---|---|
| `POST` | `/api/progress/coding` | Yes | `{ codingProblemId: UUID, code: string }` | `{ passed, completionPercent }`; hidden tests run through Judge0 and a passing result is recorded. `403` if the problem's day is locked; `502` if the grader is unavailable. |
| `POST` | `/api/practice/submissions` | Yes | `{ challengeKey, code, executionStatus, testResults }` for one of the three allowlisted playground challenges | `201 { id, passedTests, totalTests, executionStatus, submittedAt }`. Test outputs are client-produced and are not used for course unlocks. `400` for invalid payloads. |

### Exam

| Method | Path | Auth required | Request | Response / errors |
|---|---|---:|---|---|
| `GET` | `/api/exams/final/eligibility` | Yes | None | `{ eligible, completedDays, totalDays, remainingProgressPercent, remainingDays }`; contains progress only, not exam questions. |
| `POST` | `/api/exams/final/start` | Yes | None | `201` with a server-created attempt, expiry, randomized questions/options, saved answers, and no correct answers. `403` if course is incomplete; `409` if the account already used its attempt; `503` if the exam bank is incomplete. |
| `GET` | `/api/exams/final/current` | Yes | None | `{ attempt: null }` or the caller's attempt. A timed-out attempt is submitted/graded when checked. |
| `PUT` | `/api/exams/final/:attemptId/answers` | Yes | `{ questionId: UUID, answer: string }` | `{ saved: true }`; `400` if the question is not in the attempt; `404` for an unknown attempt; `409` if it is submitted/expired. |
| `POST` | `/api/exams/final/:attemptId/submit` | Yes | None | `{ attempt }` with server-calculated score, pass status, section marks, review, coding test totals, weak areas, and certificate ID if passed. `404` for an unknown attempt; `409` if it is not ready to submit. |

### Certificate

| Method | Path | Auth required | Request | Response / errors |
|---|---|---:|---|---|
| `GET` | `/api/verify/:certificateId` | No | 24-character certificate ID | `{ verified: false }` or `{ verified, certificateId, studentName, score, issuedAt }`; invalid or missing IDs return `verified: false`. |
| `GET` | `/api/certificates/:certificateId/pdf` | Yes | 24-character certificate ID | PDF download for the certificate owner or an admin. `403` if the caller is neither; `404` if no passed certificate exists. |
| `GET` | `/health` | No | None | `{ status: "ok" }` API health response. |

The public web page is `/verify/:certificateId`; it calls the public verification endpoint above.

### Admin

All `/api/admin/*` routes require a valid Supabase session **and** a database profile role of `admin`. Content request bodies are validated on the server. Resource IDs must be UUIDs.

The content body shapes used by the create and update routes are:

| Resource | Required JSON fields |
|---|---|
| Lesson | `{ day_number, title, summary, position, published }` |
| Lesson section | `{ lesson_id, day_number, title, body, position, published }` |
| Quiz | `{ day_number, quiz_type, title, pass_percent, position, published }`; `quiz_type` is `quiz` or `day_test`, and regular quizzes must use `70`. |
| Course question | `{ quiz_id, position, prompt, options, correct_answer, points, difficulty, explanation, published }`; `options` has four strings and `correct_answer` must match one. |
| Exam question | `{ category, prompt, options, correct_answer, published }`; objective questions need four choices and a matching answer; coding questions require `options` and `correct_answer` to be `null`. |
| Coding problem | `{ day_number, title, prompt, starter_code, position, published }` |
| Test case | `{ coding_problem_id, exam_question_id, stdin, expected_stdout, position }`; exactly one of the two parent IDs must be non-null. |

| Method | Path | Auth required | Request | Response / errors |
|---|---|---:|---|---|
| `GET` | `/api/admin/session` | Admin | None | `{ isAdmin: true }`; `403` if the profile is not an admin. |
| `GET` | `/api/admin/content` | Admin | None | `{ days, lessons, sections, quizzes, questions, examQuestions, codingProblems, testCases }`. |
| `GET` | `/api/admin/students?page=N` | Admin | Optional page, 1–1000 | `{ page, nextPage, students }`; each page contains up to 100 accounts with summary progress and exam status. |
| `GET` | `/api/admin/students/:userId/progress` | Admin | User UUID | Student profile, all 14 day percentages, streak, learning time, quiz/coding history, and exam attempt. `404` if the account does not exist. |
| `POST` | `/api/admin/students/:userId/reset` | Admin | Empty JSON body | Clears learning/practice/exam history and certificates, and records the action in the audit log. Cannot reset an admin or oneself. `400` invalid target; `403` unauthorized; `404` student not found. |
| `GET` | `/api/admin/exam-results?page=N` | Admin | Optional page, 1–1000 | `{ page, results }`; up to 100 results per page. |
| `POST` | `/api/admin/lessons` | Admin | Lesson fields above | `201 { item }`; `400` invalid or conflicting content. |
| `PUT` / `DELETE` | `/api/admin/lessons/:id` | Admin | Validated lesson body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid data/ID; `404` missing item. |
| `POST` | `/api/admin/lesson-sections` | Admin | Lesson-section fields above | `201 { item }`; `400` invalid or conflicting content. |
| `PUT` / `DELETE` | `/api/admin/lesson-sections/:id` | Admin | Validated section body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid data/ID; `404` missing item. |
| `POST` | `/api/admin/quizzes` | Admin | Quiz fields above | `201 { item }`; regular quizzes must use 70% pass mark. |
| `PUT` / `DELETE` | `/api/admin/quizzes/:id` | Admin | Validated quiz body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid data/ID; `404` missing item. |
| `POST` | `/api/admin/questions` | Admin | Course-question fields above | `201 { item }`; exactly four options and a matching correct answer are required. |
| `PUT` / `DELETE` | `/api/admin/questions/:id` | Admin | Validated question body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid data/ID; `404` missing item. |
| `POST` | `/api/admin/exam-questions` | Admin | Exam-question fields above | `201 { item }`; objective questions need four choices; coding questions need null choices/answer. |
| `PUT` / `DELETE` | `/api/admin/exam-questions/:id` | Admin | Validated exam-question body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid data/ID; `404` missing item. |
| `POST` | `/api/admin/coding-problems` | Admin | Coding-problem fields above | `201 { item }`; day number must be 1–14. |
| `PUT` / `DELETE` | `/api/admin/coding-problems/:id` | Admin | Validated coding-problem body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid data/ID; `404` missing item. |
| `POST` | `/api/admin/test-cases` | Admin | Test-case fields above | `201 { item }`; `400` invalid ownership/shape. |
| `PUT` / `DELETE` | `/api/admin/test-cases/:id` | Admin | Validated test-case body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid data/ID; `404` missing item. |

`PUT`/`DELETE` operations are provided for each of the seven content resources listed above. Admin resource create/update/delete failures caused by database constraints return a client error; unexpected server errors return `500`.

## Testing

Run type checks, unit/domain tests, build, and the opt-in integration suite from PowerShell:

```powershell
npm run typecheck
npm test
npm run build
npm run test:e2e
```

The unit/domain tests cover progression rules, curriculum structure, quiz grading, practice-result normalization, exam score composition, result details, admin validation, and the 40-point pass threshold.

The end-to-end suite in `server/src/platform.e2e.test.ts` exercises authenticated Express routes against a real, explicitly configured test Supabase project. It creates two disposable accounts, checks real Day 1 theory/quiz/coding activity through the API, uses trusted database fixtures for Days 2–14, then verifies a failing 0-point attempt issues no certificate and a passing 80-point attempt does. It also checks question count, total marks, section marks, result review, hidden answer omission, and public certificate verification. The suite **skips** unless the E2E variables are set and `E2E_DEDICATED_SUPABASE_PROJECT=YES`; it deletes its accounts and temporary exam-bank rows in cleanup.

Before enabling it, apply all migrations, seed Days 1–14, configure a working Judge0 endpoint, and point the `E2E_*` Supabase variables at a disposable project. Do not run this mutating suite against production.

### Acceptance checklist

- [x] Day 1 is open by default and Day 2 is locked at the beginning.
- [x] Reading theory alone does not unlock Day 2.
- [x] Passing all required Day 1 theory, coding, quiz, and day-test activities unlocks Day 2.
- [x] Later days unlock in order after the immediately preceding day is 100% complete.
- [x] The exam stays hidden until Days 1–14 are all complete; its start endpoint independently enforces eligibility.
- [x] The exam specification totals exactly 100 marks across 47 questions.
- [x] Server grading produces a score and section totals that add to 100; the integration test checks 0/100 and 80/100 examples.
- [x] A certificate is created and publicly verifies only for a passing exam.
- [ ] Run the live end-to-end suite against a configured disposable Supabase/Judge0 environment. It was not run against live services in this workspace.

The first six items have unit/domain coverage; the live acceptance flow requires the integration environment described above.

## Security Notes

- Treat all client input as untrusted. Express routes validate request bodies, IDs, answer ownership, day access, and admin content using Zod and database checks.
- RLS is enabled on the course and learner-data tables. Browser-role grants are intentionally limited; hidden question answers, hidden test cases, exam question assignments, and raw exam answers are not directly readable by browser roles.
- The API validates the Supabase bearer token on protected routes. Admin authorization is re-checked against `profiles.role` on the server for each admin request.
- Progress is calculated from stored activity using database functions. There is no client-supplied progress percentage, quiz score, coding pass flag, or exam score accepted as authoritative.
- Exam question payloads include prompts and choices only. Correct answers and hidden coding test cases remain server-side during an attempt; the server grades the submitted attempt.
- Practice Pyodide code runs in a browser Web Worker and the worker is terminated at five seconds. This is a responsiveness limit for the practice worker, not a claim that arbitrary browser code is a security boundary.
- Course/exam code and corresponding tests are sent to the configured Judge0 service. Review that provider's data handling and use a private key only on the API host.
- Never commit `.env` files or put `SUPABASE_SERVICE_ROLE_KEY`, Judge0 credentials, or E2E service keys in frontend configuration.
- The admin progress reset is destructive: it removes a learner's course, practice, quiz/coding, learning-time, streak, exam, and certificate history. The operation is restricted to admins and audited.

## Screenshots

Screenshots are not included yet. Capture and save them at these paths; see [`docs/screenshots/README.md`](docs/screenshots/README.md) for the checklist.

| Placeholder path | Capture |
|---|---|
| `docs/screenshots/dashboard.png` | Dashboard metrics, current day, and exam status |
| `docs/screenshots/roadmap-locks.png` | Roadmap showing locked and unlocked days |
| `docs/screenshots/editor.png` | Monaco editor, visible tests, and output |
| `docs/screenshots/exam.png` | Eligible exam UI with question navigator and timer (use demo data) |
| `docs/screenshots/result.png` | Exam result with section marks and review |
| `docs/screenshots/certificate.png` | Sample generated certificate or public verification page; use a test account |

## Deployment

There are no Vercel, API-host, or Supabase deployment manifests in the repository. The following is a deployment outline, not a preconfigured deployment.

1. **Database:** create a Supabase project, configure Auth redirect URLs, apply migrations with `npx supabase db push`, and seed Days 1–14. Add and publish the separate exam question bank before enabling exams.
2. **API:** deploy the Node.js Express app from the repository's `server` workspace to a Node-capable host such as Render, Railway, Fly.io, or another service you operate. Set the server environment variables (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `JUDGE0_*`, `API_PORT`, and `WEB_ORIGIN`) on that host. `WEB_ORIGIN` must match the deployed frontend origin. The expiry worker runs inside the API process, so keep that process running.
3. **Frontend:** deploy the Vite app to Vercel using the `client` workspace as the project root (or configure the monorepo build accordingly). Set `VITE_API_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY`. Configure SPA fallback/rewrite behavior so `/verify/:certificateId` serves the client entry point.
4. **CORS and Auth:** set API `WEB_ORIGIN` to the deployed Vercel origin and add the appropriate production URL to Supabase Auth's allowed redirect URLs.

Test PDF downloads, public verification, password reset redirects, Judge0 requests, and exam timeout/auto-submit behavior in the target deployment before production use.

## Roadmap and Future Improvements

- **Planned:** add a versioned seed/import workflow for the final-exam question bank and hidden exam tests.
- **Planned:** execute the live acceptance suite against a dedicated Supabase and Judge0 test environment in CI.
- **Planned:** add frontend/browser tests and screenshot capture automation.
- **Planned:** add a documented Piston adapter as an alternative to the current Judge0 integration.
- **Planned:** add deployment manifests and production operations guidance for the Express API and Vercel frontend.
- **Planned:** add admin workflows for day metadata and role assignment through a secure, audited process.
- **Planned:** add accessibility review and production monitoring/rate limiting for authentication and grading endpoints.

## Contributing

Contributions are welcome. Before opening a pull request:

1. Keep changes scoped and avoid committing environment files, private keys, or real learner data.
2. Run `npm run typecheck`, `npm test`, and `npm run build`.
3. Run `npm run test:e2e` only with a disposable Supabase/Judge0 environment.
4. Update this README when routes, scripts, setup, environment variables, or verified product behavior changes.

Contribution guide: **[Planned — add CONTRIBUTING.md]**.

## License

**Not specified.** The repository currently has no `LICENSE` file. Add a license and confirm its terms before redistributing this project.

## Author

- **Name:** `[Amresh Chaurasiya]`
- **Website:** `[Your Website URL]`
- **GitHub:** `[https://github.com/amreshchaurasiyatechedu/]`
