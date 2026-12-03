import {
  GARDEN_SLOT_IDS,
  type GardenInventory,
  type GardenSlotId,
} from "../contracts/nongtrai.contracts";

export const SLOT_COUNT = 6;
export const GROWTH_SECONDS = 3_600;
export const LEAVES_PER_HARVEST = 5;
export const LEAVES_PER_TEA_PACKAGE = 5;

export type SlotId = GardenSlotId;
export type TimestampSeconds = number;

type EmptySlot = {
  slotId: GardenSlotId;
  status: "empty";
  herbId: null;
  seedId: null;
  plantedAtServer: null;
  readyAtServer: null;
  leafCount: 0;
};

type GrowingSlot = {
  slotId: GardenSlotId;
  status: "growing";
  herbId: string;
  seedId: string;
  plantedAtServer: TimestampSeconds;
  readyAtServer: TimestampSeconds;
  leafCount: 0;
};

type ReadySlot = {
  slotId: GardenSlotId;
  status: "ready";
  herbId: string;
  seedId: string;
  plantedAtServer: TimestampSeconds;
  readyAtServer: TimestampSeconds;
  leafCount: 0;
};

export type GardenSlot = EmptySlot | GrowingSlot | ReadySlot;

/** Domain projection. Coins/EXP are deliberately absent: the server contract owns them. */
export type GardenState = {
  slots: [GardenSlot, GardenSlot, GardenSlot, GardenSlot, GardenSlot, GardenSlot];
  inventory: GardenInventory;
  processedRequestIds: Record<string, string>;
};

export type DomainErrorCode =
  | "invalid_timestamp" | "invalid_slot" | "invalid_herb" | "invalid_seed"
  | "invalid_quantity" | "request_id_reused" | "slot_not_empty"
  | "insufficient_seeds" | "insufficient_coins" | "slot_not_ready" | "insufficient_leaves"
  | "insufficient_tea_packages";

export type DomainError = { code: DomainErrorCode; message: string };

export type DomainResult<T = GardenState> =
  | { ok: true; state: T; changed: boolean }
  | { ok: false; error: DomainError; state: GardenState };

export type PlantSeedInput = {
  slotId: GardenSlotId;
  seedId: string;
  herbId: string;
  serverNow: TimestampSeconds;
  requestId: string;
};
export type HarvestInput = { slotId: GardenSlotId; serverNow: TimestampSeconds; requestId: string };
export type PackTeaInput = { herbId: string; quantity: number; requestId: string };
export type SellTeaInput = { herbId: string; quantity: number; requestId: string };
export type BuySeedInput = { seedId: string; quantity: number; unitPrice: number; coins: number; requestId: string };

const isInteger = (value: number): boolean => Number.isInteger(value);
const validTimestamp = (now: number): boolean => Number.isFinite(now) && isInteger(now) && now >= 0;
const validQuantity = (quantity: number): boolean => Number.isFinite(quantity) && isInteger(quantity) && quantity > 0;
function validSlotId(slotId: string): slotId is GardenSlotId {
  return (GARDEN_SLOT_IDS as readonly string[]).includes(slotId);
}
function cloneInventory(inventory: GardenInventory): GardenInventory {
  return { seeds: { ...inventory.seeds }, leaves: { ...inventory.leaves }, teaPackages: { ...inventory.teaPackages } };
}
function cloneSlot(slot: GardenSlot): GardenSlot { return { ...slot }; }
function cloneState(state: GardenState): GardenState {
  return { slots: state.slots.map(cloneSlot) as GardenState["slots"], inventory: cloneInventory(state.inventory), processedRequestIds: { ...state.processedRequestIds } };
}
function error(state: GardenState, code: DomainErrorCode, message: string): DomainResult {
  return { ok: false, error: { code, message }, state: cloneState(state) };
}
function beginCommand(state: GardenState, command: string, requestId: string): DomainResult | null {
  if (!requestId.trim()) return error(state, "invalid_quantity", "requestId must not be empty");
  const previous = state.processedRequestIds[requestId];
  if (previous !== undefined) {
    if (previous !== command) return error(state, "request_id_reused", "requestId was already used for another command");
    return { ok: true, state: cloneState(state), changed: false };
  }
  return null;
}
function markCommand(state: GardenState, requestId: string, command: string): GardenState {
  const next = cloneState(state);
  next.processedRequestIds[requestId] = command;
  return next;
}
function withReadySlots(state: GardenState, now: TimestampSeconds): GardenState {
  const next = cloneState(state);
  next.slots = next.slots.map((slot): GardenSlot => slot.status === "growing" && now >= slot.readyAtServer ? { ...slot, status: "ready" } : slot) as GardenState["slots"];
  return next;
}
function getSlot(state: GardenState, slotId: GardenSlotId): GardenSlot {
  return state.slots[GARDEN_SLOT_IDS.indexOf(slotId)];
}

export function createInitialGardenState(seeds: Record<string, number> = {}): GardenState {
  return {
    slots: GARDEN_SLOT_IDS.map((slotId) => ({ slotId, status: "empty", herbId: null, seedId: null, plantedAtServer: null, readyAtServer: null, leafCount: 0 })) as GardenState["slots"],
    inventory: { seeds: { ...seeds }, leaves: {}, teaPackages: {} },
    processedRequestIds: {},
  };
}

export function refreshGarden(state: GardenState, serverNow: TimestampSeconds): DomainResult {
  if (!validTimestamp(serverNow)) return error(state, "invalid_timestamp", "serverNow must be a non-negative integer timestamp");
  const next = withReadySlots(state, serverNow);
  return { ok: true, state: next, changed: next.slots.some((slot, index) => slot.status !== state.slots[index].status) };
}

export function plantSeed(state: GardenState, input: PlantSeedInput): DomainResult {
  const { slotId, seedId, herbId, serverNow, requestId } = input;
  const command = `plant_seed:${slotId}:${seedId}:${herbId}`;
  const replay = beginCommand(state, command, requestId);
  if (replay) return replay;
  if (!validTimestamp(serverNow)) return error(state, "invalid_timestamp", "serverNow must be a non-negative integer timestamp");
  if (!validSlotId(slotId)) return error(state, "invalid_slot", "slotId must be slot-1 through slot-6");
  if (!seedId.trim()) return error(state, "invalid_seed", "seedId must not be empty");
  if (!herbId.trim()) return error(state, "invalid_herb", "herbId must not be empty");
  const current = withReadySlots(state, serverNow);
  const slot = getSlot(current, slotId);
  if (slot.status !== "empty") return error(current, "slot_not_empty", "slot must be empty before planting");
  if ((current.inventory.seeds[seedId] ?? 0) < 1) return error(current, "insufficient_seeds", "not enough seeds");
  const next = markCommand(current, requestId, command);
  next.inventory.seeds[seedId] -= 1;
  next.slots[GARDEN_SLOT_IDS.indexOf(slotId)] = { slotId, status: "growing", herbId, seedId, plantedAtServer: serverNow, readyAtServer: serverNow + GROWTH_SECONDS, leafCount: 0 };
  return { ok: true, state: next, changed: true };
}

/** Validates a seed purchase while leaving the shared wallet mutation to the gateway/server ledger. */
export function buySeed(state: GardenState, input: BuySeedInput): DomainResult {
  const { seedId, quantity, unitPrice, coins, requestId } = input;
  const command = `buy_seed:${seedId}:${quantity}:${unitPrice}`;
  const replay = beginCommand(state, command, requestId);
  if (replay) return replay;
  if (!seedId.trim()) return error(state, "invalid_seed", "seedId must not be empty");
  if (!validQuantity(quantity) || !Number.isInteger(unitPrice) || unitPrice <= 0) return error(state, "invalid_quantity", "quantity and unitPrice must be positive integers");
  if (!Number.isInteger(coins) || coins < unitPrice * quantity) return error(state, "insufficient_coins", "not enough Xu");
  const next = markCommand(state, requestId, command);
  next.inventory.seeds[seedId] = (next.inventory.seeds[seedId] ?? 0) + quantity;
  return { ok: true, state: next, changed: true };
}

export function harvest(state: GardenState, input: HarvestInput): DomainResult {
  const { slotId, serverNow, requestId } = input;
  const command = `harvest:${slotId}`;
  const replay = beginCommand(state, command, requestId);
  if (replay) return replay;
  if (!validTimestamp(serverNow)) return error(state, "invalid_timestamp", "serverNow must be a non-negative integer timestamp");
  if (!validSlotId(slotId)) return error(state, "invalid_slot", "slotId must be slot-1 through slot-6");
  const current = withReadySlots(state, serverNow);
  const slot = getSlot(current, slotId);
  if (slot.status !== "ready") return error(current, "slot_not_ready", "slot is not ready to harvest");
  const next = markCommand(current, requestId, command);
  next.inventory.leaves[slot.herbId] = (next.inventory.leaves[slot.herbId] ?? 0) + LEAVES_PER_HARVEST;
  next.slots[GARDEN_SLOT_IDS.indexOf(slotId)] = { slotId, status: "empty", herbId: null, seedId: null, plantedAtServer: null, readyAtServer: null, leafCount: 0 };
  return { ok: true, state: next, changed: true };
}

export function packTea(state: GardenState, input: PackTeaInput): DomainResult {
  const { herbId, quantity, requestId } = input;
  const command = `craft_tea:${herbId}:${quantity}`;
  const replay = beginCommand(state, command, requestId);
  if (replay) return replay;
  if (!herbId.trim()) return error(state, "invalid_herb", "herbId must not be empty");
  if (!validQuantity(quantity)) return error(state, "invalid_quantity", "quantity must be a positive integer");
  const requiredLeaves = quantity * LEAVES_PER_TEA_PACKAGE;
  if ((state.inventory.leaves[herbId] ?? 0) < requiredLeaves) return error(state, "insufficient_leaves", "not enough leaves");
  const next = markCommand(state, requestId, command);
  next.inventory.leaves[herbId] -= requiredLeaves;
  next.inventory.teaPackages[herbId] = (next.inventory.teaPackages[herbId] ?? 0) + quantity;
  return { ok: true, state: next, changed: true };
}

/** Selling only mutates garden inventory; the server ledger applies the Xu award. */
export function sellTea(state: GardenState, input: SellTeaInput): DomainResult {
  const { herbId, quantity, requestId } = input;
  const command = `sell_tea:${herbId}:${quantity}`;
  const replay = beginCommand(state, command, requestId);
  if (replay) return replay;
  if (!herbId.trim()) return error(state, "invalid_herb", "herbId must not be empty");
  if (!validQuantity(quantity)) return error(state, "invalid_quantity", "quantity must be a positive integer");
  if ((state.inventory.teaPackages[herbId] ?? 0) < quantity) return error(state, "insufficient_tea_packages", "not enough tea packages");
  const next = markCommand(state, requestId, command);
  next.inventory.teaPackages[herbId] -= quantity;
  return { ok: true, state: next, changed: true };
}
