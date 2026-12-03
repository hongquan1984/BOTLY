import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { Client } from "pg";

const db = new Client({
  host: "127.0.0.1",
  port: 54322,
  user: "postgres",
  password: "postgres",
  database: "postgres",
});

await db.connect();
try {
  console.log("=== Step 1: Apply Oracle Migration 20261130120000 ===");
  const sql = readFileSync(
    "D:/botly/supabase/migrations/20261130120000_healthclues_oracle_thien_co_cac.sql",
    "utf8"
  );
  await db.query("begin");
  await db.query(sql);
  await db.query(
    "insert into supabase_migrations.schema_migrations (version) values ('20261130120000') on conflict do nothing"
  );
  await db.query("NOTIFY pgrst, 'reload schema'");
  await db.query("commit");
  console.log("PASS: Applied 20261130120000 and reloaded PostgREST schema cache.");

  console.log("=== Step 2: Verify Tables & RLS Policies ===");
  const { rows: tables } = await db.query(
    "select relname, relrowsecurity from pg_class where relname in ('healthclues_oracle_profiles', 'healthclues_oracle_daily_cache', 'healthclues_oracle_consultations') order by relname"
  );
  assert.equal(tables.length, 3, "All 3 oracle tables must exist");
  for (const t of tables) {
    assert.equal(t.relrowsecurity, true, `${t.relname} must have RLS enabled`);
  }

  const { rows: policies } = await db.query(
    "select tablename, policyname, roles from pg_policies where schemaname='public' and tablename like 'healthclues_oracle_%'"
  );
  assert.equal(policies.length, 3, "All 3 oracle tables must have owner_access policy");
  for (const p of policies) {
    assert.equal(p.policyname, "owner_access");
  }
  console.log("PASS: Tables and RLS owner_access verified:", tables.map((t) => t.relname));

  console.log("=== Step 3: Verify Atomic Claim (+20 Xu Idempotent) & Spend (-30 Xu Idempotent) RPCs inside Rolled-Back Tx ===");
  await db.query("begin");
  const {
    rows: [existingUser],
  } = await db.query("select id from auth.users limit 1");
  assert.ok(existingUser, "Need at least 1 auth.user in local DB");
  const uid = existingUser.id;
  const today = "2026-12-01";

  // Seed initial wallet = 100
  await db.query(
    "insert into public.healthclues_mobile_wallets (user_id, coins) values ($1, 100) on conflict (user_id) do update set coins = 100",
    [uid]
  );

  // Upsert profile & daily cache
  await db.query(
    `insert into public.healthclues_oracle_profiles (
      user_id, full_name, birth_date, birth_time, gender,
      zodiac_sign, zodiac_element, lunar_birth_date,
      can_chi_year, can_chi_month, can_chi_day, can_chi_hour, element, element_detail
    ) values (
      $1, 'Test Quân', '1998-09-12', '09:30', 'male',
      'Xử Nữ (Virgo)', 'Đất', '12/9/1998',
      'Mậu Dần', 'Ất Mùi', 'Bính Tuất', 'Kỷ Sửu', 'Thổ', 'Thành Đầu Thổ'
    ) on conflict (user_id) do update set full_name = excluded.full_name`,
    [uid]
  );

  await db.query(
    `insert into public.healthclues_oracle_daily_cache (
      user_id, fortune_date, vitality_score, theme_title, element_relation,
      lucky_color, avoid_color, fashion_advice, nutrition_nature, universal_dishes,
      nutrition_advice, favorable_hours, caution_hours, should_do, should_avoid, cosmic_quote
    ) values (
      $1, $2, 88, 'Hỏa Sinh Thổ', 'Tương Sinh (Đại Cát)',
      'Đỏ trầm, Vàng đất', 'Xanh lá', 'Mặc vàng ấm', 'Tính Mát (Cooling)', '["Canh bí đao"]'::jsonb,
      'Uống nước ấm', '09h - 11h', '15h - 17h', 'Đàm phán có chứng từ', 'Vội vã ký kết', 'Tâm định sinh tuệ'
    ) on conflict (user_id, fortune_date) do update set daily_reward_claimed = false`,
    [uid, today]
  );

  // First claim -> +20 Xu => 120
  const {
    rows: [claim1],
  } = await db.query(
    "select public.healthclues_claim_oracle_daily_v1($1, $2::date, 20) as res",
    [uid, today]
  );
  assert.equal(claim1.res.claimedNow, true);
  assert.equal(claim1.res.coinsAwarded, 20);
  assert.equal(claim1.res.coins, 120);

  // Second claim (replay same day) -> claimedNow=false, coins still 120
  const {
    rows: [claim2],
  } = await db.query(
    "select public.healthclues_claim_oracle_daily_v1($1, $2::date, 20) as res",
    [uid, today]
  );
  assert.equal(claim2.res.claimedNow, false);
  assert.equal(claim2.res.coinsAwarded, 0);
  assert.equal(claim2.res.coins, 120);

  // Spend 30 Xu with requestId -> coins = 90
  const reqId1 = randomUUID();
  const {
    rows: [spend1],
  } = await db.query(
    "select public.healthclues_spend_oracle_ask_v1($1, $2, 'business', 'Đàm phán hợp đồng?', 'Luận giải chi tiết', 30, 'Bát Tự Engine') as res",
    [uid, reqId1]
  );
  assert.equal(spend1.res.ok, true);
  assert.equal(spend1.res.duplicate, false);
  assert.equal(spend1.res.coins, 90);

  // Replay same requestId -> duplicate=true, coins STILL 90
  const {
    rows: [spendReplay],
  } = await db.query(
    "select public.healthclues_spend_oracle_ask_v1($1, $2, 'business', 'Đàm phán hợp đồng?', 'Luận giải chi tiết', 30, 'Bát Tự Engine') as res",
    [uid, reqId1]
  );
  assert.equal(spendReplay.res.ok, true);
  assert.equal(spendReplay.res.duplicate, true);
  assert.equal(spendReplay.res.coins, 90);

  // Insufficient coins check (wallet=90, try spending 200 -> ok=false, insufficient_coins)
  const reqIdTooExpensive = randomUUID();
  const {
    rows: [spendFail],
  } = await db.query(
    "select public.healthclues_spend_oracle_ask_v1($1, $2, 'general', 'Test low coins', 'Ans', 200, 'Engine') as res",
    [uid, reqIdTooExpensive]
  );
  assert.equal(spendFail.res.ok, false);
  assert.equal(spendFail.res.code, "insufficient_coins");
  assert.equal(spendFail.res.coins, 90);

  // Verify purge function includes all 3 oracle tables
  const {
    rows: [purgeDef],
  } = await db.query(
    "select pg_get_functiondef('public.healthclues_purge_due_data_deletions_v1(timestamptz, integer)'::regprocedure) as def"
  );
  assert.match(purgeDef.def, /healthclues_oracle_consultations/);
  assert.match(purgeDef.def, /healthclues_oracle_daily_cache/);
  assert.match(purgeDef.def, /healthclues_oracle_profiles/);

  await db.query("rollback");
  console.log("PASS: All DB schema, RLS, atomic +20 Xu / -30 Xu RPCs, idempotency, insufficient-coins guard, and purge integration checks passed!");
} catch (err) {
  try {
    await db.query("rollback");
  } catch {}
  console.error("FAIL:", err);
  process.exit(1);
} finally {
  await db.end();
}
