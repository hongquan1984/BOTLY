import { createHash } from "node:crypto";
import {
  SkyStoryFault, integer, invalid, isSlug, isUuid, locale,
  type Asset, type Chapter, type Playback, type Preferences, type ProgressWrite, type Snapshot, type Story, type Translation,
} from "./contract.ts";

type Catalog = { revision: number; translations: Translation[]; items: Story[]; hasMore: boolean };
type Signed = { url: string; expiresAt: string };

export type SkyStoryBackend = {
  enabled: () => boolean;
  authenticate: (request: Request) => Promise<string>;
  catalog: (locales: string[], limit: number, after?: string) => Promise<Catalog>;
  story: (slug: string) => Promise<{ story: Story; chapters: Chapter[] }>;
  playback: (owner: string, chapterId: string, releaseId: string) => Promise<Playback>;
  progress: (owner: string, chapterId: string) => Promise<Snapshot>;
  preferences: (owner: string, receivedAt: string, update?: { baseRevision: number; welcomeVersionSeen: number }) => Promise<Preferences>;
  write: (owner: string, chapterId: string, write: ProgressWrite, purgeGeneration: string) => Promise<Snapshot>;
  sign: (asset: Asset) => Promise<Signed>;
  issue: (claims: readonly unknown[]) => string;
  verify: (token: string) => unknown;
};

const headers = { "Cache-Control": "private, no-store", "X-SkyStory-API-Version": "1", "Vary": "Authorization" };
const events = ["checkpoint", "seek", "pause", "exit", "background", "ended"] as const;
const chars = /^[A-Za-z0-9._-]+$/;
const ticketTtlSeconds = 1800;

function sessionBinding(request: Request) {
  const bearer = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!bearer) throw new SkyStoryFault("unauthenticated");
  return createHash("sha256").update(bearer).digest("base64url");
}

function nowSeconds() { return Math.floor(Date.now() / 1000); }

function json(data: unknown, status = 200, allow?: string) {
  return Response.json(data, { status, headers: allow ? { ...headers, Allow: allow } : headers });
}

function token(value: unknown): string {
  return typeof value === "string" && value.length <= 2048 && chars.test(value) ? value : invalid();
}

function query(request: Request, keys: readonly string[]) {
  const params = new URL(request.url).searchParams;
  for (const key of params.keys()) {
    if (!keys.includes(key) || params.getAll(key).length !== 1) invalid();
  }
  return params;
}

async function body(request: Request, keys: readonly string[]): Promise<Record<string, unknown>> {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") invalid();
  const reader = request.body?.getReader();
  if (!reader) return invalid();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let length = 0;
  let text = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      length += chunk.value.byteLength;
      if (length > 4096) invalid();
      text += decoder.decode(chunk.value, { stream: true });
    }
    text += decoder.decode();
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || Object.keys(parsed).some((key) => !keys.includes(key))) invalid();
    return parsed as Record<string, unknown>;
  } catch {
    void reader.cancel().catch(() => {});
    return invalid();
  } finally {
    reader.releaseLock();
  }
}

function fallbackLocales(requested: string) {
  return [...new Set([requested, requested.split("-")[0], "en", "vi"])];
}

function resolve<T extends { locale: string }>(locales: readonly string[], values: readonly T[]) {
  for (const tag of locales) {
    const candidate = values.find((value) => value.locale === tag);
    if (candidate) return candidate;
  }
  return undefined;
}

async function storyDto(backend: SkyStoryBackend, story: Story, translation: Translation) {
  return {
    storyId: story.storyId, slug: story.slug, releaseId: story.releaseId, chapterCount: story.chapterCount,
    title: translation.title, summary: translation.summary ?? null, narratorCredit: translation.narratorCredit ?? null,
    contentLocale: translation.locale, cover: { ...await backend.sign(story.cover), alt: translation.alt },
  };
}

async function catalog(backend: SkyStoryBackend, request: Request) {
  const params = query(request, ["locale", "limit", "cursor"]);
  const requestedLocale = locale(params.get("locale") ?? "vi");
  const limitRaw = params.get("limit") ?? "20";
  const limit = /^\d{1,2}$/.test(limitRaw) ? Number(limitRaw) : invalid();
  if (!integer(limit, 1, 50)) invalid();
  const cursorRaw = params.get("cursor");
  let after: string | undefined;
  let revision: number | undefined;
  if (cursorRaw !== null) {
    const claims = backend.verify(token(cursorRaw));
    if (!Array.isArray(claims) || claims.length !== 4 || claims[0] !== "catalog"
      || claims[1] !== requestedLocale || !integer(claims[2], 0, Number.MAX_SAFE_INTEGER) || !isUuid(claims[3])) return invalid();
    [, , revision, after] = claims;
  }
  const page = await backend.catalog(fallbackLocales(requestedLocale), limit, after);
  if (revision !== undefined && page.revision !== revision) throw new SkyStoryFault("catalog_changed");
  const locales = fallbackLocales(requestedLocale);
  const translation = resolve(locales, page.translations);
  const items = await Promise.all(page.items.flatMap((story) => {
    const localized = resolve(locales, story.translations);
    return localized ? [storyDto(backend, story, localized)] : [];
  }));
  const last = page.items.at(-1);
  return json({
    requestedLocale,
    catalog: { revision: page.revision, availableLocales: page.translations.map((row) => row.locale),
      contentLocale: translation?.locale ?? null, title: translation?.title, intro: translation?.summary },
    items,
    nextCursor: page.hasMore && last ? backend.issue(["catalog", requestedLocale, page.revision, last.storyId]) : null,
  });
}

async function storyDetail(backend: SkyStoryBackend, request: Request, slug: string) {
  const requestedLocale = locale(query(request, ["locale"]).get("locale") ?? "vi");
  const record = await backend.story(slug);
  const locales = fallbackLocales(requestedLocale);
  const translation = resolve(locales, record.story.translations);
  if (!translation) throw new SkyStoryFault("not_found");
  const story = await storyDto(backend, record.story, translation);
  const chapters = await Promise.all(record.chapters.flatMap((chapter) => {
    const localized = resolve(locales, chapter.translations);
    if (!localized) return [];
    return [(async () => ({
      chapterId: chapter.chapterId, slug: chapter.slug, ordinal: chapter.ordinal,
      durationMs: chapter.durationMs, timelineRevision: chapter.timelineRevision,
      title: localized.title, summary: localized.summary ?? null, contentLocale: localized.locale,
      poster: chapter.poster ? { ...await backend.sign(chapter.poster), alt: localized.alt } : story.cover,
    }))()];
  }));
  return json({ requestedLocale, story, chapters });
}

async function playback(backend: SkyStoryBackend, request: Request, owner: string, chapterId: string) {
  const session = sessionBinding(request);
  const input = await body(request, ["releaseId", "locale", "preferredAudioLocale"]);
  if (!isUuid(input.releaseId)) return invalid();
  const requestedLocale = locale(input.locale);
  const preferred = input.preferredAudioLocale === undefined ? requestedLocale : locale(input.preferredAudioLocale);
  const chapter = await backend.playback(owner, chapterId, input.releaseId);
  if (chapter.releaseId !== input.releaseId.toLowerCase()) throw new SkyStoryFault("release_changed");
  const { durationMs, timelineRevision } = chapter;
  const dubs = chapter.dubs.filter((track) => track.timelineRevision === timelineRevision && track.locale !== chapter.original.locale);
  const selected = preferred === chapter.original.locale ? chapter.original
    : resolve([preferred, preferred.split("-")[0]], dubs) ?? chapter.original;
  const tracks = chapter.subtitles.filter((track) => track.timelineRevision === timelineRevision);
  const defaultTrack = resolve(fallbackLocales(requestedLocale), tracks);
  const [video, subtitles, poster] = await Promise.all([
    backend.sign(selected),
    Promise.all(tracks.map(async (track) => ({ locale: track.locale, format: "vtt", ...await backend.sign(track) }))),
    chapter.poster ? backend.sign(chapter.poster) : undefined,
  ]);
  return json({
    chapterId, timelineRevision, durationMs, video: { ...video, audioLocale: selected.locale },
    audioTracks: [chapter.original, ...dubs].map(({ locale }) => ({ locale })),
    subtitles, defaultSubtitleLocale: defaultTrack?.locale ?? null, poster,
    progressTicket: backend.issue(["progress", owner, chapterId, timelineRevision, chapter.purgeGeneration, session, nowSeconds() + ticketTtlSeconds]),
  });
}

async function write(backend: SkyStoryBackend, request: Request, owner: string, chapterId: string) {
  const input = await body(request, ["timelineRevision", "positionMs", "event", "baseRevision", "writeId", "progressTicket"]);
  const { timelineRevision, positionMs, baseRevision, writeId } = input;
  const event = events.find((candidate) => candidate === input.event);
  if (!integer(timelineRevision, 1) || !integer(positionMs, 0) || !integer(baseRevision, 0, Number.MAX_SAFE_INTEGER) || !isUuid(writeId) || !event) return invalid();
  const claims = backend.verify(token(input.progressTicket));
  const now = nowSeconds();
  if (!Array.isArray(claims) || claims.length !== 7 || claims[0] !== "progress" || claims[1] !== owner
    || claims[2] !== chapterId || claims[3] !== timelineRevision || typeof claims[4] !== "string"
    || claims[4].length < 1 || claims[4].length > 128 || claims[5] !== sessionBinding(request)
    || !integer(claims[6], now + 1, now + ticketTtlSeconds)) {
    throw new SkyStoryFault("invalid_progress_ticket");
  }
  return json(await backend.write(owner, chapterId, { timelineRevision, positionMs, baseRevision, writeId, event }, claims[4]));
}

export async function handleSkyStory(backend: SkyStoryBackend, request: Request, segments: string[]) {
  const receivedAt = new Date().toISOString();
  try {
    const [version, collection, id, action] = segments;
    if (!backend.enabled() || version !== "v1" || segments.length > 4) throw new SkyStoryFault("not_found");
    const catalogRoute = collection === "catalog" && segments.length === 2;
    const storyRoute = collection === "stories" && id && segments.length === 3;
    const playbackRoute = collection === "chapters" && id && action === "playback";
    const progressRoute = collection === "chapters" && id && action === "progress";
    const preferencesRoute = collection === "me" && id === "preferences" && segments.length === 3;
    if (!catalogRoute && !storyRoute && !playbackRoute && !progressRoute && !preferencesRoute) throw new SkyStoryFault("not_found");
    const allowed = playbackRoute ? ["POST"] : progressRoute ? ["GET", "PUT"] : preferencesRoute ? ["GET", "PATCH"] : ["GET"];
    if (!allowed.includes(request.method)) return json({ error: { code: "method_not_allowed" } }, 405, allowed.join(", "));
    const owner = await backend.authenticate(request);
    if (preferencesRoute) {
      query(request, []);
      if (request.method === "GET") return json(await backend.preferences(owner, receivedAt));
      const { baseRevision, welcomeVersionSeen } = await body(request, ["baseRevision", "welcomeVersionSeen"]);
      if (!integer(baseRevision, 0, Number.MAX_SAFE_INTEGER) || !integer(welcomeVersionSeen, 1)) return invalid();
      return json(await backend.preferences(owner, receivedAt, { baseRevision, welcomeVersionSeen }));
    }
    if (catalogRoute) return await catalog(backend, request);
    if (storyRoute) return isSlug(id) ? await storyDetail(backend, request, id) : invalid();
    if (!isUuid(id)) return invalid();
    query(request, []);
    const chapterId = id.toLowerCase();
    if (playbackRoute) return await playback(backend, request, owner, chapterId);
    if (request.method === "PUT") return await write(backend, request, owner, chapterId);
    return json(await backend.progress(owner, chapterId));
  } catch (error) {
    const fault = error instanceof SkyStoryFault ? error : new SkyStoryFault("unavailable");
    return json({ error: { code: fault.code, ...(fault.current ? { current: fault.current } : {}) } }, fault.status);
  }
}
