import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isApiError, requireUser, serviceRest } from "@/features/healthclues/server";
import { checkDeletionLookup, contentKey, integer, isSlug, SkyStoryFault, type Asset, type Chapter, type Snapshot, type Story, type Translation } from "./contract.ts";
import type { SkyStoryBackend } from "./handler.ts";
import type { Preferences } from "./contract.ts";

type CatalogRow = { id: string; revision: number };
type StoryRow = { id: string; release_id: string; slug: string; ordinal: number; release_number: number };
type ChapterRow = { id: string; story_release_id: string; chapter_id: string; slug: string; ordinal: number; timeline_revision: number; duration_ms: number };
type TranslationRow = {
  release_id?: string; chapter_release_id?: string; locale: string; title: string;
  summary?: string | null; intro?: string | null; narrator_credit?: string | null; cover_alt?: string | null; poster_alt?: string | null;
};
type MediaRow = {
  id: string; story_release_id: string; chapter_release_id: string | null;
  kind: string; locale: string | null; mime_type: string; storage_provider: string; storage_key: string;
};
type Filters = Record<string, string>;

function unavailable(): never { throw new SkyStoryFault("unavailable"); }
function missing(): never { throw new SkyStoryFault("not_found"); }

function rows<T>(relation: string, filters: Filters) {
  return serviceRest<T[]>(`healthclues_skystory_${relation}?${new URLSearchParams(filters)}`);
}

async function all<T>(relation: string, filters: Filters) {
  const result: T[] = [];
  const limit = 250;
  while (true) {
    const page = await rows<T>(relation, { ...filters, limit: String(limit), offset: String(result.length) });
    result.push(...page);
    if (page.length < limit) return result;
  }
}

function inList(values: string[]) { return `in.(${values.join(",")})`; }

function translation(row: TranslationRow): Translation {
  return {
    locale: Intl.getCanonicalLocales(row.locale)[0],
    title: row.title,
    summary: row.summary ?? row.intro ?? undefined,
    narratorCredit: row.narrator_credit ?? undefined,
    alt: row.cover_alt ?? row.poster_alt ?? undefined,
  };
}

function asset(row: MediaRow, story: StoryRow): Asset {
  if (!isSlug(story.slug) || !integer(story.release_number, 1)
    || !row.storage_key.startsWith(`skystory/stories/${story.slug}/${story.release_number}/`)) return unavailable();
  return { provider: row.storage_provider, storageKey: row.storage_key };
}

async function catalogRow() {
  const slug = process.env.SKYSTORY_CATALOG_SLUG || "skystory";
  if (!isSlug(slug)) unavailable();
  const [row] = await rows<CatalogRow>("active_catalogs", { select: "id,revision", slug: `eq.${slug}`, limit: "1" });
  if (row && !integer(row.revision, 1, Number.MAX_SAFE_INTEGER)) unavailable();
  return row;
}

async function storyData(releases: string[], locales?: string[]) {
  const ids = inList(releases);
  return Promise.all([
    all<TranslationRow>("active_story_locales", {
      select: "release_id,locale,title,summary,narrator_credit,cover_alt",
      release_id: ids, order: "release_id,locale", ...(locales ? { locale: inList(locales.map((value) => value.toLowerCase())) } : {}),
    }),
    all<MediaRow>("active_media", {
      select: "id,story_release_id,storage_provider,storage_key", story_release_id: ids, kind: "eq.cover", order: "id",
    }),
    all<ChapterRow>("active_chapters", {
      select: "id,story_release_id,chapter_id,slug,ordinal,timeline_revision,duration_ms",
      story_release_id: ids, order: "story_release_id,ordinal",
    }),
  ]);
}

function toStory(row: StoryRow, [translations, media, chapters]: Awaited<ReturnType<typeof storyData>>): Story {
  const cover = media.find((item) => item.story_release_id === row.release_id);
  const chapterCount = chapters.filter((item) => item.story_release_id === row.release_id).length;
  if (!cover || !chapterCount) throw new SkyStoryFault("release_changed");
  return {
    storyId: row.id, slug: row.slug, releaseId: row.release_id, cover: asset(cover, row),
    chapterCount,
    translations: translations.filter((item) => item.release_id === row.release_id).map(translation),
  };
}

const storyColumns = "id,slug,ordinal,release_id,release_number";

async function getCatalog(locales: string[], limit: number, after?: string) {
  const catalog = await catalogRow();
  if (!catalog) return { revision: 0, items: [], translations: [], hasMore: false };
  const scope = { catalog_id: `eq.${catalog.id}` };
  const previous = after ? (await rows<StoryRow>("published_stories", {
    ...scope, select: storyColumns, id: `eq.${after}`, limit: "1",
  }))[0] : undefined;
  if (after && !previous) throw new SkyStoryFault("catalog_changed");
  const [translations, page] = await Promise.all([
    all<TranslationRow>("active_catalog_locales", { ...scope, select: "locale,title,intro", order: "locale" }),
    rows<StoryRow>("published_stories", {
      ...scope, select: storyColumns, limit: String(limit + 1), order: "ordinal", ...(previous ? { ordinal: `gt.${previous.ordinal}` } : {}),
    }),
  ]);
  const selected = page.slice(0, limit);
  const data = selected.length ? await storyData(selected.map((row) => row.release_id), locales) : undefined;
  const current = await catalogRow();
  if (catalog.revision !== current?.revision || catalog.id !== current.id) throw new SkyStoryFault("catalog_changed");
  return {
    revision: catalog.revision, translations: translations.map(translation),
    items: data ? selected.map((row) => toStory(row, data)) : [], hasMore: page.length > limit,
  };
}

async function getStory(slug: string) {
  const catalog = await catalogRow();
  if (!catalog) return missing();
  const filters = { select: storyColumns, slug: `eq.${slug}`, catalog_id: `eq.${catalog.id}`, limit: "1" };
  const [row] = await rows<StoryRow>("published_stories", filters);
  if (!row) return missing();
  const data = await storyData([row.release_id]);
  if (!data[2].length) throw new SkyStoryFault("release_changed");
  const release = { story_release_id: `eq.${row.release_id}` };
  const [translations, posters] = await Promise.all([
    all<TranslationRow>("active_chapter_locales", {
      select: "chapter_release_id,locale,title,summary,poster_alt",
      chapter_release_id: inList(data[2].map((item) => item.id)), order: "chapter_release_id,locale",
    }),
    all<MediaRow>("active_media", {
      ...release, select: "id,chapter_release_id,storage_provider,storage_key", kind: "eq.poster", order: "id",
    }),
  ]);
  const [current] = await rows<StoryRow>("published_stories", filters);
  if (current?.release_id !== row.release_id) throw new SkyStoryFault("release_changed");
  const chapters: Chapter[] = data[2].map((item) => {
    const poster = posters.find((entry) => entry.chapter_release_id === item.id);
    return {
      chapterId: item.chapter_id, slug: item.slug, ordinal: item.ordinal,
      durationMs: item.duration_ms, timelineRevision: item.timeline_revision,
      translations: translations.filter((entry) => entry.chapter_release_id === item.id).map(translation),
      poster: poster ? asset(poster, row) : undefined,
    };
  });
  return { story: toStory(row, data), chapters };
}

type RpcResult<T> =
  | { code: "ok"; data: T }
  | { code: "invalid_request" | "not_found" | "release_changed" | "timeline_changed" | "revision_conflict" | "write_id_conflict" | "invalid_progress_ticket" | "preferences_purged" | "deletion_pending"; current?: unknown };

function snapshot(raw: unknown): Snapshot {
  const value = raw as Snapshot;
  if (!value || !integer(value.timelineRevision, 1) || !integer(value.positionMs, 0)
    || !integer(value.furthestMs, value.positionMs) || !integer(value.revision, 0, Number.MAX_SAFE_INTEGER)
    || !(value.completedAt === null || typeof value.completedAt === "string")) return unavailable();
  const { timelineRevision, positionMs, furthestMs, completedAt, revision } = value;
  return { timelineRevision, positionMs, furthestMs, completedAt, revision };
}

function preferencesSnapshot(raw: unknown): Preferences {
  const value = raw as Preferences;
  if (!value || !integer(value.welcomeVersion, 1) || !integer(value.welcomeVersionSeen, 0)
    || !integer(value.revision, 0, Number.MAX_SAFE_INTEGER) || typeof value.autoplayNext !== "boolean") return unavailable();
  const { welcomeVersion, welcomeVersionSeen, revision, autoplayNext } = value;
  return { welcomeVersion, welcomeVersionSeen, revision, autoplayNext };
}

async function dbAction<T>(action: string, args: Record<string, unknown>): Promise<T> {
  const result = await serviceRest<RpcResult<T>>(`rpc/healthclues_skystory_${action}_v1`, {
    method: "POST", body: JSON.stringify(args),
  });
  switch (result?.code) {
    case "ok": return result.data;
    case "invalid_request": case "not_found": case "release_changed": case "timeline_changed":
    case "revision_conflict": case "write_id_conflict": case "invalid_progress_ticket": case "preferences_purged": case "deletion_pending":
      throw new SkyStoryFault(result.code, result.current === undefined ? undefined
        : action === "preferences" ? preferencesSnapshot(result.current) : snapshot(result.current));
    default: return unavailable();
  }
}

async function getPlayback(owner: string, chapterId: string, releaseId: string) {
  const [chapter] = await rows<ChapterRow>("active_chapters", {
    select: "id,story_release_id,timeline_revision,duration_ms", chapter_id: `eq.${chapterId}`, limit: "1",
  });
  if (!chapter) return missing();
  const catalog = await catalogRow();
  if (!catalog) return missing();
  const [story] = await rows<StoryRow>("published_stories", {
    select: storyColumns, catalog_id: `eq.${catalog.id}`, release_id: `eq.${chapter.story_release_id}`, limit: "1",
  });
  if (!story) return missing();
  if (chapter.story_release_id !== releaseId.toLowerCase()) throw new SkyStoryFault("release_changed");
  const media = await all<MediaRow>("active_media", {
    select: "id,chapter_release_id,kind,locale,mime_type,storage_provider,storage_key",
    chapter_release_id: `eq.${chapter.id}`, kind: "in.(poster,default_video,dubbed_video,subtitle)", order: "id",
  });
  const original = media.find((row) => row.kind === "default_video");
  if (!original) throw new SkyStoryFault("release_changed");
  const poster = media.find((row) => row.kind === "poster");
  const track = (row: MediaRow) => ({
    ...asset(row, story), locale: Intl.getCanonicalLocales(row.locale ?? "")[0], timelineRevision: chapter.timeline_revision,
  });
  const { purgeGeneration } = await dbAction<{ purgeGeneration: string }>("playback_admission", {
    p_user_id: owner, p_chapter_id: chapterId, p_release_id: releaseId, p_timeline_revision: chapter.timeline_revision,
  });
  if (typeof purgeGeneration !== "string" || purgeGeneration.length === 0 || purgeGeneration.length > 128) unavailable();
  return {
    releaseId: chapter.story_release_id, timelineRevision: chapter.timeline_revision, durationMs: chapter.duration_ms,
    purgeGeneration, original: track(original), dubs: media.filter((row) => row.kind === "dubbed_video").map(track),
    subtitles: media.filter((row) => row.kind === "subtitle" && row.mime_type === "text/vtt").map(track),
    poster: poster ? asset(poster, story) : undefined,
  };
}

function key(name: string) {
  const value = process.env[name];
  return value && Buffer.byteLength(value) >= 32 ? value : unavailable();
}

function mac(secret: string, text: string) { return createHmac("sha256", secret).update(text).digest("base64url"); }

function issue(claims: readonly unknown[]) {
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${payload}.${mac(key("SKYSTORY_TOKEN_SECRET"), payload)}`;
}

function verify(value: string): unknown {
  const [payload, signature, extra] = value.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const received = Buffer.from(signature);
  const expected = Buffer.from(mac(key("SKYSTORY_TOKEN_SECRET"), payload));
  if (received.length !== expected.length || !timingSafeEqual(expected, received)) return null;
  try { return JSON.parse(Buffer.from(payload, "base64url").toString()); } catch { return null; }
}

async function sign(reference: Asset) {
  const origin = new URL(process.env.SKYSTORY_MEDIA_ORIGIN ?? "");
  const provider = process.env.SKYSTORY_MEDIA_PROVIDER || "vps";
  if (origin.protocol !== "https:" || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash
    || reference.provider !== provider || !contentKey(reference.storageKey)) return unavailable();
  const expires = Math.floor(Date.now() / 1000) + 1800;
  const url = new URL(reference.storageKey.split("/").map(encodeURIComponent).join("/"), origin);
  url.searchParams.set("exp", String(expires));
  url.searchParams.set("sig", mac(key("SKYSTORY_MEDIA_SECRET"), `skystory-media-v1\n${reference.storageKey}\n${expires}`));
  return { url: url.toString(), expiresAt: new Date(expires * 1000).toISOString() };
}

export const skyStoryBackend: SkyStoryBackend = {
  enabled: () => process.env.SKYSTORY_ENABLED === "1",
  async authenticate(request) {
    if (!/^Bearer\s+\S+$/i.test(request.headers.get("authorization") ?? "")) throw new SkyStoryFault("unauthenticated");
    const identity = await requireUser(request, { allowDeletionPending: true });
    if (isApiError(identity)) throw new SkyStoryFault(identity.response.status === 401 ? "unauthenticated" : "unavailable");
    const requests = await serviceRest<unknown>(`healthclues_account_deletion_requests?${new URLSearchParams({
      user_id: `eq.${identity.id}`, status: "eq.requested", select: "id", limit: "1",
    })}`);
    checkDeletionLookup(requests);
    return identity.id;
  },
  catalog: getCatalog, story: getStory, playback: getPlayback, sign, issue, verify,
  preferences: async (owner, receivedAt, update) => preferencesSnapshot(await dbAction("preferences", {
    p_user_id: owner, p_received_at: receivedAt, p_base_revision: update?.baseRevision ?? null,
    p_welcome_version_seen: update?.welcomeVersionSeen ?? null,
  })),
  progress: async (owner, chapterId) => snapshot(await dbAction("read_progress", { p_user_id: owner, p_chapter_id: chapterId })),
  write: async (owner, chapterId, input, generation) => snapshot(await dbAction("write_progress", {
    p_user_id: owner, p_chapter_id: chapterId, p_timeline_revision: input.timelineRevision,
    p_position_ms: input.positionMs, p_event: input.event, p_base_revision: input.baseRevision,
    p_write_id: input.writeId, p_purge_generation: generation,
  })),
};
