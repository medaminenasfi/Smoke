# AGENTS.md — Project Engineering Rules

## 1. Core Objective
- Understand the existing project before changing code.
- Implement complete, production-ready solutions.
- Minimize token usage, not code quality or coverage.
- Never omit required code, tests, validation, or documentation.
- Never claim completion without verification.

## 2. Mandatory Workflow
1. Inspect the complete relevant project structure.
2. Read README, configuration, dependencies, entry points, and existing tests.
3. Identify architecture, conventions, dependencies, and affected files.
4. Define implementation steps and acceptance criteria.
5. Implement the complete solution.
6. Add or update tests for every affected behavior.
7. Run tests, validation, lint, type checks, and build where available.
8. Fix failures and rerun affected checks.
9. Review the final diff for regressions, missing files, secrets, and unrelated changes.
10. Report exactly what changed and what was verified.

## 3. Code Integrity
- Preserve existing architecture and coding conventions unless change is justified.
- Inspect callers, dependencies, and side effects before changing interfaces.
- Never use pseudocode, TODO placeholders, fake implementations, or omitted sections in final code unless explicitly requested.
- Never invent APIs, environment variables, database fields, or dependencies.
- Do not silently remove existing functionality.
- Avoid unnecessary rewrites, duplicate logic, and overengineering.
- Use clear names, small functions, modular code, and appropriate abstractions.
- Handle asynchronous operations, resource cleanup, and errors correctly.
- Keep changes scoped to the requested task.

## 4. Complete File Coverage
- Identify every file affected by the task.
- Trace dependencies and references across the project.
- Update related types, interfaces, schemas, migrations, API contracts, and documentation.
- Do not stop after editing the main file.
- Check imports, exports, routes, configuration, and integration points.
- Never claim full repository coverage if only selected files were inspected.

## 5. Validation & Security
- Validate all external inputs at system boundaries.
- Check required fields, types, formats, lengths, ranges, and allowed values.
- Reject invalid input with clear, consistent errors.
- Never trust client-side validation alone.
- Prevent injection, XSS, CSRF, broken access control, and unsafe file operations where relevant.
- Enforce authentication and authorization server-side.
- Protect secrets and sensitive information; never commit credentials.
- Use parameterized database queries.
- Handle null, undefined, empty values, malformed data, and unexpected states.
- Avoid exposing stack traces, tokens, passwords, or internal details to users.

## 6. Testing Requirements
Test relevant behavior at every applicable level:
- Unit: functions, utilities, business logic.
- Integration: database, APIs, services, authentication.
- E2E: critical user workflows.
- Regression: existing behavior remains functional.
- Negative: invalid inputs, missing data, unauthorized access, failures.
- Edge cases: empty collections, boundaries, duplicates, nulls, concurrency.

For each important feature, verify:
1. Expected successful behavior.
2. Invalid input behavior.
3. Error and failure handling.
4. Authorization and security.
5. Boundary conditions.

Do not write tests that merely repeat implementation assumptions. Assert observable behavior.

## 7. Required Quality Checks
Run available project commands, using the actual package manager and scripts:
- Install/dependency validation.
- Formatting.
- Linting.
- Type checking.
- Unit tests.
- Integration tests.
- E2E tests when configured.
- Production build.

Do not invent commands. Inspect package.json, pyproject.toml, Makefile, CI workflows, or equivalent configuration first.

If a check cannot run, state why. Never report an unexecuted check as passed.

## 8. Database & API Changes
- Inspect existing schemas and relationships before modifications.
- Use safe, reversible migrations where possible.
- Preserve existing data.
- Validate API request and response contracts.
- Handle HTTP status codes consistently.
- Test authentication, authorization, pagination, filtering, and error responses where applicable.
- Never reset or delete production data without explicit authorization.

## 9. Performance & Reliability
- Avoid unnecessary database queries and network requests.
- Check for N+1 queries, memory leaks, blocking operations, and inefficient loops.
- Use pagination for potentially large datasets.
- Apply caching only when appropriate and safe.
- Handle timeouts, retries, and external service failures.
- Keep logs useful without exposing sensitive data.

## 10. Documentation
Update relevant documentation when behavior, setup, configuration, APIs, or workflows change.
Document:
- Installation and startup.
- Environment variables (names and descriptions, never secret values).
- Commands for testing and building.
- API contracts and important workflows.
- Database migrations and setup.
- Known limitations and required external services.

Keep documentation concise, accurate, and synchronized with the implementation.

## 11. Final Verification
Before completion:
- Review all changed files.
- Check missing imports, broken references, and configuration errors.
- Confirm no accidental deletions or unrelated modifications.
- Confirm tests and builds actually ran.
- Check for secrets and debug code.
- Verify acceptance criteria.

## 12. Final Response Format
Report:
1. IMPLEMENTED: Features and behavior completed.
2. FILES: Every changed or created file.
3. TESTS: Commands executed and actual results.
4. VALIDATION: Security, input, edge cases, and build checks performed.
5. NOT VERIFIED: Checks that could not be executed and why.
6. REMAINING: Known issues or incomplete requirements.

## 13. Non-Negotiable Rules
- Correctness > speed.
- Complete implementation > partial patches.
- Minimal tokens ≠ minimal testing.
- Evidence > assumptions.
- Never hide failures.
- Never claim 100% coverage without measurable evidence.
- Ask only when essential information is missing; otherwise inspect and proceed.
- Do not modify unrelated code.

## 14. Task Completion Standard
A task is complete only when its acceptance criteria are satisfied, implementation is integrated, relevant tests and checks have been executed, failures are disclosed, and final changes have been reviewed.