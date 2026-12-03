---
name: api-contract-review
description: Verify authenticated API behavior, validation, content types, errors and idempotent rewards.
---

## Procedure

1. Test unauthenticated, malformed, valid, replay and concurrent requests.
2. Confirm bearer identity is derived from the verified session, never request body identity.
3. Confirm JSON content type and stable status codes for every failure.
4. Verify rewards originate from server-verified events and commit atomically with progress.
5. Read data back through the intended API and a second owner/session.

## Evidence

Record URL, artifact/source hash, auth mode, commands, status codes, response summary and idempotency result.
