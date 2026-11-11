<div align="center">

# Python Mastery

### 15 Days to Python Pro

**Learn the fundamentals. Practice by writing code. Prove your progress in a server-graded final exam.**

[![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06b6d4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-20.19%2B%20%7C%2022.12%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20Auth-3ecf8e?logo=supabase&logoColor=white)](https://supabase.com/)
[![License](https://img.shields.io/badge/license-not--specified-lightgrey.svg)](#license)

**14 guided learning days** &nbsp;·&nbsp; **100% sequential progression** &nbsp;·&nbsp; **100-mark final exam**

</div>

---

> A full-stack Python learning platform for learners who want a structured path from fundamentals to a practical, assessed finish. Course progress is based on recorded activity—not a progress value supplied by the browser.

## Table of Contents

- [Project at a glance](#project-at-a-glance)
- [Learning experience](#learning-experience)
- [15-day learning roadmap](#15-day-learning-roadmap)
- [How progression works](#how-progression-works)
- [Final examination](#final-examination)
- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [Repository layout](#repository-layout)
- [Getting started on Windows](#getting-started-on-windows)
- [Environment variables](#environment-variables)
- [Available scripts](#available-scripts)
- [API reference](#api-reference)
  - [Authentication](#authentication)
  - [Learner and roadmap](#learner-and-roadmap)
  - [Progress and quizzes](#progress-and-quizzes)
  - [Coding and practice](#coding-and-practice)
  - [Exam](#exam-api)
  - [Certificates](#certificates)
  - [Administrator API](#administrator-api)
- [Screenshots and demo](#screenshots-and-demo)
- [Testing and acceptance](#testing-and-acceptance)
- [Security](#security)
- [Deployment](#deployment)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)
- [Author](#author)

## Project at a glance

Python Mastery combines lessons, coding practice, quizzes, learner progress, and a gated final exam in a responsive web application. It is intended for Python beginners and learners looking for a structured refresher.

The repository contains a working full-stack application, curriculum data for Days 1–14, Supabase migrations, and automated API/domain tests. It is **not a hosted course service**: you configure and operate the Supabase project, Express API, and Judge0-compatible grader.

| | |
|---|---|
| Learning path | 14 sequential course days followed by a final exam |
| Progression | The server calculates completion from published activity |
| Practice | Pyodide in a browser Web Worker for playground challenges |
| Graded code | Judge0-compatible service for course and exam submissions |
| Current setup | Bring your own Supabase project and grader configuration |
| Live demo and screenshots | Not published or included in this repository |
| License | Not specified; see [License](#license) |

## Learning experience

| Area | What is implemented |
|---|---|
| **Learn** | Dashboard, sequential roadmap, daily objectives, theory sections, examples, practice prompts, coding challenges, quizzes, and day tests. |
| **Practice** | Monaco-based Python editor, sample code, visible tests, output and error display, and Pyodide execution in a Web Worker with a five-second worker limit. |
| **Assess** | Server-recorded quizzes and course coding submissions; the regular quiz pass threshold is 70%. |
| **Take the final** | A randomized 100-mark exam, available after all 14 course days are complete, with a 90-minute server-side timer and hidden coding tests. |
| **Earn and verify** | PDF certificate for a passing exam and a public certificate verification page. |
| **Administer** | Admin-only course content management, learner progress and exam-result views, and audited progress reset. |
| **Protect learner data** | Supabase Auth, API token and role checks, PostgreSQL Row Level Security, server-validated progress, and isolated grading through Judge0. |

The playground has three built-in challenges. Its visible-test results are recorded for practice history but do **not** count toward course-day completion. Course and exam coding challenges use the configured Judge0-compatible service.

### Seeded course content

Each seeded day currently has three theory sections, five practice prompts within the theory content, a 10-question quiz, a five-question day test, and two coding challenges with at least three test cases each. The curriculum is stored in [`supabase/seeds/curriculum.json`](supabase/seeds/curriculum.json), not in UI components.

The seed does not contain the final-exam question bank or hidden exam tests. An administrator must create and publish those separately before an eligible learner can start the exam.

## 15-day learning roadmap

Days 1–14 are seeded learning days. Day 15 is the final examination, not a lesson.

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
| 15 | Final Examination | Randomized 100-mark exam, available after Days 1–14 are complete |

### Learning progression

```mermaid
flowchart LR
    D1["Day 1<br/>Foundations<br/>Open by default"] -->|100% complete| D2["Day 2<br/>Input and expressions"]
    D2 -->|100% complete| D3["Day 3<br/>Decisions"]
    D3 -->|100% complete| D4["Day 4<br/>Loops"]
    D4 -->|100% complete| D5["Day 5<br/>Strings"]
    D5 -->|100% complete| D6["Day 6<br/>Lists"]
    D6 -->|100% complete| D7["Day 7<br/>Collections"]
    D7 -->|100% complete| D8["Day 8<br/>Functions"]
    D8 -->|100% complete| D9["Day 9<br/>Errors and modules"]
    D9 -->|100% complete| D10["Day 10<br/>Files and data"]
    D10 -->|100% complete| D11["Day 11<br/>Comprehensions"]
    D11 -->|100% complete| D12["Day 12<br/>OOP"]
    D12 -->|100% complete| D13["Day 13<br/>Search and sort"]
    D13 -->|100% complete| D14["Day 14<br/>Integration"]
    D14 -->|all days complete| EXAM["Day 15<br/>Final exam<br/>90 min · 100 marks"]
```

## How progression works

1. **Day 1 is open by default.**
2. **Day N+1 unlocks only when Day N is 100% complete.** The server returns `403 Forbidden` when an authenticated learner directly requests a locked day.
3. **The database applies access controls too.** Row Level Security policies govern browser-role reads, while the API also checks the day unlock rule.
4. **The server calculates completion.** The SQL function `day_completion_percent(user_id, day_number)` calculates progress from published activities; clients cannot submit a completion percentage.
5. **The final exam requires all Days 1–14 at 100%.** The roadmap withholds exam availability until eligible, and the exam start endpoint independently checks eligibility.

Each published activity has equal weight in the day percentage:

| Activity | Counts as complete when |
|---|---|
| Theory section | The learner has marked the published section as read |
| Coding problem | A submission passes the server-side grader |
| Quiz or day test | A server-recorded attempt meets its pass threshold |

The completion function rounds down to a whole-number percentage and reports 0% if a day lacks a published section, coding problem, regular quiz, or day test. Reading theory alone cannot unlock the next day. Practice prompts and the standalone playground do not add completion credit.

## Final examination

The exam has 47 randomized questions and totals exactly 100 marks. Objective questions earn marks for correct answers. Each coding question earns its 10 marks only if all hidden test cases pass.

| Section | Questions | Marks each | Section marks |
|---|---:|---:|---:|
| Multiple choice | 20 | 1 | 20 |
| Variables, conditions, and loops | 10 | 2 | 20 |
| Lists, strings, and functions | 10 | 2 | 20 |
| Searching, sorting, and logic | 5 | 4 | 20 |
| Coding questions | 2 | 10 | 20 |
| **Total** | **47** | — | **100** |

| Exam rule | Implementation |
|---|---|
| Duration | 90 minutes; expiry is determined by the server |
| Pass mark | 40/100 |
| Attempts | One attempt per learner account, enforced by the database |
| Autosave | Answers save through the API on changes, with a 30-second backup interval |
| Expiry | The server's periodic expiry worker submits expired attempts |
| Coding grader | Hidden tests run through Judge0; Piston is not integrated |
| Certificate | Created by the database finalization function only after a passing score |

**Exam setup requirement:** The final-exam question bank is not included in the Days 1–14 seed. An administrator must add and publish sufficient questions in all five sections, plus hidden tests for the coding questions, before exam start succeeds.

## Architecture

```mermaid
flowchart LR
    subgraph Browser["Learner browser"]
        UI["React + Vite application"]
        AUTH["Supabase Auth SDK"]
        PY["Pyodide Web Worker<br/>playground practice only"]
    end

    subgraph Services["Configured services"]
        API["Express API"]
        DB[("Supabase PostgreSQL<br/>RLS · progress · exam data")]
        JUDGE["Judge0-compatible grader<br/>course and exam code"]
    end

    UI <--> |"Sign-up, sign-in, session"| AUTH
    UI --> |"API requests with bearer token"| API
    API --> |"Validate access token"| AUTH
    API --> |"Trusted server-side queries"| DB
    UI --> |"Local visible-test execution"| PY
    API --> |"Code and hidden tests"| JUDGE
```

The API uses a Supabase service-role client for trusted database operations, so it performs its own authentication, role, day-unlock, and input checks. Browser access is separately constrained by RLS. Pyodide is for local practice only; course and exam submissions are graded by Judge0.

## Technology stack

| Area | Technology | Role |
|---|---|---|
| Frontend | React 19, TypeScript, Vite 7 | Single-page learning application |
| Styling and motion | Tailwind CSS 3, custom CSS, Framer Motion | Responsive theme and transitions |
| Code editor | Monaco Editor | Python editing experience |
| Browser practice runtime | Pyodide 0.27.7 in a Web Worker | Runs visible-test practice in the learner's browser |
| Backend | Node.js, TypeScript, Express 5 | Authentication checks, progress, content, and exam APIs |
| Database and authentication | Supabase PostgreSQL, Supabase Auth, RLS | User accounts, course content, progress, and results |
| Server-side Python grading | Judge0-compatible API | Course coding challenges and exam hidden tests |
| PDF generation | PDFKit | Passed-exam certificate downloads |
| Input validation | Zod | API request and admin-content validation |

## Repository layout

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
├── .env.example            # Legacy API/seed fallback template
├── package.json            # npm workspaces and root scripts
└── README.md
```

## Getting started on Windows

### Prerequisites

- Windows 10/11 and PowerShell.
- Node.js **20.19+ or 22.12+** and npm. Node.js 22 LTS is recommended.
- A Supabase project. The commands below use the Supabase CLI through `npx`.
- A Judge0-compatible endpoint for server-graded coding. An API key is needed only if your provider requires one.

### 1. Clone and install

```powershell
git clone https://github.com/amreshchaurasiyatechedu/python-mastery-15.git
Set-Location python-mastery-15
npm install
```

The root `npm install` installs the client, API, and shared contracts workspaces from the root lockfile.

### 2. Create and link your Supabase project

Create a project in the Supabase dashboard. Keep the service-role key private.

```powershell
npx supabase login
$projectRef = Read-Host "Enter your Supabase project reference"
npx supabase link --project-ref $projectRef
npx supabase db push
```

`db push` applies the ordered SQL migrations in `supabase/migrations/`, including the schema, RLS policies, progress functions, exam functions, and admin reset function.

In Supabase Auth settings, configure email/password sign-up as desired and add `http://localhost:5173` to allowed redirect URLs for password-reset links.

### 3. Configure local environment files

```powershell
Copy-Item client\.env.example client\.env
Copy-Item server\.env.example server\.env
notepad client\.env
notepad server\.env
```

Set both Supabase URLs and public anon/publishable keys to the same project. Put `SUPABASE_SERVICE_ROLE_KEY` and Judge0 settings in `server\.env` only. **Never** put the service-role key in `client\.env`.

### 4. Seed Days 1–14

The seed command reads `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from `server\.env`, or from the root `.env` as a backwards-compatible fallback:

```powershell
npm run seed:curriculum
```

The script validates and publishes the curriculum from `supabase/seeds/curriculum.json`. It does **not** seed the final-exam question bank.

### 5. Start the API and frontend

Start both development servers together:

```powershell
npm run dev
```

The Vite client listens at `http://localhost:5173`, and the Express API listens at `http://localhost:3001`. To start them in separate PowerShell windows, run one command in each:

```powershell
npm run dev:server
```

```powershell
npm run dev:client
```

The frontend reads `client\.env`; the API and seed script read `server\.env`. The API also supports the legacy root `.env` as a fallback.

### 6. Bootstrap the first administrator

After signing up and creating the profile, identify the intended administrator's UUID in Supabase Auth and run this trusted SQL in the Supabase SQL editor:

```sql
update public.profiles
set role = 'admin'
where user_id = 'REPLACE_WITH_TRUSTED_USER_UUID'
  and role = 'student';
```

There is deliberately no public role-promotion endpoint.

## Environment variables

Templates: [`client/.env.example`](client/.env.example) and [`server/.env.example`](server/.env.example). Values beginning with `VITE_` are compiled into the browser and must be public values only.

| Variable | Used by | Description |
|---|---|---|
| `VITE_API_URL` | Client | Express API base URL; defaults to `http://localhost:3001`. |
| `VITE_SUPABASE_URL` | Client | Supabase project URL for browser authentication. |
| `VITE_SUPABASE_ANON_KEY` | Client | Public anon/publishable key; never use the service-role key here. |
| `SUPABASE_URL` | Server, seed script, E2E setup | Supabase project URL. |
| `SUPABASE_ANON_KEY` | Server | Public key used by the API's Supabase Auth client to validate access tokens. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server, seed script, E2E setup | Private server-side key for trusted database/auth-admin operations. |
| `API_PORT` | Server; overridden by integration test | Express listen port; defaults to `3001`. |
| `WEB_ORIGIN` | Server; overridden by integration test | Browser origin allowed for CORS; defaults to `http://localhost:5173`. |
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

The browser practice runtime loads Pyodide 0.27.7 from jsDelivr. Its URL is fixed in `client/src/python.worker.ts`, not configured through an environment variable.

## Available scripts

Run root scripts from the repository root. Workspace scripts can be run with `npm run <script> --workspace <workspace-name>`.

| Workspace | Command | Purpose |
|---|---|---|
| Root | `npm run dev` | Starts API and Vite client together; stops both if either exits. |
| Root | `npm run dev:server` | Starts the Express API in watch mode. |
| Root | `npm run dev:client` | Starts the Vite development server. |
| Root | `npm run start:server` | Starts the compiled API from `server/dist`; build first. |
| Root | `npm run seed:curriculum` | Seeds and publishes Days 1–14. |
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

## API reference

Express routes are prefixed with `/api` unless a different prefix is shown. Authenticated endpoints require `Authorization: Bearer <access_token>`. Request bodies are JSON. Invalid request data normally returns `400`; errors use `{ "error": "message" }`.

### Authentication

Authentication is implemented by the Supabase browser SDK, not by custom Express auth endpoints.

| SDK call | Auth required | Request | Result and errors |
|---|---:|---|---|
| `signUp` | No | `{ email, password }` | Creates the account. If email confirmation is enabled, the UI asks the learner to confirm before signing in. Supabase reports invalid credentials or account state. |
| `signInWithPassword` | No | `{ email, password }` | Returns a Supabase session used as the API bearer token; invalid credentials are reported by Supabase. |
| `signOut` | Yes | Current Supabase session | Clears the browser session; Supabase errors are shown in the UI. |
| `resetPasswordForEmail` | No | `{ email, redirectTo: window.location.origin }` | Sends a reset link if eligible; the UI uses a non-enumerating confirmation message. |
| `updateUser` | Recovery session | `{ password }` | Updates the password; provider validation errors are shown in the UI. |

### Learner and roadmap

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `GET` | `/api/roadmap` | Yes | None | `{ days: [{ dayNumber, title, summary, unlocked, completionPercent }], examAvailable?: true }`. `examAvailable` is omitted until all 14 days are complete. |
| `GET` | `/api/dashboard` | Yes | None | Server-derived current day, completion, streak, unique passed problems, quiz average, active learning time, exam status/score, and certificate ID. |
| `GET` | `/api/day/:dayNumber` | Yes | Day number 1–15 | Day details, published theory sections and coding problems, and caller progress. `400` invalid day; `403` if locked; `404` if unpublished or not a course day. |
| `POST` | `/api/learning-time/heartbeat` | Yes | `{ sessionId: UUID, dayNumber?: 1..14 \| null }` | `{ activeSeconds }`; server computes elapsed time and caps each heartbeat interval at 90 seconds. |
| `GET` | `/health` | No | None | `{ status: "ok" }` API health response. |

### Progress and quizzes

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `POST` | `/api/progress/section` | Yes | `{ sectionId: UUID }` | `{ completionPercent }`; `404` for unpublished/missing section; `403` if its day is locked. |
| `GET` | `/api/day/:dayNumber/assessments` | Yes | Day number 1–14 | Published quiz/day-test questions, choices, difficulty, and pass mark; no correct answers. `400` invalid day; `403` if locked. |
| `POST` | `/api/progress/quiz/answer` | Yes | `{ quizId: UUID, questionId: UUID, answer: string }` | Immediate `{ questionId, correct, correctAnswer, explanation }` feedback. `400` if answer is not an option; `403` if its day is locked. |
| `POST` | `/api/progress/quiz` | Yes | `{ quizId: UUID, answers: { [questionId]: answer } }` | `{ scorePercent, passed, passPercent, completionPercent, review }`; server grades and records attempts. Regular quizzes use a fixed 70% pass mark. `400` incomplete/foreign answers; `403` if locked. |

### Coding and practice

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `POST` | `/api/progress/coding` | Yes | `{ codingProblemId: UUID, code: string }` | `{ passed, completionPercent }`; hidden tests run through Judge0 and a passing result is recorded. `403` if the problem's day is locked; `502` if the grader is unavailable. |
| `POST` | `/api/practice/submissions` | Yes | `{ challengeKey, code, executionStatus, testResults }` for one of three allowlisted playground challenges | `201 { id, passedTests, totalTests, executionStatus, submittedAt }`. Test outputs are client-produced and do not count for course unlocks. `400` for invalid payload. |

### Exam API

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `GET` | `/api/exams/final/eligibility` | Yes | None | `{ eligible, completedDays, totalDays, remainingProgressPercent, remainingDays }`; progress only, no exam questions. |
| `POST` | `/api/exams/final/start` | Yes | None | `201` with a server-created attempt, expiry, randomized questions/options, saved answers, and no correct answers. `403` if course is incomplete; `409` if the account used its attempt; `503` if the exam bank is incomplete. |
| `GET` | `/api/exams/final/current` | Yes | None | `{ attempt: null }` or the caller's attempt. A timed-out attempt is submitted/graded when checked. |
| `PUT` | `/api/exams/final/:attemptId/answers` | Yes | `{ questionId: UUID, answer: string }` | `{ saved: true }`; `400` if the question is not in the attempt; `404` unknown attempt; `409` if submitted/expired. |
| `POST` | `/api/exams/final/:attemptId/submit` | Yes | None | `{ attempt }` with server-calculated score, pass status, section marks, review, coding test totals, weak areas, and certificate ID if passed. `404` unknown attempt; `409` if not ready to submit. |

### Certificates

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `GET` | `/api/verify/:certificateId` | No | 24-character certificate ID | `{ verified: false }` or `{ verified, certificateId, studentName, score, issuedAt }`; invalid/missing IDs return `verified: false`. |
| `GET` | `/api/certificates/:certificateId/pdf` | Yes | 24-character certificate ID | PDF for certificate owner or admin. `403` if caller is neither; `404` if no passed certificate exists. |

The public web page is `/verify/:certificateId`; it calls the public verification endpoint above.

### Administrator API

Every `/api/admin/*` route requires a valid Supabase session and a database profile role of `admin`. Content bodies are validated on the server; resource IDs must be UUIDs.

#### Content request shapes

The create and update routes use these fields:

| Resource | Required JSON fields and constraints |
|---|---|
| Lesson | `{ day_number, title, summary, position, published }` |
| Lesson section | `{ lesson_id, day_number, title, body, position, published }` |
| Quiz | `{ day_number, quiz_type, title, pass_percent, position, published }`; `quiz_type` is `quiz` or `day_test`; regular quizzes must use `70`. |
| Course question | `{ quiz_id, position, prompt, options, correct_answer, points, difficulty, explanation, published }`; four options, with `correct_answer` matching one. |
| Exam question | `{ category, prompt, options, correct_answer, published }`; objective questions need four choices and a matching answer; coding questions require `options` and `correct_answer` to be `null`. |
| Coding problem | `{ day_number, title, prompt, starter_code, position, published }`; day number is 1–14. |
| Test case | `{ coding_problem_id, exam_question_id, stdin, expected_stdout, position }`; exactly one parent ID must be non-null. |

#### Endpoints

| Method | Path | Request | Response and errors |
|---|---|---|---|
| `GET` | `/api/admin/session` | None | `{ isAdmin: true }`; `403` if profile is not an admin. |
| `GET` | `/api/admin/content` | None | `{ days, lessons, sections, quizzes, questions, examQuestions, codingProblems, testCases }`. |
| `GET` | `/api/admin/students?page=N` | Optional page, 1–1000 | `{ page, nextPage, students }`; up to 100 accounts with summary progress and exam status per page. |
| `GET` | `/api/admin/students/:userId/progress` | User UUID | Student profile, all 14 day percentages, streak, learning time, quiz/coding history, exam attempt; `404` if account does not exist. |
| `POST` | `/api/admin/students/:userId/reset` | Empty JSON body | Clears learning/practice/exam history and certificates, and records the action in the audit log. Cannot reset an admin or oneself. `400` invalid target; `403` unauthorized; `404` student not found. |
| `GET` | `/api/admin/exam-results?page=N` | Optional page, 1–1000 | `{ page, results }`; up to 100 results per page. |
| `POST` | `/api/admin/lessons` | Lesson fields above | `201 { item }`; `400` invalid or conflicting content. |
| `PUT` / `DELETE` | `/api/admin/lessons/:id` | Validated lesson body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid data/ID; `404` missing item. |
| `POST` | `/api/admin/lesson-sections` | Lesson-section fields above | `201 { item }`; `400` invalid or conflicting content. |
| `PUT` / `DELETE` | `/api/admin/lesson-sections/:id` | Validated section body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid data/ID; `404` missing item. |
| `POST` | `/api/admin/quizzes` | Quiz fields above | `201 { item }`; regular quizzes must use 70% pass mark. |
| `PUT` / `DELETE` | `/api/admin/quizzes/:id` | Validated quiz body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid data/ID; `404` missing item. |
| `POST` | `/api/admin/questions` | Course-question fields above | `201 { item }`; exactly four options and a matching correct answer are required. |
| `PUT` / `DELETE` | `/api/admin/questions/:id` | Validated question body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid data/ID; `404` missing item. |
| `POST` | `/api/admin/exam-questions` | Exam-question fields above | `201 { item }`; objective questions need four options; coding questions need null choices/answer. |
| `PUT` / `DELETE` | `/api/admin/exam-questions/:id` | Validated exam-question body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid data/ID; `404` missing item. |
| `POST` | `/api/admin/coding-problems` | Coding-problem fields above | `201 { item }`; day number must be 1–14. |
| `PUT` / `DELETE` | `/api/admin/coding-problems/:id` | Validated coding-problem body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid data/ID; `404` missing item. |
| `POST` | `/api/admin/test-cases` | Test-case fields above | `201 { item }`; `400` invalid ownership/shape. |
| `PUT` / `DELETE` | `/api/admin/test-cases/:id` | Validated test-case body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid data/ID; `404` missing item. |

`PUT`/`DELETE` operations are provided for each of the seven content resources above. Admin resource create/update/delete failures caused by database constraints return a client error; unexpected server errors return `500`.

## Screenshots and demo

**No hosted demo or screenshots are currently published.** The following capture locations are planned, not existing image files. Use a disposable demo account and synthetic exam/certificate data; do not capture real email addresses, access tokens, API keys, or private learner information.

| Planned image path | Suggested capture |
|---|---|
| `docs/screenshots/dashboard.png` | Dashboard metrics, current day, and exam status |
| `docs/screenshots/roadmap-locks.png` | Roadmap showing locked and unlocked days |
| `docs/screenshots/editor.png` | Monaco editor, visible tests, and output |
| `docs/screenshots/exam.png` | Eligible exam UI with question navigator and timer |
| `docs/screenshots/result.png` | Exam result with section marks and review |
| `docs/screenshots/certificate.png` | Sample certificate PDF or public verification page using a test identity |

See the [`docs/screenshots/README.md`](docs/screenshots/README.md) capture checklist.

## Testing and acceptance

Run the local checks from PowerShell:

```powershell
npm run typecheck
npm test
npm run build
npm run test:e2e
```

The unit/domain suite covers progression rules, curriculum structure, quiz grading, practice-result normalization, exam score composition, result details, admin validation, and the 40-point pass threshold.

The opt-in suite in [`server/src/platform.e2e.test.ts`](server/src/platform.e2e.test.ts) exercises authenticated Express routes against a real, explicitly configured test Supabase project. It creates two disposable accounts, checks real Day 1 theory/quiz/coding activity through the API, uses trusted database fixtures for Days 2–14, then verifies a failing 0-point attempt issues no certificate and a passing 80-point attempt does. It also checks question count, total marks, section marks, result review, hidden answer omission, and public certificate verification.

The E2E suite **skips** unless its `E2E_*` variables are set and `E2E_DEDICATED_SUPABASE_PROJECT=YES`; it deletes its accounts and temporary exam-bank rows in cleanup. Apply migrations, seed Days 1–14, configure a working Judge0 endpoint, and use a **disposable** Supabase project. Never run this mutating suite against production.

### Acceptance checklist

- [x] Day 1 is open by default and Day 2 is locked at the beginning.
- [x] Reading theory alone does not unlock Day 2.
- [x] Passing all required Day 1 theory, coding, quiz, and day-test activities unlocks Day 2.
- [x] Later days unlock in order after the immediately preceding day is 100% complete.
- [x] The exam stays hidden until Days 1–14 are all complete; its start endpoint independently enforces eligibility.
- [x] The exam specification totals exactly 100 marks across 47 questions.
- [x] Server grading produces a score and section totals that add to 100; integration coverage checks 0/100 and 80/100 examples.
- [x] A certificate is created and publicly verifies only for a passing exam.
- [ ] Run the live end-to-end suite against a configured disposable Supabase/Judge0 environment. It has not been run against live services in this workspace.

The first six items have unit/domain coverage; the live acceptance flow requires the integration environment described above.

## Security

- Treat all client input as untrusted. Express routes validate request bodies, IDs, answer ownership, day access, and admin content using Zod and database checks.
- RLS is enabled on course and learner-data tables. Browser-role grants are intentionally limited; hidden question answers, hidden test cases, exam question assignments, and raw exam answers are not directly readable by browser roles.
- The API validates the Supabase bearer token on protected routes. Admin authorization is re-checked against `profiles.role` for every admin request.
- Progress is calculated from stored activity using database functions. Client-supplied progress percentages, quiz scores, coding pass flags, and exam scores are not authoritative.
- Exam payloads include prompts and choices only. Correct answers and hidden coding test cases remain server-side during an attempt; the server grades the submitted attempt.
- Practice Pyodide code runs in a browser Web Worker terminated after five seconds. This is a responsiveness limit, not a claim that arbitrary browser code is sandboxed by a security boundary.
- Course/exam code and corresponding tests are sent to the configured Judge0 service. Review that provider's data handling, and keep its private key on the API host.
- Never commit `.env` files or put `SUPABASE_SERVICE_ROLE_KEY`, Judge0 credentials, or E2E service keys in frontend configuration.
- The admin progress reset is destructive: it removes learner course, practice, quiz/coding, learning-time, streak, exam, and certificate history. It is restricted to admins and audited.

## Deployment

There are **no deployment manifests** for Vercel, the API host, or Supabase in this repository. The following is a deployment outline, not a preconfigured or currently live deployment.

1. **Supabase:** Create a project, configure Auth redirect URLs, apply migrations with `npx supabase db push`, and seed Days 1–14. Add and publish the separate exam question bank before enabling exams.
2. **Express API:** Deploy the `server` workspace to a Node.js-capable host you operate, such as Render, Railway, Fly.io, or another provider. Configure `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `JUDGE0_*`, `API_PORT`, and `WEB_ORIGIN` on that host. `WEB_ORIGIN` must match the deployed frontend origin. Keep the API process running because the expiry worker runs inside it.
3. **Frontend:** Deploy the Vite client to Vercel using the `client` workspace as the project root, or configure the monorepo build accordingly. Set `VITE_API_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY`. Configure an SPA fallback so `/verify/:certificateId` serves the client entry point.
4. **CORS and Auth:** Set API `WEB_ORIGIN` to the deployed frontend origin and add the production URL to Supabase Auth's allowed redirect URLs.

Before production use, test PDF downloads, public verification, password-reset redirects, Judge0 requests, and exam timeout/auto-submit behavior in the target deployment.

## Roadmap

These are planned improvements, not currently implemented capabilities:

- Add a versioned seed/import workflow for the final-exam question bank and hidden exam tests.
- Run the live acceptance suite against a dedicated Supabase and Judge0 test environment in CI.
- Add frontend/browser tests and screenshot-capture automation.
- Add a Piston adapter as an alternative to the current Judge0 integration.
- Add deployment manifests and production operations guidance for the Express API and Vercel frontend.
- Add admin workflows for day metadata and role assignment through a secure, audited process.
- Add accessibility review and production monitoring/rate limiting for authentication and grading endpoints.

## Contributing

Contributions are welcome. Before opening a pull request:

1. Keep changes scoped; never commit environment files, private keys, or real learner data.
2. Run `npm run typecheck`, `npm test`, and `npm run build`.
3. Run `npm run test:e2e` only with a disposable Supabase/Judge0 environment.
4. Update this README when routes, scripts, setup, environment variables, or verified product behavior changes.

A separate `CONTRIBUTING.md` guide is **planned**.

## License

**No license is currently specified.** The repository has no `LICENSE` file. Add a license and confirm its terms before redistributing this project.

## Author

- **Name:** Amresh Chaurasiya
- **Website:** Not provided
- **GitHub:** [@amreshchaurasiyatechedu](https://github.com/amreshchaurasiyatechedu)
