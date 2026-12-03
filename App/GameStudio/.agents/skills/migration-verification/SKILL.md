---
name: migration-verification
description: Verify safe schema changes, permissions, rollback, purge and server-backed readback.
---

## Procedure

1. Inspect migration order, locks, constraints, RLS and RPC grants.
2. Apply on an isolated database and run the intended server path.
3. Test fresh data, existing data, concurrent writes, purge and rollback.
4. Read back through API and a second authenticated session; do not fabricate legacy rows.
5. Record applied migration identity, database identity, counts and residual risks.

## Block conditions

Block on production data, missing rollback evidence, cross-owner visibility, non-idempotent writes or an unverified legacy branch.
