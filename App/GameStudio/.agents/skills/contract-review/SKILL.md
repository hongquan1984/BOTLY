---
name: contract-review
description: Check that product, UI, API, database, auth and runtime contracts agree.
---

## Procedure

1. Read the task acceptance criteria and actual source on both sides of each boundary.
2. Trace request, response, persistence, owner identity, error and retry behavior.
3. Check version compatibility, migration order, fallback behavior and scope ownership.
4. Run focused type, contract and diff checks.
5. Record PASS per criterion and list every unresolved mismatch.

## Block conditions

Block on fake auth, client-authoritative rewards, unverified fallback, unsafe migration, missing owner scoping or a contract tested only with fixtures.
