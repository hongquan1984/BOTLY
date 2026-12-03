export type Translation = {
  locale: string;
  title: string;
  summary?: string;
  narratorCredit?: string;
  alt?: string;
};

export type Asset = {
  provider: string;
  storageKey: string;
};

export type Track = Asset & { locale: string; timelineRevision: number };

export type Chapter = {
  chapterId: string;
  slug: string;
  ordinal: number;
  durationMs: number;
  timelineRevision: number;
  translations: Translation[];
  poster?: Asset;
};

export type Story = {
  storyId: string;
  slug: string;
  releaseId: string;
  chapterCount: number;
  translations: Translation[];
  cover: Asset;
};

export type Snapshot = {
  timelineRevision: number;
  positionMs: number;
  furthestMs: number;
  completedAt: string | null;
  revision: number;
};

export type Preferences = {
  welcomeVersion: number;
  welcomeVersionSeen: number;
  revision: number;
  autoplayNext: boolean;
};

export type ProgressWrite = {
  timelineRevision: number;
  positionMs: number;
  event: "checkpoint" | "seek" | "pause" | "exit" | "background" | "ended";
  baseRevision: number;
  writeId: string;
};

export type Playback = {
  releaseId: string;
  timelineRevision: number;
  durationMs: number;
  purgeGeneration: string;
  original: Track;
  dubs: Track[];
  subtitles: Track[];
  poster?: Asset;
};

export type FaultCode =
  | "invalid_request" | "unauthenticated" | "not_found" | "method_not_allowed"
  | "catalog_changed" | "release_changed" | "timeline_changed" | "revision_conflict" | "write_id_conflict"
  | "invalid_progress_ticket" | "preferences_purged" | "deletion_pending" | "unavailable";

const statuses: Record<FaultCode, number> = {
  invalid_request: 400,
  unauthenticated: 401,
  not_found: 404,
  method_not_allowed: 405,
  catalog_changed: 409,
  release_changed: 409,
  timeline_changed: 409,
  revision_conflict: 409,
  write_id_conflict: 409,
  invalid_progress_ticket: 409,
  preferences_purged: 409,
  deletion_pending: 423,
  unavailable: 503,
};

export class SkyStoryFault extends Error {
  readonly code: FaultCode;
  readonly current?: Snapshot | Preferences;

  constructor(code: FaultCode, current?: Snapshot | Preferences) {
    super(code);
    this.code = code;
    this.current = current;
  }

  get status() { return statuses[this.code]; }
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
}

export function checkDeletionLookup(value: unknown): void {
  if (!Array.isArray(value) || !value.every((row) => row && typeof row === "object" && isUuid(row.id))) {
    throw new SkyStoryFault("unavailable");
  }
  if (value.length) throw new SkyStoryFault("deletion_pending");
}

export function isSlug(value: string) {
  return value.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

export function integer(value: unknown, min: number, max = 2147483647): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
}

export function locale(value: unknown): string {
  if (typeof value === "string" && value.length <= 100) {
    try {
      const canonical = Intl.getCanonicalLocales(value)[0];
      if (canonical && canonical.length <= 100) return canonical;
    } catch { /* Invalid BCP 47 tag. */ }
  }
  return invalid();
}

export function invalid(): never { throw new SkyStoryFault("invalid_request"); }

export function contentKey(value: string) {
  const parts = value.split("/");
  return value.length <= 512 && parts.length >= 5 && parts[0] === "skystory"
    && parts[1] === "stories" && isSlug(parts[2]) && /^[1-9][0-9]*$/.test(parts[3])
    && parts.slice(4).every((part) => /^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*$/i.test(part));
}
