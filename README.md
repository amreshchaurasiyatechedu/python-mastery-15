<div align="center">

# Python Mastery
### 30 Days to Python Pro

**A structured Python learning platform with a sequential 29-day course and a separate, server-graded final exam.**

Learn a concept, practise it in the browser, and see progress earned from real activity—not client-submitted percentages.

[![CI](https://github.com/amreshchaurasiyatechedu/python-mastery-15/actions/workflows/ci.yml/badge.svg)](https://github.com/amreshchaurasiyatechedu/python-mastery-15/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/amreshchaurasiyatechedu/python-mastery-15)](LICENSE)
[![Last commit](https://img.shields.io/github/last-commit/amreshchaurasiyatechedu/python-mastery-15)](https://github.com/amreshchaurasiyatechedu/python-mastery-15/commits/main)
[![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/docs/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-3ecf8e?logo=supabase&logoColor=white)](https://supabase.com/docs)

**29 learning days** &nbsp;·&nbsp; **47 exam questions** &nbsp;·&nbsp; **100 marks** &nbsp;·&nbsp; **90 minutes**

[Features](#features) · [Curriculum](#30-day-curriculum) · [Architecture](#architecture) · [Windows setup](#getting-started-on-windows) · [API](#api-reference)

</div>

---

> **Project status:** The application is source-available, but no public demo or production deployment is configured. Operators supply their own Supabase project and Judge0-compatible grader.

## Overview

Python Mastery is a full-stack learning and examination platform for Python beginners and learners who want a structured refresher. Days 1–29 are sequential learning units; Day 30 is a final exam that becomes available only after all 29 learning days are complete.

The repository includes a React application, Express API, Supabase migrations and seed data, a browser practice runtime, server-side grading integration, and automated tests. The **Complete Course** is a distinct optional track: it has its own progress and currently publishes the M7 content batch only.

### At a glance

| Area | Verified project data |
|---|---|
| Core course | 29 learning days, followed by the Day 30 final exam |
| Final exam | 47 randomized questions, 100 marks, 90 minutes; pass at 40/100 |
| Concept Library | 47 concepts, 188 quick-quiz questions, 235 practice problems |
| Learning curriculum seed | 660 assessment questions and 87 linked coding challenges |
| Complete Course | 14-module catalog; M7 is published with 6 topics |
| Python execution | Pyodide 0.27.7 in a browser Web Worker for practice; Judge0-compatible service for graded course/exam code |
| Screenshots and live service | Screenshot assets and a public deployment are not included |

Counts describe the repository's current seed data, not activity or outcomes from real students.

## Features

### Learning experience

- Supabase Auth signup, login, logout, password recovery, and reset.
- Student dashboard, sequential roadmap, and lesson pages with a server-confirmed activity checklist.
- Lesson sections, runnable examples, coding challenges, quizzes, day tests, and assignments.
- Concept Library with search, day/difficulty filters, examples, quick quizzes, and practice problems.
- A separate Complete Course module/topic experience, reusing lesson patterns without affecting core progression.
- Student-only progress analytics: completion and activity summaries, quiz trends, study-time charts, session history, and weak-topic summaries.
- A private notes calendar with tags, pins, reminders, search, and optional lesson/concept links.

### Practice, assessment, and rewards

- Monaco-based Python editor and Pyodide playground in a Web Worker. The playground is for practice and does not award course completion.
- Day and exam submissions are graded through a configured Judge0-compatible service against server-held tests. Piston is not integrated.
- One randomized final-exam attempt per account, with server-side expiry and grading.
- PDF certificates for passing learners and a public certificate verification endpoint.
- Server/database-owned XP, levels, badges, streaks, daily goals, and revision cards.
- Optional mini-projects for Days 5, 9, and 14; their submissions do not affect day completion.

### Operator and safety features

- Admin content and learner-management endpoints with role checks and an audited progress-reset operation.
- PostgreSQL Row Level Security (RLS), request validation, and server-side progress/unlock checks.
- `/health` and `/health/db` checks for API and database/schema readiness.
- Responsive light and dark themes, accessible charts, reduced-motion handling, and restrained lazy-loaded 3D accents.

## 30-Day Curriculum

Days 1–29 are learning days; Day 30 is the final examination, not a lesson.

| Day | Curriculum focus |
|---:|---|
| 1 | Introduction, installation, VS Code, first program, and `print()` |
| 2 | Syntax, indentation, comments, keywords, and identifiers |
| 3 | Variables, constants, data types, and `type()` |
| 4 | Type casting, input/output, and f-strings |
| 5 | Arithmetic, assignment, and comparison operators |
| 6 | Logical, bitwise, membership, identity operators, and precedence |
| 7 | `if`, `if-else`, `elif`, and nested conditions |
| 8 | Short-hand conditions, ternary expressions, and `match-case` |
| 9 | `for` loops and `range()` |
| 10 | `while`, `break`, `continue`, `pass`, loop `else`, and nested loops |
| 11 | **Checkpoint 1:** Days 1–10 revision and mixed timed test |
| 12 | Strings: indexing, slicing, and methods |
| 13 | Lists, list methods, and sorting |
| 14 | List comprehensions, nested lists, and matrices |
| 15 | Tuples and sets |
| 16 | Dictionaries |
| 17 | Functions: `def`, parameters, and `return` |
| 18 | Default/keyword arguments, `*args`, `**kwargs`, scope, and `lambda` |
| 19 | Recursion and built-ins: `map`, `filter`, `zip`, and `enumerate` |
| 20 | **Checkpoint 2:** Days 11–19 revision and mixed test |
| 21 | Pattern programming |
| 22 | Factorial, prime, Fibonacci, palindrome, Armstrong, GCD, and LCM |
| 23 | Linear/binary search and an introduction to complexity |
| 24 | Bubble, selection, and insertion sort; merge/quick sort overview |
| 25 | `math`, `random`, `datetime`, `pip`, and virtual environments |
| 26 | Text files, CSV, JSON, and exception handling |
| 27 | Classes, objects, constructors, methods, and an inheritance introduction |
| 28 | Mixed logical coding practice with math, strings, and lists |
| 29 | **Checkpoint 3:** full review and 50-mark timed mock |
| 30 | **Final examination:** randomized 100-mark exam, available after Days 1–29 reach 100% |

Daily time estimates are informational. The standard plan is 120 minutes; Day 1 is 115 minutes, Days 11 and 20 are 130 minutes, and Day 29 is 135 minutes. Time spent never gates completion or unlocks.

## Progression and Final Exam

1. Day 1 is open by default. Day N+1 unlocks only when Day N is exactly 100% complete.
2. The API and database/RLS enforce locked-day access. A direct request for a locked day returns `403`.
3. The server calculates completion from persisted activity. A client cannot set a completion percentage.
4. The exam is not available until all 29 learning days are complete.
5. Exam answers and hidden tests are not sent to the browser. The server enforces the timer, one-attempt rule, submission, grading, and pass-only certificate issuance.

Completion counts the required published activity for that day: theory sections, examples, server-graded coding challenges, required recap/quiz/day-test attempts, and the assignment. The Complete Course, playground, optional projects, notes, analytics, and learning time do not affect completion or exam eligibility.

### Exam composition

| Section | Questions | Marks each | Marks |
|---|---:|---:|---:|
| Multiple choice | 20 | 1 | 20 |
| Variables, conditions, and loops | 10 | 2 | 20 |
| Lists, strings, and functions | 10 | 2 | 20 |
| Searching, sorting, and logic | 5 | 4 | 20 |
| Coding questions with hidden tests | 2 | 10 | 20 |
| **Total** | **47** | — | **100** |

- **Time limit:** 90 minutes, enforced server-side.
- **Pass mark:** 40/100.
- **Attempts:** one attempt per learner account.
- **Autosave:** on answer changes with a 30-second backup interval; expired attempts are processed by the API worker.
- **Question bank:** seeded separately; see [Validate and seed content](#4-validate-and-seed-content) before enabling the exam.

## Technology Stack

Versions below are the dependency ranges declared in the workspace manifests unless otherwise noted; they are not claims about the versions currently installed on a particular machine.

| Layer | Technology | Declared version | Purpose |
|---|---|---:|---|
| Frontend | [React](https://react.dev/learn), React DOM, [TypeScript](https://www.typescriptlang.org/docs/), [Vite](https://vite.dev/guide/) | `^19.1.1`, `^19.1.1`, `^5.9.3`, `^7.1.7` | Student and admin single-page application |
| Styling and motion | [Tailwind CSS](https://tailwindcss.com/docs), [Framer Motion](https://motion.dev/docs/react) | `^3.4.17`, `^12.23.12` | Responsive styling and UI transitions |
| Icons and editor | [Lucide](https://lucide.dev/), [Monaco Editor](https://microsoft.github.io/monaco-editor/) and `@monaco-editor/react` | `^1.72.0`, `^0.57.0`, `^4.7.0` | Consistent interface icons and in-browser Python editing |
| Browser Python | [Pyodide](https://pyodide.org/en/stable/) | `0.27.7` | Playground practice in a Web Worker |
| Charts and 3D | [Recharts](https://recharts.org/en-US/), [React Three Fiber](https://r3f.docs.pmnd.rs/getting-started/introduction), [Three.js](https://threejs.org/docs/) | `^3.10.1`, `^9.3.0`, `^0.180.0` | Progress charts and selectively loaded 3D UI |
| API | [Node.js](https://nodejs.org/docs/latest/api/), [Express](https://expressjs.com/), TypeScript | `20.19+` or `22.13+` supported by setup guidance; Express `^5.1.0` | Authenticated API, progress, content, and grading orchestration |
| Data and auth | [Supabase](https://supabase.com/docs), [Supabase JS](https://supabase.com/docs/reference/javascript/introduction), [PostgreSQL](https://www.postgresql.org/docs/) | Supabase JS `^2.57.4`; hosted database version is provider-managed | Auth, Postgres, RLS, and SQL functions |
| Server code grading | [Judge0](https://ce.judge0.com/) compatible endpoint | Provider-configured | Hidden-test grading for course and exam submissions |
| API utilities | [Zod](https://zod.dev/), [PDFKit](https://pdfkit.org/), `cors`, `dotenv` | `^4.1.11`, `^0.20.2`, `^2.8.5`, `^16.6.1` | Input validation, certificate PDFs, CORS, and environment loading |
| Development orchestration | `concurrently` | `^9.2.1` | Runs the API and frontend together during development |
| Build and quality | [ESLint](https://eslint.org/docs/latest/), [Vitest](https://vitest.dev/), [Testing Library](https://testing-library.com/docs/react-testing-library/intro/), jsdom, TypeScript, PostCSS, Node test runner | ESLint `^10.14.0`; Vitest `^5.1.0`; Testing Library `^16.3.3`; jsdom `^26.1.0`; TypeScript `^5.9.3`; PostCSS `^8.5.6` | Static checks, frontend/API tests, and CSS processing |

## Architecture

```mermaid
flowchart LR
    subgraph Browser["Learner browser"]
        UI["React + Vite"]
        AUTH["Supabase Auth SDK"]
        PY["Pyodide Web Worker<br/>practice only"]
    end
    subgraph Services["Operator-configured services"]
        API["Express API"]
        DB[("Supabase PostgreSQL<br/>RLS and SQL functions")]
        JUDGE["Judge0-compatible grader<br/>hidden-test execution"]
    end
    UI <--> AUTH
    UI -->|"Bearer-token requests"| API
    API -->|"Validate user token"| AUTH
    API -->|"Trusted server operations"| DB
    UI -->|"Local practice"| PY
    API -->|"Graded code and tests"| JUDGE
```

### Authentication flow

```mermaid
sequenceDiagram
    actor Learner
    participant UI as React client
    participant Auth as Supabase Auth
    participant API as Express API
    participant DB as Supabase Postgres
    Learner->>UI: Sign up or sign in
    UI->>Auth: Supabase Auth SDK request
    Auth-->>UI: Session and access token
    UI->>API: Protected request with bearer token
    API->>Auth: Validate access token
    Auth-->>API: Authenticated user
    API->>DB: Check ownership, role, and day access
    DB-->>API: Authorized result
    API-->>UI: Response
```

### Final-exam flow

```mermaid
sequenceDiagram
    actor Learner
    participant UI as React client
    participant API as Express API
    participant DB as Supabase Postgres
    participant Judge as Judge0-compatible grader
    Learner->>UI: Open final exam
    UI->>API: GET /api/exams/final/eligibility
    API->>DB: Verify all 29 days are complete
    DB-->>API: Eligibility and progress only
    API-->>UI: Eligibility, no questions
    Learner->>UI: Start eligible exam
    UI->>API: POST /api/exams/final/start
    API->>DB: Create one randomized, timed attempt
    DB-->>API: Assigned questions and expiry
    API-->>UI: Prompts and choices, no answer keys
    loop Answer changes and periodic backup
        UI->>API: Save answer for assigned question
        API->>DB: Persist answer for active attempt
    end
    Learner->>UI: Submit or wait for expiry
    API->>DB: Claim attempt and load private grading data
    loop Coding questions
        API->>Judge: Execute against hidden tests
        Judge-->>API: Test outcomes
    end
    API->>DB: Finalize server-calculated result
    DB-->>API: Score and pass-gated certificate
    API-->>UI: Result, review, and certificate if passed
```

### Database ER diagram

This diagram summarizes core relationships; it is not a complete list of every table. The full schema, RLS model, functions, and migration history are in [Database design](docs/database.md).

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : has
    DAYS ||--o{ LESSONS : contains
    LESSONS ||--o{ LESSON_SECTIONS : contains
    AUTH_USERS ||--o{ USER_SECTION_PROGRESS : records
    LESSON_SECTIONS ||--o{ USER_SECTION_PROGRESS : tracks
    DAYS ||--o{ QUIZZES : assesses
    QUIZZES ||--o{ QUESTIONS : contains
    AUTH_USERS ||--o{ QUIZ_ATTEMPTS : submits
    QUIZZES ||--o{ QUIZ_ATTEMPTS : records
    DAYS ||--o{ CODING_PROBLEMS : contains
    CODING_PROBLEMS ||--o{ TEST_CASES : tests
    AUTH_USERS ||--o{ CODING_SUBMISSIONS : submits
    AUTH_USERS ||--o{ DAY_PROGRESS : owns
    DAYS ||--o{ DAY_PROGRESS : summarizes
    AUTH_USERS ||--o{ LEARNING_SESSIONS : records
    AUTH_USERS ||--o{ STUDENT_NOTES : owns
    AUTH_USERS ||--o{ EXAM_ATTEMPTS : starts
    EXAM_ATTEMPTS ||--|{ EXAM_ATTEMPT_QUESTIONS : assigns
    EXAM_QUESTIONS ||--o{ EXAM_ATTEMPT_QUESTIONS : selected
    EXAM_ATTEMPTS ||--o{ EXAM_ANSWERS : saves
    EXAM_ATTEMPTS ||--o| EXAM_RESULTS : finalizes
    EXAM_RESULTS ||--o| CERTIFICATES : may_issue
    AUTH_USERS ||--o{ CERTIFICATES : owns
    AUTH_USERS ||--o{ XP_EVENTS : earns
    AUTH_USERS ||--o{ USER_BADGES : unlocks
```

### Trust boundaries and design decisions

- The API uses a Supabase service-role client for trusted database operations. Since this bypasses RLS, protected API routes separately validate the user, role, ownership, request, and unlock state.
- Browser RLS grants are intentionally narrow. Answer keys, hidden tests, exam assignments, raw exam answers, and computed progress snapshots are not directly readable by browser roles.
- Pyodide runs only in the browser worker for practice. Its timeout protects UI responsiveness; it is not a security sandbox boundary.
- Course/exam code runs through the configured Judge0-compatible service, not on the Express process. Review the provider's data handling before using it.
- The database owns completion, sequential unlocking, reward integrity, one-attempt enforcement, and certificate eligibility.

## Project Structure

```text
python-mastery-15/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   ├── workflows/                 # GitHub Actions CI
│   └── pull_request_template.md
├── client/                        # React, Vite, Tailwind, Monaco, charts
│   ├── src/                        # Pages, API helpers, styles, worker, tests
│   └── .env.example
├── packages/contracts/             # Shared TypeScript API contracts
├── server/                         # Express API and Node tests
│   ├── src/                        # Routes, auth, progress, grading, tests
│   ├── scripts/                    # Safe-to-rerun seed scripts
│   └── .env.example
├── supabase/
│   ├── config.toml                 # Local Supabase CLI configuration
│   ├── migrations/                 # Ordered schema, RLS, and function changes
│   └── seeds/                      # Curriculum, exam, concepts, Complete Course
├── docs/
│   ├── api.md                      # Detailed endpoint reference
│   ├── architecture.md
│   ├── database.md
│   └── screenshots/                # Capture checklist; images not included
├── CHANGELOG.md
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── LICENSE
├── README.md
├── eslint.config.js
├── .env.example                    # Legacy server/seed fallback template
├── package.json                    # npm workspaces and root commands
└── package-lock.json
```

## Getting Started on Windows

### Prerequisites

- Windows 10/11 and PowerShell.
- Node.js `20.19+` or `22.13+`, plus npm. Node.js 22 LTS is recommended.
- A Supabase project and a configured Judge0-compatible Python endpoint for course/exam grading.
- Supabase CLI, invoked below with `npx`.

### 1. Clone and install

```powershell
git clone https://github.com/amreshchaurasiyatechedu/python-mastery-15.git
Set-Location python-mastery-15
npm ci
```

The root lockfile installs the client, API, shared contracts, and development tooling workspaces.

### 2. Link Supabase and apply pending migrations

Create a Supabase project, then link the repository to the intended project:

```powershell
npx supabase login
$projectRef = Read-Host "Enter your Supabase project reference"
npx supabase link --project-ref $projectRef
npx supabase migration list
npx supabase db push
```

**Check the linked project and migration history before applying changes. Never edit or rerun a migration already applied.** The 30-day curriculum migration `202611140002_restructure_30_day_curriculum.sql` resets derived `day_progress` snapshots so they can be recalculated; it does not delete raw activity history. Seeds are upserts and do not delete learner history.

If you apply SQL manually, paste the complete contents of each **pending** migration into the Supabase SQL Editor in timestamp order. Reconcile migration history before using `db push` afterward. The newer migrations should end with `notify pgrst, 'reload schema';`.

<details>
<summary><strong>Ordered migration inventory</strong></summary>

| Migration | Purpose |
|---|---|
| `202611110001_initial_platform.sql` | Core course, learner, quiz, coding, exam, certificate, triggers, functions, grants, and RLS |
| `202611110002_curriculum_question_metadata.sql` | Assessment difficulty and explanation metadata |
| `202611110003_learning_time_tracking.sql` | Learning sessions and heartbeat recording |
| `202611110004_practice_submissions.sql` | Playground practice history |
| `202611110005_quiz_pass_mark.sql` | Fixed regular-quiz pass mark |
| `202611110006_exam_result_details.sql` | Exam result detail and pass-gated certificate finalization |
| `202611110007_admin_roles_and_reset.sql` | Admin role, audit log, and progress-reset function |
| `202611120001_motivation_features.sql` | XP, badges, goals, streak freezes, revision, mini projects, leaderboard, hints |
| `202611120002_badge_icon_codes.sql` | Badge icon identifiers |
| `202611130001_concepts_and_practice_bank.sql` | Concept Library, practice bank, progress, and RLS |
| `202611130002_coding_challenge_samples.sql` | Challenge formats and visible/hidden test-case metadata |
| `202611140001_expand_course_to_30_days.sql` | Adds unpublished learning-day records and course unlock support |
| `202611140002_restructure_30_day_curriculum.sql` | Versioned course activity and completion recalculation |
| `202611140003_30_day_gamification.sql` | 30-day badge rules and exam-pass finisher badge |
| `202611150001_student_analytics_calendar.sql` | Private legacy calendar notes |
| `202611160001_learning_session_analytics.sql` | Session end times, idle closure, owner-scoped analytics functions |
| `202611170001_student_notes.sql` | Tagged private notes, reminders, links, validation-supporting schema and RLS |
| `202611180001_complete_course_track.sql` | Separate Complete Course catalog, topic progress, module attempts, and RLS |

For manual SQL Editor application, verify the migration history first and run only pending files. Migrations `202611140001`–`202611140003` and `202611150001`–`202611180001` must be applied in order if pending. Refer to [Database design](docs/database.md#migration-history) for detailed notes and migration-specific cautions.

</details>

In Supabase Auth settings, configure email/password sign-up as desired and add `http://localhost:5173` to allowed redirect URLs for password reset.

### 3. Configure local environment

```powershell
Copy-Item client\.env.example client\.env
Copy-Item server\.env.example server\.env
notepad client\.env
notepad server\.env
```

Use the same Supabase project URL in both files. Keep `SUPABASE_SERVICE_ROLE_KEY` and any Judge0 credentials in `server\.env` only. Never put a service-role key in a `VITE_` variable or client file.

### 4. Validate and seed content

Validate seed data without connecting to Supabase:

```powershell
npm run seed:concepts -- --validate-only
npm run seed:curriculum -- --batch=1 --validate-only
npm run seed:exam-bank -- --validate-only
npm run seed:complete-course -- --module=M7 --validate-only
```

After migrations are applied, seed concepts first, then all six curriculum batches, then the exam bank. Each curriculum batch covers five days, except the final batch which covers Days 26–29.

```powershell
npm run seed:concepts
```

Seed one batch per command:

```powershell
npm run seed:curriculum -- --batch=1
npm run seed:curriculum -- --batch=2
npm run seed:curriculum -- --batch=3
npm run seed:curriculum -- --batch=4
npm run seed:curriculum -- --batch=5
npm run seed:curriculum -- --batch=6

npm run seed:exam-bank
npm run seed:complete-course -- --module=M7
```

The Complete Course seed expects the migration and Concept Library to be present. M7 currently has 6 topics, 15 examples, 30 practice questions, 24 topic-quiz questions, and 12 module-test questions. Other modules are not yet published.

Seeds are idempotent upserts; they do not delete learner activity. **The admin progress-reset endpoint is different and permanently removes the selected learner's learning, practice, exam, certificate, streak, and reward history. It is admin-restricted and audited; never use it for an active learner.**

### 5. Start the application

Start the API and frontend together:

```powershell
npm run dev
```

- Vite client: `http://localhost:5173`
- Express API: `http://localhost:3001`
- API health: `http://localhost:3001/health`
- Database/schema readiness: `http://localhost:3001/health/db`

To run workspaces separately, open two PowerShell windows:

```powershell
npm run dev:server
```

```powershell
npm run dev:client
```

### 6. Bootstrap the first administrator

After signing up, identify the intended administrator's UUID in Supabase Auth and run this trusted SQL in the Supabase SQL Editor:

```sql
update public.profiles
set role = 'admin'
where user_id = 'REPLACE_WITH_TRUSTED_USER_UUID'
  and role = 'student';
```

There is no public role-promotion endpoint.

## Environment Variables

Templates: [`client/.env.example`](client/.env.example), [`server/.env.example`](server/.env.example), and the legacy root [`.env.example`](.env.example). `VITE_` values are included in browser bundles and must be public values only. The API and seed scripts load `server/.env`; root `.env` is supported as a backwards-compatible fallback.

| Variable | Used by | Purpose |
|---|---|---|
| `VITE_API_URL` | Client | Express API base URL; defaults to local API |
| `VITE_SUPABASE_URL` | Client | Supabase project URL for browser auth |
| `VITE_SUPABASE_ANON_KEY` | Client | Public Supabase anon/publishable key |
| `SUPABASE_URL` | Server, seeds, E2E setup | Supabase project URL |
| `SUPABASE_ANON_KEY` | Server | Public key used for Supabase Auth token validation |
| `SUPABASE_SERVICE_ROLE_KEY` | Server and seeds | Private server-side database and Auth Admin access |
| `API_PORT` | Server | Express port; defaults to `3001` |
| `CORS_ORIGIN` | Server | Allowed web origin(s) for CORS |
| `WEB_ORIGIN` | Server compatibility alias | Legacy single web-origin setting; defaults to local Vite origin in development |
| `JUDGE0_URL` | Server | Judge0-compatible execution endpoint |
| `JUDGE0_API_KEY` | Server | Optional provider API key |
| `JUDGE0_RAPIDAPI_HOST` | Server | Optional RapidAPI host header |
| `JUDGE0_PYTHON_LANGUAGE_ID` | Server | Judge0 language ID; defaults to `71` |
| `E2E_DEDICATED_SUPABASE_PROJECT` | E2E tests | Must be `YES` to enable destructive integration tests; use a disposable project |
| `E2E_SUPABASE_URL` | E2E tests | Dedicated test project URL |
| `E2E_SUPABASE_ANON_KEY` | E2E tests | Public key for disposable test accounts |
| `E2E_SUPABASE_SERVICE_ROLE_KEY` | E2E tests | Private key for temporary test fixtures and accounts |
| `E2E_JUDGE0_URL` | E2E tests | Test grader endpoint |
| `E2E_JUDGE0_API_KEY` | E2E tests | Optional test grader API key |
| `E2E_JUDGE0_RAPIDAPI_HOST` | E2E tests | Optional RapidAPI host for the test grader |

Pyodide `0.27.7` is loaded from jsDelivr by the worker and is not configured by an environment variable. Never commit `.env` files or share their values.

## npm Scripts

Run root commands from the repository root.

| Command | Purpose |
|---|---|
| `npm run dev` | Starts API and Vite together |
| `npm run dev:server` | Starts the Express API in watch mode |
| `npm run dev:client` | Starts Vite |
| `npm run clean:vite` | Clears the client's Vite dependency cache |
| `npm run start:server` | Starts the compiled API; build first |
| `npm run seed:concepts [-- --validate-only]` | Validates and upserts Concept Library data |
| `npm run seed:curriculum -- --batch=N [--validate-only]` | Validates or seeds one of six curriculum batches |
| `npm run seed:exam-bank [-- --validate-only]` | Validates or upserts the final-exam bank |
| `npm run seed:complete-course -- --module=M7 [--validate-only]` | Validates or upserts the published M7 batch |
| `npm run lint` | Runs ESLint |
| `npm run typecheck` | Builds shared contracts and type-checks API/client |
| `npm run build` | Builds contracts, API, and client |
| `npm test` | Runs API/domain and client tests |
| `npm run test:e2e` | Runs opt-in live Supabase/Judge0 integration tests; gated to a dedicated project |

Additional workspace scripts are listed in the [client manifest](client/package.json), [API manifest](server/package.json), and [contracts manifest](packages/contracts/package.json).

## API Reference

API endpoints are mounted under `/api`; liveness and database health checks use `/health` and `/health/db`. Protected routes require `Authorization: Bearer <supabase-access-token>` and JSON request bodies where applicable. Supabase Auth operations run through the browser SDK—there are no custom Express signup/login endpoints. See the detailed [API guide](docs/api.md) for request/response schemas, validation, and status codes.

| Area | Endpoints | Purpose |
|---|---|---|
| Health | `GET /health`, `GET /health/db` | Liveness and database/schema readiness; the DB check returns missing schema requirements instead of a bare server error |
| Auth | Supabase SDK: `signUp`, `signInWithPassword`, `signOut`, `resetPasswordForEmail`, `updateUser` | Signup, session, logout, password reset and recovery |
| Roadmap and lessons | `GET /api/roadmap`, `GET /api/dashboard`, `GET /api/day/:dayNumber` | Published days, server-derived dashboard data, and unlocked lesson data; locked day returns `403` |
| Learning time and analytics | `POST /api/learning-time/heartbeat`, `GET /api/analytics/progress` | Informational session tracking and owner-scoped progress aggregates |
| Legacy calendar notes | `GET /api/calendar/notes`, `PUT /api/calendar/notes/:date`, `DELETE /api/calendar/notes/:date` | List or change the caller's private daily notes |
| Tagged private notes | `GET /api/student-notes`, `/api/student-notes/search`, `/api/student-notes/upcoming`, `/api/student-notes/highlights`; `POST /api/student-notes`, `PUT/DELETE /api/student-notes/:id` | Calendar-month listing, search, Dashboard highlights, and owner-scoped note CRUD |
| Day progress | `POST /api/progress/section`, `/api/progress/example`, `/api/progress/course-challenge`, `/api/progress/assignment` | Record required activities and return server-calculated completion |
| Quizzes and tests | `GET /api/day/:dayNumber/assessments`, `POST /api/progress/quiz`, `POST /api/progress/quiz/answer` | Fetch answer-free assessments, submit server-graded answers, and request immediate course-quiz feedback |
| Coding and projects | `POST /api/progress/coding`, `POST /api/practice/submissions`, `POST /api/mini-projects/:projectId/submissions`; `GET /api/practice/problems`, `GET /api/practice/problems/:id`, `GET /api/day/:dayNumber/mini-project` | Judge0-graded course/concept submissions, browser playground history, visible tests, and optional projects |
| Hints | `POST /api/coding/:problemId/hint` | Return an authorized hint after a fixed server-side XP debit |
| Concepts and search | `GET /api/concepts`, `GET /api/concepts/:slug`, `GET /api/search` | Concept Library content, unlock state, and search across published learning content |
| Rewards and revision | `GET /api/gamification`, `GET /api/leaderboard`, `GET /api/revision`; `POST /api/settings/leaderboard`, `POST /api/streak/freeze`, `POST /api/revision/:questionId/review` | Server-owned XP/badges, privacy-aware leaderboard, streak freeze, and spaced revision |
| Complete Course | `GET /api/complete-course/modules`, `/api/complete-course/modules/:slug`, `/api/complete-course/topics/:slug`; `POST /api/complete-course/topics/:slug/quiz`, `/api/complete-course/modules/:slug/test` | Separate track catalog and server-graded topic/module assessments |
| Final exam | `GET /api/exams/final/eligibility`, `/api/exams/final/current`; `POST /api/exams/final/start`, `/api/exams/final/:attemptId/submit`; `PUT /api/exams/final/:attemptId/answers` | Eligibility, one-time start, autosave, expiry, server grading and final results |
| Certificates | `GET /api/verify/:certificateId`, `/api/certificates/:certificateId/pdf` | Public verification and owner/admin PDF download |
| Admin | `GET /api/admin/session`, `GET /api/admin/analytics`, `GET /api/admin/content`, `GET /api/admin/students`, `GET /api/admin/students/:userId/progress`, `GET /api/admin/exam-results`; `POST /api/admin/students/:userId/reset`; content CRUD under `/api/admin/*` | Admin-only analytics, learner management, audited reset, results, and course-content management |

Admin content CRUD covers lessons, sections, quizzes, questions, exam questions, coding problems, test cases, concepts, examples, concept-quiz questions, practice problems, and practice test cases. The reset operation is destructive; see [Security](#security) and [Database design](docs/database.md). Exact request and response schemas are in the [complete API guide](docs/api.md).

## Testing

Run the local checks in PowerShell:

```powershell
npm ci
npm run lint
npm run typecheck
npm run build
npm test
```

The API tests cover progression/unlock rules, exam grading, curriculum, validation, admin routes, rewards, learning-time analytics, private notes, and Complete Course isolation. Client tests cover API helpers, Dashboard data/error handling, and interactive components. These are unit/component tests; the repository does not currently include a full browser automation suite.

The live integration suite at [`server/src/platform.e2e.test.ts`](server/src/platform.e2e.test.ts) requires a dedicated disposable Supabase project and configured Judge0-compatible service. It creates and deletes temporary accounts and exam fixtures. It skips unless the required `E2E_*` settings are present and `E2E_DEDICATED_SUPABASE_PROJECT=YES`. **Never point it at production.**

## Security

- Treat all client data and Python code as untrusted. Express validates request bodies, IDs, answers, content, roles, ownership, and unlock status.
- RLS protects direct browser database access. The API separately enforces authorization because its service-role key bypasses RLS.
- Completion, quiz results, coding passes, rewards, exam scores, and exam eligibility are server/database-derived.
- Correct exam answers and hidden test cases are not sent to the browser during an exam.
- Pyodide is browser-only practice, not a security sandbox. Graded course and exam code is sent to the configured Judge0-compatible provider.
- Keep `SUPABASE_SERVICE_ROLE_KEY`, Judge0 credentials, and E2E service keys on the server. Never include secrets in client variables, issues, screenshots, or commits.
- Student notes and analytics are owner-scoped; they never affect course completion, XP, streaks, unlocks, or exam eligibility.
- Admin progress reset permanently deletes a learner's learning, practice, exam, certificate, streak, and reward history and writes an audit record. Never use it for an active learner.

See [`SECURITY.md`](SECURITY.md) for private vulnerability reporting.

## Screenshot Gallery

No screenshots are included in the repository yet. The following are **planned capture paths**, not working image links. Use a disposable demo account and synthetic exam/certificate data; do not capture real learner information, email addresses, tokens, or keys.

| Planned asset | Capture |
|---|---|
| `docs/screenshots/dashboard.png` | Dashboard metrics, current day, and exam status |
| `docs/screenshots/roadmap-locks.png` | Roadmap with locked and unlocked days |
| `docs/screenshots/editor.png` | Monaco editor, visible tests, and output |
| `docs/screenshots/exam.png` | Synthetic exam UI, timer, and question navigator |
| `docs/screenshots/result.png` | Synthetic exam result and review |
| `docs/screenshots/certificate.png` | Test certificate or verification page |
| `docs/screenshots/demo.gif` | Short walkthrough using a disposable account |

The [`docs/screenshots/`](docs/screenshots/) folder currently contains only a capture checklist and `.gitkeep`.

## Deployment

There are no provider deployment manifests or production endpoint URLs in the repository. This is an outline, not a claim that a live deployment exists.

1. **Supabase:** Create a project, configure Auth redirect URLs, apply pending migrations, and seed the course and exam bank.
2. **API:** Deploy the `server` workspace to a Node-capable host. Configure Supabase, Judge0, port, and CORS settings in its secret manager. Keep the API process available because timed-exam expiry processing runs there.
3. **Client:** Build the `client` workspace and configure `VITE_API_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY`. Configure an SPA fallback for `/verify/:certificateId`.
4. **CORS/Auth:** Set the API's allowed web origin and add the deployed frontend URL to Supabase Auth's allowed redirects.
5. **Before production:** Test password recovery, PDF download, public certificate verification, grader connectivity, exam autosave, expiry, and auto-submit in the target environment.

## Troubleshooting

<details>
<summary><strong>Common setup and runtime issues</strong></summary>

### Node or package installation errors

Use Node.js `20.19+` or `22.13+`; then reopen PowerShell and run `npm ci`.

```powershell
node --version
npm --version
```

### Vite cannot load a newly installed editor chunk

Restart Vite and clear its dependency cache:

```powershell
npm run clean:vite
npm run dev:client
```

### Client says Supabase is not configured

Check `client\.env` for `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then restart Vite. Never put the service-role key in the client file.

### API reports invalid Supabase configuration

Check `server\.env` for `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`, all from the same project. The API also supports root `.env` as a compatibility fallback.

### Browser requests fail with CORS

Set `CORS_ORIGIN` (or legacy `WEB_ORIGIN`) to the exact frontend origin, including scheme and port. Restart the API after changing it.

### Password reset returns to the wrong page

Add the current frontend origin to Supabase Auth's allowed redirect URLs. Local development uses `http://localhost:5173`.

### Supabase CLI cannot apply migrations

Run `npx supabase login`, verify the linked project, and inspect `npx supabase migration list`. Do not edit or rerun migrations already applied.

### A seed reports missing credentials

Seed scripts read `server\.env` first and root `.env` as a fallback. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` there after confirming migrations are applied.

### Course code submission returns `502`

Check `JUDGE0_URL`, provider credentials, and `JUDGE0_PYTHON_LANGUAGE_ID`. Browser playground execution uses Pyodide and does not use this API.

### Exam start returns `503`

Apply migrations and run `npm run seed:exam-bank` to publish the required exam question bank and hidden coding tests.

### A day request returns `403`

The requested day is locked until the previous day reaches 100%. Finish all required server-tracked activities; changing client navigation cannot unlock it.

### Live integration tests are skipped

Configure the required `E2E_*` settings and `E2E_DEDICATED_SUPABASE_PROJECT=YES` for a disposable Supabase project and working grader. The suite creates and deletes test data.

</details>

### FAQ

<details>
<summary><strong>Frequently asked questions</strong></summary>

**Is there a live demo?**

No public deployment is configured in this repository. Run the application locally with your own Supabase project and grader.

**Does the Complete Course unlock or complete Roadmap days?**

No. It is a separate track and its progress does not affect core day completion, rewards, streaks, or exam eligibility.

**Does running code in the playground count toward course completion?**

No. Pyodide playground runs are practice only. Required coding challenges are graded by the API using the configured Judge0-compatible service.

**Can I seed the content more than once?**

The documented seed scripts validate and upsert content and are intended to be safe to rerun. They do not delete learner activity.

**Where are the screenshots?**

They have not been captured yet. The gallery lists planned paths, not existing image files.

</details>

## Roadmap

These are not current features unless explicitly listed above:

- Publish and validate Complete Course batches beyond M7.
- Add browser end-to-end testing and screenshot automation.
- Run live Supabase/Judge0 acceptance tests in a dedicated CI environment.
- Add deployment manifests and production operations guidance.
- Consider a Piston adapter as an alternative grader; it is not currently integrated.
- Expand accessibility review, production monitoring, and rate limiting.

## Contributing

Contributions are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md) for branch, commit, and pull-request guidance. Keep changes focused, add tests for behavior changes, and never include real secrets or learner data.

## License

The repository contains an MIT license template. Before redistribution, replace the `[YEAR]` and `[AUTHOR NAME]` placeholders in [`LICENSE`](LICENSE) with the appropriate copyright information.

## Author and acknowledgements

The repository is maintained under [@amreshchaurasiyatechedu](https://github.com/amreshchaurasiyatechedu). No author name or website is specified in the repository.

Built with the open-source projects and services listed in [Technology Stack](#technology-stack). See their official documentation linked above.
