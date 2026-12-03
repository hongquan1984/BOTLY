# Release Gates

## Hard blockers

Any of the following blocks publish:

- P0 or P1 defect open.
- Authenticated core flow cannot run.
- Backend/API is unavailable or returns an unverified fallback.
- Player state is stored only in browser/device storage when DB persistence is required.
- Fresh build/export cannot be produced.
- Secret, demo credential, fake token, or auth bypass is present in the release artifact.
- QA Manager has not issued `PASS`.

## Evidence tiers

1. Static: typecheck, lint, source inspection.
2. Contract: unit/API contract and fixtures.
3. Runtime: real server, real auth boundary, real response.
4. User flow: real mobile interaction through the critical journey.
5. Release: fresh artifact with the environment intended for publish.

Static or contract evidence never substitutes for a missing runtime or user-flow gate.
