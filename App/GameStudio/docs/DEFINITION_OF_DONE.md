# Definition of Done

A task is `Done` only when all applicable checks are true:

- The requested behavior is implemented, not only stubbed.
- Acceptance criteria are written and verified.
- Typecheck/lint/build checks are recorded.
- Unit and contract tests are recorded.
- Authenticated runtime behavior is verified when the feature needs auth.
- Server-backed data is read back from the DB when persistence is in scope.
- Reload and cross-device behavior are verified for player progression.
- Portrait and landscape mobile behavior are verified.
- Loading, empty, error, retry, and refresh states are covered.
- No fake token, demo credential, secret, or unsafe fallback was added.
- The changed files and test artifact are identified.
- QA Manager has issued `PASS` or explicitly waived a non-release risk.
- Release Engineer has verified the intended artifact.
