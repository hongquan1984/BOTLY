import http from 'http';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = process.env.MOBILE_DIST_ROOT
  ? path.resolve(process.env.MOBILE_DIST_ROOT)
  : path.join(__dirname, 'dist-web');
const publicGameAssets = path.resolve(__dirname, '..', '..', 'public', 'gametrinhtham');
const skyStoryContentRoot = path.resolve(__dirname, '..', 'SkyStory', 'content', 'stories');
// This file is the local 8081 preview server. Keep the local Sky Stories
// catalog available even when the optional 3329 API is offline; production
// Next/VPS routes do not use this server.
const skyStoryPreviewEnabled = true;
const skyStoryDbContainer = process.env.SKYSTORY_DB_CONTAINER || 'supabase_db_healthclues-owner-demo';
const skyStoryPreview = {
  storyId: '00000000-0000-4000-8000-000000000001',
  releaseId: '00000000-0000-4000-8000-000000000002',
  chapterId: '00000000-0000-4000-8000-000000000003',
  slug: 'sleepy-journey-world-above',
  durationMs: 18000110,
};

// Local preview persistence for mobile toolkit actions. Production builds use
// the real HealthClues API; this keeps the isolated 8081 preview testable when
// the optional API container is offline.
const localMobileToolkit = { herbs: [], sounds: [], breaths: [] };
const localMobileProgress = {
  goals: [],
  todayCheckin: null,
  checkins: [],
  coins: 120,
  xpTotal: 50,
};

const mimeTypes = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4',
  '.glb': 'model/gltf-binary',
  '.m4a': 'audio/mp4',
  '.vtt': 'text/vtt',
  '.ttf': 'font/ttf',
};

const SOUND_ROOT = path.resolve('D:\\botly\\App\\Sound');
const FRIENDLY_SOUND_META = {
  rain: { name: 'Mưa Rào Trên Mái Hiên', nameEn: 'Rain on Porch Roof', emoji: '🌧️', category: 'nature' },
  'rain-thunder': { name: 'Mưa Rào & Sấm Xa', nameEn: 'Rain & Distant Thunder', emoji: '⛈️', category: 'nature' },
  'thunder-rain': { name: 'Cơn Mưa Sấm Rền', nameEn: 'Thunder Rainstorm', emoji: '🌩️', category: 'nature' },
  wind: { name: 'Gió Thổi Đồi Thông', nameEn: 'Alpine Wind Breeze', emoji: '🍃', category: 'nature' },
  campfire: { name: 'Tiếng Lửa Trại Bập Bùng', nameEn: 'Cozy Campfire', emoji: '🔥', category: 'nature' },
  forest: { name: 'Rừng Xanh Ban Mai', nameEn: 'Morning Forest', emoji: '🌲', category: 'nature' },
  'forest-night-after-rain': { name: 'Rừng Đêm Sau Cơn Mưa', nameEn: 'Forest Night After Rain', emoji: '🌿', category: 'nature' },
  'winter-night-after-rain': { name: 'Đêm Đông Sau Mưa', nameEn: 'Winter Night After Rain', emoji: '❄️', category: 'nature' },
  'forest-night-frogs': { name: 'Rừng Đêm Tiếng Ếch Kêu', nameEn: 'Forest Night Frogs', emoji: '🐸', category: 'nature' },
  'forest-night-owl': { name: 'Rừng Đêm Tiếng Cú Mèo', nameEn: 'Forest Night Owl', emoji: '🦉', category: 'nature' },
  cave: { name: 'Hang Động Tĩnh Lặng', nameEn: 'Quiet Cave Echo', emoji: '🪨', category: 'hypnosis' },
  ocean: { name: 'Sóng Biển Rì Rào', nameEn: 'Ocean Waves', emoji: '🌊', category: 'nature' },
  river: { name: 'Suối Chảy Róc Rách', nameEn: 'Flowing River', emoji: '💧', category: 'nature' },
  waterfall: { name: 'Thác Nước Núi Cao', nameEn: 'Mountain Waterfall', emoji: '🏞️', category: 'nature' },
  night: { name: 'Đêm Tĩnh Mịch', nameEn: 'Peaceful Night', emoji: '🌙', category: 'hypnosis' },
  desert: { name: 'Gió Sa Mạc Tĩnh Lặng', nameEn: 'Desert Breeze', emoji: '🏜️', category: 'nature' },
  'city-traffic': { name: 'Nhịp Phố Xa Xăm', nameEn: 'Distant City Ambience', emoji: '🌆', category: 'nature' },
  'city-night': { name: 'Phố Đêm Tĩnh Lặng', nameEn: 'City Night', emoji: '🌃', category: 'nature' },
  'desert-wind': { name: 'Gió Sa Mạc Đêm', nameEn: 'Desert Wind', emoji: '🏜️', category: 'nature' },
  'dungeon-drip': { name: 'Giọt Nước Hang Đá', nameEn: 'Stone Cavern Drops', emoji: '💧', category: 'hypnosis' },
  dungeon: { name: 'Hầm Đá Tĩnh Mịch', nameEn: 'Quiet Stone Chamber', emoji: '🪨', category: 'hypnosis' },
  'rain-roof': { name: 'Mưa Rơi Trên Mái Nhà', nameEn: 'Rain on Roof', emoji: '🌧️', category: 'nature' },
  'brown-noise': { name: 'Tiếng Ồn Nâu', nameEn: 'Deep Brown Noise', emoji: '🟤', category: 'ambient_noise', descVi: 'Âm trầm ấm che tiếng ồn, giúp dễ ngủ sâu.', descEn: 'Warm low-frequency noise for deep sleep.' },
  'pink-noise': { name: 'Tiếng Ồn Hồng', nameEn: 'Balanced Pink Noise', emoji: '🌸', category: 'ambient_noise', descVi: 'Âm dịu tai cân bằng, hỗ trợ thư giãn.', descEn: 'Balanced soothing spectrum for relaxation.' },
  'white-noise': { name: 'Tiếng Ồn Trắng', nameEn: 'Pure White Noise', emoji: '🤍', category: 'ambient_noise', descVi: 'Âm nền đều đặn giúp làm dịu tâm trí.', descEn: 'Steady neutral soundscape to calm thoughts.' },
  'fan-ventilation-loop': { name: 'Tiếng Quạt Gió', nameEn: 'Steady Fan Breeze', emoji: '🌀', category: 'ambient_noise', descVi: 'Tiếng quạt đều nhẹ tạo cảm giác dễ chịu ban đêm.', descEn: 'Gentle steady fan hum for night rest.' },
  'fan-hum-loop': { name: 'Tiếng Quạt Êm Dịu', nameEn: 'Soft Fan Hum', emoji: '🌀', category: 'ambient_noise', descVi: 'Âm quạt êm nhẹ giúp dễ ngủ ban đêm.', descEn: 'Soft steady fan hum for sleep.' },
};

function scanDynamicSounds() {
  if (!fs.existsSync(SOUND_ROOT)) return [];
  const candidates = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (ext !== '.mp3' && ext !== '.ogg' && ext !== '.wav') continue;
        const extPriority = ext === '.mp3' ? 1 : ext === '.ogg' ? 2 : 3;
        const id = path.basename(entry.name, ext).toLowerCase().replace(/[^a-z0-9-_]+/g, '-');
        const relPath = path.relative(SOUND_ROOT, full).split(path.sep).join('/');
        candidates.push({ extPriority, id, relPath });
      }
    }
  };
  walk(SOUND_ROOT);
  candidates.sort((a, b) => a.extPriority - b.extPriority || a.relPath.localeCompare(b.relPath));
  const seen = new Set();
  const items = [];
  for (const c of candidates) {
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    const meta = FRIENDLY_SOUND_META[c.id];
    const lower = `${c.relPath} ${c.id}`.toLowerCase();
    const category =
      meta?.category ??
      (lower.includes('432')
        ? 'frequency_432'
        : lower.includes('noise') || lower.includes('fan') || lower.includes('ambient_noise')
        ? 'ambient_noise'
        : lower.includes('hypnosis') || lower.includes('meditation') || lower.includes('zen') || lower.includes('sleep') || lower.includes('bell')
        ? 'hypnosis'
        : 'nature');
    const catVi = category === 'ambient_noise' ? 'Tiếng ồn nền' : category === 'frequency_432' ? 'Nhạc 432 Hz' : category === 'hypnosis' ? 'Thư Giãn' : 'Thiên Nhiên';
    const catEn = category === 'ambient_noise' ? 'Background Noise' : category === 'frequency_432' ? '432 Hz Music' : category === 'hypnosis' ? 'Relaxation' : 'Nature';
    const title = c.id.replace(/[-_]+/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
    items.push({
      id: c.id,
      name: meta?.name ?? title,
      nameEn: meta?.nameEn ?? title,
      category,
      categoryLabel: catVi,
      categoryLabelEn: catEn,
      emoji: meta?.emoji ?? (category === 'ambient_noise' ? '〰️' : category === 'frequency_432' ? '🎵' : category === 'hypnosis' ? '🌙' : '🌿'),
      description: meta?.descVi ?? '',
      descriptionEn: meta?.descEn ?? '',
      defaultVolume: 65,
      url: `/api/healthclues/sounds/file/${c.relPath.split('/').map(encodeURIComponent).join('/')}`,
      relPath: c.relPath,
    });
  }
  return items;
}

const LOCAL_HERB_SAFETY = 'Thông tin tham khảo trong game; không thay thế thuốc, chẩn đoán hoặc tư vấn y tế.';
const LOCAL_HERB_CATALOG = {
  catalogVersion: 'nt-catalog-2026-11-26.1',
  generatedAtServer: '2026-11-26T08:00:00.000Z',
  catalogCount: 6,
  isPartial: true,
  herbs: [
    { herbId: 'tia_to', seedId: 'tia_to_seed', displayName: 'Tía tô', unlocked: true, rarity: 'common', growthSeconds: 30, leavesPerHarvest: 5, leavesPerTea: 5, gameplayTags: ['relaxation', 'collection'], unlock: { type: 'starter', coinPrice: 10 }, knowledgeEntryId: 'knowledge-tia_to' },
    { herbId: 'diep_ca', seedId: 'diep_ca_seed', displayName: 'Diếp cá', unlocked: true, rarity: 'common', growthSeconds: 30, leavesPerHarvest: 5, leavesPerTea: 5, gameplayTags: ['relaxation', 'collection'], unlock: { type: 'check_in', coinPrice: 10 }, knowledgeEntryId: 'knowledge-diep_ca' },
    { herbId: 'que', seedId: 'que_seed', displayName: 'Quế', unlocked: true, rarity: 'rare', growthSeconds: 30, leavesPerHarvest: 5, leavesPerTea: 5, gameplayTags: ['relaxation', 'collection', 'npc_affinity'], unlock: { type: 'coin_purchase', coinPrice: 80 }, knowledgeEntryId: 'knowledge-que' },
    { herbId: 'bac_ha', seedId: 'bac_ha_seed', displayName: 'Bạc hà', unlocked: true, rarity: 'common', growthSeconds: 30, leavesPerHarvest: 5, leavesPerTea: 5, gameplayTags: ['relaxation', 'collection'], unlock: { type: 'discovery', requiredContentId: 'discovery-bac-ha', coinPrice: 15 }, knowledgeEntryId: 'knowledge-bac_ha' },
    { herbId: 'hoa_cuc', seedId: 'hoa_cuc_seed', displayName: 'Hoa cúc', unlocked: false, rarity: 'rare', growthSeconds: 30, leavesPerHarvest: 5, leavesPerTea: 5, gameplayTags: ['relaxation', 'collection'], unlock: { type: 'discovery', requiredContentId: 'discovery-hoa-cuc' }, knowledgeEntryId: 'knowledge-hoa_cuc' },
    { herbId: 'gung', seedId: 'gung_seed', displayName: 'Gừng', unlocked: false, rarity: 'rare', growthSeconds: 30, leavesPerHarvest: 5, leavesPerTea: 5, gameplayTags: ['relaxation', 'collection', 'npc_affinity'], unlock: { type: 'quest', requiredContentId: 'quest-gung' }, knowledgeEntryId: 'knowledge-gung' },
  ],
  teas: [
    { teaId: 'tea_tia_to', herbId: 'tia_to', displayName: 'Trà Tía tô', leavesRequired: 5, sellPriceCoins: 20, gameplayTags: ['relaxation', 'collection'], knowledgeEntryId: 'knowledge-tia_to' },
    { teaId: 'tea_diep_ca', herbId: 'diep_ca', displayName: 'Trà Diếp cá', leavesRequired: 5, sellPriceCoins: 20, gameplayTags: ['relaxation', 'collection'], knowledgeEntryId: 'knowledge-diep_ca' },
    { teaId: 'tea_que', herbId: 'que', displayName: 'Trà Quế', leavesRequired: 5, sellPriceCoins: 60, gameplayTags: ['relaxation', 'collection', 'npc_affinity'], knowledgeEntryId: 'knowledge-que' },
    { teaId: 'tea_bac_ha', herbId: 'bac_ha', displayName: 'Trà Bạc hà', leavesRequired: 5, sellPriceCoins: 25, gameplayTags: ['relaxation', 'collection'], knowledgeEntryId: 'knowledge-bac_ha' },
    { teaId: 'tea_hoa_cuc', herbId: 'hoa_cuc', displayName: 'Trà Hoa cúc', leavesRequired: 5, sellPriceCoins: 55, gameplayTags: ['relaxation', 'collection'], knowledgeEntryId: 'knowledge-hoa_cuc' },
    { teaId: 'tea_gung', herbId: 'gung', displayName: 'Trà Gừng', leavesRequired: 5, sellPriceCoins: 65, gameplayTags: ['relaxation', 'collection', 'npc_affinity'], knowledgeEntryId: 'knowledge-gung' },
  ],
  knowledge: [
    { knowledgeEntryId: 'knowledge-tia_to', title: 'Tía tô', scientificName: 'Perilla frutescens (L.) Britton', habitat: 'Đông Á; thường được trồng làm rau gia vị.', traditionalUses: 'Theo một số tài liệu về y học cổ truyền, từng được dùng trong các bài thuốc dân gian liên quan đến cảm lạnh, ho, nghẹt mũi và đầy bụng.', activeCompounds: 'Rosmarinic acid, luteolin, apigenin và perillaldehyde.', summary: 'Các chất này được nghiên cứu liên quan đến hoạt tính chống oxy hóa và phản ứng viêm.', citationUrl: 'https://pubmed.ncbi.nlm.nih.gov/30597896/', sourceLabel: 'PubMed · PMID 30597896', reviewedAt: '2026-11-28T00:00:00.000Z', reviewState: 'approved', safetyCopy: LOCAL_HERB_SAFETY },
    { knowledgeEntryId: 'knowledge-diep_ca', title: 'Diếp cá', scientificName: 'Houttuynia cordata Thunb.', habitat: 'Các khu vực ẩm ở châu Á; thường được trồng và dùng làm rau.', traditionalUses: 'Dùng làm rau ăn; trong một số ghi chép dân gian ở châu Á, lá hoặc nước sắc từng được dùng trong các bài thuốc liên quan đến ho, sốt, rối loạn tiêu hóa và chăm sóc ngoài da.', activeCompounds: 'Tinh dầu bay hơi, flavonoid, polysaccharide và alkaloid.', summary: 'Các nhóm chất này là đối tượng của nhiều nghiên cứu hóa thực vật và tiền lâm sàng.', citationUrl: 'https://pubmed.ncbi.nlm.nih.gov/37956635/', sourceLabel: 'PubMed · PMID 37956635', reviewedAt: '2026-11-28T00:00:00.000Z', reviewState: 'approved', safetyCopy: LOCAL_HERB_SAFETY },
    { knowledgeEntryId: 'knowledge-que', title: 'Quế', scientificName: 'Cinnamomum spp.', habitat: 'Các vùng nhiệt đới và cận nhiệt đới ở châu Á.', traditionalUses: 'Từ lâu được dùng làm gia vị và xuất hiện trong một số bài thuốc dân gian liên quan đến tiêu hóa.', activeCompounds: 'Cinnamaldehyde, cinnamic acid và cinnamate.', summary: 'Các hợp chất này được nghiên cứu trong hóa thực vật và hoạt tính sinh học của quế.', citationUrl: 'https://pubmed.ncbi.nlm.nih.gov/24817901/', sourceLabel: 'PubMed · PMID 24817901', reviewedAt: '2026-11-28T00:00:00.000Z', reviewState: 'approved', safetyCopy: LOCAL_HERB_SAFETY },
    { knowledgeEntryId: 'knowledge-bac_ha', title: 'Bạc hà', scientificName: 'Mentha × piperita L.', habitat: 'Có nguồn gốc lai ở châu Âu; hiện được trồng rộng rãi ở nhiều nơi.', traditionalUses: 'Các loài bạc hà đã được sử dụng từ lâu trong dân gian cho các vấn đề tiêu hóa.', activeCompounds: 'Menthol và các hợp chất tạo mùi trong tinh dầu bạc hà.', summary: 'Tinh dầu bạc hà là đối tượng của các nghiên cứu về tiêu hóa và an toàn sử dụng.', citationUrl: 'https://www.nccih.nih.gov/health/peppermint-oil', sourceLabel: 'NCCIH · Peppermint Oil', reviewedAt: '2026-11-28T00:00:00.000Z', reviewState: 'approved', safetyCopy: LOCAL_HERB_SAFETY },
    { knowledgeEntryId: 'knowledge-hoa_cuc', title: 'Hoa cúc', scientificName: 'Chrysanthemum morifolium Ramat.', habitat: 'Có nguồn gốc từ Trung Quốc; được trồng và dùng làm trà ở nhiều nơi.', traditionalUses: 'Được sử dụng truyền thống như trà, thực phẩm và dược liệu ở một số nền y học châu Á.', activeCompounds: 'Flavonoid, acid phenolic, tinh dầu bay hơi và terpene.', summary: 'Các nhóm chất này được nghiên cứu về thành phần hóa học và hoạt tính sinh học.', citationUrl: 'https://pubmed.ncbi.nlm.nih.gov/38621465/', sourceLabel: 'PubMed · PMID 38621465', reviewedAt: '2026-11-28T00:00:00.000Z', reviewState: 'needs_review', safetyCopy: LOCAL_HERB_SAFETY },
    { knowledgeEntryId: 'knowledge-gung', title: 'Gừng', scientificName: 'Zingiber officinale Roscoe', habitat: 'Vùng nhiệt đới và cận nhiệt đới; được trồng rộng rãi ở châu Á.', traditionalUses: 'Trong y học dân gian châu Á, gừng từng được dùng liên quan đến đau bụng, buồn nôn và tiêu chảy.', activeCompounds: 'Gingerols và shogaols.', summary: 'Gingerols và shogaols là các hợp chất cay, thơm được nghiên cứu nhiều trong gừng.', citationUrl: 'https://www.nccih.nih.gov/health/providers/digest/nutritional-approaches-for-musculoskeletal-pain-and-inflammation-science', sourceLabel: 'NCCIH · Ginger', reviewedAt: '2026-11-28T00:00:00.000Z', reviewState: 'needs_review', safetyCopy: LOCAL_HERB_SAFETY },
  ],
};

const localGardenState = {
  gardenId: 'preview-garden',
  ownerUserId: 'preview-user',
  revision: 1,
  slots: ['slot_1', 'slot_2', 'slot_3', 'slot_4', 'slot_5', 'slot_6'].map((slotId) => ({
    slotId,
    status: 'empty',
    herbId: null,
    plantedAtServer: null,
    readyAtServer: null,
  })),
  inventory: {
    seeds: { tia_to_seed: 6, diep_ca_seed: 4, que_seed: 1, bac_ha_seed: 2 },
    leaves: {},
    teaPackages: {},
  },
};

function getProjectedGardenState() {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  localGardenState.slots = localGardenState.slots.map((s) => {
    if (s.status === 'growing' && s.readyAtServer && Date.parse(s.readyAtServer) <= nowMs) {
      return { ...s, status: 'ready' };
    }
    return s;
  });
  return {
    gardenId: localGardenState.gardenId,
    ownerUserId: localGardenState.ownerUserId,
    revision: localGardenState.revision,
    serverNow: nowIso,
    updatedAtServer: nowIso,
    catalogVersion: LOCAL_HERB_CATALOG.catalogVersion,
    slots: localGardenState.slots,
    inventory: localGardenState.inventory,
    collection: {
      unlockedHerbIds: LOCAL_HERB_CATALOG.herbs.filter((h) => h.unlocked).map((h) => h.herbId),
      unlockedRecipeIds: LOCAL_HERB_CATALOG.teas.filter((t) => LOCAL_HERB_CATALOG.herbs.find((h) => h.herbId === t.herbId)?.unlocked).map((t) => t.teaId),
      unlockedContentIds: [],
    },
    economy: { coins: Number(localMobileProgress.coins ?? 0), xpTotal: Number(localMobileProgress.xpTotal ?? 0), ledgerRevision: 1 },
  };
}

function handleLocalGardenCommand(cmd) {
  const nowMs = Date.now();
  const payload = cmd && typeof cmd.payload === 'object' && cmd.payload ? cmd.payload : cmd || {};
  const slotId = payload.slotId;
  const seedId = payload.seedId;
  const herbId = payload.herbId;
  const teaId = payload.teaId;
  const quantity = Math.max(1, Number(payload.quantity) || 1);
  const herb = LOCAL_HERB_CATALOG.herbs.find((h) => (seedId && h.seedId === seedId) || (herbId && h.herbId === herbId));
  const tea = LOCAL_HERB_CATALOG.teas.find((t) => (teaId && t.teaId === teaId) || (herbId && t.herbId === herbId));
  if (cmd.type === 'plant_seed' && herb) {
    const slot = localGardenState.slots.find((s) => s.slotId === slotId);
    const qty = localGardenState.inventory.seeds[herb.seedId] || 0;
    if (slot && slot.status === 'empty' && qty > 0) {
      localGardenState.inventory.seeds[herb.seedId] = qty - 1;
      slot.status = 'growing';
      slot.herbId = herb.herbId;
      slot.plantedAtServer = new Date(nowMs).toISOString();
      slot.readyAtServer = new Date(nowMs + herb.growthSeconds * 1000).toISOString();
      localGardenState.revision += 1;
    }
  } else if (cmd.type === 'harvest' || cmd.type === 'harvest_slot') {
    const slot = localGardenState.slots.find((s) => s.slotId === slotId);
    if (slot && (slot.status === 'ready' || (slot.status === 'growing' && slot.readyAtServer && Date.parse(slot.readyAtServer) <= nowMs))) {
      const h = LOCAL_HERB_CATALOG.herbs.find((x) => x.herbId === slot.herbId);
      const gain = h ? h.leavesPerHarvest : 5;
      localGardenState.inventory.leaves[slot.herbId] = (localGardenState.inventory.leaves[slot.herbId] || 0) + gain;
      slot.status = 'empty';
      slot.herbId = null;
      slot.plantedAtServer = null;
      slot.readyAtServer = null;
      localGardenState.revision += 1;
    }
  } else if ((cmd.type === 'craft_tea' || cmd.type === 'pack_tea') && tea) {
    const curLeaves = localGardenState.inventory.leaves[tea.herbId] || 0;
    if (curLeaves >= tea.leavesRequired * quantity) {
      localGardenState.inventory.leaves[tea.herbId] = curLeaves - tea.leavesRequired * quantity;
      localGardenState.inventory.teaPackages[tea.teaId] = (localGardenState.inventory.teaPackages[tea.teaId] || 0) + quantity;
      localGardenState.revision += 1;
    }
  } else if (cmd.type === 'sell_tea' && tea) {
    const curTea = localGardenState.inventory.teaPackages[tea.teaId] || 0;
    if (curTea >= quantity) {
      localGardenState.inventory.teaPackages[tea.teaId] = curTea - quantity;
      localMobileProgress.coins = Number(localMobileProgress.coins ?? 0) + tea.sellPriceCoins * quantity;
      localGardenState.revision += 1;
    }
  } else if (cmd.type === 'buy_seed' && herb && herb.unlock?.coinPrice) {
    const curCoins = Number(localMobileProgress.coins ?? 0);
    const totalCost = herb.unlock.coinPrice * quantity;
    if (curCoins >= totalCost) {
      localMobileProgress.coins = curCoins - totalCost;
      localGardenState.inventory.seeds[herb.seedId] = (localGardenState.inventory.seeds[herb.seedId] || 0) + quantity;
      localGardenState.revision += 1;
    }
  }
  const state = getProjectedGardenState();
  return {
    ok: true,
    requestId: `local-${nowMs}`,
    data: {
      state,
      replayed: false,
      receipt: { commandId: cmd.commandId || `cmd-${nowMs}`, type: cmd.type, acceptedAtServer: state.serverNow, replayCount: 0 },
    },
  };
}

function previewAsset(url, alt) {
  return { url, expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(), alt };
}

function previewStory(locale = 'vi') {
  const isVietnamese = String(locale).toLowerCase().startsWith('vi');
  return {
    storyId: skyStoryPreview.storyId,
    slug: skyStoryPreview.slug,
    releaseId: skyStoryPreview.releaseId,
    title: isVietnamese ? 'Hành trình buồn ngủ đến thế giới phía trên' : 'A Sleepy Journey to the World Above',
    summary: isVietnamese
      ? 'Một chuyến du hành nhẹ nhàng qua mây, đèn lồng và hòn đảo bay trước giờ ngủ.'
      : 'A gentle bedtime journey through clouds, lanterns and a floating island.',
    narratorCredit: 'Sky Stories',
    contentLocale: isVietnamese ? 'vi' : 'en',
    chapterCount: 1,
    cover: previewAsset('/skystory-media/cover.png', 'Đảo Mây trong đêm yên tĩnh'),
  };
}

function previewChapter(locale = 'vi') {
  const isVietnamese = String(locale).toLowerCase().startsWith('vi');
  return {
    chapterId: skyStoryPreview.chapterId,
    title: isVietnamese ? 'Thế giới phía trên' : 'The World Above',
    summary: isVietnamese
      ? 'Bước đầu tiên vào chuyến du hành yên bình trên những tầng mây.'
      : 'The first step into a quiet journey above the clouds.',
    ordinal: 1,
    durationMs: skyStoryPreview.durationMs,
    contentLocale: isVietnamese ? 'vi' : 'en',
    timelineRevision: 1,
    poster: previewAsset('/skystory-media/chapters/chapter-01/poster.png', 'Người lữ hành tiến về hòn đảo bay'),
  };
}

const previewProgress = { timelineRevision: 1, positionMs: 0, revision: 0 };
const previewPreferences = { welcomeVersion: 1, welcomeVersionSeen: 1, revision: 0, autoplayNext: false };

function localSkyStorySnapshot() {
  const sql = String.raw`
    select coalesce(json_agg(json_build_object(
      'storyId', s.id::text,
      'slug', s.slug::text,
      'releaseId', s.release_id::text,
      'ordinal', s.ordinal,
      'locales', coalesce((select json_agg(json_build_object(
        'locale', l.locale::text, 'title', l.title, 'summary', l.summary,
        'narratorCredit', l.narrator_credit, 'coverAlt', l.cover_alt
      ) order by l.locale) from public.healthclues_skystory_active_story_locales l where l.release_id = s.release_id), '[]'::json),
      'coverKey', (select m.storage_key from public.healthclues_skystory_active_media m where m.story_release_id = s.release_id and m.kind = 'cover' limit 1),
      'chapters', coalesce((select json_agg(json_build_object(
        'chapterId', c.chapter_id::text, 'chapterReleaseId', c.id::text, 'slug', c.slug::text,
        'ordinal', c.ordinal, 'durationMs', c.duration_ms, 'timelineRevision', c.timeline_revision,
        'locales', coalesce((select json_agg(json_build_object(
          'locale', cl.locale::text, 'title', cl.title, 'summary', cl.summary, 'posterAlt', cl.poster_alt
        ) order by cl.locale) from public.healthclues_skystory_active_chapter_locales cl where cl.chapter_release_id = c.id), '[]'::json),
        'posterKey', (select m.storage_key from public.healthclues_skystory_active_media m where m.chapter_release_id = c.id and m.kind = 'poster' limit 1),
        'videoKey', (select m.storage_key from public.healthclues_skystory_active_media m where m.chapter_release_id = c.id and m.kind = 'default_video' limit 1),
        'media', coalesce((select json_agg(json_build_object(
          'kind', m.kind::text, 'locale', m.locale::text, 'storageKey', m.storage_key, 'mimeType', m.mime_type
        ) order by m.kind, m.locale) from public.healthclues_skystory_active_media m where m.chapter_release_id = c.id), '[]'::json)
      ) order by c.ordinal) from public.healthclues_skystory_active_chapters c where c.story_release_id = s.release_id), '[]'::json)
    ) order by s.ordinal), '[]'::json)
    from public.healthclues_skystory_published_stories s
    join public.healthclues_skystory_active_catalogs catalog on catalog.id = s.catalog_id
    where catalog.slug = 'local-skystory';
  `;
  const output = execFileSync('docker', [
    'exec', skyStoryDbContainer, 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-q', '-c', sql,
  ], { encoding: 'utf8', timeout: 8000, windowsHide: true }).trim();
  const parsed = JSON.parse(output || '[]');
  if (!Array.isArray(parsed) || parsed.length === 0) throw new Error('local SkyStory catalog is empty');
  return parsed;
}

function fileSkyStorySnapshot() {
  const slugs = fs.readdirSync(skyStoryContentRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((slug) => fs.existsSync(path.join(skyStoryContentRoot, slug, 'story.json')));
  return slugs.map((slug, index) => {
    const manifestPath = path.join(skyStoryContentRoot, slug, 'story.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const releaseId = `local-${slug}-r${manifest.releaseNumber || 1}`;
    const storyId = `local-${slug}`;
    const locales = Object.entries(manifest.translations || {}).map(([locale, value]) => ({
      locale, title: value.title, summary: value.summary, narratorCredit: value.narratorCredit, coverAlt: manifest.cover?.alt,
    }));
    const chapters = (manifest.chapters || []).map((chapter) => {
      const chapterId = `${storyId}-${chapter.chapterSlug}`;
      const baseKey = `skystory/stories/${slug}/${manifest.releaseNumber || 1}`;
      const media = [
        { kind: 'default_video', locale: chapter.defaultMedia?.audioLocale || 'en', storageKey: `${baseKey}/${chapter.defaultMedia.path}`, mimeType: 'video/mp4' },
        ...((chapter.audioVariants || []).flatMap((variant) => [
          { kind: 'dubbed_video', locale: variant.locale, storageKey: `${baseKey}/${variant.path}`, mimeType: 'video/mp4' },
          ...(variant.audioPath ? [{ kind: 'voice', locale: variant.locale, storageKey: `${baseKey}/${variant.audioPath}`, mimeType: 'audio/mp4' }] : []),
        ])),
        ...((chapter.subtitles || []).map((track) => ({ kind: 'subtitle', locale: track.locale, storageKey: `${baseKey}/${track.path}`, mimeType: track.format === 'vtt' ? 'text/vtt' : 'application/x-subrip' }))),
      ];
      const chapterLocales = Object.entries(chapter.translations || {}).map(([locale, value]) => ({ locale, title: value.title, summary: value.summary, posterAlt: value.posterAlt }));
      return {
        chapterId, chapterReleaseId: `${chapterId}-r${manifest.releaseNumber || 1}`, slug: chapter.chapterSlug, ordinal: chapter.ordinal,
        durationMs: chapter.durationMs, timelineRevision: chapter.timelineRevision, locales: chapterLocales,
        posterKey: `${baseKey}/${chapter.posterPath || manifest.cover.path}`,
        videoKey: `${baseKey}/${chapter.defaultMedia.path}`, media,
      };
    });
    return {
      storyId, slug, releaseId, ordinal: index + 1, locales,
      coverKey: `skystory/stories/${slug}/${manifest.releaseNumber || 1}/${manifest.cover.path}`,
      chapters,
    };
  });
}

function localTranslation(entries, locale) {
  const preferred = String(locale || 'vi').toLowerCase().startsWith('vi') ? 'vi' : 'en';
  return entries.find((entry) => entry.locale === preferred) || entries.find((entry) => entry.locale === 'en') || entries[0];
}

function localMedia(key, alt) {
  const match = String(key || '').match(/^skystory\/stories\/([a-z0-9-]+)\/\d+\/(.+)$/);
  if (!match) return undefined;
  const [, slug, relative] = match;
  return previewAsset('/skystory-media/' + [slug, ...relative.split('/')].map(encodeURIComponent).join('/'), alt);
}

function dbStories(locale = 'vi', snapshot = localSkyStorySnapshot()) {
  return snapshot.map((raw) => {
  const translation = localTranslation(raw.locales, locale);
  const chapters = raw.chapters.map((chapter) => {
    const chapterTranslation = localTranslation(chapter.locales, locale);
    return {
      chapterId: chapter.chapterId,
      title: chapterTranslation.title,
      summary: chapterTranslation.summary || '',
      ordinal: chapter.ordinal,
      durationMs: chapter.durationMs,
      contentLocale: chapterTranslation.locale,
      timelineRevision: chapter.timelineRevision,
      poster: localMedia(chapter.posterKey, chapterTranslation.posterAlt || 'Sky Stories poster'),
      video: localMedia(chapter.videoKey, translation.title),
      audioVariants: (chapter.media || [])
        .filter((media) => media.kind === 'dubbed_video' && media.locale)
        .map((media) => ({ locale: media.locale, video: localMedia(media.storageKey, chapterTranslation.title || translation.title) }))
        .filter((variant) => variant.video),
      subtitles: (chapter.media || [])
        .filter((media) => media.kind === 'subtitle' && media.locale)
        .map((media) => ({ locale: media.locale, format: media.mimeType === 'text/vtt' ? 'vtt' : 'srt', ...localMedia(media.storageKey, `${chapterTranslation.title || translation.title} subtitles`) }))
        .filter((track) => track.url),
    };
  });
  return {
    storyId: raw.storyId,
    slug: raw.slug,
    releaseId: raw.releaseId,
    title: translation.title,
    summary: translation.summary || '',
    narratorCredit: translation.narratorCredit || 'Sky Stories',
    contentLocale: translation.locale,
    chapterCount: chapters.length,
    cover: localMedia(raw.coverKey, translation.coverAlt || translation.title),
    chapters,
  };
  });
}

async function requestJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return {}; }
}

function sendJson(res, value, status = 200) {
  const body = Buffer.from(JSON.stringify(value));
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': body.length, 'Cache-Control': 'no-store', 'X-SkyStory-Preview': 'local' });
  res.end(body);
}

async function serveLocalSkyStoryApi(req, res) {
  if (!skyStoryPreviewEnabled || !req.url.startsWith('/api/healthclues/skystory/v1/')) return false;
  const url = new URL(req.url, 'http://127.0.0.1:8081');
  const route = url.pathname.replace(/^\/api\/healthclues\/skystory\/v1\//, '');
  const parts = route.split('/').filter(Boolean); // catalog | stories/<slug> | chapters/<id>/<action>
  const locale = url.searchParams.get('locale') || 'vi';
  const [collection, id, action] = parts;

  let stories;
  try {
    stories = dbStories(locale);
  } catch (error) {
    try {
      stories = dbStories(locale, fileSkyStorySnapshot());
    } catch (fallbackError) {
      sendJson(res, { error: 'Local SkyStory DB unavailable', detail: String(error?.message || fallbackError?.message || fallbackError) }, 503);
      return true;
    }
  }

  if (req.method === 'GET' && collection === 'catalog' && parts.length === 1) {
    sendJson(res, { items: stories.map(({ chapters, ...catalogStory }) => catalogStory) });
    return true;
  }
  if (req.method === 'GET' && collection === 'stories' && parts.length === 2) {
    const story = stories.find((entry) => entry.slug === id);
    if (!story) { sendJson(res, { error: 'not_found' }, 404); return true; }
    const { chapters, ...storySummary } = story;
    sendJson(res, { story: storySummary, chapters });
    return true;
  }
  const story = stories.find((entry) => entry.chapters.some((chapter) => chapter.chapterId === id));
  if (!story && collection !== 'me') return false;
  const chapter = story?.chapters.find((entry) => entry.chapterId === id);
  if (collection === 'chapters' && chapter && action === 'playback' && req.method === 'POST') {
    const body = await requestJson(req);
    const requested = String(body.preferredAudioLocale || body.locale || locale || '').toLowerCase();
    const variant = chapter.audioVariants.find((entry) => entry.locale.toLowerCase() === requested || entry.locale.toLowerCase().split('-')[0] === requested.split('-')[0]);
    const selected = variant || chapter.audioVariants.find((entry) => entry.locale.toLowerCase() === 'en') || undefined;
    sendJson(res, {
      chapterId: chapter.chapterId,
      timelineRevision: chapter.timelineRevision,
      durationMs: chapter.durationMs,
      video: { ...(selected?.video || chapter.video), audioLocale: selected?.locale || 'en' },
      audioTracks: [{ locale: 'en' }, ...chapter.audioVariants.map((entry) => ({ locale: entry.locale }))],
      subtitles: chapter.subtitles,
      defaultSubtitleLocale: chapter.subtitles.find((track) => track.locale === requested || track.locale.split('-')[0] === requested.split('-')[0])?.locale || null,
      progressTicket: 'local-preview-ticket',
      poster: chapter.poster,
    });
    return true;
  }
  if (collection === 'chapters' && chapter && action === 'progress') {
    if (req.method === 'PUT') {
      const body = await requestJson(req);
      previewProgress.positionMs = Math.max(0, Math.min(chapter.durationMs, Number(body.positionMs) || 0));
      previewProgress.revision += 1;
    }
    if (req.method === 'GET' || req.method === 'PUT') {
      sendJson(res, previewProgress);
      return true;
    }
  }
  if (collection === 'me' && id === 'preferences' && (req.method === 'GET' || req.method === 'PATCH')) {
    if (req.method === 'PATCH') {
      const body = await requestJson(req);
      if (Number.isInteger(body.welcomeVersionSeen)) previewPreferences.welcomeVersionSeen = body.welcomeVersionSeen;
      previewPreferences.revision += 1;
    }
    sendJson(res, previewPreferences);
    return true;
  }
  return false;
}

function safePreviewFile(relativePath) {
  const match = String(relativePath || '').match(/^([a-z0-9-]+)\/(.+)$/);
  if (!match) return undefined;
  const candidate = path.resolve(skyStoryContentRoot, match[1], match[2]);
  return candidate.startsWith(skyStoryContentRoot + path.sep) ? candidate : undefined;
}

function serveFile(req, res, filePath) {
  if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) return false;
  const ext = path.extname(filePath).toLowerCase();
  const contentType = mimeTypes[ext] || 'application/octet-stream';
  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;
  if (range && (ext === '.mp4' || ext === '.m4a')) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = Number.parseInt(parts[0], 10) || 0;
    const end = parts[1] ? Number.parseInt(parts[1], 10) : fileSize - 1;
    const chunksize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes', 'Content-Length': chunksize, 'Content-Type': contentType,
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return true;
  }
  res.writeHead(200, { 'Content-Type': contentType, 'Content-Length': fileSize, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' });
  fs.createReadStream(filePath).pipe(res);
  return true;
}

async function proxyJsonApi(req, res, apiOrigin, requestPath = req.url) {
  const target = `${apiOrigin.replace(/\/$/, '')}${requestPath}`;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const upstream = await fetch(target, {
    method: req.method,
    headers: {
      'content-type': req.headers['content-type'] || 'application/json',
      ...(req.headers.authorization ? { authorization: req.headers.authorization } : {}),
      ...(req.headers.apikey ? { apikey: req.headers.apikey } : {}),
      ...(req.headers['x-client-info'] ? { 'x-client-info': req.headers['x-client-info'] } : {}),
    },
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
  });
  const responseBody = Buffer.from(await upstream.arrayBuffer());
  res.writeHead(upstream.status, {
    'Content-Type': upstream.headers.get('content-type') || 'application/json',
    'Content-Length': responseBody.length,
    'Cache-Control': 'no-store',
  });
  res.end(responseBody);
}

async function proxyDetectiveApi(req, res) {
  await proxyJsonApi(req, res, process.env.DETECTIVE_API_ORIGIN || 'http://127.0.0.1:3329');
}

async function proxySupabaseAuth(req, res) {
  // Keep local recovery links inside the same preview. Older bundles sent
  // redirect_to in the JSON body, while GoTrue reads it from the query string.
  // Normalize it here so a stale bundle cannot send users to the old port 3000.
  if (req.method === 'POST' && req.url.startsWith('/auth/v1/recover')) {
    const host = String(req.headers.host || '127.0.0.1:8081').split(':')[0] === 'localhost'
      ? 'localhost'
      : '127.0.0.1';
    const port = String(req.headers.host || '').split(':')[1] || '8081';
    const redirectTo = `http://${host}:${port}/login`;
    await proxyJsonApi(
      req,
      res,
      process.env.SUPABASE_AUTH_ORIGIN || 'http://127.0.0.1:54321',
      `/auth/v1/recover?redirect_to=${encodeURIComponent(redirectTo)}`,
    );
    return;
  }
  await proxyJsonApi(req, res, process.env.SUPABASE_AUTH_ORIGIN || 'http://127.0.0.1:54321');
}

const server = http.createServer(async (req, res) => {
  // The isolated preview has no Next.js world API. Keep the shared World shell
  // healthy while the detective API is proxied to the local contract server.
  if (req.url.startsWith('/api/healthclues/world/presence')) {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, region: 'healthclues-realm', onlineCount: 0, players: [] }));
    return;
  }
  if (req.url.startsWith('/api/healthclues/world')) {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({
      world: { id: 'local-preview-world', title: 'Thế Giới Khám Phá', timezone: 'Asia/Ho_Chi_Minh' },
      branches: [], journeys: [], entries: [], collection: [], entryEvents: [], checkins: [], usage: [],
      xpTotal: Number(localMobileProgress.xpTotal ?? 0), knowledgeCurrencies: { fragments: 0, keys: 0 }, rewards: [], milestones: [], unlocks: [], wellnessPlan: null,
    }));
    return;
  }
  if (req.url.startsWith('/api/healthclues/skystory/v1/')) {
    if (await serveLocalSkyStoryApi(req, res)) return;
  }
  if (req.url.startsWith('/api/healthclues/mobile-toolkit')) {
    if (req.method === 'POST') {
      const body = await requestJson(req);
      const listKey = body.itemType === 'herb' ? 'herbs' : body.itemType === 'sound' ? 'sounds' : body.itemType === 'breath' ? 'breaths' : null;
      const itemId = typeof body.itemId === 'string' ? body.itemId.trim() : '';
      if (listKey && itemId) {
        if (body.action === 'save' && !localMobileToolkit[listKey].includes(itemId)) {
          localMobileToolkit[listKey].push(itemId);
        } else if (body.action === 'remove') {
          localMobileToolkit[listKey] = localMobileToolkit[listKey].filter((id) => id !== itemId);
        }
      }
    }
    sendJson(res, localMobileToolkit);
    return;
  }
  if (req.url.startsWith('/api/healthclues/mobile-progress')) {
    if (req.headers.authorization) {
      try {
        await proxyDetectiveApi(req, res);
        return;
      } catch {
        // Fallback to local mock only if 3329 API server is offline
      }
    }
    if (req.method === 'POST') {
      const body = await requestJson(req);
      const amount = Math.max(0, Number(body.amount) || 0);
      if (body.action === 'save_goals' && Array.isArray(body.goals)) {
        localMobileProgress.goals = body.goals;
      } else if (body.action === 'save_checkin') {
        const checkin = {
          localDate: String(body.localDate || new Date().toISOString().slice(0, 10)),
          statuses: body.statuses && typeof body.statuses === 'object' ? body.statuses : {},
          stars: Number(body.stars) || 0,
          note: String(body.note || ''),
          mood: body.mood ?? null,
          restDay: Boolean(body.restDay),
          submitted: true,
          timestamp: new Date().toISOString(),
        };
        localMobileProgress.todayCheckin = checkin;
        localMobileProgress.checkins = [checkin, ...localMobileProgress.checkins.filter((entry) => entry.localDate !== checkin.localDate)];
        localMobileProgress.xpTotal += Math.max(0, Number(body.stars) || 0);
        sendJson(res, { checkin, xpTotal: localMobileProgress.xpTotal });
        return;
      } else if (body.action === 'add_coins') {
        localMobileProgress.coins += amount;
      } else if (body.action === 'add_xp') {
        localMobileProgress.xpTotal += amount;
      } else if (body.action === 'spend_coins') {
        localMobileProgress.coins = Math.max(0, localMobileProgress.coins - amount);
      }
    }
    sendJson(res, localMobileProgress);
    return;
  }
  if (req.url === '/api/healthclues/sounds' || req.url.startsWith('/api/healthclues/sounds?')) {
    const tracks = scanDynamicSounds();
    sendJson(res, { tracks, count: tracks.length });
    return;
  }
  if (req.url.startsWith('/api/healthclues/sounds/file/')) {
    const urlPath = req.url.split('?')[0];
    const rel = decodeURIComponent(urlPath.slice('/api/healthclues/sounds/file/'.length));
    const safePath = path.resolve(SOUND_ROOT, rel);
    if (!safePath.startsWith(SOUND_ROOT + path.sep) || !fs.existsSync(safePath) || !fs.statSync(safePath).isFile()) {
      res.writeHead(404);
      res.end('Sound not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': mimeTypes[path.extname(safePath).toLowerCase()] ?? 'application/octet-stream',
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=3600',
    });
    fs.createReadStream(safePath).pipe(res);
    return;
  }
  if (req.url.startsWith('/api/healthclues/herb-catalog')) {
    try {
      await proxyDetectiveApi(req, res);
    } catch {
      sendJson(res, { ok: true, requestId: `local-${Date.now()}`, data: LOCAL_HERB_CATALOG });
    }
    return;
  }
  if (req.url.startsWith('/api/healthclues/herb-garden/commands')) {
    try {
      await proxyDetectiveApi(req, res);
    } catch {
      const body = await requestJson(req);
      sendJson(res, handleLocalGardenCommand(body));
    }
    return;
  }
  if (req.url.startsWith('/api/healthclues/herb-garden')) {
    try {
      await proxyDetectiveApi(req, res);
    } catch {
      sendJson(res, { ok: true, requestId: `local-${Date.now()}`, data: getProjectedGardenState() });
    }
    return;
  }
  if (req.url.startsWith('/api/healthclues/discovery-followup') && req.method === 'POST') {
    try {
      const body = await requestJson(req);
      const apiKey = process.env.GEMINI_API_KEY || '';
      const concernText = String(body?.concernText || '').trim().slice(0, 140);
      const locale = body?.locale === 'en' ? 'en' : 'vi';
      if (!apiKey || !concernText) {
        sendJson(res, { ok: false, fallback: true });
        return;
      }
      const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
      const prompt = locale === 'vi'
        ? `Người chơi vừa chia sẻ điều họ quan tâm/muốn cải thiện nhất: "${concernText}". Hãy đóng vai trợ lý Lumi ấm áp trong game rèn thói quen & sức khỏe, trả về JSON thuần (không markdown) gồm: {"title":"1 câu hỏi đào sâu ngắn gọn, tự nhiên để hiểu đúng chỗ họ đang mắc","subtitle":"1 câu giải thích ngắn 1 dòng","options":[{"id":"opt-1","vi":"lựa chọn 1 cụ thể sát vấn đề (dưới 15 từ)"},{"id":"opt-2","vi":"..."},{"id":"opt-3","vi":"..."},{"id":"opt-4","vi":"..."}]}.`
        : `The player just shared what they care about most: "${concernText}". As Lumi, a warm companion in a habit & wellness RPG, return raw JSON (no markdown): {"title":"1 concise follow-up question tailored to their exact topic","subtitle":"1 short supportive line","options":[{"id":"opt-1","en":"specific choice 1"},{"id":"opt-2","en":"..."},{"id":"opt-3","en":"..."},{"id":"opt-4","en":"..."}]}.`;
      const geminiResp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.6 },
          }),
        }
      );
      if (!geminiResp.ok) {
        sendJson(res, { ok: false, fallback: true });
        return;
      }
      const data = await geminiResp.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const parsed = JSON.parse(rawText);
      if (parsed?.title && Array.isArray(parsed?.options) && parsed.options.length >= 2) {
        sendJson(res, { ok: true, provider: 'GEMINI_AI', ...parsed });
        return;
      }
      sendJson(res, { ok: false, fallback: true });
    } catch {
      sendJson(res, { ok: false, fallback: true });
    }
    return;
  }
  if (req.url.startsWith('/api/healthclues/')) {
    try {
      await proxyDetectiveApi(req, res);
    } catch (error) {
      const urlOnly = req.url.split('?')[0];
      if (urlOnly === '/api/healthclues/reminders') {
        sendJson(res, {
          ok: true,
          reminders: [],
          preference: { enabled: false, frequency: 'daily', localSendTime: '20:30' },
        });
        return;
      }
      if (urlOnly === '/api/healthclues/lumi/daily-prompt') {
        sendJson(res, {
          ok: true,
          displayName: 'Lãng Khách',
          needsNickname: false,
          promptText: 'Hôm nay ở Đảo Mây, cơ thể và tinh thần bạn cảm thấy thế nào?',
          quickChips: [
            { id: 'calm', labelVi: 'Thư thái', labelEn: 'Calm' },
            { id: 'tired', labelVi: 'Hơi mệt', labelEn: 'A bit tired' },
            { id: 'sleepy', labelVi: 'Buồn ngủ', labelEn: 'Sleepy' },
          ],
        });
        return;
      }
      if (urlOnly === '/api/healthclues/lumi/reply') {
        sendJson(res, {
          ok: true,
          safetyFlag: 'none',
          lumiMessage: 'Mình đã ghi nhận chia sẻ của bạn hôm nay. Hãy dành vài phút hít thở nhẹ và giữ nhịp thói quen đều đặn nhé!',
          suggestedGoal: null,
        });
        return;
      }
      if (urlOnly === '/api/healthclues/wellness-advisor') {
        sendJson(res, {
          ok: true,
          provider: 'LOCAL_FALLBACK',
          goals: [],
        });
        return;
      }
      if (urlOnly === '/api/healthclues/mobile-detective/campaign') {
        sendJson(res, { ok: true, chapters: [], progress: null });
        return;
      }
      if (urlOnly === '/api/healthclues/oracle') {
        sendJson(res, { ok: true, dailyRewardClaimed: false, profile: null });
        return;
      }
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Detective API unavailable', detail: String(error?.message || error) }));
    }
    return;
  }
  // Expo Web resolves the Supabase URL to the current origin. Proxy auth in
  // the isolated preview so login/signup exercises the same session path as
  // the mobile build without changing production API behavior.
  if (req.url.startsWith('/auth/v1/')) {
    try {
      await proxySupabaseAuth(req, res);
    } catch (error) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Supabase Auth unavailable', detail: String(error?.message || error) }));
    }
    return;
  }

  let reqPath = req.url.split('?')[0];
  if (reqPath === '/' || reqPath === '') reqPath = '/index.html';

  if (reqPath.startsWith('/skystory-media/')) {
    const relativePath = reqPath.slice('/skystory-media/'.length);
    if (serveFile(req, res, safePreviewFile(relativePath))) return;
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('SkyStory media not found');
    return;
  }
  
  let filePath = reqPath.startsWith('/gametrinhtham/')
    ? path.join(publicGameAssets, reqPath.slice('/gametrinhtham/'.length))
    : path.join(root, reqPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(root, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('File not found');
    return;
  }

  serveFile(req, res, filePath);
});

const PORT = Number(process.env.MOBILE_PORT || 8081);
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Mobile web server listening on http://127.0.0.1:${PORT}`);
});
