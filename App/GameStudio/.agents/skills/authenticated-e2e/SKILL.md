---
name: authenticated-e2e
description: Verify a real authenticated user journey with runtime, persistence and cross-session evidence.
---

## Procedure

1. Identify exact candidate artifact, backend, database and auth environment.
2. Use a real isolated QA account; never create a fake token or bypass.
3. Run the journey from login through core interaction, save, retry, reload and second session readback.
4. Capture expected/actual, status codes, runtime errors, viewport/device and artifact hash.
5. Separate static, contract, runtime, user-flow and release evidence.

## Block conditions

Block when the candidate server is unavailable, the artifact is unidentified, auth is synthetic, or persistence is inferred rather than read back.
