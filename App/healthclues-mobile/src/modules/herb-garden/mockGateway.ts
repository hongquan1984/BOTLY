import {
  createInitialGardenState,
  buySeed as domainBuySeed,
  harvest as domainHarvest,
  packTea as domainPackTea,
  plantSeed as domainPlantSeed,
  refreshGarden,
  sellTea as domainSellTea,
  type GardenState as DomainGardenState,
} from './domain/garden';
import AsyncStorage from '@react-native-async-storage/async-storage';
// The legacy directory import `from '../domain'` is intentionally not used:
// the explicit module path works with Expo and the dependency-safe Node loader.
import type { ApiResponse, CommandResult, GardenCommand, GardenState, HerbAndTeaCatalog, HerbGardenGateway, FlushResult } from './contracts/nongtrai.contracts';

export const PREVIEW_GROWTH_SECONDS = 30;
const PREVIEW_STORAGE_KEY = 'healthclues-herb-garden-local-preview-v1';
const CATALOG_VERSION = 'nt-catalog-2026-11-26.1';
const safetyCopy = 'Thông tin tham khảo trong game; không thay thế thuốc, chẩn đoán hoặc tư vấn y tế.' as const;
const names: Record<string, string> = { tia_to: 'Tía tô', diep_ca: 'Diếp cá', que: 'Quế', bac_ha: 'Bạc hà', hoa_cuc: 'Hoa cúc', gung: 'Gừng' };
const ids = Object.keys(names);
const knowledgeProfiles: Record<string, {
  scientificName: string;
  habitat: string;
  traditionalUses: string;
  activeCompounds: string;
  summary: string;
  citationUrl: string;
  sourceLabel: string;
}> = {
  tia_to: {
    scientificName: 'Perilla frutescens (L.) Britton',
    habitat: 'Đông Á; thường được trồng làm rau gia vị.',
    traditionalUses: 'Theo một số tài liệu về y học cổ truyền, từng được dùng trong các bài thuốc dân gian liên quan đến cảm lạnh, ho, nghẹt mũi và đầy bụng.',
    activeCompounds: 'Rosmarinic acid, luteolin, apigenin và perillaldehyde.',
    summary: 'Các chất này được nghiên cứu liên quan đến hoạt tính chống oxy hóa và phản ứng viêm.',
    citationUrl: 'https://pubmed.ncbi.nlm.nih.gov/30597896/',
    sourceLabel: 'PubMed · PMID 30597896',
  },
  diep_ca: {
    scientificName: 'Houttuynia cordata Thunb.',
    habitat: 'Các khu vực ẩm ở châu Á; thường được trồng và dùng làm rau.',
    traditionalUses: 'Dùng làm rau ăn; trong một số ghi chép dân gian ở châu Á, lá hoặc nước sắc từng được dùng trong các bài thuốc liên quan đến ho, sốt, rối loạn tiêu hóa và chăm sóc ngoài da.',
    activeCompounds: 'Tinh dầu bay hơi, flavonoid, polysaccharide và alkaloid.',
    summary: 'Các nhóm chất này là đối tượng của nhiều nghiên cứu hóa thực vật và tiền lâm sàng.',
    citationUrl: 'https://pubmed.ncbi.nlm.nih.gov/37956635/',
    sourceLabel: 'PubMed · PMID 37956635',
  },
  que: {
    scientificName: 'Cinnamomum spp.',
    habitat: 'Các vùng nhiệt đới và cận nhiệt đới ở châu Á.',
    traditionalUses: 'Từ lâu được dùng làm gia vị và xuất hiện trong một số bài thuốc dân gian liên quan đến tiêu hóa.',
    activeCompounds: 'Cinnamaldehyde, cinnamic acid và cinnamate.',
    summary: 'Các hợp chất này được nghiên cứu trong hóa thực vật và hoạt tính sinh học của quế.',
    citationUrl: 'https://pubmed.ncbi.nlm.nih.gov/24817901/',
    sourceLabel: 'PubMed · PMID 24817901',
  },
  bac_ha: {
    scientificName: 'Mentha × piperita L.',
    habitat: 'Có nguồn gốc lai ở châu Âu; hiện được trồng rộng rãi ở nhiều nơi.',
    traditionalUses: 'Các loài bạc hà đã được sử dụng từ lâu trong dân gian cho các vấn đề tiêu hóa.',
    activeCompounds: 'Menthol và các hợp chất tạo mùi trong tinh dầu bạc hà.',
    summary: 'Tinh dầu bạc hà là đối tượng của các nghiên cứu về tiêu hóa và an toàn sử dụng.',
    citationUrl: 'https://www.nccih.nih.gov/health/peppermint-oil',
    sourceLabel: 'NCCIH · Peppermint Oil',
  },
  hoa_cuc: {
    scientificName: 'Chrysanthemum morifolium Ramat.',
    habitat: 'Có nguồn gốc từ Trung Quốc; được trồng và dùng làm trà ở nhiều nơi.',
    traditionalUses: 'Được sử dụng truyền thống như trà, thực phẩm và dược liệu ở một số nền y học châu Á.',
    activeCompounds: 'Flavonoid, acid phenolic, tinh dầu bay hơi và terpene.',
    summary: 'Các nhóm chất này được nghiên cứu về thành phần hóa học và hoạt tính sinh học.',
    citationUrl: 'https://pubmed.ncbi.nlm.nih.gov/38621465/',
    sourceLabel: 'PubMed · PMID 38621465',
  },
  gung: {
    scientificName: 'Zingiber officinale Roscoe',
    habitat: 'Vùng nhiệt đới và cận nhiệt đới; được trồng rộng rãi ở châu Á.',
    traditionalUses: 'Trong y học dân gian châu Á, gừng từng được dùng liên quan đến đau bụng, buồn nôn và tiêu chảy.',
    activeCompounds: 'Gingerols và shogaols.',
    summary: 'Gingerols và shogaols là các hợp chất cay, thơm được nghiên cứu nhiều trong gừng.',
    citationUrl: 'https://www.nccih.nih.gov/health/providers/digest/nutritional-approaches-for-musculoskeletal-pain-and-inflammation-science',
    sourceLabel: 'NCCIH · Ginger',
  },
};

const catalog: HerbAndTeaCatalog = {
  catalogVersion: CATALOG_VERSION, generatedAtServer: '2026-11-26T08:00:00.000Z', catalogCount: 6, isPartial: true,
  herbs: [
    { herbId: 'tia_to', seedId: 'tia_to_seed', displayName: 'Tía tô', unlocked: true, rarity: 'common', growthSeconds: PREVIEW_GROWTH_SECONDS, leavesPerHarvest: 5, leavesPerTea: 5, gameplayTags: ['relaxation', 'collection'], unlock: { type: 'starter', coinPrice: 10 }, knowledgeEntryId: 'knowledge-tia_to' },
    { herbId: 'diep_ca', seedId: 'diep_ca_seed', displayName: 'Diếp cá', unlocked: true, rarity: 'common', growthSeconds: PREVIEW_GROWTH_SECONDS, leavesPerHarvest: 5, leavesPerTea: 5, gameplayTags: ['relaxation', 'collection'], unlock: { type: 'check_in', coinPrice: 10 }, knowledgeEntryId: 'knowledge-diep_ca' },
    { herbId: 'que', seedId: 'que_seed', displayName: 'Quế', unlocked: true, rarity: 'rare', growthSeconds: PREVIEW_GROWTH_SECONDS, leavesPerHarvest: 5, leavesPerTea: 5, gameplayTags: ['relaxation', 'collection', 'npc_affinity'], unlock: { type: 'coin_purchase', coinPrice: 80 }, knowledgeEntryId: 'knowledge-que' },
    { herbId: 'bac_ha', seedId: 'bac_ha_seed', displayName: 'Bạc hà', unlocked: true, rarity: 'common', growthSeconds: PREVIEW_GROWTH_SECONDS, leavesPerHarvest: 5, leavesPerTea: 5, gameplayTags: ['relaxation', 'collection'], unlock: { type: 'discovery', requiredContentId: 'discovery-bac-ha', coinPrice: 15 }, knowledgeEntryId: 'knowledge-bac_ha' },
    { herbId: 'hoa_cuc', seedId: 'hoa_cuc_seed', displayName: 'Hoa cúc', unlocked: false, rarity: 'rare', growthSeconds: PREVIEW_GROWTH_SECONDS, leavesPerHarvest: 5, leavesPerTea: 5, gameplayTags: ['relaxation', 'collection'], unlock: { type: 'discovery', requiredContentId: 'discovery-hoa-cuc' }, knowledgeEntryId: 'knowledge-hoa_cuc' },
    { herbId: 'gung', seedId: 'gung_seed', displayName: 'Gừng', unlocked: false, rarity: 'rare', growthSeconds: PREVIEW_GROWTH_SECONDS, leavesPerHarvest: 5, leavesPerTea: 5, gameplayTags: ['relaxation', 'collection', 'npc_affinity'], unlock: { type: 'quest', requiredContentId: 'quest-gung' }, knowledgeEntryId: 'knowledge-gung' },
  ],
  teas: [
    { teaId: 'tea_tia_to', herbId: 'tia_to', displayName: 'Trà Tía tô', leavesRequired: 5, sellPriceCoins: 20, gameplayTags: ['relaxation', 'collection'], knowledgeEntryId: 'knowledge-tia_to' },
    { teaId: 'tea_diep_ca', herbId: 'diep_ca', displayName: 'Trà Diếp cá', leavesRequired: 5, sellPriceCoins: 20, gameplayTags: ['relaxation', 'collection'], knowledgeEntryId: 'knowledge-diep_ca' },
    { teaId: 'tea_que', herbId: 'que', displayName: 'Trà Quế', leavesRequired: 5, sellPriceCoins: 60, gameplayTags: ['relaxation', 'collection', 'npc_affinity'], knowledgeEntryId: 'knowledge-que' },
    { teaId: 'tea_bac_ha', herbId: 'bac_ha', displayName: 'Trà Bạc hà', leavesRequired: 5, sellPriceCoins: 25, gameplayTags: ['relaxation', 'collection'], knowledgeEntryId: 'knowledge-bac_ha' },
    { teaId: 'tea_hoa_cuc', herbId: 'hoa_cuc', displayName: 'Trà Hoa cúc', leavesRequired: 5, sellPriceCoins: 55, gameplayTags: ['relaxation', 'collection'], knowledgeEntryId: 'knowledge-hoa_cuc' },
    { teaId: 'tea_gung', herbId: 'gung', displayName: 'Trà Gừng', leavesRequired: 5, sellPriceCoins: 65, gameplayTags: ['relaxation', 'collection', 'npc_affinity'], knowledgeEntryId: 'knowledge-gung' },
  ],
  knowledge: ids.map((id) => ({
    knowledgeEntryId: `knowledge-${id}`,
    title: names[id],
    ...knowledgeProfiles[id],
    reviewedAt: '2026-11-28T00:00:00.000Z',
    reviewState: id === 'tia_to' ? 'approved' as const : 'needs_review' as const,
    safetyCopy,
  })),
};

let previewNowMs = Date.now();
let previewOffsetMs = 0;
let revision = 1;
// Preview-only wallet projection. Production Xu/EXP must come from the shared server ledger.
let previewCoins = 120;
let previewXp = 0;
let domainState: DomainGardenState = createInitialGardenState({ tia_to_seed: 6, diep_ca_seed: 4, que_seed: 1, bac_ha_seed: 2 });
const receipts = new Map<string, ApiResponse<CommandResult>>();
const hydration = AsyncStorage.getItem(PREVIEW_STORAGE_KEY).then((raw) => {
  if (!raw) return;
  try {
    const saved = JSON.parse(raw) as {
      domainState?: DomainGardenState;
      previewCoins?: number;
      previewXp?: number;
      previewOffsetMs?: number;
      revision?: number;
    };
    if (saved.domainState && Array.isArray(saved.domainState.slots) && saved.domainState.slots.length === 6
      && saved.domainState.inventory && typeof saved.domainState.inventory === 'object') {
      domainState = saved.domainState;
      if (Number.isFinite(saved.previewCoins)) previewCoins = Number(saved.previewCoins);
      if (Number.isFinite(saved.previewXp)) previewXp = Number(saved.previewXp);
      if (Number.isFinite(saved.previewOffsetMs)) previewOffsetMs = Number(saved.previewOffsetMs);
      if (Number.isInteger(saved.revision) && Number(saved.revision) > 0) revision = Number(saved.revision);
    }
  } catch {
    // A corrupt preview snapshot is ignored; the clean starter state remains usable.
  }
}).catch(() => {});
const responseId = () => `preview-response-${previewNowMs}-${Math.random().toString(36).slice(2)}`;
const nowIso = () => new Date(previewNowMs).toISOString();
const nowSeconds = () => Math.floor(previewNowMs / 1000);
function syncPreviewClock() { previewNowMs = Date.now() + previewOffsetMs; }
function persistPreview() {
  void AsyncStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify({ domainState, previewCoins, previewXp, previewOffsetMs, revision })).catch(() => {});
}

function projectState(): GardenState {
  syncPreviewClock();
  const refreshed = refreshGarden(domainState, nowSeconds());
  if (refreshed.ok) domainState = refreshed.state;
  return {
    gardenId: 'preview-garden', ownerUserId: 'preview-user', revision, serverNow: nowIso(), updatedAtServer: nowIso(), catalogVersion: CATALOG_VERSION,
    slots: domainState.slots.map((slot) => ({ ...slot, plantedAtServer: slot.plantedAtServer === null ? null : new Date(slot.plantedAtServer * 1000).toISOString(), readyAtServer: slot.readyAtServer === null ? null : new Date(slot.readyAtServer * 1000).toISOString() })) as GardenState['slots'],
    inventory: { seeds: { ...domainState.inventory.seeds }, leaves: { ...domainState.inventory.leaves }, teaPackages: { ...domainState.inventory.teaPackages } },
    collection: { unlockedHerbIds: catalog.herbs.filter((herb) => herb.unlocked).map((herb) => herb.herbId), unlockedRecipeIds: catalog.teas.filter((tea) => catalog.herbs.find((herb) => herb.herbId === tea.herbId)?.unlocked).map((tea) => tea.teaId), unlockedContentIds: [] },
    economy: { coins: previewCoins, xpTotal: previewXp, ledgerRevision: 1 },
  };
}

function success<T>(data: T): ApiResponse<T> { return { ok: true, requestId: responseId(), data }; }
function failure(code: 'STALE_REVISION' | 'SLOT_BUSY' | 'NOT_READY' | 'INSUFFICIENT_LEAVES' | 'INSUFFICIENT_TEA' | 'INSUFFICIENT_COINS', message: string): ApiResponse<never> { return { ok: false, error: { code, message, retryable: code === 'STALE_REVISION', requestId: responseId() } }; }
function storeReplay(response: ApiResponse<CommandResult>): ApiResponse<CommandResult> { if (!response.ok) return response; return { ...response, data: { ...response.data, replayed: true, receipt: { ...response.data.receipt, replayCount: response.data.receipt.replayCount + 1 } } }; }

export const mockGateway: HerbGardenGateway & { advancePreviewGrowth(): void } = {
  async getState() { await hydration; return success(projectState()); },
  async getCatalog() { await hydration; return success(catalog); },
  async flushPending(): Promise<ApiResponse<FlushResult>> { return success({ accepted: [], rejected: [], remaining: 0 }); },
  async execute(command) {
    await hydration;
    const previous = receipts.get(command.commandId);
    if (previous) return storeReplay(previous);
    const before = projectState();
    if (command.expectedRevision !== before.revision) return failure('STALE_REVISION', 'Preview state đã thay đổi, hãy tải lại.');
    const requestId = command.commandId;
    const serverNow = nowSeconds();
    let result;
    if (command.type === 'plant_seed') {
      const herb = catalog.herbs.find((entry) => entry.seedId === command.payload.seedId);
      result = herb ? domainPlantSeed(domainState, { ...command.payload, herbId: herb.herbId, serverNow, requestId }) : { ok: false as const, error: { code: 'invalid_seed' as const, message: 'Hạt giống không có trong catalog.' }, state: domainState };
      if (result.ok && result.changed) {
        // Shorten only the preview-owned deadline. The domain still validates planting and harvest.
        const slot = result.state.slots.find((entry) => entry.slotId === command.payload.slotId);
        if (slot?.status === 'growing') slot.readyAtServer = slot.plantedAtServer + PREVIEW_GROWTH_SECONDS;
      }
    } else if (command.type === 'harvest') result = domainHarvest(domainState, { ...command.payload, serverNow, requestId });
    else if (command.type === 'craft_tea') result = domainPackTea(domainState, { ...command.payload, requestId });
    else if (command.type === 'sell_tea') result = domainSellTea(domainState, { herbId: catalog.teas.find((tea) => tea.teaId === command.payload.teaId)?.herbId ?? '', quantity: command.payload.quantity, requestId });
    else if (command.type === 'buy_seed') {
      const entry = catalog.herbs.find((herb) => herb.seedId === command.payload.seedId);
      const unitPrice = entry?.unlock.coinPrice ?? 0;
      result = entry && unitPrice > 0 ? domainBuySeed(domainState, { seedId: command.payload.seedId, quantity: command.payload.quantity, unitPrice, coins: previewCoins, requestId }) : { ok: false as const, error: { code: 'invalid_seed' as const, message: 'Hạt giống này chưa có giá mua trong catalog.' }, state: domainState };
    }
    else return failure('SLOT_BUSY', 'Preview chưa hỗ trợ lệnh này.');
    if (!result.ok) {
      const code = result.error.code === 'slot_not_ready' ? 'NOT_READY' : result.error.code === 'insufficient_leaves' ? 'INSUFFICIENT_LEAVES' : result.error.code === 'insufficient_tea_packages' ? 'INSUFFICIENT_TEA' : result.error.code === 'insufficient_coins' ? 'INSUFFICIENT_COINS' : 'SLOT_BUSY';
      return failure(code, result.error.message);
    }
    domainState = result.state;
    if (command.type === 'harvest') previewXp += 5;
    if (command.type === 'craft_tea') previewXp += 10;
    if (command.type === 'sell_tea') {
      const tea = catalog.teas.find((entry) => entry.teaId === command.payload.teaId);
      previewCoins += (tea?.sellPriceCoins ?? 0) * command.payload.quantity;
    }
    if (command.type === 'buy_seed') previewCoins -= (catalog.herbs.find((entry) => entry.seedId === command.payload.seedId)?.unlock.coinPrice ?? 0) * command.payload.quantity;
    revision += 1;
    persistPreview();
    const state = projectState();
    const effectType = command.type === 'plant_seed' || command.type === 'buy_seed' ? 'seed_delta' : command.type === 'harvest' ? 'leaf_delta' : command.type === 'craft_tea' ? 'tea_delta' : 'coin_ledger';
    const resourceId = command.type === 'plant_seed' || command.type === 'buy_seed' ? command.payload.seedId : command.type === 'harvest' ? (before.slots.find((slot) => slot.slotId === command.payload.slotId)?.herbId ?? '') : command.type === 'craft_tea' ? command.payload.herbId : command.payload.teaId;
    const response = success<CommandResult>({ accepted: true, commandId: command.commandId, replayed: false, revision, state, economy: state.economy, effects: [{ type: effectType, resourceId, quantity: command.type === 'plant_seed' ? -1 : command.type === 'buy_seed' ? command.payload.quantity : command.type === 'harvest' ? 5 : 1 }], receipt: { commandId: command.commandId, type: command.type, status: 'accepted', firstProcessedAtServer: nowIso(), responseHash: 'preview-domain', replayCount: 0 } });
    receipts.set(command.commandId, response);
    return response;
  },
  advancePreviewGrowth() { previewOffsetMs += PREVIEW_GROWTH_SECONDS * 1000; persistPreview(); },
};
