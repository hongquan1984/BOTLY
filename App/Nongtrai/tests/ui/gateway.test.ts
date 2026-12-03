import assert from "node:assert/strict";
import test from "node:test";
import { mockGateway, PREVIEW_GROWTH_SECONDS } from "../../src/ui/mockGateway.ts";

test("preview gateway buy_seed spends Xu, grants one seed, and replays without double spend", async () => {
  const beforeResponse = await mockGateway.getState();
  assert.equal(beforeResponse.ok, true);
  if (!beforeResponse.ok) return;
  const before = beforeResponse.data;
  const command = { commandId: "gateway-buy-seed-1", expectedRevision: before.revision, type: "buy_seed" as const, payload: { seedId: "tia_to_seed", quantity: 1 } };
  const purchased = await mockGateway.execute(command);
  assert.equal(purchased.ok, true);
  if (!purchased.ok) return;
  assert.equal(purchased.data.state.economy.coins, before.economy.coins - 10);
  assert.equal(purchased.data.state.inventory.seeds.tia_to_seed, (before.inventory.seeds.tia_to_seed ?? 0) + 1);
  const replay = await mockGateway.execute(command);
  assert.equal(replay.ok, true);
  if (!replay.ok) return;
  assert.equal(replay.data.replayed, true);
  assert.equal(replay.data.state.economy.coins, purchased.data.state.economy.coins);
  assert.equal(replay.data.state.inventory.seeds.tia_to_seed, purchased.data.state.inventory.seeds.tia_to_seed);
});

test("preview gateway rejects buy_seed when Xu is insufficient", async () => {
  const stateResponse = await mockGateway.getState();
  assert.equal(stateResponse.ok, true);
  if (!stateResponse.ok) return;
  const result = await mockGateway.execute({ commandId: "gateway-buy-seed-poor", expectedRevision: stateResponse.data.revision, type: "buy_seed", payload: { seedId: "que_seed", quantity: 2 } });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.error.code, "INSUFFICIENT_COINS");
});

test("preview harvest rejects second 29 and grants five leaves at second 30", async (t) => {
  let now = Date.UTC(2026, 10, 28, 0, 0);
  t.mock.method(Date, "now", () => now);
  const before = await mockGateway.getState();
  const catalog = await mockGateway.getCatalog();
  assert.ok(before.ok && catalog.ok);
  assert.equal(PREVIEW_GROWTH_SECONDS, 30);
  assert.ok(catalog.data.herbs.every((herb) => herb.growthSeconds === 30));

  const slotId = "slot-1";
  const planted = await mockGateway.execute({
    commandId: "preview-30s-plant", expectedRevision: before.data.revision, type: "plant_seed", payload: { slotId, seedId: "tia_to_seed" },
  });
  assert.ok(planted.ok);
  const crop = planted.data.state.slots[0];
  assert.ok(crop.plantedAtServer && crop.readyAtServer);
  assert.equal(Date.parse(crop.readyAtServer) - Date.parse(crop.plantedAtServer), 30_000);
  assert.equal(crop.status, "growing");

  const harvest = { expectedRevision: planted.data.revision, type: "harvest", payload: { slotId } } as const;
  now += 29_000;
  const early = await mockGateway.execute({ ...harvest, commandId: "preview-30s-early" });
  assert.ok(!early.ok);
  assert.equal(early.error.code, "NOT_READY");

  now += 1_000;
  const ready = await mockGateway.getState();
  assert.ok(ready.ok);
  assert.equal(ready.data.slots[0].status, "ready");
  const harvested = await mockGateway.execute({ ...harvest, commandId: "preview-30s-harvest" });
  assert.ok(harvested.ok);
  assert.equal(harvested.data.state.slots[0].status, "empty");
  assert.equal(harvested.data.state.inventory.leaves.tia_to, 5);
});
