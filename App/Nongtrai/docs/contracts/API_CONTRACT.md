# Nongtrai API / DB Contract — Phase 2

**Status:** Contract proposal — preview fixtures only; adapter chưa tích hợp

**Scope:** `D:\botly\App\Nongtrai` only. This document does not authorize a
production route, database migration, seed write, or change to
`healthclues-mobile`.

## Auth and ownership

- Every request is authenticated with the existing Supabase bearer session.
- The server derives `ownerUserId` from the verified bearer subject.
- `ownerUserId` is response-only and is never accepted as an authorization input.
- An expired token returns `AUTH_REQUIRED`; offline cache cannot turn into a
  successful mutation.

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/healthclues/herb-garden` | Read the authenticated garden projection |
| GET | `/api/healthclues/herb-catalog` | Read versioned herb and knowledge catalog |
| GET | `/api/healthclues/tea-catalog` | Read versioned tea prices/effects |
| POST | `/api/healthclues/herb-garden/commands` | Plant, harvest, craft, buy, or unlock |
| POST | `/api/healthclues/tea-market/commands` | Sell tea through the server catalog |

The eventual adapter must use the existing mobile `apiFetch`/session boundary.
No implementation is included in this phase.

The current preview uses `mockGateway` only. It is not API evidence and must not be used as the production source for timer, inventory, Xu, EXP, prices or unlocks.

## Envelope

Successful responses use `{ "ok": true, "requestId", "data" }`.
Failures use `{ "ok": false, "error": { "code", "message", "retryable", "requestId" } }`.
All responses are JSON and must set `Content-Type: application/json`.

Mutation requests contain:

```json
{
  "commandId": "client-generated-uuid",
  "expectedRevision": 12,
  "type": "plant_seed",
  "payload": { "slotId": "slot-1", "seedId": "tia_to_seed" }
}
```

The client sends intent only. It cannot send `ownerUserId`, `ready`, reward
quantities, sell prices, coin balances, XP totals, or server timestamps.

## Atomicity and idempotency

- A unique `(owner_user_id, command_id)` receipt is required server-side.
- Replaying a command returns the original result with `replayed: true` and
  never issues a second reward or ledger entry.
- `plant_seed`, `harvest`, `craft_tea`, `sell_tea`, `buy_seed`, and
  `claim_unlock` are atomic commands.
- `sell_tea` validates inventory and catalog price, decrements tea, appends the
  shared coin ledger entry, and returns the authoritative coin readback in one
  transaction.
- EXP is not silently awarded by this feature. If a product decision adds EXP,
  it must be a separate approved server event/ledger contract.
- `expectedRevision` prevents stale writes. The server returns `STALE_REVISION`
  without partial mutation.

## Error and retry policy

Retry only network timeouts and 5xx responses with bounded backoff. Refresh the
session once for a 401, then stop and surface re-authentication. Do not
automatically retry validation, ownership, or insufficient-resource errors.

Stable error codes are defined in
[`src/contracts/nongtrai.contracts.ts`](../../src/contracts/nongtrai.contracts.ts).

## Shared Xu / EXP

Xu is read from and written through the existing server-authoritative coin
ledger. This package never writes a local wallet, `AsyncStorage` balance, or a
duplicate economy table. EXP is read-only in this contract unless a later
server event is explicitly approved. Client code must never call `addExp` as a
local reward path.

## Catalog projection

`GET /api/healthclues/herb-catalog` returns `catalogCount`, the number of herb
entries included in that response, plus `isPartial`. A fixture or staged rollout
may contain fewer herbs than the eventual product catalog; consumers must use
`catalogCount` and the returned entries rather than hard-code `20` or `30`.
Each herb entry also carries `unlocked`, which is the authoritative state for
that returned projection. Unlock rules remain in the `unlock` object; a partial
fixture must not imply that every catalog entry is currently unlocked.

## Fixtures

The JSON fixtures in this directory are deterministic contract examples only.
They are not seed data and must not be sent to production:

- `garden-state.json`
- `catalog.json`
- `commands.json`
- `command-receipts.json`
- `shared-economy.json`

## Review status

The adapter is intentionally not integrated. Backend/API, DB/RLS, QA API Data,
and Tech Lead must review this contract before any migration or runtime route is
created. Fixture validation alone is not authenticated API evidence and cannot
produce a PASS verdict.

## Current implementation blockers

- No authenticated adapter/runtime route, migration, RLS policy test or two-user isolation evidence.
- No server command receipt/replay evidence for plant, harvest, craft, sell or unlock.
- Shared Xu ledger integration is not implemented; EXP remains read-only until a separate approved server event exists.
- The checked-in catalog is a partial six-herb/six-tea fixture (`catalogCount: 6`, `isPartial: true`), not the final 20–30 item catalog.
- Native Expo/emulator verification is still pending and is outside this contract-only fixture review.
