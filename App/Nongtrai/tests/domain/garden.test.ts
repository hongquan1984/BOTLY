import assert from "node:assert/strict";
import test from "node:test";
import {
  GROWTH_SECONDS,
  buySeed,
  type DomainResult,
  type GardenState,
  LEAVES_PER_HARVEST,
  LEAVES_PER_TEA_PACKAGE,
  createInitialGardenState,
  harvest,
  packTea,
  plantSeed,
  refreshGarden,
  sellTea,
} from "../../src/domain/garden.ts";

const now = 1_700_000_000;
const seed = { seedId: "tia_to_seed", herbId: "tia_to" };

function ok(result: DomainResult): GardenState {
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
  return result.state;
}
function errorCode(result: DomainResult): string {
  if (result.ok) throw new Error("expected domain error");
  return result.error.code;
}

test("creates exactly six contract slots and no local economy authority", () => {
  const state = createInitialGardenState({ tia_to_seed: 1 });
  assert.deepEqual(state.slots.map((slot) => slot.slotId), ["slot-1", "slot-2", "slot-3", "slot-4", "slot-5", "slot-6"]);
  assert.ok(state.slots.every((slot) => slot.status === "empty"));
  assert.equal("coins" in state, false);
  assert.equal("exp" in state, false);
});

test("plant consumes one seed and uses a contract slot id/server timestamp", () => {
  const state = createInitialGardenState({ tia_to_seed: 2 });
  const planted = ok(plantSeed(state, { slotId: "slot-1", ...seed, serverNow: now, requestId: "plant-1" }));
  assert.equal(planted.inventory.seeds.tia_to_seed, 1);
  assert.deepEqual(planted.slots[0], {
    slotId: "slot-1", status: "growing", herbId: "tia_to", seedId: "tia_to_seed",
    plantedAtServer: now, readyAtServer: now + GROWTH_SECONDS, leafCount: 0,
  });
});

test("the exact 3600-second boundary changes growing to ready", () => {
  const state = ok(plantSeed(createInitialGardenState({ tia_to_seed: 1 }), { slotId: "slot-1", ...seed, serverNow: now, requestId: "plant-2" }));
  assert.equal(ok(refreshGarden(state, now + GROWTH_SECONDS - 1)).slots[0].status, "growing");
  assert.equal(ok(refreshGarden(state, now + GROWTH_SECONDS)).slots[0].status, "ready");
});

test("harvest grants five leaves once and empties the slot", () => {
  const planted = ok(plantSeed(createInitialGardenState({ tia_to_seed: 1 }), { slotId: "slot-1", ...seed, serverNow: now, requestId: "plant-3" }));
  const harvested = ok(harvest(planted, { slotId: "slot-1", serverNow: now + GROWTH_SECONDS, requestId: "harvest-1" }));
  assert.equal(harvested.inventory.leaves.tia_to, LEAVES_PER_HARVEST);
  assert.equal(harvested.slots[0].status, "empty");
  assert.equal(errorCode(harvest(harvested, { slotId: "slot-1", serverNow: now + GROWTH_SECONDS, requestId: "harvest-2" })), "slot_not_ready");
});

test("same request id is idempotent and does not duplicate leaves", () => {
  const planted = ok(plantSeed(createInitialGardenState({ tia_to_seed: 1 }), { slotId: "slot-1", ...seed, serverNow: now, requestId: "plant-4" }));
  const first = harvest(planted, { slotId: "slot-1", serverNow: now + GROWTH_SECONDS, requestId: "harvest-retry" });
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const second = harvest(first.state, { slotId: "slot-1", serverNow: now + GROWTH_SECONDS, requestId: "harvest-retry" });
  assert.equal(second.ok, true);
  if (!second.ok) return;
  assert.equal(second.changed, false);
  assert.equal(second.state.inventory.leaves.tia_to, LEAVES_PER_HARVEST);
});

test("five same-type leaves become one tea package and leftovers remain", () => {
  const state = createInitialGardenState();
  state.inventory.leaves.tia_to = LEAVES_PER_TEA_PACKAGE + 2;
  const packed = ok(packTea(state, { herbId: "tia_to", quantity: 1, requestId: "pack-1" }));
  assert.equal(packed.inventory.leaves.tia_to, 2);
  assert.equal(packed.inventory.teaPackages.tia_to, 1);
});

test("mixed or insufficient leaves cannot be packed", () => {
  const state = createInitialGardenState();
  state.inventory.leaves.tia_to = 4;
  state.inventory.leaves.diep_ca = 1;
  const result = packTea(state, { herbId: "tia_to", quantity: 1, requestId: "pack-2" });
  assert.equal(errorCode(result), "insufficient_leaves");
  assert.equal(result.state.inventory.leaves.tia_to, 4);
  assert.equal(result.state.inventory.leaves.diep_ca, 1);
});

test("selling only removes tea; Xu remains server-owned", () => {
  const state = createInitialGardenState();
  state.inventory.teaPackages.tia_to = 2;
  const sold = ok(sellTea(state, { herbId: "tia_to", quantity: 2, requestId: "sell-1" }));
  assert.equal(sold.inventory.teaPackages.tia_to, 0);
  assert.equal("coins" in sold, false);
  assert.equal(errorCode(sellTea(sold, { herbId: "tia_to", quantity: 1, requestId: "sell-2" })), "insufficient_tea_packages");
});

test("rejects negative quantities and invalid contract slots without negative inventory", () => {
  const state = createInitialGardenState({ tia_to_seed: 1 });
  const badPlant = plantSeed(state, { slotId: "slot-7" as "slot-1", ...seed, serverNow: now, requestId: "bad-plant" });
  assert.equal(badPlant.ok, false);
  const badPack = packTea(state, { herbId: "tia_to", quantity: -1, requestId: "bad-pack" });
  assert.equal(badPack.ok, false);
  assert.equal(badPack.state.inventory.leaves.tia_to ?? 0, 0);
  assert.equal(badPack.state.inventory.seeds.tia_to_seed, 1);
});

test("reusing a request id for a different command is rejected", () => {
  const state = createInitialGardenState({ tia_to_seed: 1 });
  const planted = plantSeed(state, { slotId: "slot-1", ...seed, serverNow: now, requestId: "same-id" });
  assert.equal(planted.ok, true);
  if (!planted.ok) return;
  assert.equal(errorCode(harvest(planted.state, { slotId: "slot-1", serverNow: now + GROWTH_SECONDS, requestId: "same-id" })), "request_id_reused");
});

test("buy_seed adds the requested seeds, validates Xu, and is replay-safe", () => {
  const state = createInitialGardenState({});
  const first = buySeed(state, { seedId: "que_seed", quantity: 2, unitPrice: 80, coins: 200, requestId: "buy-1" });
  assert.equal(first.ok, true);
  if (!first.ok) return;
  assert.equal(first.state.inventory.seeds.que_seed, 2);
  const replay = buySeed(first.state, { seedId: "que_seed", quantity: 2, unitPrice: 80, coins: 40, requestId: "buy-1" });
  assert.equal(replay.ok, true);
  if (!replay.ok) return;
  assert.equal(replay.changed, false);
  assert.equal(replay.state.inventory.seeds.que_seed, 2);
  const poor = buySeed(first.state, { seedId: "que_seed", quantity: 1, unitPrice: 80, coins: 79, requestId: "buy-poor" });
  assert.equal(errorCode(poor), "insufficient_coins");
  assert.equal(poor.state.inventory.seeds.que_seed, 2);
});
