# Architecture

Python Mastery is a React/Vite client and Express API backed by Supabase. It uses two Python execution paths: Pyodide in a browser Web Worker for playground practice, and a configured Judge0-compatible service for server-graded course and exam submissions.

## Components and trust boundaries

```mermaid
flowchart LR
    subgraph Browser["Browser"]
        UI["React + Vite"]
        AUTH["Supabase Auth client"]
        PY["Pyodide Web Worker<br/>visible-test practice"]
    end
    subgraph Backend["Configured services"]
        API["Express API"]
        DB[("Supabase PostgreSQL<br/>RLS and SQL functions")]
        JUDGE["Judge0-compatible service<br/>hidden-test grading"]
    end
    UI <--> AUTH
    UI -->|"Bearer-token API calls"| API
    API -->|"Validate user token"| AUTH
    API -->|"Trusted server operations"| DB
    UI -->|"Local practice only"| PY
    API -->|"Course/exam code and tests"| JUDGE
```

- **Client:** `client/` contains the responsive React application, API helpers, Monaco editor, and Pyodide worker.
- **API:** `server/` validates Supabase access tokens and requests, applies unlock/role checks, reads/writes through the service-role Supabase client, submits hidden-test code to Judge0, and returns result data.
- **Database:** `supabase/migrations/` define tables, constraints, RLS, triggers, and security-definer functions. The API's service-role key bypasses RLS, so API authorization checks remain necessary.
- **Practice runtime:** `client/src/python.worker.ts` loads Pyodide 0.27.7 from jsDelivr. The UI terminates an execution worker after five seconds. This is a responsiveness limit, not a security sandbox guarantee.
- **Grading runtime:** `server/src/judge0.ts` calls the configured Judge0-compatible HTTP service. Piston is not integrated.

## Learning and exam data flow

```mermaid
sequenceDiagram
    actor Learner
    participant Client as React client
    participant API as Express API
    participant DB as Supabase
    participant Judge as Judge0

    Learner->>Client: Sign in with Supabase Auth
    Client->>API: Request with bearer token
    API->>DB: Compute progress and unlock status
    DB-->>API: Server-derived result
    API-->>Client: Published, unlocked content

    Learner->>Client: Submit course code
    Client->>API: POST progress/coding
    API->>DB: Load hidden test cases
    API->>Judge: Execute source against tests
    Judge-->>API: Outcomes
    API->>DB: Record submission and refresh progress
    API-->>Client: Pass status and completion percentage
```

Final exam question assignment and grading are described in [Exam flow](../README.md#exam-flow).

## Progression and security decisions

- Day 1 is open by default. A day unlocks only when the previous day is exactly 100% complete; the Day 30 exam requires all 29 learning days.
- SQL function `day_completion_percent` calculates completion from published sections, coding problems, quizzes, and day tests. `day_progress` is refreshed from activity triggers.
- RLS protects direct browser-role reads. API requests also validate the bearer token, day unlock, resource ownership, and admin role.
- Exam payloads omit correct answers and hidden tests. Exam lifecycle functions enforce the single-attempt, expiry, assignment, and finalization rules.
- Certificate records are created only when the database finalization function records a passing result.

## Local ports and deployment status

- Vite development server: `http://localhost:5173`.
- Express API: `http://localhost:3001` by default.
- Database and Auth: supplied Supabase project.
- Code grader: supplied Judge0-compatible service.

There are no deployment manifests or production endpoint URLs in the repository. See the [deployment outline](../README.md#deployment).
