<div align="center">

# Python Mastery — 30 Days to Python Pro

### Learn Python one focused day at a time.

Build foundations through lessons and coding practice, then qualify for a server-graded final exam by completing the course.

[![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06b6d4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-20.19%2B%20%7C%2022.13%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20Auth-3ecf8e?logo=supabase&logoColor=white)](https://supabase.com/)
[![License](https://img.shields.io/github/license/amreshchaurasiyatechedu/python-mastery-15)](LICENSE)
[![CI](https://github.com/amreshchaurasiyatechedu/python-mastery-15/actions/workflows/ci.yml/badge.svg)](https://github.com/amreshchaurasiyatechedu/python-mastery-15/actions/workflows/ci.yml)
[![Last commit](https://img.shields.io/github/last-commit/amreshchaurasiyatechedu/python-mastery-15)](https://github.com/amreshchaurasiyatechedu/python-mastery-15/commits/main)

**29 guided learning days** &nbsp;·&nbsp; **Sequential, server-calculated progress** &nbsp;·&nbsp; **100-mark final exam**

</div>

---

> **Live demo:** Planned. This project has no public application deployment yet.<br>
> **Demo recording:** Planned. Capture a walkthrough at `docs/screenshots/demo.gif` when a demo environment is available.

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
  - [Learning](#learning)
  - [Practice](#practice)
  - [Exam](#exam)
  - [Admin](#admin)
  - [Security](#security)
- [30-Day Curriculum](#30-day-curriculum)
- [How the Unlock System Works](#how-the-unlock-system-works)
- [Final Exam Details](#final-exam-details)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Database ER Diagram](#database-er-diagram)
- [Exam Flow](#exam-flow)
- [Design Decisions](#design-decisions)
- [Project Structure](#project-structure)
- [Getting Started on Windows](#getting-started-on-windows)
- [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [API Reference](#api-reference)
- [Testing and Acceptance](#testing-and-acceptance)
- [Security Notes](#security-notes)
- [Screenshots](#screenshots)
- [Deployment](#deployment)
- [FAQ and Troubleshooting](#faq-and-troubleshooting)
- [Roadmap and Future Improvements](#roadmap-and-future-improvements)
- [Contributing](#contributing)
- [License](#license)
- [Author](#author)
- [Acknowledgements](#acknowledgements)

## Overview

**Python Mastery — 30 Days to Python Pro** is a full-stack learning and examination platform for Python beginners and learners who want a structured refresher. The course presents Days 1–29 as sequential learning units; Day 30 is the final examination.

The repository includes a React application, Express API, Supabase migrations, curriculum seed data, a browser practice runtime, server-side code-grading integration, and automated tests. It is not a hosted course service: operators provide and configure Supabase, the Express API, and a Judge0-compatible grader.

| Project status | Details |
|---|---|
| Learning content | Curriculum v2 is defined in `supabase/seeds/curriculum_plan_30_days.json` and mapped to the Concept Library by `supabase/seeds/concept_course_days.json`. |
| Final exam bank | Seeded separately from `supabase/seeds/exam_bank_30_days.json`; objective answers and hidden coding tests remain server-side. |
| Practice runner | Pyodide 0.27.7 is loaded from jsDelivr in a browser Web Worker. |
| Server code grader | Judge0-compatible endpoint. Piston is not integrated. |
| Live demo and screenshots | Planned; no public demo or screenshot images are included. |
| Deployment | No provider deployment manifests or production deployment are included. |

## Key Features

### Learning

- Landing page, sign-up/login, password reset and recovery through Supabase Auth.
- Dashboard with current day, course progress, streaks, passed coding problems, quiz average, learning time, and exam status.
- Roadmap with per-day progress and locked/unlocked states.
- Day pages with a clear goal, estimated time, build outcome, progress-based encouragement, and a Theory → Practice → Quiz → Day test map.
- A fixed, keyboard-shortcut-accessible day To-do drawer with a server-confirmed checklist, responsive layouts, visible focus, and reduced-motion support.
- A student-only progress dashboard with accessible charts, session history, and a private calendar for tagged notes, pins, lesson/concept links, and reminders; none of these features changes completion or rewards.
- Day completion calculated from server-tracked theory, example, challenge, recap, quiz, test, and assignment activity.
- Concept Library with search, day/difficulty filters, per-concept examples, quick quizzes, and next/previous navigation. Current seed data includes 47 concepts and 235 practice problems.
- A separate Complete Course track with server-graded topic quizzes and module tests; its progress is isolated from Roadmap completion, rewards, and final-exam eligibility. The M7 module batch is the first published content; other modules remain marked Coming next until their batches are validated.
- Server-earned XP and five learner levels, with an animated progress bar, badge shelf, and unlock celebrations.
- A lazy-loaded, reduced-motion-aware 3D accent on the public/auth hero, Dashboard progress card, and achievement celebrations, with CSS fallbacks on low-power and small-screen devices.
- Daily goal progress, a 35-day activity heatmap, weekly streak freeze, anonymous weekly leaderboard with opt-out, and due revision flashcards.
- Dashboard weak-topic summaries based on questions saved after incorrect quiz answers.

### Practice

- Monaco-based playground with three built-in Python challenges, sample code, visible tests, output, and error display.
- Pyodide runs in a browser Web Worker. The client terminates the worker after five seconds of user-code execution.
- Playground submissions are recorded as practice history; their client-run test outcomes do not count toward course completion.
- Day challenge samples run in the browser; submissions are graded by the configured Judge0-compatible service against server-held hidden tests.
- Optional Days 5, 9, and 14 mini projects are submitted to the API and graded using their seeded tests; they do not count toward day completion.
- Per-problem hints are delivered by the API after an XP balance check and fixed 5 XP debit per hint tier.
- Common Python tracebacks have prewritten English/Hinglish explanations, and a small educational visualizer steps through supported assignment, list, and loop snippets without executing arbitrary code.
- The editor can show browser-side results from the visible practice tests; those results do not affect server-calculated course completion.
- Scalable practice-list and concept-problem APIs regrade submitted concept problems through Judge0 before recording history. The concept seed currently has 47 concepts and 235 practice problems, kept separate from course completion and the exam bank; Beyond-track content does not affect sequential course unlocking.

### Exam

- The final exam remains unavailable until all 29 course days are at 100%.
- Starting an exam creates a randomized, one-attempt exam with a 90-minute server-side expiry.
- Exam answers are saved through the API on changes, with a 30-second backup interval.
- Expired attempts are submitted by the API process's periodic expiry worker.
- Server-side objective grading and Judge0 hidden-test grading produce the score, section breakdown, review, and weak areas.
- A PDF certificate is issued only when the final score is at least 40/100; public certificate verification is available.

### Complete Course

- The separate 14-module catalog is seeded from `supabase/seeds/complete_course_modules.json`.
- M7's module and topic data lives in `supabase/seeds/complete_course_m7.json`; its six topics include 15 examples, 30 practice questions, 24 topic-quiz questions, and a 12-question module test.
- Topic quiz and module-test answers are graded by Express. RLS exposes only published lesson content and each learner's own separate-track progress; correct answers are never returned before submission.
- The new track never affects 30-day unlocks, day completion, XP, badges, streaks, certificates, or exam eligibility. Pyodide remains browser-worker-only; local environment work shows Windows PowerShell instructions.

### Admin

- Admin routes check the database-backed `profiles.role`.
- Create, edit, and delete lessons, lesson sections, quizzes, course questions, exam questions, coding problems, test cases, concepts, concept examples/quizzes, practice problems, and practice tests.
- Paginated account summaries, learner progress details, exam-result views, learning analytics, and audited progress reset.
- The first administrator is promoted using trusted SQL; there is no public role-promotion endpoint or role-editing screen.

### Security

- Supabase Auth sessions are validated by the Express API on protected routes.
- PostgreSQL Row Level Security (RLS) restricts browser-role access; the API separately checks role and day access.
- Completion and exam eligibility come from database functions and stored activity, not client-supplied scores or percentages.
- XP, levels, badges, streaks, and hint costs are derived or validated by the server/database; API request schemas reject client-supplied reward values.
- Exam answer keys, question assignments, and hidden coding test cases are not included in the start payload.
- The Supabase service-role key and Judge0 credentials are server-only.

### Seeded curriculum inventory

Each learning day has three server-graded coding challenges, linked runnable or local-run examples, a 10-question quiz, and a mini assignment. Days 2–29 begin with five recap questions from the prior day (Day 1 skips the recap). Regular days have four or five theory sections and a five-question completion test; checkpoint Days 11 and 20 use a 25-question mixed test, and Day 29 uses a 50-question mock. Checkpoint days do not add new theory.

The final-exam bank is seeded separately after the learning curriculum. It includes at least three times the drawn question count in every section and hidden tests for six coding questions.

## 30-Day Curriculum

Days 1–29 are learning days, estimated at about two hours each. Day 30 is the final examination, not a lesson.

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
| 11 | Checkpoint 1: Days 1–10 revision and mixed timed test |
| 12 | Strings: indexing, slicing, and methods |
| 13 | Lists, list methods, and sorting |
| 14 | List comprehensions, nested lists, and matrices |
| 15 | Tuples and sets |
| 16 | Dictionaries |
| 17 | Functions: `def`, parameters, and `return` |
| 18 | Default/keyword arguments, `*args`, `**kwargs`, scope, and `lambda` |
| 19 | Recursion and built-ins: `map`, `filter`, `zip`, and `enumerate` |
| 20 | Checkpoint 2: Days 11–19 revision and mixed test |
| 21 | Pattern programming |
| 22 | Factorial, prime, Fibonacci, palindrome, Armstrong, GCD, and LCM |
| 23 | Linear/binary search and an introduction to complexity |
| 24 | Bubble, selection, and insertion sort; merge/quick sort overview |
| 25 | `math`, `random`, `datetime`, `pip`, and virtual environments |
| 26 | Text files, CSV, JSON, and exception handling |
| 27 | Classes, objects, constructors, methods, and an inheritance introduction |
| 28 | Mixed logical coding practice with math, strings, and lists |
| 29 | Checkpoint 3: full review and 50-mark timed mock |
| 30 | Final examination: randomized 100-mark exam, available after Days 1–29 are complete |

The standard daily plan is 10 minutes of recap, 25 of theory, 20 of examples, 30 of coding practice, 15 of quiz, 10 of day test, and 10 of assignment (120 minutes total). Day 1 is 115 minutes because it skips recap; checkpoint Days 11 and 20 are 130 minutes, and Day 29 is 135 minutes. These estimates are informational and never gate progress.

## How the Unlock System Works

1. **Day 1 is open by default.**
2. **Day N+1 unlocks only when Day N reaches exactly 100% completion.** A direct authenticated request for a locked day returns `403 Forbidden`.
3. **Both API and database enforce access.** Express checks day access, and RLS course-read policies apply the unlock rule to browser-role queries.
4. **The server computes completion.** SQL function `day_completion_percent(user_id, day_number)` calculates progress using published activity; a client cannot submit a completion percentage.
5. **The exam requires all Days 1–29 at 100%.** Roadmap availability is withheld until eligible, and the exam start endpoint independently checks eligibility.

Completion is calculated from server-tracked activity. Each required published activity has equal weight:

| Activity | Counts as complete when |
|---|---|
| Theory section | The learner marks the published section as read. |
| Example | A runnable example matches its documented output, or a local-only example is marked reviewed. |
| Coding challenge | A submission passes all hidden tests on the server-side grader. |
| Warm-up, quiz, or day test | A server-recorded attempt reaches the assessment's pass mark. |
| Mini assignment | A non-empty response is saved through the API. |

The completion function rounds down to a whole-number percentage. A regular day must have its required sections, examples, three challenges, recap (except Day 1), quiz, day test, and assignment published before it can count as complete. Checkpoint days replace new theory with review activities and a larger mixed test. Time estimates are informational only and never affect completion or unlocks. Concept Library practice and the standalone playground do not add course completion credit.

## Final Exam Details

The exam has 47 randomized questions and totals exactly 100 marks. Objective questions earn marks for correct answers. Each coding question earns its 10 marks only if all hidden test cases pass.

| Section | Questions | Marks per question | Section marks |
|---|---:|---:|---:|
| Multiple choice | 20 | 1 | 20 |
| Variables, conditions, and loops | 10 | 2 | 20 |
| Lists, strings, and functions | 10 | 2 | 20 |
| Searching, sorting, and logic | 5 | 4 | 20 |
| Coding questions | 2 | 10 | 20 |
| **Total** | **47** | — | **100** |

- **Duration:** 90 minutes, enforced using server-side expiry.
- **Pass mark:** 40/100.
- **Attempts:** one attempt per learner account, enforced by the database.
- **Autosave:** on changes with a 30-second backup interval.
- **Expiry:** the server's periodic expiry worker submits expired attempts.
- **Coding grader:** Judge0-compatible service; Piston is not integrated.
- **Certificate:** created during database finalization only for a passing score.

**Before enabling the exam:** run `npm run seed:exam-bank` after applying the migrations. The idempotent seed publishes 92 MCQ, 32 variables/conditions/loops, 32 collections/functions, 16 search/sort/logic, and six coding questions; each coding question has six hidden tests.

## Tech Stack

| Area | Technology | Purpose |
|---|---|---|
| Frontend | React 19, TypeScript, Vite 7 | Single-page learning application |
| Styling and motion | Tailwind CSS 3, custom CSS, Framer Motion | Responsive UI and transitions |
| Code editor | Monaco Editor | Python editor experience |
| Browser practice runtime | Pyodide 0.27.7 in a Web Worker | Local execution for playground challenges |
| Backend | Node.js, TypeScript, Express 5 | Authentication checks, progress, content, and exam APIs |
| Database and authentication | Supabase PostgreSQL, Supabase Auth, RLS | Accounts, course content, progress, and results |
| Server-side grading | Judge0-compatible API | Course coding challenges and exam hidden tests |
| Certificate PDF | PDFKit | Passed-exam certificate download |
| Validation | Zod | API body, route input, and admin-content validation |
| Lint and tests | ESLint, TypeScript, Node test runner, Vitest | Static checks and API/client helper tests |

## Architecture

```mermaid
flowchart LR
    subgraph Browser["Learner browser"]
        UI["React + Vite client"]
        AUTH["Supabase Auth SDK"]
        PY["Pyodide Web Worker<br/>playground practice only"]
    end

    subgraph Hosted["Services configured by the operator"]
        API["Express API"]
        DB[("Supabase PostgreSQL<br/>RLS · progress · exam data")]
        JUDGE["Judge0-compatible service<br/>course and exam grading"]
    end

    UI <--> |"Sign-up, sign-in, session"| AUTH
    UI --> |"API requests with bearer token"| API
    API --> |"Validate Supabase access token"| AUTH
    API --> |"Trusted server-side queries"| DB
    UI --> |"Local visible-test practice"| PY
    API --> |"Code and hidden tests"| JUDGE
```

The API uses a Supabase service-role client for trusted database operations and therefore performs its own authentication, role, day-unlock, and input checks. Browser access is separately constrained by RLS. Pyodide is for playground practice; server-graded course and exam submissions go through Judge0. Piston support is **planned**, not implemented.

## Database ER Diagram

The diagram summarizes the tables and foreign-key relationships in the ordered SQL migrations. `auth.users` is managed by Supabase Auth; the remaining entities are in the `public` schema.

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "has"
    AUTH_USERS ||--o{ USER_SECTION_PROGRESS : "reads"
    LESSON_SECTIONS ||--o{ USER_SECTION_PROGRESS : "tracked by"
    DAYS ||--o{ LESSONS : "contains"
    LESSONS ||--o{ LESSON_SECTIONS : "contains"
    DAYS ||--o{ QUIZZES : "assesses"
    QUIZZES ||--o{ QUESTIONS : "contains"
    AUTH_USERS ||--o{ QUIZ_ATTEMPTS : "submits"
    QUIZZES ||--o{ QUIZ_ATTEMPTS : "records"
    DAYS ||--o{ CODING_PROBLEMS : "contains"
    CODING_PROBLEMS ||--o{ TEST_CASES : "has visible tests"
    AUTH_USERS ||--o{ CODING_SUBMISSIONS : "submits"
    CODING_PROBLEMS ||--o{ CODING_SUBMISSIONS : "receives"
    AUTH_USERS ||--o{ PRACTICE_SUBMISSIONS : "records"
    AUTH_USERS ||--o{ LEARNING_SESSIONS : "tracks"
    DAYS o|--o{ LEARNING_SESSIONS : "associates"
    AUTH_USERS ||--o| STREAKS : "has"
    AUTH_USERS ||--o{ DAY_PROGRESS : "has computed snapshots"
    DAYS ||--o{ DAY_PROGRESS : "summarized by"
    AUTH_USERS ||--o| EXAM_ATTEMPTS : "may start one"
    EXAM_ATTEMPTS ||--|{ EXAM_ATTEMPT_QUESTIONS : "selects"
    EXAM_QUESTIONS ||--o{ EXAM_ATTEMPT_QUESTIONS : "appears in"
    EXAM_ATTEMPT_QUESTIONS ||--o| EXAM_ANSWERS : "has answer"
    EXAM_QUESTIONS ||--o{ TEST_CASES : "has hidden tests"
    EXAM_ATTEMPTS ||--o| EXAM_RESULTS : "finalizes as"
    AUTH_USERS ||--o{ EXAM_RESULTS : "receives"
    EXAM_RESULTS ||--o| CERTIFICATES : "may issue"
    AUTH_USERS ||--o{ CERTIFICATES : "owns"
    AUTH_USERS ||--o{ ADMIN_AUDIT_LOG : "acts as admin"
    AUTH_USERS o|--o{ ADMIN_AUDIT_LOG : "is reset subject"
    AUTH_USERS ||--o{ XP_EVENTS : "earns"
    AUTH_USERS ||--o{ USER_BADGES : "unlocks"
    BADGES ||--o{ USER_BADGES : "awarded as"
    AUTH_USERS ||--o{ DAILY_GOALS : "tracks"
    AUTH_USERS ||--o{ HINTS_USED : "spends XP on"
    CODING_PROBLEMS ||--o{ HINTS_USED : "has hints"
    AUTH_USERS ||--o{ REVISION_CARDS : "reviews"
    QUESTIONS ||--o{ REVISION_CARDS : "is scheduled"
    DAYS ||--o{ MINI_PROJECTS : "offers"
    AUTH_USERS ||--o{ MINI_PROJECT_SUBMISSIONS : "submits"
    MINI_PROJECTS ||--o{ MINI_PROJECT_SUBMISSIONS : "receives"

    AUTH_USERS {
        uuid id PK
    }
    PROFILES {
        uuid user_id PK, FK
        text display_name
        text role
    }
    DAYS {
        smallint day_number PK
        text title
        boolean published
    }
    LESSONS {
        uuid id PK
        smallint day_number FK
        text title
        boolean published
    }
    LESSON_SECTIONS {
        uuid id PK
        uuid lesson_id FK
        smallint day_number
        text title
        boolean published
    }
    USER_SECTION_PROGRESS {
        uuid user_id PK, FK
        uuid section_id PK, FK
        timestamptz completed_at
    }
    QUIZZES {
        uuid id PK
        smallint day_number FK
        text quiz_type
        smallint pass_percent
    }
    QUESTIONS {
        uuid id PK
        uuid quiz_id FK
        jsonb options
        jsonb correct_answer
    }
    QUIZ_ATTEMPTS {
        uuid id PK
        uuid user_id FK
        uuid quiz_id FK
        smallint score_percent
        boolean passed
    }
    CODING_PROBLEMS {
        uuid id PK
        smallint day_number FK
        text title
    }
    TEST_CASES {
        uuid id PK
        uuid coding_problem_id FK
        uuid exam_question_id FK
        text expected_stdout
    }
    CODING_SUBMISSIONS {
        uuid id PK
        uuid user_id FK
        uuid coding_problem_id FK
        boolean passed
    }
    DAY_PROGRESS {
        uuid user_id PK, FK
        smallint day_number PK, FK
        smallint completion_percent
        timestamptz completed_at
    }
    STREAKS {
        uuid user_id PK, FK
        integer current_streak
        integer longest_streak
    }
    LEARNING_SESSIONS {
        uuid session_id PK
        uuid user_id FK
        smallint day_number FK
        integer active_seconds
    }
    PRACTICE_SUBMISSIONS {
        uuid id PK
        uuid user_id FK
        text challenge_key
        jsonb test_results
    }
    EXAM_QUESTIONS {
        uuid id PK
        text category
        jsonb options
        jsonb correct_answer
    }
    EXAM_ATTEMPTS {
        uuid id PK
        uuid user_id FK
        text state
        timestamptz ends_at
        smallint score
    }
    EXAM_ATTEMPT_QUESTIONS {
        uuid attempt_id PK, FK
        uuid question_id PK, FK
        smallint position
    }
    EXAM_ANSWERS {
        uuid attempt_id PK, FK
        uuid question_id PK, FK
        text answer
    }
    EXAM_RESULTS {
        uuid id PK
        uuid attempt_id FK
        uuid user_id FK
        smallint score
        jsonb details
    }
    CERTIFICATES {
        uuid id PK
        uuid user_id FK
        uuid exam_result_id FK
        text certificate_code
    }
    ADMIN_AUDIT_LOG {
        uuid id PK
        uuid actor_user_id FK
        uuid subject_user_id FK
        text action
    }
    XP_EVENTS {
        uuid id PK
        uuid user_id FK
        text event_type
        text activity_key
        integer amount
    }
    BADGES {
        text code PK
        text title
        text description
    }
    USER_BADGES {
        uuid user_id PK, FK
        text badge_code PK, FK
        timestamptz unlocked_at
    }
    DAILY_GOALS {
        uuid user_id PK, FK
        date goal_date PK
        integer active_seconds
        timestamptz completed_at
    }
    HINTS_USED {
        uuid user_id PK, FK
        uuid coding_problem_id PK, FK
        smallint hint_level PK
    }
    REVISION_CARDS {
        uuid user_id PK, FK
        uuid question_id PK, FK
        timestamptz due_at
        integer repetitions
    }
    MINI_PROJECTS {
        uuid id PK
        smallint day_number
        jsonb test_cases
    }
    MINI_PROJECT_SUBMISSIONS {
        uuid id PK
        uuid user_id FK
        uuid mini_project_id FK
        boolean passed
    }
```

The `day_progress` table is a server-maintained progress snapshot refreshed by activity triggers; the authoritative percentage is computed by `day_completion_percent`. See [Database design](docs/database.md) for table notes and migrations.

## Exam Flow

```mermaid
sequenceDiagram
    actor Learner
    participant Client as React client
    participant API as Express API
    participant DB as Supabase PostgreSQL
    participant Judge as Judge0

    Learner->>Client: Open final exam
    Client->>API: GET /api/exams/final/eligibility
    API->>DB: Check all 29 completion percentages
    DB-->>API: Eligible status and progress only
    API-->>Client: Eligibility (no questions)
    alt Not eligible
        Client-->>Learner: Show remaining course progress
    else Eligible
        Learner->>Client: Start one attempt
        Client->>API: POST /api/exams/final/start
        API->>DB: Verify eligibility; create 90-minute attempt
        DB-->>API: Randomized question assignment
        API-->>Client: Prompts, choices, expiry; no answer keys
        loop On answer changes and every 30 seconds
            Client->>API: PUT /api/exams/final/{attemptId}/answers
            API->>DB: Save answer for assigned question
            DB-->>API: Saved
            API-->>Client: { saved: true }
        end
        Learner->>Client: Submit, or timer expires
        Client->>API: POST /api/exams/final/{attemptId}/submit
        API->>DB: Claim attempt and load private answer keys/tests
        loop Coding questions
            API->>Judge: Run source against hidden tests
            Judge-->>API: Test outcomes
        end
        API->>API: Calculate total and section results
        API->>DB: Save result; issue certificate only if score >= 40
        DB-->>API: Finalized attempt and optional certificate
        API-->>Client: Score, review, weak areas, certificate ID if passed
        Client-->>Learner: Show result and certificate actions
    end
```

The browser displays a countdown based on the server-provided expiry. The server process also checks expired attempts every 10 seconds and submits them; server-side expiry remains authoritative.

## Design Decisions

| Decision | Rationale and limits |
|---|---|
| **Pyodide for the playground** | It runs practice Python in the browser, avoiding a server call for each local exercise. A Web Worker keeps the UI responsive and is terminated after five seconds. This timeout is not a security guarantee for arbitrary code. |
| **Server-side grading for course and exam code** | Hidden tests and answer keys must not be sent to a learner's browser. The API submits source to the configured Judge0-compatible execution service and records the result. The application does not run learner Python on its main Express process. |
| **Supabase RLS plus API authorization** | RLS limits browser-role access to a user's own records and unlocked published course content. The API uses a service-role key, which bypasses RLS; protected endpoints therefore independently validate the user, role, request, and unlock state. |
| **Database functions for progress and exam lifecycle** | Completion, unlock checks, one-attempt enforcement, answer persistence, and pass-only certificate issuance are centralized in SQL functions/constraints instead of trusting browser-calculated values. |

## Project Structure

```text
python-mastery/
├── .github/
│   ├── ISSUE_TEMPLATE/       # Bug and feature request forms
│   ├── workflows/            # GitHub Actions CI
│   └── pull_request_template.md
├── client/                   # React/Vite frontend
│   ├── src/                  # Screens, editor, API helpers, styles, and worker
│   └── .env.example          # Public Vite settings template
├── server/                   # Express API workspace
│   ├── src/                  # Routes, auth, progress, grading, certificates, and tests
│   ├── scripts/              # Curriculum seed script
│   └── .env.example          # Server and opt-in E2E settings template
├── packages/contracts/       # Shared TypeScript API types
├── supabase/
│   ├── migrations/           # Schema, RLS, functions, and incremental migrations
│   ├── seeds/                # Days 1–29 curriculum JSON batches
│   └── config.toml           # Supabase CLI configuration
├── docs/
│   ├── architecture.md       # Service and request-flow overview
│   ├── api.md                # Express API inventory
│   ├── database.md           # Schema and migration notes
│   └── screenshots/          # Capture checklist and future screenshots
├── .env.example              # Legacy API/seed fallback template
├── CHANGELOG.md
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── LICENSE
├── README.md
├── eslint.config.js
├── package.json              # npm workspaces and root scripts
└── package-lock.json
```

## Getting Started on Windows

### Prerequisites

- Windows 10/11 and PowerShell.
- Node.js **20.19+ or 22.13+** and npm. Node.js 22 LTS is recommended.
- A Supabase project. Commands below invoke the Supabase CLI through `npx`.
- A configured Judge0-compatible Python endpoint for course/exam coding. A provider key is needed only if required by that provider.

### 1. Clone and install

```powershell
git clone https://github.com/amreshchaurasiyatechedu/python-mastery-15.git
Set-Location python-mastery-15
npm ci
```

The root lockfile installs the client, API, shared contracts, and development tooling workspaces.

### 2. Create and link the Supabase project

Create a Supabase project in the Supabase dashboard. Keep the service-role key private.

```powershell
npx supabase login
$projectRef = Read-Host "Enter your Supabase project reference"
npx supabase link --project-ref $projectRef
npx supabase db push
```

`db push` applies the ordered SQL migrations in `supabase/migrations/`, including the schema, RLS policies, progress functions, exam lifecycle, and admin reset function.

In Supabase Auth settings, configure email/password sign-up as desired and add `http://localhost:5173` to allowed redirect URLs for password-reset links.

#### Apply the 30-day curriculum migration in SQL Editor

If applying migrations manually, check the project's migration history and apply any pending 30-day migrations in order: `202611140001_expand_course_to_30_days.sql` (if not already applied), `202611140002_restructure_30_day_curriculum.sql`, then `202611140003_30_day_gamification.sql`. For each pending migration, copy its **entire contents** into the Supabase SQL Editor and run it once. Do not edit or rerun already-applied migrations. Each ends with `notify pgrst, 'reload schema';`. Migration 002 resets derived `day_progress` snapshots only; raw activity history remains available. Neither migration changes the separate Complete Course / Modules track.

Use either `npx supabase db push` or the SQL Editor. If you apply a migration manually, reconcile the migration history before using `db push` later so the CLI does not try to apply it again.

Migration 003 adds server-awarded weekly badges and the pass-gated Course Finisher badge, while keeping superseded badge history and hiding those retired definitions from the active shelf.

The newer tagged-notes Calendar uses `student_notes` and the `/api/student-notes` routes; it is separate from the legacy `student_calendar_notes` table. If the notes migration is pending, apply `supabase/migrations/202611170001_student_notes.sql` once in the Supabase SQL Editor after the analytics/session migrations. Do not edit or rerun applied migrations. The SQL ends with `notify pgrst, 'reload schema';`. Notes are private and do not participate in progress or rewards.

Seeds do not delete learner activity. If a disposable test account needs a clean start, first verify its identity in the admin student list, then use the admin progress-reset action or `POST /api/admin/students/:userId/reset` with `{}`. **This permanently deletes that account's learning, practice, quiz, coding, exam, certificate, streak, and reward history and records an audit entry; never use it for an active learner.**

### 3. Configure local environment files

```powershell
Copy-Item client\.env.example client\.env
Copy-Item server\.env.example server\.env
notepad client\.env
notepad server\.env
```

Set the client and server Supabase URLs to the same project. Put `SUPABASE_SERVICE_ROLE_KEY` and Judge0 settings in `server\.env` only. Never copy a service-role key into `client\.env`.

### 4. Validate and seed the 29 learning days

Validate the concept library, each course batch, and the final exam without reading environment files or connecting to Supabase:

```powershell
npm run seed:concepts -- --validate-only
npm run seed:curriculum -- --batch=1 --validate-only
npm run seed:exam-bank -- --validate-only
```

After all migrations are applied, seed the shared Concept Library first. Then validate and seed each curriculum batch; repeat for batches 1–6. The commands read `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from `server\.env`, or from root `.env` as a backwards-compatible fallback:

```powershell
npm run seed:concepts
npm run seed:concepts -- --validate-only --course-batch=1
npm run seed:curriculum -- --batch=1 --validate-only
npm run seed:curriculum -- --batch=1
```

The concept seed contains 47 concepts, 188 quick-quiz questions, and 235 practice problems across six batches. Each concept has one Easy, two Medium, and two Hard problems; each problem has three visible and three hidden tests. Reference solutions and hidden practice tests are not sent to learners, and concept-practice results do not affect course completion.

The curriculum seed reads `supabase/seeds/curriculum_plan_30_days.json` and the Concept Library day mapping. Use `--batch=1` through `--batch=6` for Days 1–5, 6–10, 11–15, 16–20, 21–25, and 26–29. Each batch is independently validated and safely upserted; rerunning does not delete learner history. For each batch, run `npm run seed:curriculum -- --batch=N --validate-only` before `npm run seed:curriculum -- --batch=N`.

Seed and validate the final exam after the curriculum:

```powershell
npm run seed:exam-bank -- --validate-only
npm run seed:exam-bank
```

The exam seed reuses the validated Concept Library questions for the objective sections and adds six coding prompts with six hidden tests each. Its 30-day bank contains at least 3× the questions drawn for every section. Correct answers and hidden tests are not returned in the active exam payload.

### 5. Start the API and frontend

Start both development servers together:

```powershell
npm run dev
```

Vite listens on `http://localhost:5173`; Express listens on `http://localhost:3001`. To start them in separate PowerShell windows:

```powershell
npm run dev:server
```

```powershell
npm run dev:client
```

The frontend reads `client\.env`; the API and seed script read `server\.env`. The API and seed script also support root `.env` as a compatibility fallback.

### 6. Bootstrap the first administrator

After signing up and creating the profile, identify the intended administrator's UUID in Supabase Auth and run this trusted SQL in the Supabase SQL editor:

```sql
update public.profiles
set role = 'admin'
where user_id = 'REPLACE_WITH_TRUSTED_USER_UUID'
  and role = 'student';
```

There is deliberately no public role-promotion endpoint.

## Environment Variables

Templates: [`client/.env.example`](client/.env.example) and [`server/.env.example`](server/.env.example). Every variable in the templates has an explanatory comment. `VITE_` variables are included in browser bundles and must contain public values only.

| Variable | Where used | Description |
|---|---|---|
| `VITE_API_URL` | Client | Express API base URL; defaults to `http://localhost:3001`. |
| `VITE_SUPABASE_URL` | Client | Supabase project URL used by browser authentication. |
| `VITE_SUPABASE_ANON_KEY` | Client | Public anon/publishable key; never use the service-role key. |
| `SUPABASE_URL` | Server, seed script, E2E setup | Supabase project URL. |
| `SUPABASE_ANON_KEY` | Server | Public key used by the API's Supabase Auth client to validate access tokens. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server, seed script, E2E setup | Private server-side key for trusted database and auth-admin operations. |
| `API_PORT` | Server; overridden by E2E setup | Express listen port; defaults to `3001`. |
| `WEB_ORIGIN` | Server; overridden by E2E setup | Allowed browser origin for CORS; defaults to `http://localhost:5173`. |
| `JUDGE0_URL` | Server | Judge0-compatible Python submissions endpoint. |
| `JUDGE0_API_KEY` | Server | Optional provider API key. |
| `JUDGE0_RAPIDAPI_HOST` | Server | Optional RapidAPI host header. |
| `JUDGE0_PYTHON_LANGUAGE_ID` | Server | Judge0 language ID; defaults to `71`. |
| `E2E_DEDICATED_SUPABASE_PROJECT` | E2E tests only | Must equal `YES` to enable tests that create/delete users and exam content. Use a disposable project only. |
| `E2E_SUPABASE_URL` | E2E tests only | URL of the isolated Supabase test project. |
| `E2E_SUPABASE_ANON_KEY` | E2E tests only | Public key for signing in disposable test accounts. |
| `E2E_SUPABASE_SERVICE_ROLE_KEY` | E2E tests only | Private key used to create/delete disposable accounts and prepare server fixtures. |
| `E2E_JUDGE0_URL` | E2E tests only | Judge0-compatible endpoint used by live coding tests. |
| `E2E_JUDGE0_API_KEY` | E2E tests only | Optional API key for the test grader. |
| `E2E_JUDGE0_RAPIDAPI_HOST` | E2E tests only | Optional RapidAPI host for the test grader. |

The Pyodide 0.27.7 URL is fixed in `client/src/python.worker.ts`; it is not an environment variable. The root `.env.example` is a legacy server/seed fallback template.

## Available Scripts

Run root commands from the repository root. Workspace commands can be run with `npm run <script> --workspace <workspace-name>`.

| Workspace | Command | Purpose |
|---|---|---|
| Root | `npm run dev` | Starts API and Vite together; stops both if either exits. |
| Root | `npm run dev:server` | Starts the Express API in watch mode. |
| Root | `npm run dev:client` | Starts the Vite development server. |
| Root | `npm run start:server` | Starts the compiled API from `server/dist`; build first. |
| Root | `npm run seed:concepts` | Validates and upserts the Concept Library. |
| Root | `npm run seed:curriculum -- --batch=N` | Seeds one of six curriculum batches; omitting the option seeds all Days 1–29. |
| Root | `npm run seed:exam-bank` | Validates and upserts the final-exam question bank and hidden coding tests. |
| Root | `npm run lint` | Runs ESLint over supported JavaScript/TypeScript source. |
| Root | `npm run typecheck` | Builds shared contracts and type-checks API and frontend. |
| Root | `npm run build` | Builds shared contracts, API, and frontend. |
| Root | `npm test` | Runs API/domain tests and client unit/interaction tests. |
| Root | `npm run test:e2e` | Runs the gated Supabase/Judge0 integration suite, including private notes/session isolation; skips unless a dedicated project is configured. |
| Client | `npm run dev --workspace @python-mastery/web` | Starts Vite on `127.0.0.1:5173`. |
| Client | `npm run build --workspace @python-mastery/web` | Type-checks and builds the client. |
| Client | `npm run typecheck --workspace @python-mastery/web` | Type-checks the client. |
| Client | `npm test --workspace @python-mastery/web` | Runs Vitest client API-helper, Dashboard, error-boundary, and Calendar interaction tests. |
| API | `npm run dev --workspace @python-mastery/api` | Starts the API in watch mode. |
| API | `npm run build --workspace @python-mastery/api` | Compiles the API TypeScript. |
| API | `npm run start --workspace @python-mastery/api` | Starts the compiled API. |
| API | `npm run typecheck --workspace @python-mastery/api` | Type-checks the API. |
| API | `npm test --workspace @python-mastery/api` | Runs Node-based API/domain tests. |
| API | `npm run test:e2e --workspace @python-mastery/api` | Runs the opt-in live integration suite. |
| API | `npm run seed:curriculum --workspace @python-mastery/api` | Seeds one requested batch or all Days 1–29. |
| API | `npm run seed:exam-bank --workspace @python-mastery/api` | Seeds final-exam questions and hidden coding tests. |
| Contracts | `npm run build --workspace @python-mastery/contracts` | Builds shared TypeScript contracts and declarations. |
| Contracts | `npm run typecheck --workspace @python-mastery/contracts` | Type-checks shared contracts. |

There is no UI/browser automation suite. The client test suite covers the API helper, not rendered screens or full browser flows.

## API Reference

Express routes are prefixed with `/api`, except `/health`. Protected endpoints require `Authorization: Bearer <access_token>`. Request bodies are JSON. Invalid request data normally returns `400`; errors use `{ "error": "message" }`.

Authentication is provided by the Supabase browser SDK; there are **no custom Express sign-up/login/logout/password-reset endpoints**. Auth SDK operations are listed in the [Authentication details](docs/api.md#authentication) section of the API guide.

<details>
<summary><strong>Expand the complete endpoint reference</strong></summary>

### Auth

Supabase SDK calls: `signUp`, `signInWithPassword`, `signOut`, `resetPasswordForEmail`, and `updateUser`. These are Supabase Auth operations, not Express endpoints. Inputs are `{ email, password }` for sign-up/login, `{ email, redirectTo }` for password reset, and `{ password }` for recovery. Supabase provider errors are returned to the UI; reset confirmation is non-enumerating.

### Roadmap

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `GET` | `/api/roadmap` | Yes | None | `{ days: [{ dayNumber, title, summary, unlocked, completionPercent }], examAvailable?: true }`; `examAvailable` is omitted until all 29 days are complete. |
| `GET` | `/api/dashboard` | Yes | None | Server-derived current day, completion, streak, unique passed problems, quiz average, learning time, exam status/score, and certificate ID. |
| `GET` | `/api/day/:dayNumber` | Yes | Day number 1–30 | Learning-day details and caller progress. Day 30 is not a lesson; use the exam endpoints. `400` invalid day; `403` if locked; `404` if unpublished or not a lesson. |
| `POST` | `/api/learning-time/heartbeat` | Yes | `{ sessionId: UUID, dayNumber?: 1..29 \| null }` | `{ activeSeconds }`; server computes elapsed time and caps each heartbeat interval at 90 seconds. Time is informational and does not affect completion or unlocks. |
| `GET` | `/health` | No | None | `{ status: "ok" }`. |

### Progress

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `POST` | `/api/progress/section` | Yes | `{ sectionId: UUID }` | `{ completionPercent }`; `404` for unpublished/missing section; `403` if its day is locked. |

### Rewards, streaks, and revision

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `GET` | `/api/gamification` | Yes | None | `{ totalXp, level, streak, dailyGoal, calendar, badges, leaderboardOptOut }`; `500` on database failure. |
| `GET` | `/api/leaderboard` | Yes | None | `{ entries: [{ rank, username, level, weekly_xp }] }`; generated handles only. `500` on database failure. |
| `POST` | `/api/settings/leaderboard` | Yes | `{ optOut: boolean }` | `{ leaderboardOptOut }`; `400` invalid body, `500` update failure. |
| `POST` | `/api/streak/freeze` | Yes | `{}` | `{ freezeDate }`; `400` invalid body, `409` if unavailable/already used, `500` on database failure. |
| `GET` | `/api/revision` | Yes | None | `{ cards: [{ questionId, dayNumber, prompt, options, answer, explanation, dueAt, intervalDays, repetitions }] }`; only due cards are returned. |
| `POST` | `/api/revision/:questionId/review` | Yes | `{ result: "again" \| "got_it" }` | `{ questionId, dueAt, intervalDays }`; `400` invalid input, `404` no owned card, `500` update failure. |

### Quiz

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `GET` | `/api/day/:dayNumber/assessments` | Yes | Day number 1–29 | Published quiz/day-test questions, choices, difficulty, and pass mark; no correct answers. `400` invalid day; `403` if locked. |
| `POST` | `/api/progress/quiz/answer` | Yes | `{ quizId: UUID, questionId: UUID, answer: string }` | `{ questionId, correct, correctAnswer, explanation }` immediate course-quiz feedback. `400` if answer is not an option; `403` if locked. |
| `POST` | `/api/progress/quiz` | Yes | `{ quizId: UUID, answers: { [questionId]: answer } }` | `{ scorePercent, passed, passPercent, completionPercent, review }`; server grades and records attempt. Regular quizzes use a fixed 70% pass mark. `400` for incomplete/foreign answers; `403` if locked. |

### Coding

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `POST` | `/api/progress/coding` | Yes | `{ codingProblemId: UUID, code: string }` | `{ passed, completionPercent }`; hidden tests run through Judge0 and passing results are recorded. `403` if locked; `502` if grader unavailable. |
| `POST` | `/api/practice/submissions` | Yes | `{ challengeKey, code, executionStatus, testResults }` for one of three allowlisted playground challenges | `201 { id, passedTests, totalTests, executionStatus, submittedAt }`; client-produced results are practice history only. `400` invalid payload. |
| `POST` | `/api/coding/:problemId/hint` | Yes | `{ level: 1 \| 2 \| 3 }` | `{ level, hint, xpCost }`; `400` invalid body, `403` locked day, `404` missing problem/hint, `409` insufficient XP. |
| `GET` | `/api/day/:dayNumber/mini-project` | Yes | Day 5, 9, or 14 | `{ id, dayNumber, title, instructions, starterCode, testCases, passed }`; `403` locked, `404` no project for day. |
| `POST` | `/api/mini-projects/:projectId/submissions` | Yes | `{ code: string }` | `201 { id, passed, submittedAt }`; `400` invalid code, `403` locked, `404` missing project, `502` grader unavailable. Optional projects do not affect completion. |

### Exam

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `GET` | `/api/exams/final/eligibility` | Yes | None | `{ eligible, completedDays, totalDays, remainingProgressPercent, remainingDays }`; progress only, no questions. |
| `POST` | `/api/exams/final/start` | Yes | None | `201` with a server-created attempt, expiry, randomized questions/options, saved answers, and no correct answers. `403` incomplete course; `409` attempt already used; `503` incomplete exam bank. |
| `GET` | `/api/exams/final/current` | Yes | None | `{ attempt: null }` or caller's attempt; checks and grades timed-out attempts. |
| `PUT` | `/api/exams/final/:attemptId/answers` | Yes | `{ questionId: UUID, answer: string }` | `{ saved: true }`; `400` question not in attempt; `404` unknown attempt; `409` submitted/expired attempt. |
| `POST` | `/api/exams/final/:attemptId/submit` | Yes | None | `{ attempt }` with server-calculated score, pass status, section marks, review, coding test totals, weak areas, and certificate ID if passed. `404` unknown attempt; `409` if not ready to submit. |

### Certificate

| Method | Path | Auth | Request | Response and errors |
|---|---|---:|---|---|
| `GET` | `/api/verify/:certificateId` | No | 24-character certificate ID | `{ verified: false }` or `{ verified, certificateId, studentName, score, issuedAt }`; invalid/missing IDs return `verified: false`. |
| `GET` | `/api/certificates/:certificateId/pdf` | Yes | 24-character certificate ID | PDF for certificate owner or admin. `403` if caller is neither; `404` if no passed certificate exists. |

The public browser page is `/verify/:certificateId`; it calls the public verification endpoint.

### Admin

All `/api/admin/*` routes require a valid session and database `profiles.role = 'admin'`. IDs are UUIDs; content request schemas are documented in [docs/api.md](docs/api.md#admin-content-request-shapes).

| Method | Path | Request | Response and errors |
|---|---|---|---|
| `GET` | `/api/admin/session` | None | `{ isAdmin: true }` for administrators or `{ isAdmin: false }` for other signed-in users. |
| `GET` | `/api/admin/analytics` | None | Recent active learners, day drop-off, quiz averages, commonly missed questions, and exam pass rate. |
| `GET` | `/api/admin/content` | None | `{ days, lessons, sections, quizzes, questions, examQuestions, codingProblems, testCases }`. |
| `GET` | `/api/admin/students?page=N` | Optional page 1–1000 | `{ page, nextPage, students }`; up to 100 accounts per page. |
| `GET` | `/api/admin/students/:userId/progress` | User UUID | Profile, 29 day percentages, streak, learning time, quiz/coding history, exam attempt; `404` if missing. |
| `POST` | `/api/admin/students/:userId/reset` | Empty JSON body | Clears learning/practice/exam history, certificates, and motivation history, records audit entry; cannot reset admin or self. `400` invalid target; `403` unauthorized; `404` student missing. |
| `GET` | `/api/admin/exam-results?page=N` | Optional page 1–1000 | `{ page, results }`; up to 100 records per page. |
| `POST` | `/api/admin/lessons` | Lesson fields | `201 { item }`; `400` invalid/conflicting content. |
| `PUT` / `DELETE` | `/api/admin/lessons/:id` | Validated lesson body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid; `404` missing. |
| `POST` | `/api/admin/lesson-sections` | Section fields | `201 { item }`; `400` invalid/conflicting content. |
| `PUT` / `DELETE` | `/api/admin/lesson-sections/:id` | Validated section body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid; `404` missing. |
| `POST` | `/api/admin/quizzes` | Quiz fields | `201 { item }`; regular quizzes must use 70% pass mark. |
| `PUT` / `DELETE` | `/api/admin/quizzes/:id` | Validated quiz body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid; `404` missing. |
| `POST` | `/api/admin/questions` | Course-question fields | `201 { item }`; exactly four options and a matching answer are required. |
| `PUT` / `DELETE` | `/api/admin/questions/:id` | Validated question body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid; `404` missing. |
| `POST` | `/api/admin/exam-questions` | Exam-question fields | `201 { item }`; objective questions need four choices; coding questions need null options/answer. |
| `PUT` / `DELETE` | `/api/admin/exam-questions/:id` | Validated exam-question body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid; `404` missing. |
| `POST` | `/api/admin/coding-problems` | Coding-problem fields | `201 { item }`; learning day number 1–29. |
| `PUT` / `DELETE` | `/api/admin/coding-problems/:id` | Validated problem body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid; `404` missing. |
| `POST` | `/api/admin/test-cases` | Test-case fields | `201 { item }`; exactly one parent ID; `400` invalid ownership/shape. |
| `PUT` / `DELETE` | `/api/admin/test-cases/:id` | Validated test-case body for `PUT`; no body for `DELETE` | Updated `{ item }` or `{ deleted: true }`; `400` invalid; `404` missing. |

Create/update/delete operations for all seven content resources use request validation. Database constraint failures return a client error; unexpected server errors return `500`.

</details>

## Testing and Acceptance

Run local quality checks in PowerShell:

```powershell
npm ci
npm run lint
npm run typecheck
npm run build
npm test
```

The API unit suite currently has 31 Node tests and the client suite has 23 Vitest tests. Coverage includes strict Day 1–29 progression, exam eligibility and score composition, curriculum structure, server-side quiz grading, practice output normalization, admin validation, and reward integrity. The opt-in E2E scenario also checks v2 activity completion and rejection of client-supplied completion percentages.

The opt-in integration suite at [`server/src/platform.e2e.test.ts`](server/src/platform.e2e.test.ts) uses a real Supabase project and Judge0 endpoint. It creates/deletes disposable accounts and exam-bank records. It skips unless all required E2E settings are present and `E2E_DEDICATED_SUPABASE_PROJECT=YES`. **Never point it at production.**

| Acceptance check | Coverage |
|---|---|
| Day 1 is open; Day 2 is locked at the start | Unit/domain test and live E2E scenario |
| Theory alone does not unlock Day 2 | Live E2E scenario; suite requires dedicated services |
| Completing Day 1 activities unlocks Day 2 | Unit/domain test and live E2E scenario |
| Days unlock one at a time through Day 29 | Unit/domain test and live E2E scenario |
| Exam hidden until Days 1–29 reach 100% | Unit/domain test and live E2E scenario |
| Client-supplied completion percentages are rejected | Live E2E scenario; suite requires dedicated services |
| Exam totals exactly 100 marks | Unit/domain test and live E2E scenario |
| Server calculates results correctly | Unit/domain and live E2E examples (0/100 and 80/100) |
| Certificate appears only after passing | Live E2E scenario |

The live Supabase/Judge0 suite has not been run as part of this workspace's local checks. Configure a disposable environment before treating its checks as verified against live services.

## Security Notes

- Treat client input as untrusted. Express validates request bodies, IDs, answer ownership, day access, and admin content using Zod and database checks.
- RLS is enabled for course and learner-data tables. Browser-role grants are limited; answer keys, hidden test cases, exam question assignments, raw exam answers, and computed day-progress rows are not directly readable by browser roles.
- The API validates bearer tokens on protected routes and re-checks `profiles.role` for admin requests.
- Progress is derived from stored activities with database functions. Client percentages, quiz scores, coding pass flags, and exam scores are not authoritative.
- Exam payloads contain prompts and choices only. Correct answers and hidden tests remain on the server during the attempt and are used for grading.
- Pyodide executes in a browser worker and is terminated after five seconds. This is a responsiveness limit, **not** a security sandbox guarantee.
- Course/exam code and tests are sent to the configured Judge0 provider. Review its data handling and protect any provider key.
- Never commit `.env` files or expose `SUPABASE_SERVICE_ROLE_KEY`, Judge0 credentials, or E2E service keys in frontend configuration.
- Admin progress reset is destructive and removes a learner's course, practice, quiz/coding, learning-time, streak, exam, and certificate history. The operation is admin-restricted and audited.

See [`SECURITY.md`](SECURITY.md) for vulnerability reporting guidance.

## Screenshots

Screenshots are **planned** and are not included yet. Use a disposable demo account and synthetic exam/certificate data. Do not capture real email addresses, tokens, API keys, or learner details.

| Planned path | Capture |
|---|---|
| `docs/screenshots/dashboard.png` | Dashboard metrics, current day, and exam status |
| `docs/screenshots/roadmap-locks.png` | Roadmap with locked and unlocked days |
| `docs/screenshots/editor.png` | Monaco editor, visible tests, and output |
| `docs/screenshots/exam.png` | Eligible exam UI with question navigator and timer |
| `docs/screenshots/result.png` | Exam result with section marks and review |
| `docs/screenshots/certificate.png` | Sample certificate PDF or public verification page using a test identity |
| `docs/screenshots/demo.gif` | Short product walkthrough; not yet captured |

The directory currently contains a `.gitkeep` and [`README.md`](docs/screenshots/README.md) capture checklist, not image assets.

## Deployment

There are no Vercel, API-host, or Supabase deployment manifests in the repository. This is a deployment outline, not a preconfigured or currently live deployment.

1. **Database:** Create a Supabase project, configure Auth redirect URLs, apply migrations with `npx supabase db push`, and seed Days 1–29. Add and publish the separate exam question bank before enabling exams.
2. **Express API:** Deploy the `server` workspace to a Node-capable host you operate, such as Render, Railway, Fly.io, or another provider. Configure `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `JUDGE0_*`, `API_PORT`, and `WEB_ORIGIN` in the host's secret settings. `WEB_ORIGIN` must match the deployed frontend origin. Keep the API process running because the expiry worker runs inside it.
3. **Frontend:** Deploy the Vite client to Vercel using the `client` workspace as the project root, or configure the monorepo build accordingly. Set `VITE_API_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY`. Configure an SPA fallback so `/verify/:certificateId` serves the client entry point.
4. **CORS and Auth:** Set API `WEB_ORIGIN` to the frontend origin and add the production URL to Supabase Auth's allowed redirect URLs.

Before production use, test PDF downloads, public verification, password-reset redirects, Judge0 requests, and exam timeout/auto-submit behavior in the target environment.

## FAQ and Troubleshooting

<details>
<summary><strong>Expand common setup and runtime issues</strong></summary>

### Node.js version or install errors

**Symptom:** `npm ci` reports an unsupported engine, or Vite/ESLint fails to start.

**Fix:** Use Node.js 20.19+ or 22.13+ and a supported npm version. Check with:

```powershell
node --version
npm --version
```

After changing Node versions, close and reopen PowerShell, then rerun `npm ci`.

### `npm run dev` says an address is already in use

The API defaults to port `3001`; Vite uses port `5173` and has `strictPort` enabled. Stop the process already using the required port, or configure a different `API_PORT`/Vite port before starting.

### The client says Supabase is not configured

Confirm `client\.env` exists and has valid `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` values. Restart Vite after editing environment files. Do not put the service-role key in the client file.

### API reports missing or invalid Supabase configuration

Check `server\.env` for `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. Values must belong to the same Supabase project. The server also reads root `.env` as a compatibility fallback.

### Browser requests fail with a CORS error

Set server `WEB_ORIGIN` to the exact frontend origin, including scheme and port (for local development, `http://localhost:5173`). Restart the API after changing it. The API only configures the single allowed origin from this setting.

### Password reset returns to the wrong page or fails

In Supabase Auth URL configuration, allow `http://localhost:5173` for local work and the intended production frontend origin after deployment. The reset flow redirects to the current browser origin.

### Supabase CLI cannot link or apply migrations

Run `npx supabase login`, check the project reference, and link from the repository root. Confirm the selected project is the intended environment before running `npx supabase db push`.

### Seeding fails with missing credentials

The seed script reads `server\.env` first and root `.env` as a fallback. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in one of those files and ensure migrations have been applied.

### Course code submission returns `502`

Check `JUDGE0_URL`, optional provider credentials, and `JUDGE0_PYTHON_LANGUAGE_ID` in `server\.env`. Confirm the configured Judge0 service is reachable and supports the selected Python language ID. Playground Pyodide does not use this API.

### Exam start returns `503`

The exam bank is separate from the curriculum command. After applying all migrations, run `npm run seed:exam-bank` to publish the required question bank and attach hidden coding tests.

### Day request returns `403`

The requested day is locked until the previous day reaches 100%. Check the roadmap and finish all published required theory sections, coding problems, quiz, and day test. A UI navigation change cannot unlock a day.

### Live integration test says it is skipped

Set the required `E2E_*` values and set `E2E_DEDICATED_SUPABASE_PROJECT=YES` only for a disposable Supabase project with migrations, course seed, and a working Judge0 endpoint. The test creates and deletes accounts and temporary exam-bank data.

</details>

For unresolved issues, open a [bug report](https://github.com/amreshchaurasiyatechedu/python-mastery-15/issues/new?template=bug_report.md) without including credentials or personal learner data.

## Roadmap and Future Improvements

These are planned, not currently implemented:

- Versioned import/seed workflow for the final-exam question bank and hidden exam tests.
- Run the live acceptance suite against dedicated Supabase and Judge0 services in CI.
- Frontend/browser tests and screenshot-capture automation.
- Piston adapter as an alternative to the current Judge0 integration.
- Deployment manifests and production operations guidance for the Express API and frontend.
- Admin workflows for day metadata and role assignment through a secure, audited process.
- Accessibility review, production monitoring, and rate limiting for authentication and grading endpoints.
- Result percentile/rank and personalized study plan, shareable progress image, LinkedIn certificate action, and certificate QR code.
- First-login experience quiz and guided tour, inactive-user email reminders/unsubscribe, and PWA install/offline lesson reading.
- Additional personalized recommendations beyond the student progress charts, session timeline, quiz trends, and weak-topic summaries.

## Contributing

Contributions are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md) for local setup, branch and commit conventions, and the pull-request process. Please run the checks listed there and never include real secrets or learner data.

## License

This repository includes an MIT license template. **Before redistribution, replace the `[YEAR]` and `[AUTHOR NAME]` placeholders in [`LICENSE`](LICENSE) with the appropriate copyright information.**

## Author

- **Name:** `[Your name]`
- **Website:** `[Your website URL]`
- **GitHub:** `[Your GitHub profile URL]`

## Acknowledgements

Built with the open-source projects and services listed in [Tech Stack](#tech-stack). See the linked official documentation for React, Vite, Tailwind CSS, Supabase, Pyodide, Monaco Editor, and the other dependencies used by this project.
