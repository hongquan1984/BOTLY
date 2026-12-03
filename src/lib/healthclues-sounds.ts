import fs from "node:fs";
import path from "node:path";

export type SoundCategory = "nature" | "ambient_noise" | "frequency_432" | "hypnosis";

export interface DynamicSoundItem {
  id: string;
  name: string;
  nameEn: string;
  category: SoundCategory;
  categoryLabel: string;
  categoryLabelEn: string;
  emoji: string;
  description: string;
  descriptionEn: string;
  defaultVolume: number;
  url: string;
  relPath: string;
}

const DEFAULT_SOUND_ROOT = path.resolve(process.cwd(), "App", "Sound");

export function getSoundLibraryRoot(): string {
  const envRoot = process.env.HEALTHCLUES_SOUND_DIR?.trim();
  if (envRoot && fs.existsSync(envRoot)) {
    return path.resolve(envRoot);
  }
  if (fs.existsSync("D:\\botly\\App\\Sound")) {
    return "D:\\botly\\App\\Sound";
  }
  return DEFAULT_SOUND_ROOT;
}

const FRIENDLY_META: Record<
  string,
  { name: string; nameEn: string; emoji: string; category?: SoundCategory; descVi?: string; descEn?: string }
> = {
  rain: {
    name: "Mưa Rào Trên Mái Hiên",
    nameEn: "Rain on Porch Roof",
    emoji: "🌧️",
    category: "nature",
    descVi: "Tiếng mưa rơi êm dịu giúp thần kinh thư giãn nhanh chóng.",
    descEn: "Gentle rain loop to soothe nervous tension and deepen rest.",
  },
  "rain-thunder": {
    name: "Mưa Rào & Sấm Xa",
    nameEn: "Rain & Distant Thunder",
    emoji: "⛈️",
    category: "nature",
  },
  "thunder-rain": {
    name: "Cơn Mưa Sấm Rền",
    nameEn: "Thunder Rainstorm",
    emoji: "🌩️",
    category: "nature",
  },
  wind: {
    name: "Gió Thổi Đồi Thông",
    nameEn: "Alpine Wind Breeze",
    emoji: "🍃",
    category: "nature",
  },
  campfire: {
    name: "Tiếng Lửa Trại Bập Bùng",
    nameEn: "Cozy Campfire",
    emoji: "🔥",
    category: "nature",
  },
  forest: {
    name: "Rừng Xanh Ban Mai",
    nameEn: "Morning Forest",
    emoji: "🌲",
    category: "nature",
  },
  "forest-night-after-rain": {
    name: "Rừng Đêm Sau Cơn Mưa",
    nameEn: "Forest Night After Rain",
    emoji: "🌿",
    category: "nature",
  },
  "winter-night-after-rain": {
    name: "Đêm Đông Sau Mưa",
    nameEn: "Winter Night After Rain",
    emoji: "❄️",
    category: "nature",
  },
  "forest-night-frogs": {
    name: "Rừng Đêm Tiếng Ếch Kêu",
    nameEn: "Forest Night Frogs",
    emoji: "🐸",
    category: "nature",
  },
  "forest-night-owl": {
    name: "Rừng Đêm Tiếng Cú Mèo",
    nameEn: "Forest Night Owl",
    emoji: "🦉",
    category: "nature",
  },
  cave: {
    name: "Hang Động Tĩnh Lặng",
    nameEn: "Quiet Cave Echo",
    emoji: "🪨",
    category: "hypnosis",
  },
  ocean: {
    name: "Sóng Biển Rì Rào",
    nameEn: "Ocean Waves",
    emoji: "🌊",
    category: "nature",
  },
  river: {
    name: "Suối Chảy Róc Rách",
    nameEn: "Flowing River",
    emoji: "💧",
    category: "nature",
  },
  waterfall: {
    name: "Thác Nước Núi Cao",
    nameEn: "Mountain Waterfall",
    emoji: "🏞️",
    category: "nature",
  },
  night: {
    name: "Đêm Tĩnh Mịch",
    nameEn: "Peaceful Night",
    emoji: "🌙",
    category: "hypnosis",
  },
  desert: {
    name: "Gió Sa Mạc Tĩnh Lặng",
    nameEn: "Desert Breeze",
    emoji: "🏜️",
    category: "nature",
  },
  "city-traffic": {
    name: "Nhịp Phố Xa Xăm",
    nameEn: "Distant City Ambience",
    emoji: "🌆",
    category: "nature",
  },
  "dungeon-drip": {
    name: "Giọt Nước Hang Đá",
    nameEn: "Stone Cavern Drops",
    emoji: "💧",
    category: "hypnosis",
  },
  "city-night": {
    name: "Phố Đêm Tĩnh Lặng",
    nameEn: "City Night",
    emoji: "🌃",
    category: "nature",
  },
  "desert-wind": {
    name: "Gió Sa Mạc Đêm",
    nameEn: "Desert Wind",
    emoji: "🏜️",
    category: "nature",
  },
  dungeon: {
    name: "Hầm Đá Tĩnh Mịch",
    nameEn: "Quiet Stone Chamber",
    emoji: "🪨",
    category: "hypnosis",
  },
  "rain-roof": {
    name: "Mưa Rơi Trên Mái Nhà",
    nameEn: "Rain on Roof",
    emoji: "🌧️",
    category: "nature",
  },
  "fan-hum-loop": {
    name: "Tiếng Quạt Êm Dịu",
    nameEn: "Soft Fan Hum",
    emoji: "🌀",
    category: "ambient_noise",
    descVi: "Âm quạt êm nhẹ giúp dễ ngủ ban đêm.",
    descEn: "Soft steady fan hum for sleep.",
  },
  "brown-noise": {
    name: "Tiếng Ồn Nâu",
    nameEn: "Deep Brown Noise",
    emoji: "🟤",
    category: "ambient_noise",
    descVi: "Âm trầm ấm che tiếng ồn, giúp dễ chìm vào giấc ngủ sâu.",
    descEn: "Warm low-frequency noise masking distractions for deep sleep.",
  },
  "pink-noise": {
    name: "Tiếng Ồn Hồng",
    nameEn: "Balanced Pink Noise",
    emoji: "🌸",
    category: "ambient_noise",
    descVi: "Âm dịu tai cân bằng, hỗ trợ thư giãn và nghỉ ngơi.",
    descEn: "Balanced soothing spectrum supporting relaxation and rest.",
  },
  "white-noise": {
    name: "Tiếng Ồn Trắng",
    nameEn: "Pure White Noise",
    emoji: "🤍",
    category: "ambient_noise",
    descVi: "Âm nền đều đặn giúp làm dịu tâm trí trước khi ngủ.",
    descEn: "Steady neutral soundscape to calm racing thoughts.",
  },
  "fan-ventilation-loop": {
    name: "Tiếng Quạt Gió",
    nameEn: "Steady Fan Breeze",
    emoji: "🌀",
    category: "ambient_noise",
    descVi: "Tiếng quạt đều nhẹ tạo cảm giác dễ chịu ban đêm.",
    descEn: "Gentle steady fan hum for a cozy night atmosphere.",
  },
};

function toTitleCase(slug: string): string {
  return slug
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function inferCategory(relPath: string, id: string): SoundCategory {
  if (FRIENDLY_META[id]?.category) return FRIENDLY_META[id].category;
  const lower = `${relPath} ${id}`.toLowerCase();
  if (lower.includes("432")) {
    return "frequency_432";
  }
  if (lower.includes("noise") || lower.includes("fan") || lower.includes("ambient_noise")) {
    return "ambient_noise";
  }
  if (lower.includes("hypnosis") || lower.includes("meditation") || lower.includes("zen") || lower.includes("sleep") || lower.includes("bell")) {
    return "hypnosis";
  }
  return "nature";
}

function categoryLabels(cat: SoundCategory): { vi: string; en: string } {
  if (cat === "ambient_noise") return { vi: "Tiếng ồn nền", en: "Background Noise" };
  if (cat === "frequency_432") return { vi: "Nhạc 432 Hz", en: "432 Hz Music" };
  if (cat === "hypnosis") return { vi: "Thư Giãn", en: "Relaxation" };
  return { vi: "Thiên Nhiên", en: "Nature" };
}

export function scanDynamicSounds(apiPrefix = "/api/healthclues/sounds/file"): DynamicSoundItem[] {
  const root = getSoundLibraryRoot();
  if (!fs.existsSync(root)) return [];

  const candidates: Array<{ extPriority: number; id: string; relPath: string }> = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (ext !== ".mp3" && ext !== ".ogg" && ext !== ".wav") continue;
        const extPriority = ext === ".mp3" ? 1 : ext === ".ogg" ? 2 : 3;
        const id = path.basename(entry.name, ext).toLowerCase().replace(/[^a-z0-9-_]+/g, "-");
        const relPath = path.relative(root, full).split(path.sep).join("/");
        candidates.push({ extPriority, id, relPath });
      }
    }
  };
  walk(root);

  // Deduplicate by soundId, preferring .mp3 over .ogg/.wav
  candidates.sort((a, b) => a.extPriority - b.extPriority || a.relPath.localeCompare(b.relPath));
  const seen = new Set<string>();
  const items: DynamicSoundItem[] = [];

  for (const c of candidates) {
    if (seen.has(c.id)) continue;
    seen.add(c.id);

    const meta = FRIENDLY_META[c.id];
    const cat = inferCategory(c.relPath, c.id);
    const catLbl = categoryLabels(cat);
    const title = toTitleCase(c.id);

    items.push({
      id: c.id,
      name: meta?.name ?? title,
      nameEn: meta?.nameEn ?? title,
      category: cat,
      categoryLabel: catLbl.vi,
      categoryLabelEn: catLbl.en,
      emoji: meta?.emoji ?? (cat === "ambient_noise" ? "〰️" : cat === "frequency_432" ? "🎵" : cat === "hypnosis" ? "🌙" : "🌿"),
      description: meta?.descVi ?? "",
      descriptionEn: meta?.descEn ?? "",
      defaultVolume: 65,
      url: `${apiPrefix}/${c.relPath.split("/").map(encodeURIComponent).join("/")}`,
      relPath: c.relPath,
    });
  }

  return items;
}

export function resolveSafeSoundFile(relSegments: string[]): string | null {
  const root = getSoundLibraryRoot();
  const joined = path.resolve(root, ...relSegments);
  if (!joined.startsWith(root + path.sep) && joined !== root) return null;
  if (!fs.existsSync(joined) || !fs.statSync(joined).isFile()) return null;
  const ext = path.extname(joined).toLowerCase();
  if (ext !== ".mp3" && ext !== ".ogg" && ext !== ".wav") return null;
  return joined;
}
