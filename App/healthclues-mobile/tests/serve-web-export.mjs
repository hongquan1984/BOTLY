import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? "dist-mobile-web-island3d-fix");
const port = Number(process.argv[3] ?? 8100);
const publicRoot = path.resolve(root, "..", "..", "..", "public");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".glb": "model/gltf-binary",
};

const SOUND_ROOT = path.resolve("D:\\botly\\App\\Sound");
const FRIENDLY_SOUND_META = {
  rain: { name: "Mưa Rào Trên Mái Hiên", nameEn: "Rain on Porch Roof", emoji: "🌧️", category: "nature" },
  "rain-thunder": { name: "Mưa Rào & Sấm Xa", nameEn: "Rain & Distant Thunder", emoji: "⛈️", category: "nature" },
  "thunder-rain": { name: "Cơn Mưa Sấm Rền", nameEn: "Thunder Rainstorm", emoji: "🌩️", category: "nature" },
  wind: { name: "Gió Thổi Đồi Thông", nameEn: "Alpine Wind Breeze", emoji: "🍃", category: "nature" },
  campfire: { name: "Tiếng Lửa Trại Bập Bùng", nameEn: "Cozy Campfire", emoji: "🔥", category: "nature" },
  forest: { name: "Rừng Xanh Ban Mai", nameEn: "Morning Forest", emoji: "🌲", category: "nature" },
  "forest-night-after-rain": { name: "Rừng Đêm Sau Cơn Mưa", nameEn: "Forest Night After Rain", emoji: "🌿", category: "nature" },
  "winter-night-after-rain": { name: "Đêm Đông Sau Mưa", nameEn: "Winter Night After Rain", emoji: "❄️", category: "nature" },
  "forest-night-frogs": { name: "Rừng Đêm Tiếng Ếch Kêu", nameEn: "Forest Night Frogs", emoji: "🐸", category: "nature" },
  "forest-night-owl": { name: "Rừng Đêm Tiếng Cú Mèo", nameEn: "Forest Night Owl", emoji: "🦉", category: "nature" },
  cave: { name: "Hang Động Tĩnh Lặng", nameEn: "Quiet Cave Echo", emoji: "🪨", category: "hypnosis" },
  ocean: { name: "Sóng Biển Rì Rào", nameEn: "Ocean Waves", emoji: "🌊", category: "nature" },
  river: { name: "Suối Chảy Róc Rách", nameEn: "Flowing River", emoji: "💧", category: "nature" },
  waterfall: { name: "Thác Nước Núi Cao", nameEn: "Mountain Waterfall", emoji: "🏞️", category: "nature" },
  night: { name: "Đêm Tĩnh Mịch", nameEn: "Peaceful Night", emoji: "🌙", category: "hypnosis" },
  desert: { name: "Gió Sa Mạc Tĩnh Lặng", nameEn: "Desert Breeze", emoji: "🏜️", category: "nature" },
  "city-traffic": { name: "Nhịp Phố Xa Xăm", nameEn: "Distant City Ambience", emoji: "🌆", category: "nature" },
  "city-night": { name: "Phố Đêm Tĩnh Lặng", nameEn: "City Night", emoji: "🌃", category: "nature" },
  "desert-wind": { name: "Gió Sa Mạc Đêm", nameEn: "Desert Wind", emoji: "🏜️", category: "nature" },
  "dungeon-drip": { name: "Giọt Nước Hang Đá", nameEn: "Stone Cavern Drops", emoji: "💧", category: "hypnosis" },
  dungeon: { name: "Hầm Đá Tĩnh Mịch", nameEn: "Quiet Stone Chamber", emoji: "🪨", category: "hypnosis" },
  "rain-roof": { name: "Mưa Rơi Trên Mái Nhà", nameEn: "Rain on Roof", emoji: "🌧️", category: "nature" },
  "brown-noise": { name: "Tiếng Ồn Nâu", nameEn: "Deep Brown Noise", emoji: "🟤", category: "ambient_noise", descVi: "Âm trầm ấm che tiếng ồn, giúp dễ ngủ sâu.", descEn: "Warm low-frequency noise for deep sleep." },
  "pink-noise": { name: "Tiếng Ồn Hồng", nameEn: "Balanced Pink Noise", emoji: "🌸", category: "ambient_noise", descVi: "Âm dịu tai cân bằng, hỗ trợ thư giãn.", descEn: "Balanced soothing spectrum for relaxation." },
  "white-noise": { name: "Tiếng Ồn Trắng", nameEn: "Pure White Noise", emoji: "🤍", category: "ambient_noise", descVi: "Âm nền đều đặn giúp làm dịu tâm trí.", descEn: "Steady neutral soundscape to calm thoughts." },
  "fan-ventilation-loop": { name: "Tiếng Quạt Gió", nameEn: "Steady Fan Breeze", emoji: "🌀", category: "ambient_noise", descVi: "Tiếng quạt đều nhẹ tạo cảm giác dễ chịu ban đêm.", descEn: "Gentle steady fan hum for night rest." },
  "fan-hum-loop": { name: "Tiếng Quạt Êm Dịu", nameEn: "Soft Fan Hum", emoji: "🌀", category: "ambient_noise", descVi: "Âm quạt êm nhẹ giúp dễ ngủ ban đêm.", descEn: "Soft steady fan hum for sleep." },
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
        if (ext !== ".mp3" && ext !== ".ogg" && ext !== ".wav") continue;
        const extPriority = ext === ".mp3" ? 1 : ext === ".ogg" ? 2 : 3;
        const id = path.basename(entry.name, ext).toLowerCase().replace(/[^a-z0-9-_]+/g, "-");
        const relPath = path.relative(SOUND_ROOT, full).split(path.sep).join("/");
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
      (lower.includes("432")
        ? "frequency_432"
        : lower.includes("noise") || lower.includes("fan") || lower.includes("ambient_noise")
        ? "ambient_noise"
        : lower.includes("hypnosis") || lower.includes("meditation") || lower.includes("zen") || lower.includes("sleep") || lower.includes("bell")
        ? "hypnosis"
        : "nature");
    const catVi =
      category === "ambient_noise"
        ? "Tiếng ồn nền"
        : category === "frequency_432"
        ? "Nhạc 432 Hz"
        : category === "hypnosis"
        ? "Thư Giãn"
        : "Thiên Nhiên";
    const catEn =
      category === "ambient_noise"
        ? "Background Noise"
        : category === "frequency_432"
        ? "432 Hz Music"
        : category === "hypnosis"
        ? "Relaxation"
        : "Nature";
    const title = c.id.replace(/[-_]+/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
    items.push({
      id: c.id,
      name: meta?.name ?? title,
      nameEn: meta?.nameEn ?? title,
      category,
      categoryLabel: catVi,
      categoryLabelEn: catEn,
      emoji: meta?.emoji ?? (category === "ambient_noise" ? "〰️" : category === "frequency_432" ? "🎵" : category === "hypnosis" ? "🌙" : "🌿"),
      description: meta?.descVi ?? "",
      descriptionEn: meta?.descEn ?? "",
      defaultVolume: 65,
      url: `/api/healthclues/sounds/file/${c.relPath.split("/").map(encodeURIComponent).join("/")}`,
      relPath: c.relPath,
    });
  }
  return items;
}

const sendJson = (res, status, body) => {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
};

const readJson = (req) =>
  new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });

// Stateful test store keyed by bearer sub/token so goals, checkins & toolkit persist across tabs
const userStores = new Map();
function getUserStore(req) {
  const auth = String(req.headers.authorization || "anon");
  const key = auth.slice(0, 64);
  if (!userStores.has(key)) {
    userStores.set(key, {
      coins: 100,
      xpTotal: 50,
      goals: [],
      todayCheckin: null,
      checkins: [],
      toolkit: {
        herbs: ["matricaria-chamomilla", "passiflora-incarnata", "gymnema-sylvestre"],
        sounds: [],
        breaths: [],
      },
    });
  }
  return userStores.get(key);
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url ?? "/").split("?")[0];

  if (urlPath.startsWith("/api/healthclues/mobile-detective/")) {
    const upstream = `http://127.0.0.1:3339${req.url}`;
    fetch(upstream, {
      method: req.method,
      headers: { "content-type": req.headers["content-type"] ?? "" },
      body: req.method === "GET" || req.method === "HEAD" ? undefined : req,
      duplex: "half",
    })
      .then(async (response) => {
        res.writeHead(response.status, {
          "Content-Type": response.headers.get("content-type") ?? "application/json",
          "Cache-Control": "no-store",
        });
        res.end(Buffer.from(await response.arrayBuffer()));
      })
      .catch(() => {
        sendJson(res, 502, { error: "Detective API unavailable" });
      });
    return;
  }

  if (urlPath.startsWith("/api/healthclues/mobile-progress")) {
    const store = getUserStore(req);
    if (req.method === "POST") {
      readJson(req).then((body) => {
        if (body.action === "save_goals" && Array.isArray(body.goals)) {
          store.goals = body.goals;
        } else if (body.action === "save_checkin") {
          const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
          const existing = store.checkins.find((c) => c.localDate === body.localDate);
          const alreadyDone = Boolean(existing?.submitted);
          if (!alreadyDone && !body.restDay && body.statuses && typeof body.statuses === "object") {
            let earned = 0;
            const goalMap = new Map(store.goals.map((g) => [g.id, g]));
            for (const [gid, st] of Object.entries(body.statuses)) {
              if (st === "done") {
                const g = goalMap.get(gid);
                earned += Number(g?.expValue) || 10;
              }
            }
            store.xpTotal += earned;
          }
          const savedRecord = {
            statuses: body.statuses ?? {},
            stars: Number(body.stars) || 0,
            note: body.note ?? "",
            mood: body.mood ?? null,
            restDay: body.restDay === true,
            submitted: true,
            localDate: body.localDate,
            timestamp: new Date().toISOString(),
          };
          store.checkins = [
            ...store.checkins.filter((c) => c.localDate !== body.localDate),
            savedRecord,
          ].slice(-30);
          store.todayCheckin = store.checkins.find((c) => c.localDate === todayStr) ?? null;
          sendJson(res, 200, { checkin: savedRecord, todayCheckin: store.todayCheckin, checkins: store.checkins, xpTotal: store.xpTotal, coins: store.coins, goals: store.goals });
          return;
        } else if (body.action === "add_xp") {
          store.xpTotal += Math.max(0, Number(body.amount) || 0);
        } else if (body.action === "add_coins") {
          store.coins += Math.max(0, Number(body.amount) || 0);
        } else if (body.action === "spend_coins") {
          store.coins = Math.max(0, store.coins - Math.max(0, Number(body.amount) || 0));
        }
        const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
        store.todayCheckin = store.checkins.find((c) => c.localDate === todayStr) ?? null;
        sendJson(res, 200, { goals: store.goals, todayCheckin: store.todayCheckin, checkins: store.checkins, coins: store.coins, xpTotal: store.xpTotal });
      });
    } else {
      const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      store.todayCheckin = store.checkins.find((c) => c.localDate === todayStr) ?? null;
      sendJson(res, 200, { goals: store.goals, todayCheckin: store.todayCheckin, checkins: store.checkins, coins: store.coins, xpTotal: store.xpTotal });
    }
    return;
  }

  if (urlPath.startsWith("/api/healthclues/mobile-toolkit")) {
    const store = getUserStore(req);
    if (req.method === "POST") {
      readJson(req).then((body) => {
        const listKey =
          body.itemType === "herb" ? "herbs" : body.itemType === "sound" ? "sounds" : body.itemType === "breath" ? "breaths" : null;
        const itemId = typeof body.itemId === "string" ? body.itemId.trim() : "";
        if (listKey && itemId) {
          const arr = store.toolkit[listKey];
          if (body.action === "save" && !arr.includes(itemId)) {
            arr.push(itemId);
          } else if (body.action === "remove") {
            store.toolkit[listKey] = arr.filter((id) => id !== itemId);
          }
        }
        sendJson(res, 200, { ok: true, ...store.toolkit });
      });
    } else {
      sendJson(res, 200, store.toolkit);
    }
    return;
  }

  if (urlPath === "/api/healthclues/sounds") {
    const tracks = scanDynamicSounds();
    sendJson(res, 200, { tracks, count: tracks.length });
    return;
  }

  if (urlPath.startsWith("/api/healthclues/sounds/file/")) {
    const rel = decodeURIComponent(urlPath.slice("/api/healthclues/sounds/file/".length));
    const safePath = path.resolve(SOUND_ROOT, rel);
    if (!safePath.startsWith(SOUND_ROOT + path.sep) || !fs.existsSync(safePath) || !fs.statSync(safePath).isFile()) {
      res.writeHead(404);
      res.end("Sound not found");
      return;
    }
    res.writeHead(200, {
      "Content-Type": mime[path.extname(safePath).toLowerCase()] ?? "application/octet-stream",
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=3600",
    });
    fs.createReadStream(safePath).pipe(res);
    return;
  }

  if (urlPath.startsWith("/api/healthclues/skystory")) {
    const store = getUserStore(req);
    if (!store.skyStory) {
      store.skyStory = {
        welcomeVersionSeen: 0,
        progress: {},
      };
    }
    const stories = [
      {
        storyId: "sky-cloud-harbor",
        slug: "sky-cloud-harbor",
        releaseId: "rel-1",
        title: "Người khách mơ thấy Đảo Mây",
        summary: "Con thuyền đèn lồng trôi êm qua biển mây tĩnh lặng.",
        narratorCredit: "Maren",
        contentLocale: "vi",
        chapterCount: 4,
      },
      {
        storyId: "sky-pine-observatory",
        slug: "sky-pine-observatory",
        releaseId: "rel-2",
        title: "Quán trà đêm mưa",
        summary: "Tiếng mưa rơi êm dịu bên tách trà ấm nơi quán nhỏ.",
        narratorCredit: "Maren",
        contentLocale: "vi",
        chapterCount: 3,
      },
    ];
    const chTitles = ["Vị khách trong mưa", "Ánh đèn nhà kính", "Cây cầu trong mây", "Lời nhắn cuối"];
    const makeChapters = (s) =>
      Array.from({ length: s.chapterCount }, (_, i) => ({
        chapterId: `${s.storyId}-c${i}`,
        ordinal: i + 1,
        title: `Chương ${i + 1} · ${chTitles[i % 4]}`,
        summary: "Chương truyện êm dịu trước giờ ngủ.",
        durationMs: 276000,
        timelineRevision: 1,
        contentLocale: "vi",
      }));

    if (urlPath.includes("/preferences")) {
      if (req.method === "POST" || req.method === "PUT") {
        readJson(req).then((body) => {
          if (body.welcomeVersionSeen) store.skyStory.welcomeVersionSeen = body.welcomeVersionSeen;
          sendJson(res, 200, { welcomeVersion: 1, welcomeVersionSeen: store.skyStory.welcomeVersionSeen, revision: 1 });
        });
      } else {
        sendJson(res, 200, { welcomeVersion: 1, welcomeVersionSeen: store.skyStory.welcomeVersionSeen, revision: 1 });
      }
      return;
    }
    if (urlPath.includes("/catalog")) {
      sendJson(res, 200, { items: stories });
      return;
    }
    if (urlPath.includes("/stories/")) {
      const id = decodeURIComponent(urlPath.split("/stories/")[1].split("/")[0]);
      const s = stories.find((x) => x.storyId === id || x.slug === id) || stories[0];
      sendJson(res, 200, { story: s, chapters: makeChapters(s) });
      return;
    }
    if (urlPath.includes("/playback")) {
      const cid = decodeURIComponent(urlPath.split("/chapters/")[1].split("/")[0]);
      sendJson(res, 200, {
        chapterId: cid,
        timelineRevision: 1,
        durationMs: 276000,
        video: {
          url: "/api/healthclues/sounds/file/ambient-mp3/rain-roof.mp3",
          expiresAt: new Date(Date.now() + 600000).toISOString(),
          audioLocale: "vi",
        },
        audioTracks: [{ locale: "vi" }],
        subtitles: [],
        progressTicket: "ticket-1",
      });
      return;
    }
    if (urlPath.includes("/progress")) {
      const cid = decodeURIComponent(urlPath.split("/chapters/")[1].split("/")[0]);
      if (req.method === "POST" || req.method === "PUT") {
        readJson(req).then((body) => {
          store.skyStory.progress[cid] = {
            ...(store.skyStory.progress[cid] || { timelineRevision: 1, revision: 0 }),
            ...body,
            revision: (store.skyStory.progress[cid]?.revision || 0) + 1,
          };
          sendJson(res, 200, store.skyStory.progress[cid]);
        });
      } else {
        sendJson(res, 200, store.skyStory.progress[cid] || { timelineRevision: 1, positionMs: 0, revision: 0 });
      }
      return;
    }
    sendJson(res, 200, {});
    return;
  }

  if (urlPath === "/api/healthclues/herb-catalog") {
    const safetyCopy = "Thông tin tham khảo trong game; không thay thế thuốc, chẩn đoán hoặc tư vấn y tế.";
    const herbs = [
      { herbId: "tia_to", seedId: "tia_to_seed", displayName: "Tía tô", unlocked: true, rarity: "common", growthSeconds: 30, leavesPerHarvest: 5, leavesPerTea: 5, gameplayTags: ["relaxation", "collection"], unlock: { type: "starter", coinPrice: 10 }, knowledgeEntryId: "knowledge-tia_to" },
      { herbId: "diep_ca", seedId: "diep_ca_seed", displayName: "Diếp cá", unlocked: true, rarity: "common", growthSeconds: 30, leavesPerHarvest: 5, leavesPerTea: 5, gameplayTags: ["relaxation", "collection"], unlock: { type: "check_in", coinPrice: 10 }, knowledgeEntryId: "knowledge-diep_ca" },
      { herbId: "que", seedId: "que_seed", displayName: "Quế", unlocked: true, rarity: "rare", growthSeconds: 30, leavesPerHarvest: 5, leavesPerTea: 5, gameplayTags: ["relaxation", "collection", "npc_affinity"], unlock: { type: "coin_purchase", coinPrice: 80 }, knowledgeEntryId: "knowledge-que" },
      { herbId: "bac_ha", seedId: "bac_ha_seed", displayName: "Bạc hà", unlocked: true, rarity: "common", growthSeconds: 30, leavesPerHarvest: 5, leavesPerTea: 5, gameplayTags: ["relaxation", "collection"], unlock: { type: "discovery", requiredContentId: "discovery-bac-ha", coinPrice: 15 }, knowledgeEntryId: "knowledge-bac_ha" },
      { herbId: "hoa_cuc", seedId: "hoa_cuc_seed", displayName: "Hoa cúc", unlocked: false, rarity: "rare", growthSeconds: 30, leavesPerHarvest: 5, leavesPerTea: 5, gameplayTags: ["relaxation", "collection"], unlock: { type: "discovery", requiredContentId: "discovery-hoa-cuc" }, knowledgeEntryId: "knowledge-hoa_cuc" },
      { herbId: "gung", seedId: "gung_seed", displayName: "Gừng", unlocked: false, rarity: "rare", growthSeconds: 30, leavesPerHarvest: 5, leavesPerTea: 5, gameplayTags: ["relaxation", "collection", "npc_affinity"], unlock: { type: "quest", requiredContentId: "quest-gung" }, knowledgeEntryId: "knowledge-gung" },
    ];
    const teas = [
      { teaId: "tea_tia_to", herbId: "tia_to", displayName: "Trà Tía tô", leavesRequired: 5, sellPriceCoins: 20, gameplayTags: ["relaxation", "collection"], knowledgeEntryId: "knowledge-tia_to" },
      { teaId: "tea_diep_ca", herbId: "diep_ca", displayName: "Trà Diếp cá", leavesRequired: 5, sellPriceCoins: 20, gameplayTags: ["relaxation", "collection"], knowledgeEntryId: "knowledge-diep_ca" },
      { teaId: "tea_que", herbId: "que", displayName: "Trà Quế", leavesRequired: 5, sellPriceCoins: 60, gameplayTags: ["relaxation", "collection", "npc_affinity"], knowledgeEntryId: "knowledge-que" },
      { teaId: "tea_bac_ha", herbId: "bac_ha", displayName: "Trà Bạc hà", leavesRequired: 5, sellPriceCoins: 25, gameplayTags: ["relaxation", "collection"], knowledgeEntryId: "knowledge-bac_ha" },
      { teaId: "tea_hoa_cuc", herbId: "hoa_cuc", displayName: "Trà Hoa cúc", leavesRequired: 5, sellPriceCoins: 55, gameplayTags: ["relaxation", "collection"], knowledgeEntryId: "knowledge-hoa_cuc" },
      { teaId: "tea_gung", herbId: "gung", displayName: "Trà Gừng", leavesRequired: 5, sellPriceCoins: 65, gameplayTags: ["relaxation", "collection", "npc_affinity"], knowledgeEntryId: "knowledge-gung" },
    ];
    const knowledge = herbs.map((h) => ({
      knowledgeEntryId: h.knowledgeEntryId,
      title: h.displayName,
      scientificName: h.displayName,
      habitat: "Vườn thảo dược Thung Lũng Giấc Ngủ.",
      traditionalUses: `${h.displayName} từng được ghi nhận trong tài liệu y học cổ truyền dùng pha trà thư giãn.`,
      activeCompounds: "Flavonoid, tinh dầu tự nhiên.",
      summary: "Thông tin thực vật học tham khảo.",
      citationUrl: "https://pubmed.ncbi.nlm.nih.gov/",
      sourceLabel: "PubMed",
      reviewedAt: "2026-11-28T00:00:00.000Z",
      reviewState: "approved",
      safetyCopy,
    }));
    sendJson(res, 200, {
      ok: true,
      requestId: `cat-${Date.now()}`,
      data: {
        catalogVersion: "nt-catalog-2026-11-26.1",
        generatedAtServer: new Date().toISOString(),
        catalogCount: herbs.length,
        isPartial: false,
        herbs,
        teas,
        knowledge,
      },
    });
    return;
  }

  if (urlPath === "/api/healthclues/herb-garden" || urlPath === "/api/healthclues/herb-garden/commands" || urlPath === "/api/healthclues/tea-market/commands") {
    const store = getUserStore(req);
    if (!store.garden) {
      store.garden = {
        revision: 1,
        slots: [
          { slotId: "slot-1", status: "empty", herbId: null, plantedAtMs: null, readyAtMs: null },
          { slotId: "slot-2", status: "empty", herbId: null, plantedAtMs: null, readyAtMs: null },
          { slotId: "slot-3", status: "empty", herbId: null, plantedAtMs: null, readyAtMs: null },
          { slotId: "slot-4", status: "empty", herbId: null, plantedAtMs: null, readyAtMs: null },
        ],
        seeds: { tia_to_seed: 6, diep_ca_seed: 4, que_seed: 1, bac_ha_seed: 2 },
        leaves: {},
        teaPackages: {},
      };
    }
    const projectGarden = () => {
      const nowMs = Date.now();
      for (const s of store.garden.slots) {
        if (s.status === "growing" && s.readyAtMs && nowMs >= s.readyAtMs) s.status = "ready";
      }
      const nowIso = new Date(nowMs).toISOString();
      return {
        gardenId: "local-garden",
        ownerUserId: "local-user",
        revision: store.garden.revision,
        serverNow: nowIso,
        updatedAtServer: nowIso,
        catalogVersion: "nt-catalog-2026-11-26.1",
        slots: store.garden.slots.map((s) => ({
          slotId: s.slotId,
          status: s.status,
          herbId: s.herbId,
          plantedAtServer: s.plantedAtMs ? new Date(s.plantedAtMs).toISOString() : null,
          readyAtServer: s.readyAtMs ? new Date(s.readyAtMs).toISOString() : null,
        })),
        inventory: {
          seeds: { ...store.garden.seeds },
          leaves: { ...store.garden.leaves },
          teaPackages: { ...store.garden.teaPackages },
        },
        collection: {
          unlockedHerbIds: ["tia_to", "diep_ca", "que", "bac_ha"],
          unlockedRecipeIds: ["tea_tia_to", "tea_diep_ca", "tea_que", "tea_bac_ha"],
          unlockedContentIds: [],
        },
        economy: { coins: store.coins, xpTotal: store.xpTotal, ledgerRevision: 1 },
      };
    };

    if (req.method === "GET") {
      sendJson(res, 200, { ok: true, requestId: `g-${Date.now()}`, data: projectGarden() });
      return;
    }

    readJson(req).then((cmd) => {
      const g = store.garden;
      const nowMs = Date.now();
      const p = cmd.payload || cmd;
      if (cmd.type === "plant_seed") {
        const seedId = p.seedId || `${p.herbId}_seed`;
        const herbId = p.herbId || String(seedId).replace(/_seed$/, "");
        const slot = g.slots.find((s) => s.slotId === p.slotId);
        if (slot && slot.status === "empty" && (g.seeds[seedId] || 0) > 0) {
          g.seeds[seedId] -= 1;
          slot.status = "growing";
          slot.herbId = herbId;
          slot.plantedAtMs = nowMs;
          slot.readyAtMs = nowMs + 30000;
          g.revision += 1;
        }
      } else if (cmd.type === "harvest") {
        const slot = g.slots.find((s) => s.slotId === p.slotId);
        if (slot && slot.herbId && (slot.status === "ready" || (slot.readyAtMs && nowMs >= slot.readyAtMs))) {
          g.leaves[slot.herbId] = (g.leaves[slot.herbId] || 0) + 5;
          slot.status = "empty";
          slot.herbId = null;
          slot.plantedAtMs = null;
          slot.readyAtMs = null;
          g.revision += 1;
        }
      } else if (cmd.type === "buy_seed") {
        const qty = Math.max(1, Number(p.quantity) || 1);
        const seedId = p.seedId || `${p.herbId}_seed`;
        const herbId = p.herbId || String(seedId).replace(/_seed$/, "");
        const price = (herbId === "que" ? 80 : herbId === "bac_ha" ? 15 : 10) * qty;
        if (store.coins >= price) {
          store.coins -= price;
          g.seeds[seedId] = (g.seeds[seedId] || 0) + qty;
          g.revision += 1;
        }
      } else if (cmd.type === "pack_tea" || cmd.type === "craft_tea") {
        const herbId = p.herbId || String(p.teaId || "").replace(/^tea_/, "");
        const teaId = p.teaId || `tea_${herbId}`;
        const qty = Math.max(1, Number(p.quantity) || 1);
        if ((g.leaves[herbId] || 0) >= 5 * qty) {
          g.leaves[herbId] -= 5 * qty;
          g.teaPackages[teaId] = (g.teaPackages[teaId] || 0) + qty;
          g.revision += 1;
        }
      } else if (cmd.type === "sell_tea") {
        const qty = Math.max(1, Number(p.quantity) || 1);
        const teaId = p.teaId;
        if (teaId && (g.teaPackages[teaId] || 0) >= qty) {
          g.teaPackages[teaId] -= qty;
          const unitPrice = teaId === "tea_que" ? 60 : teaId === "tea_bac_ha" ? 25 : 20;
          store.coins += unitPrice * qty;
          g.revision += 1;
        }
      }
      sendJson(res, 200, {
        ok: true,
        requestId: `cmd-${Date.now()}`,
        data: {
          state: projectGarden(),
          replayed: false,
          receipt: {
            commandId: cmd.commandId || `c-${Date.now()}`,
            commandType: cmd.type,
            acceptedAtServer: new Date().toISOString(),
            replayCount: 0,
            appliedRevision: g.revision,
          },
        },
      });
    });
    return;
  }

  if (urlPath.startsWith("/api/healthclues/world")) {
    const store = getUserStore(req);
    sendJson(res, 200, {
      world: null,
      branches: [],
      journeys: [],
      entries: [],
      collection: [],
      checkins: [],
      usage: [],
      xpTotal: store.xpTotal,
      knowledgeCurrencies: { fragments: 0, keys: 0 },
      rewards: [],
      milestones: [],
      unlocks: [],
      wellnessPlan: null,
    });
    return;
  }

  const requested = decodeURIComponent(urlPath);
  const sourceRoot = requested.startsWith("/gametrinhtham/") ? publicRoot : root;
  const candidate = path.resolve(sourceRoot, `.${requested}`);
  const safe = candidate.startsWith(sourceRoot) ? candidate : path.join(root, "index.html");
  const file = fs.existsSync(safe) && fs.statSync(safe).isFile() ? safe : path.join(root, "index.html");
  if (!fs.existsSync(file)) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  res.writeHead(200, {
    "Content-Type": mime[path.extname(file)] ?? "application/octet-stream",
    "Cache-Control": "no-store",
  });
  fs.createReadStream(file).pipe(res);
});

server.listen(port, "127.0.0.1", () => console.log(`Serving ${root} with SPA fallback at http://127.0.0.1:${port}`));
