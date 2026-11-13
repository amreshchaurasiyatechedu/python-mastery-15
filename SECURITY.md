# Security Policy

## Supported versions

This repository does not publish formal release versions or a support schedule yet. For now, report security issues that affect the current `main` branch.

## Reporting a vulnerability

Please do **not** report vulnerabilities in a public issue or pull request.

1. If GitHub's private vulnerability reporting is enabled for this repository, use the repository's **Security → Report a vulnerability** flow.
2. If private reporting is unavailable, contact the repository owner through the private contact options on the [GitHub profile](https://github.com/amreshchaurasiyatechedu). Do not include exploit details in public comments.

Include a concise description, affected files or endpoints, impact, and safe reproduction details. Avoid accessing, modifying, or retaining real learner data. The project has not published a guaranteed response-time SLA; maintainers will acknowledge and assess reports as resources allow.

## Handling credentials

- Never put Supabase service-role keys, Judge0 keys, or E2E service keys in frontend variables, issues, screenshots, or commits.
- Use a disposable Supabase project for integration tests; the E2E suite creates and deletes users and temporary exam content.
- Treat user code and all client-submitted data as untrusted. Pyodide's browser worker timeout is not a security sandbox boundary.
