import assert from "node:assert/strict";
import fs from "node:fs";

const dailyPromptRoute = fs.readFileSync(new URL("../../../src/app/api/healthclues/lumi/daily-prompt/route.ts", import.meta.url), "utf8");
const nicknameRoute = fs.readFileSync(new URL("../../../src/app/api/healthclues/lumi/nickname/route.ts", import.meta.url), "utf8");
const replyRoute = fs.readFileSync(new URL("../../../src/app/api/healthclues/lumi/reply/route.ts", import.meta.url), "utf8");
const resetRoute = fs.readFileSync(new URL("../../../src/app/api/healthclues/lumi/reset-memory/route.ts", import.meta.url), "utf8");
const migration = fs.readFileSync(new URL("../../../supabase/migrations/20261127100000_healthclues_lumi_daily_memory.sql", import.meta.url), "utf8");

// 1. All routes must require authenticated user and reject unauthenticated requests
for (const [name, route] of [
  ["daily-prompt", dailyPromptRoute],
  ["nickname", nicknameRoute],
  ["reply", replyRoute],
  ["reset-memory", resetRoute],
]) {
  assert.match(route, /requireUser\(request\)/, `${name} must call requireUser`);
  assert.match(route, /isApiError\(auth\)/, `${name} must check isApiError`);
}

// 2. Daily Prompt Contract: Cadence, Nickname check, Storyline prompts (AC-LUMI-CAD-*, AC-LUMI-NICK-01)
assert.match(dailyPromptRoute, /needsNickname/);
assert.match(dailyPromptRoute, /displayName/);
assert.match(dailyPromptRoute, /daily_limit_reached/, "Must enforce max 2 daily check-ins");
assert.match(dailyPromptRoute, /min_interval_4h/, "Must enforce 4 hours minimum interval");
assert.match(dailyPromptRoute, /snoozed_2h/, "Must enforce 2 hours snooze interval");
assert.match(dailyPromptRoute, /Làng Mây/, "Must ground prompt in Cloud Village storyline");
assert.match(dailyPromptRoute, /Cloud Village/, "Must ground English prompt in Cloud Village");
assert.match(dailyPromptRoute, /quickChips/);

// 3. Nickname Route Contract: Zod strict, 1-30 chars, profile storage (AC-LUMI-NICK-01, AC-LUMI-NICK-02)
assert.match(nicknameRoute, /nickname/);
assert.match(nicknameRoute, /min\(1\)\.max\(30\)/, "Must enforce 1 to 30 characters");
assert.match(nicknameRoute, /healthclues_profiles/, "Must persist to healthclues_profiles");

// 4. Reply Route Contract: Idempotency, 140 chars max, Safety Guards, 4 buckets, Goals (AC-LUMI-IDEM-01, AC-LUMI-INP-02, AC-LUMI-SAF-*, AC-LUMI-MEM-*)
assert.match(replyRoute, /max\(140\)/, "Must enforce 140 characters limit on text input");
assert.match(replyRoute, /healthclues_lumi_chats/, "Must record check-in to healthclues_lumi_chats");
assert.match(replyRoute, /existingRows\.length > 0/, "Must enforce idempotency per (user_id, request_id)");
assert.match(replyRoute, /urgent_red_flag/, "Must guard against urgent symptoms");
assert.match(replyRoute, /allergy_filtered/, "Must filter out allergens via baseline safety guard");
assert.match(replyRoute, /healthclues_player_knowledge/, "Must persist facts to player knowledge store");
assert.match(replyRoute, /active_conditions/);
assert.match(replyRoute, /recent_signals/);
assert.match(replyRoute, /lifestyle_patterns/);
assert.match(replyRoute, /72 \* 3600 \* 1000/, "Must enforce 72-hour TTL for recent signals");
assert.match(replyRoute, /suggestedGoal/);
assert.match(replyRoute, /goal-lumi-hydration-alkaline/, "Must suggest alkaline hydration for gout/joint pain");

// 5. Reset Memory Route Contract: Only clears knowledge & chats (AC-LUMI-RST-01)
assert.match(resetRoute, /healthclues_player_knowledge/);
assert.match(resetRoute, /healthclues_lumi_chats/);
assert.doesNotMatch(resetRoute, /DELETE.*healthclues_profiles/, "Must NOT delete user profile");
assert.doesNotMatch(resetRoute, /DELETE.*healthclues_xp_ledger/, "Must NOT delete user XP");

// 6. DB Migration Contract (AC-LUMI-PUR-01, AC-LUMI-ISO-01)
assert.match(migration, /public\.healthclues_lumi_chats/);
assert.match(migration, /public\.healthclues_player_knowledge/);
assert.match(migration, /owner_access/, "Must enforce RLS owner access");
assert.match(migration, /delete from public\.healthclues_lumi_chats where user_id=v_user/, "Must be included in purge RPC");
assert.match(migration, /delete from public\.healthclues_player_knowledge where user_id=v_user/, "Must be included in purge RPC");

console.log("PASS test-lumi-memory-api-contract: all 6 contract suites verified successfully");
