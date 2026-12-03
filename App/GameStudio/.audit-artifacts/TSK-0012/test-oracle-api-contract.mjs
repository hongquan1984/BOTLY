import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { Client } from "pg";

const API_BASE = "http://127.0.0.1:3329";
const SUPABASE_BASE = "http://127.0.0.1:54321";
const runtimeCfg = JSON.parse(
  readFileSync("D:/botly/App/.tmp/healthclues-owner-demo/owner-demo-runtime.json", "utf8")
);
const ANON_KEY = runtimeCfg.publishableKey;
const SERVICE_KEY = runtimeCfg.secretKey;

const db = new Client({
  host: "127.0.0.1",
  port: 54322,
  user: "postgres",
  password: "postgres",
  database: "postgres",
});

async function createAndSignInTestUser(label) {
  const email = `qa-oracle-${label}-${Date.now()}-${Math.floor(Math.random() * 10000)}@healthclues.local`;
  const password = `QaPass!${randomUUID()}`;

  const createRes = await fetch(`${SUPABASE_BASE}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  const created = await createRes.json();
  assert.ok(createRes.ok && created.id, `Failed creating test user ${label}: ${JSON.stringify(created)}`);

  const loginRes = await fetch(`${SUPABASE_BASE}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      apikey: ANON_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });
  const session = await loginRes.json();
  assert.ok(loginRes.ok && session.access_token, `Failed login test user ${label}: ${JSON.stringify(session)}`);
  return { id: created.id, email, token: session.access_token };
}

async function deleteTestUser(userId) {
  await fetch(`${SUPABASE_BASE}/auth/v1/admin/users/${userId}`, {
    method: "DELETE",
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
    },
  }).catch(() => {});
}

await db.connect();
let userA = null;
let userB = null;

try {
  console.log("=== QA LANE 1 (qa-api-data): Live API + RLS + Atomic Economy + Purge Verification ===");

  // 1. Unauthenticated 401 checks
  const unauthGet = await fetch(`${API_BASE}/api/healthclues/oracle`);
  assert.equal(unauthGet.status, 401, "GET /api/healthclues/oracle must reject unauthenticated with 401");
  const unauthPost = await fetch(`${API_BASE}/api/healthclues/oracle`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "claim_daily" }),
  });
  assert.equal(unauthPost.status, 401, "POST /api/healthclues/oracle must reject unauthenticated with 401");
  const unauthAsk = await fetch(`${API_BASE}/api/healthclues/oracle/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: "Test?" }),
  });
  assert.equal(unauthAsk.status, 401, "POST /api/healthclues/oracle/ask must reject unauthenticated with 401");
  console.log("PASS [1/10]: Unauthenticated requests rejected with HTTP 401.");

  // 2. Create 2 isolated test accounts
  userA = await createAndSignInTestUser("ownerA");
  userB = await createAndSignInTestUser("ownerB");

  // Seed User A initial wallet balance = 50 Xu
  await db.query("select public.healthclues_adjust_mobile_wallet_v1($1, 50)", [userA.id]);
  console.log("PASS [2/10]: Created User A & User B real sessions and seeded User A wallet = 50 Xu.");

  // 3. Initial GET check
  const initRes = await fetch(`${API_BASE}/api/healthclues/oracle?localDate=2026-12-01&locale=vi`, {
    headers: { Authorization: `Bearer ${userA.token}` },
  });
  assert.equal(initRes.status, 200);
  const initJson = await initRes.json();
  assert.equal(initJson.hasProfile, false);
  assert.equal(initJson.coins, 50);
  console.log("PASS [3/10]: Initial GET returns hasProfile=false, coins=50.");

  // 4. Malformed payload validation (400)
  const badUnlock = await fetch(`${API_BASE}/api/healthclues/oracle`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${userA.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action: "unlock", fullName: "", birthDate: "bad-date" }),
  });
  assert.equal(badUnlock.status, 400, "Malformed unlock payload must return 400");

  const badAsk = await fetch(`${API_BASE}/api/healthclues/oracle/ask`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${userA.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ question: "   ", requestId: "not-a-uuid" }),
  });
  assert.equal(badAsk.status, 400, "Malformed ask payload must return 400");
  console.log("PASS [4/10]: Strict Zod input validation rejects malformed requests with HTTP 400.");

  // 5. Unlock Natal Chart + Persist in DB
  const unlockRes = await fetch(`${API_BASE}/api/healthclues/oracle`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${userA.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      action: "unlock",
      fullName: "Nguyễn Hồng Quân",
      birthDate: "1998-09-12",
      birthTime: "09:30",
      gender: "male",
      localDate: "2026-12-01",
      locale: "vi",
    }),
  });
  assert.equal(unlockRes.status, 200);
  const unlockJson = await unlockRes.json();
  assert.equal(unlockJson.ok, true);
  assert.equal(unlockJson.profile.canChiYear, "Mậu Dần");
  assert.equal(unlockJson.profile.elementDetail, "Thành Đầu Thổ");
  assert.equal(unlockJson.dailyRewardClaimed, false);
  console.log("PASS [5/10]: Unlock persisted profile & daily fortune (Mậu Dần · Thành Đầu Thổ).");

  // 6. Claim Daily +20 Xu & Idempotent Replay Check
  const claim1Res = await fetch(`${API_BASE}/api/healthclues/oracle`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${userA.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action: "claim_daily", localDate: "2026-12-01", locale: "vi" }),
  });
  assert.equal(claim1Res.status, 200);
  const claim1Json = await claim1Res.json();
  assert.equal(claim1Json.claimedNow, true);
  assert.equal(claim1Json.coinsAwarded, 20);
  assert.equal(claim1Json.coins, 70);

  const claim2Res = await fetch(`${API_BASE}/api/healthclues/oracle`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${userA.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action: "claim_daily", localDate: "2026-12-01", locale: "vi" }),
  });
  assert.equal(claim2Res.status, 200);
  const claim2Json = await claim2Res.json();
  assert.equal(claim2Json.claimedNow, false);
  assert.equal(claim2Json.coinsAwarded, 0);
  assert.equal(claim2Json.coins, 70);
  console.log("PASS [6/10]: Daily +20 Xu claim atomic & idempotent (50 -> 70, replay stays 70).");

  // 7. Cross-Session Readback (User A) + Cross-Owner Isolation (User B & PostgREST RLS)
  const readbackA = await fetch(`${API_BASE}/api/healthclues/oracle?localDate=2026-12-01&locale=vi`, {
    headers: { Authorization: `Bearer ${userA.token}` },
  }).then((r) => r.json());
  assert.equal(readbackA.hasProfile, true);
  assert.equal(readbackA.dailyRewardClaimed, true);
  assert.equal(readbackA.coins, 70);

  const readbackB = await fetch(`${API_BASE}/api/healthclues/oracle?localDate=2026-12-01&locale=vi`, {
    headers: { Authorization: `Bearer ${userB.token}` },
  }).then((r) => r.json());
  assert.equal(readbackB.hasProfile, false, "User B must NOT see User A profile");

  const rlsProbeB = await fetch(
    `${SUPABASE_BASE}/rest/v1/healthclues_oracle_profiles?user_id=eq.${userA.id}`,
    {
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${userB.token}`,
      },
    }
  ).then((r) => r.json());
  assert.deepEqual(rlsProbeB, [], "Direct PostgREST query by User B must return 0 rows for User A");
  console.log("PASS [7/10]: Cross-session readback & RLS cross-owner isolation verified.");

  // 8. Ask Question (-30 Xu) + Idempotency Replay + Insufficient Coins 409
  const reqId1 = randomUUID();
  const ask1Res = await fetch(`${API_BASE}/api/healthclues/oracle/ask`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${userA.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      question: "Hôm nay tôi đàm phán hợp đồng kinh doanh lớn có thuận lợi không?",
      requestId: reqId1,
      locale: "vi",
      localDate: "2026-12-01",
    }),
  });
  assert.equal(ask1Res.status, 200);
  const ask1Json = await ask1Res.json();
  assert.equal(ask1Json.ok, true);
  assert.equal(ask1Json.coins, 40);
  assert.match(ask1Json.answer, /1\.\s*\[CĂN CỨ/i);
  assert.match(ask1Json.answer, /2\.\s*\[PHÂN TÍCH THỰC CHIẾN/i);
  assert.match(ask1Json.answer, /3\.\s*\[SÁCH LƯỢC HÀNH ĐỘNG CỤ THỂ/i);

  // Replay exact same requestId -> coins MUST stay 40
  const askReplayRes = await fetch(`${API_BASE}/api/healthclues/oracle/ask`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${userA.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      question: "Hôm nay tôi đàm phán hợp đồng kinh doanh lớn có thuận lợi không?",
      requestId: reqId1,
      locale: "vi",
      localDate: "2026-12-01",
    }),
  });
  assert.equal(askReplayRes.status, 200);
  const askReplayJson = await askReplayRes.json();
  assert.equal(askReplayJson.duplicate, true);
  assert.equal(askReplayJson.coins, 40);

  // Spend another 30 Xu -> coins = 10
  const ask2Res = await fetch(`${API_BASE}/api/healthclues/oracle/ask`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${userA.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      question: "Departure direction check",
      requestId: randomUUID(),
      locale: "en",
      localDate: "2026-12-01",
    }),
  });
  assert.equal(ask2Res.status, 200);
  const ask2Json = await ask2Res.json();
  assert.equal(ask2Json.coins, 10);
  assert.match(ask2Json.answer, /1\.\s*\[BAZI CHART/i);

  // Third ask with coins = 10 < 30 -> HTTP 409
  const askLowRes = await fetch(`${API_BASE}/api/healthclues/oracle/ask`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${userA.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      question: "Should fail due to low balance",
      requestId: randomUUID(),
      locale: "en",
      localDate: "2026-12-01",
    }),
  });
  assert.equal(askLowRes.status, 409, "Must reject insufficient coins (<30 Xu) with HTTP 409");
  const askLowJson = await askLowRes.json();
  assert.equal(askLowJson.code, "insufficient_coins");
  assert.equal(askLowJson.coins, 10);
  console.log("PASS [8/10]: Ask Q&A atomic spend (-30 Xu), replay idempotency, English Bát Tự mode, & 409 insufficient coins verified.");

  // 9. Deletion-pending 423 guard
  await db.query(
    `insert into public.healthclues_account_deletion_requests (user_id, status, requested_at, recovery_until, purge_after)
     values ($1, 'requested', now() - interval '2 days', now() - interval '1 hour', now() - interval '1 hour')`,
    [userA.id]
  );
  const lockedRes = await fetch(`${API_BASE}/api/healthclues/oracle`, {
    headers: { Authorization: `Bearer ${userA.token}` },
  });
  assert.equal(lockedRes.status, 423, "Pending account deletion must lock Oracle API with HTTP 423");
  console.log("PASS [9/10]: Account deletion pending lock (HTTP 423) verified.");

  // 10. Execute Account Purge RPC & verify 0 orphan rows in all 3 Oracle tables + wallet
  const {
    rows: [purgeOut],
  } = await db.query(
    "select public.healthclues_purge_due_data_deletions_v1(now(), 10) as count"
  );
  assert.ok(purgeOut.count >= 1, "Purge RPC must process User A deletion request");

  for (const tbl of [
    "healthclues_oracle_profiles",
    "healthclues_oracle_daily_cache",
    "healthclues_oracle_consultations",
    "healthclues_mobile_wallets",
  ]) {
    const {
      rows: [cnt],
    } = await db.query(`select count(*)::int as c from public.${tbl} where user_id = $1`, [userA.id]);
    assert.equal(cnt.c, 0, `Table ${tbl} must have 0 rows for purged user`);
  }
  console.log("PASS [10/10]: Account purge RPC erased 100% of Oracle + wallet rows with 0 orphans.");
  console.log("\n>>> QA LANE 1 (qa-api-data): ALL 10 LIVE API/DB/RLS/ECONOMY/PURGE SUITES PASSED! <<<");
} finally {
  if (userA) await deleteTestUser(userA.id);
  if (userB) await deleteTestUser(userB.id);
  await db.end();
}
