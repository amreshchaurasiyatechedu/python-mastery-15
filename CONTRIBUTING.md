# Contributing

Thank you for considering a contribution to Python Mastery. Keep changes focused, verify behavior, and document user-visible or operational changes.

## Development setup

1. Install Node.js 20.19+ or 22.13+ and npm.
2. Follow the [Windows setup guide](README.md#getting-started-on-windows) to configure Supabase and local environment files.
3. Install from the repository root:

   ```powershell
   npm ci
   ```

4. Run both development servers:

   ```powershell
   npm run dev
   ```

## Branch naming

Create a short branch from `main` using one of these prefixes:

- `feature/<short-description>`
- `fix/<short-description>`
- `docs/<short-description>`
- `chore/<short-description>`

Examples: `feature/quiz-review`, `fix/day-unlock-check`, `docs/local-setup`.

## Commit messages

Use the Conventional Commits format:

```text
<type>(optional-scope): <short imperative summary>
```

Common types include `feat`, `fix`, `docs`, `test`, `refactor`, `build`, and `chore`. Example: `docs(api): clarify exam submission responses`.

## Pull request process

1. Keep the pull request scoped to one coherent change.
2. Add or update focused tests for behavior changes.
3. Update README or `docs/` when commands, routes, environment variables, security boundaries, or behavior change.
4. Run the required checks from the repository root:

   ```powershell
   npm run lint
   npm run typecheck
   npm run build
   npm test
   ```

5. Run `npm run test:e2e` only against a disposable Supabase/Judge0 environment. The test creates and deletes accounts and temporary exam-bank content.
6. Open a pull request against `main`. Describe the problem, the implementation, testing performed, and any setup or migration impact. Do not include real credentials, learner data, or screenshots containing private information.

The repository does not currently have a separate automated accessibility or browser UI test suite; do not describe those checks as passing.
