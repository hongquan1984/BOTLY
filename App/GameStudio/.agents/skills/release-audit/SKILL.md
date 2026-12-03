---
name: release-audit
description: Verify the exact artifact, environment, security scan, rollback and publish readiness.
---

## Procedure

1. Obtain the artifact manifest and hashes from QA, not from a nearby build.
2. Verify fresh build/export, environment configuration, backend/migration identity and secret/demo scan.
3. Confirm QA tested the same artifact and all hard gates are PASS.
4. Verify rollback or roll-forward evidence on isolated data after cutover.
5. Report READY only when QA Manager has PASS and no hard gate is OPEN.

## Hard block

Never publish with QA BLOCK, missing native evidence, unknown artifact identity, fake auth, secret exposure or unverified backend persistence.
