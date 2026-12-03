# Vườn Thảo Mộc — Feature Architecture

**Status:** Preview implementation + reviewer-gated herb catalog DB/API slice; garden command integration remains pending  
**Owner:** Tech Lead & Architect  
**Target integration:** `D:\botly\App\healthclues-mobile` (chưa tích hợp)  
**Package boundary:** `D:\botly\App\Nongtrai`

## 1. Affected flow and acceptance intent

### User flow

Người chơi vào Vườn Thảo Mộc, gieo giống vào tối đa sáu ô, quay lại sau ít nhất một giờ để thu hoạch lá, đóng gói trà theo định lượng, sau đó bán trà trong flow khám phá/phá án và dùng Xu để mở phần thưởng game.

### Business rules

1. Một người chơi có đúng sáu slot vườn trong phiên bản đầu.
2. Một slot chỉ có một crop tại một thời điểm.
3. Gieo giống tiêu thụ một hạt giống.
4. Mỗi crop hoàn tất sau `3600` giây theo server time và cho một số lá theo catalog; baseline gameplay là năm lá.
5. Năm lá cùng loại tạo một gói trà cùng loại. Không làm tròn thiếu nguyên liệu và không tạo gói trùng khi retry.
6. Thu hoạch, craft, bán và mua đều là command có idempotency key và phải được server xác nhận.
7. Client offline được xem trạng thái cache và xếp lệnh retry; client không được tự xác nhận phần thưởng cuối cùng.
8. Hạt giống cơ bản có nguồn cấp gameplay; hạt hiếm có catalog và rule unlock riêng. Không hard-code giá trong UI.
9. Trà chỉ có effect gameplay như `relaxation`/`collection`/`npc_affinity`; không dùng `cures`, `treats`, `reduces_pain` hoặc claim chẩn đoán/điều trị.
10. Nội dung kiến thức về cây là bản ghi có version, citation và review state; không tự suy luận claim y khoa từ gameplay effect.

### Use case / UI

- `Garden`: sáu slot, countdown, collect, seed picker.
- `Tea Bag`: nguyên liệu, tiến độ 0–5, craft.
- `Tea Catalog`: các gói trà, giá/điều kiện bán từ catalog server.
- `Herb Knowledge`: thẻ cây, mô tả, citation, disclaimer phù hợp.
- `Reward Unlock`: video/truyện/map/hạt giống hiếm; mở bằng server-authoritative Xu/unlock.

### Acceptance cases

- A1: user authenticated nhìn thấy đúng garden state của chính mình.
- A2: gieo thành công trừ đúng một hạt và không thể gieo slot đang bận.
- A3: trước một giờ không thu hoạch được; sau một giờ server xác nhận được thu hoạch.
- A4: thu hoạch 5 lá tạo đúng 1 craftable progress; đủ 5 lá craft đúng 1 gói.
- A5: retry cùng command không nhân đôi lá, trà, Xu hoặc unlock.
- A6: mất mạng không làm mất lệnh; reconnect reconcile về server state.
- A7: user B không đọc hoặc mutate được garden của user A.
- A8: bán trà cập nhật ví Xu dùng chung; app chính đọc được số dư sau refresh.
- A9: landscape/portrait không làm mất sáu slot hoặc nút chính.
- A10: regression: Auth, World, Daily Care, Journey, Inventory, Profile và detective flow vẫn hoạt động.

## 2. Boundaries and ownership

```text
Nongtrai feature package
  Garden UI / local projection / command queue
        | authenticated adapter (later)
        v
HealthClues API + Supabase Auth/RLS
        | server transaction / idempotency
        +--> herb garden state
        +--> inventory/catalog
        +--> shared coin ledger
        +--> shared XP/event ledger
```

### In scope

- Domain types, state machine, catalog contracts, command intent model.
- UI-independent gameplay rules and deterministic time calculations.
- Offline projection and retry semantics.
- Integration adapter interface to be implemented later.
- Test plan and acceptance evidence contract.

### Out of scope

- Modifying `healthclues-mobile` routes/components.
- New Supabase migration or production schema in this architecture task.
- A second Auth/session implementation.
- A second coin/EXP wallet.
- A 3D garden engine, watering, fertilizer, weather, pests, market simulation.
- Clinical recommendation or disease diagnosis.

### Ownership map

| Area | Owner | Reviewer / gate |
|---|---|---|
| Domain state and timer | Game Logic | Tech Lead, QA Functional |
| API/DB contract and idempotency | Backend API / DB Data | Tech Lead, QA API Data |
| Native screen | Mobile Frontend | UI/UX, QA Visual Device |
| Knowledge content/citations | Product & Game Design | QA Manager/content review |
| Integration | Tech Lead + Mobile Frontend | Auth Security, Release Engineer |
| Final verdict | QA Manager | Control Tower accepts only evidence |

## 3. Shared Auth/API/DB/economy contracts

### Auth

The future adapter must reuse the mobile session from `src/services/api.ts`/`auth.ts`:

- bearer access token from the existing Supabase GoTrue session;
- no fake user ID, demo session, service role key or client-side auth bypass;
- every request is scoped by the authenticated subject on the server;
- expired token is a re-auth/refresh condition, not an offline success condition.

### API envelope

The feature adapter should use the existing `apiFetch` conventions: JSON, bearer authorization, timeout and structured HTTP errors. Proposed endpoints are contracts only and require backend approval:

```text
GET  /api/healthclues/herb-garden
POST /api/healthclues/herb-garden/commands
GET  /api/healthclues/herb-catalog
GET  /api/healthclues/tea-catalog
POST /api/healthclues/tea-market/commands
```

Every command request:

```json
{
  "commandId": "uuid",
  "expectedRevision": 12,
  "type": "plant|harvest|craft_tea|sell_tea|buy_seed|claim_unlock",
  "payload": {}
}
```

Every mutating response must include:

```json
{
  "accepted": true,
  "commandId": "uuid",
  "revision": 13,
  "state": {},
  "economy": { "coins": 120, "xpTotal": 250 },
  "effects": []
}
```

Rejected commands return a stable error code (`AUTH_REQUIRED`, `STALE_REVISION`, `SLOT_BUSY`, `NOT_READY`, `INSUFFICIENT_SEEDS`, `INSUFFICIENT_LEAVES`, `INSUFFICIENT_COINS`, `ALREADY_APPLIED`) and must not partially mutate state.

### Domain state

```ts
type GardenState = {
  gardenId: string;
  ownerUserId: string; // response-only; never supplied as authority by client
  revision: number;
  slots: Array<{
    slotId: string; // slot-1..slot-6
    seedId: string | null;
    plantedAtServer: string | null;
    readyAtServer: string | null;
    status: "empty" | "growing" | "ready";
    leafCount: number;
  }>;
  seedInventory: Record<string, number>;
  leafInventory: Record<string, number>;
  teaInventory: Record<string, number>;
  updatedAtServer: string;
};
```

The server derives readiness from `readyAtServer` and server time. The client may calculate a display countdown only; it cannot send `ready=true` or an arbitrary reward quantity.

### Shared Xu and EXP

- Xu must call the existing server-authoritative coin pathway represented in mobile by `addMobileCoins`/`spendMobileCoins` through `/api/healthclues/mobile-progress` or a reviewed shared ledger endpoint.
- The garden must never write `healthclues_coins`/local wallet directly and must not duplicate `economyStorage`.
- EXP must be awarded by an approved server event/ledger. The current mobile `addExp` intentionally throws because EXP is server-authoritative; garden code must preserve that rule.
- A sale can produce Xu. EXP is optional and requires a separate product decision plus server event contract; do not silently award it client-side.
- Money-changing commands require transaction ordering: validate inventory, mutate garden/inventory, append ledger entry, return readback in one server transaction.

### DB/RLS boundary

The catalog slice is now implemented as a reviewer-gated Supabase table and public read endpoint:

- migration: `D:\botly\supabase\migrations\20261128120000_healthclues_herb_catalog.sql`
- endpoint: `D:\botly\src\app\api\healthclues\herb-catalog\route.ts`
- only `published=true` and `review_state='approved'` rows are returned; player inventory/unlock state must still come from the authenticated garden projection.

The eventual schema must use authenticated owner identity and RLS. Suggested logical records (names are not migrations): `garden`, `garden_slots`, `seed_inventory`, `leaf_inventory`, `tea_inventory`, `garden_command_receipts`, `herb_catalog`, `tea_catalog`, `knowledge_entries`.

Required invariants:

- unique `(owner_user_id, command_id)` receipt;
- unique garden per owner and exactly six known slot IDs;
- no client-provided owner ID in authorization decisions;
- catalog and knowledge content are server-controlled/versioned;
- coin ledger and garden mutation share a transaction or have a documented compensating transaction;
- RLS tests cover read, insert, update and command replay across two users.

## 4. Timer, persistence and offline/retry

### Timer

`plantedAtServer` and `readyAtServer` are persisted timestamps. `readyAtServer = plantedAtServer + 3600 seconds` for baseline crops. The server decides readiness at command time. If device clock differs, only the visual countdown may be wrong temporarily; harvesting remains correct after reconciliation.

### Local persistence

The package may cache the last authenticated projection and an outbox keyed by `userId + gardenId`. Cache is disposable and versioned. It is never the source of truth for coins, EXP, ownership, readiness or unlocks.

Outbox item:

```ts
type PendingCommand = {
  commandId: string;
  userId: string;
  gardenId: string;
  type: string;
  payload: unknown;
  createdAt: string;
  attempts: number;
  nextAttemptAt: string;
};
```

Retry rules:

- retry network timeout/5xx with bounded exponential backoff and jitter;
- refresh/re-auth on 401, then retry once only;
- do not retry validation/permission errors automatically;
- reconcile after every accepted command and after app foreground;
- replay same `commandId` must return the original result, never duplicate rewards;
- show `Đang đồng bộ`/`Cần đăng nhập lại` instead of claiming success while pending.

## 5. Integration adapter after prototype

The package exposes an interface rather than importing app routes:

```ts
interface HerbGardenGateway {
  getState(): Promise<GardenState>;
  getCatalog(): Promise<HerbAndTeaCatalog>;
  execute(command: GardenCommand): Promise<CommandResult>;
  flushPending(): Promise<FlushResult>;
}
```

The later mobile adapter is responsible for translating this interface to `apiFetch`, the existing session, localization and shared economy. It must be injected into the screen; no direct imports from `app/(game)` are allowed in the standalone package. Integration acceptance requires an explicit diff review proving no route or existing feature was replaced.

## 6. Test gates and evidence

### Gate 1 — domain/unit

- transition table for empty/growing/ready/harvested;
- exact 3600-second boundary and clock skew display;
- six-slot invariant;
- five leaves to one tea package, remainder preserved;
- insufficient seed/leaf/coin cases;
- duplicate command replay is idempotent;
- no negative inventory.

### Gate 2 — contract/API/DB

- authenticated request and invalid-token rejection;
- owner isolation with two real test users;
- RLS read/mutate checks;
- stale revision behavior;
- command receipt replay;
- atomic sale and coin readback;
- offline outbox retry and reconciliation.

### Gate 3 — UI/native device

- portrait 390×844 and landscape 844×390;
- six slots remain reachable and readable;
- growing/ready/empty states are distinct;
- harvest, craft and sell give visible feedback;
- app background/foreground preserves projection;
- Android emulator or real device evidence required for a native claim. Browser evidence alone is not native PASS.

### Gate 4 — regression/integration

- Auth, World, Daily Care, Journey, Inventory, Profile and detective flow;
- shared Xu readback after sale and purchase;
- no EXP duplication;
- TypeScript, focused tests and existing mobile checks;
- exact candidate/artifact identity recorded.

### Verdict policy

QA Manager owns `PASS`, `PASS WITH WAIVER` or `BLOCK`. Missing emulator, missing authenticated evidence, unapproved API/DB contract, or any unverified reward path is `BLOCK`, not PASS. A failed gate returns the assignment to Rework and the same gate is rerun after correction.

## 7. Future implementation task split

1. Product/Game Design: approve catalog, content safety and economy numbers.
2. Backend/API + DB: approve endpoint/schema/ledger contract and RLS.
3. Game Logic: implement pure state machine and deterministic tests.
4. Mobile Frontend: implement standalone screen against `HerbGardenGateway`.
5. QA Functional/API Data: run gates 1–2 with authenticated evidence.
6. QA Visual/Device: run gate 3.
7. Tech Lead: review integration diff and evidence.
8. QA Manager: issue final verdict; Release Engineer only then packages/integrates.

This document defines the architecture only. It does not authorize migrations, production writes, app integration or a PASS claim.

## 8. Current evidence and remaining blockers

The package now contains a standalone preview UI, domain implementation, gateway boundary and deterministic contract fixtures. The current preview uses an in-memory mock gateway and is not production authority.

Current blockers before integration:

1. `Nongtrai/node_modules`/Expo runtime is unavailable; typecheck, bundling and focused TypeScript tests are not currently runnable.
2. No authenticated API adapter, migration, RLS evidence, command receipt runtime or two-user owner-isolation test exists yet.
3. Mock timer, inventory and reward behavior must be replaced/reconciled with server state; Xu must use the shared coin ledger and EXP must remain server-event controlled.
4. The catalog is a partial six-herb/six-tea fixture (`catalogCount: 6`, `isPartial: true`), not the eventual 20–30 item catalog.
5. No Android emulator/device screenshots or native interaction evidence exists; browser/static checks cannot establish native PASS.
6. After these are resolved, rerun Gates 1–4 and obtain QA Manager verdict. Until then the feature verdict is **BLOCK**, not PASS.
