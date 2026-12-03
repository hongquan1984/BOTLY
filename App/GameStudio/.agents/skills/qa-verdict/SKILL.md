---
name: qa-verdict
description: Issue an independent evidence-backed PASS, PASS WITH WAIVER or BLOCK.
---

## Procedure

1. Read the task acceptance matrix and exact candidate identity.
2. Reproduce critical journeys from a clean state.
3. Record expected versus actual, severity, command, environment and artifact.
4. Retest fixes on the new candidate; do not reuse stale PASS evidence.
5. Verdict only after all applicable gates are explicit.

## Verdicts

- `PASS`: all applicable gates met.
- `PASS WITH WAIVER`: non-release risk explicitly accepted by the authorized owner.
- `BLOCK`: any P0/P1, missing runtime/native/persistence evidence, or unsafe release condition.
