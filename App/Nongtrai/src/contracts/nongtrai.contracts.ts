/**
 * Nongtrai Phase 2 contracts.
 *
 * These types describe the future authenticated adapter boundary only. They do
 * not implement an API client, persistence, auth, wallet, or server logic.
 * The server owns identity, time, inventory, rewards, and idempotency.
 */

export const NONGTRAI_API_PATHS = {
  garden: "/api/healthclues/herb-garden",
  catalog: "/api/healthclues/herb-catalog",
  teaCatalog: "/api/healthclues/tea-catalog",
  gardenCommands: "/api/healthclues/herb-garden/commands",
  marketCommands: "/api/healthclues/tea-market/commands",
} as const;

export const GARDEN_SLOT_IDS = [
  "slot-1",
  "slot-2",
  "slot-3",
  "slot-4",
  "slot-5",
  "slot-6",
] as const;

export type GardenSlotId = (typeof GARDEN_SLOT_IDS)[number];
export type GardenSlotStatus = "empty" | "growing" | "ready";
export type Rarity = "common" | "uncommon" | "rare" | "epic";
export type GameplayTag = "relaxation" | "collection" | "npc_affinity";

export type ApiErrorCode =
  | "AUTH_REQUIRED"
  | "FORBIDDEN"
  | "INVALID_REQUEST"
  | "STALE_REVISION"
  | "SLOT_NOT_FOUND"
  | "SLOT_BUSY"
  | "NOT_READY"
  | "INVALID_HERB"
  | "INSUFFICIENT_SEEDS"
  | "INSUFFICIENT_LEAVES"
  | "INSUFFICIENT_TEA"
  | "INSUFFICIENT_COINS"
  | "ALREADY_APPLIED"
  | "CATALOG_VERSION_UNSUPPORTED"
  | "RATE_LIMITED"
  | "SERVER_ERROR";

export interface ApiError {
  code: ApiErrorCode;
  message: string;
  retryable: boolean;
  requestId: string;
  details?: Record<string, string | number | boolean>;
}

export interface ApiErrorResponse {
  ok: false;
  error: ApiError;
}

export interface ApiSuccessResponse<T> {
  ok: true;
  requestId: string;
  data: T;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export interface GardenSlot {
  slotId: GardenSlotId;
  herbId: string | null;
  seedId: string | null;
  status: GardenSlotStatus;
  plantedAtServer: string | null;
  readyAtServer: string | null;
  leafCount: number;
}

export interface GardenInventory {
  seeds: Record<string, number>;
  leaves: Record<string, number>;
  teaPackages: Record<string, number>;
}

export interface GardenCollection {
  unlockedHerbIds: string[];
  unlockedRecipeIds: string[];
  unlockedContentIds: string[];
}

export interface SharedEconomyReadback {
  coins: number;
  xpTotal: number;
  /** The server ledger revision used for the readback. */
  ledgerRevision: number;
}

export interface GardenState {
  gardenId: string;
  /** Response-only. Never accepted as an authorization input. */
  ownerUserId: string;
  revision: number;
  serverNow: string;
  slots: [GardenSlot, GardenSlot, GardenSlot, GardenSlot, GardenSlot, GardenSlot];
  inventory: GardenInventory;
  collection: GardenCollection;
  economy: SharedEconomyReadback;
  updatedAtServer: string;
  catalogVersion: string;
}

export interface HerbCatalogEntry {
  herbId: string;
  seedId: string;
  displayName: string;
  /** User-facing unlock state when the catalog is returned as a player projection. */
  unlocked?: boolean;
  rarity: Rarity;
  growthSeconds: number;
  leavesPerHarvest: number;
  leavesPerTea: number;
  gameplayTags: GameplayTag[];
  unlock: {
    type: "starter" | "check_in" | "quest" | "discovery" | "coin_purchase";
    requiredContentId?: string;
    coinPrice?: number;
  };
  knowledgeEntryId: string;
}

export interface TeaCatalogEntry {
  teaId: string;
  herbId: string;
  displayName: string;
  leavesRequired: number;
  sellPriceCoins: number;
  gameplayTags: GameplayTag[];
  knowledgeEntryId: string;
}

export interface KnowledgeEntryReference {
  knowledgeEntryId: string;
  title: string;
  summary: string;
  scientificName?: string;
  habitat?: string;
  traditionalUses?: string;
  activeCompounds?: string;
  sourceLabel?: string;
  citationUrl: string;
  reviewedAt: string;
  reviewState: "approved" | "needs_review";
  safetyCopy: "Thông tin tham khảo trong game; không thay thế thuốc, chẩn đoán hoặc tư vấn y tế.";
}

export interface HerbAndTeaCatalog {
  catalogVersion: string;
  generatedAtServer: string;
  /** Number of herb entries included in this response, not a hard-coded product target. */
  catalogCount?: number;
  /** Fixtures may intentionally contain only a subset of the eventual catalog. */
  isPartial?: boolean;
  herbs: HerbCatalogEntry[];
  teas: TeaCatalogEntry[];
  knowledge: KnowledgeEntryReference[];
}

export type GardenCommand =
  | PlantSeedCommand
  | HarvestCommand
  | CraftTeaCommand
  | SellTeaCommand
  | BuySeedCommand
  | ClaimUnlockCommand;

export interface CommandBase<T extends string, P> {
  commandId: string;
  expectedRevision: number;
  type: T;
  payload: P;
}

export type PlantSeedCommand = CommandBase<"plant_seed", {
  slotId: GardenSlotId;
  seedId: string;
}>;

export type HarvestCommand = CommandBase<"harvest", {
  slotId: GardenSlotId;
}>;

export type CraftTeaCommand = CommandBase<"craft_tea", {
  herbId: string;
  quantity: number;
}>;

export type SellTeaCommand = CommandBase<"sell_tea", {
  npcId: string;
  teaId: string;
  quantity: number;
}>;

export type BuySeedCommand = CommandBase<"buy_seed", {
  seedId: string;
  quantity: number;
}>;

export type ClaimUnlockCommand = CommandBase<"claim_unlock", {
  contentId: string;
}>;

export interface CommandEffect {
  type: "seed_delta" | "leaf_delta" | "tea_delta" | "coin_ledger" | "xp_ledger" | "unlock";
  resourceId?: string;
  quantity?: number;
  ledgerEntryId?: string;
  contentId?: string;
}

export interface CommandReceipt {
  commandId: string;
  type: GardenCommand["type"];
  status: "accepted" | "rejected";
  firstProcessedAtServer: string;
  responseHash: string;
  replayCount: number;
}

export interface CommandResult {
  accepted: boolean;
  commandId: string;
  replayed: boolean;
  revision: number;
  state: GardenState;
  economy: SharedEconomyReadback;
  effects: CommandEffect[];
  receipt: CommandReceipt;
}

export interface PendingCommand {
  command: GardenCommand;
  userId: string;
  gardenId: string;
  createdAt: string;
  attempts: number;
  nextAttemptAt: string;
}

export interface FlushResult {
  accepted: CommandResult[];
  rejected: Array<{ commandId: string; error: ApiError }>;
  remaining: number;
}

/** Future adapter contract. Implemented only during the integration phase. */
export interface HerbGardenGateway {
  getState(): Promise<ApiResponse<GardenState>>;
  getCatalog(): Promise<ApiResponse<HerbAndTeaCatalog>>;
  execute(command: GardenCommand): Promise<ApiResponse<CommandResult>>;
  flushPending(): Promise<ApiResponse<FlushResult>>;
}
