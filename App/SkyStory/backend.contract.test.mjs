import assert from "node:assert/strict";
import test from "node:test";
import { handleSkyStory } from "../../src/features/healthclues/skystory/handler.ts";
import { checkDeletionLookup, contentKey, SkyStoryFault } from "../../src/features/healthclues/skystory/contract.ts";

const storyId = "063325cf-0e96-4b5f-90ab-dc4490a5c69e";
const chapterId = "27e010cd-4aca-41d6-89d2-d5081536285d";
const releaseId = "2ca62069-890a-436d-8e88-6a6645ed98c4";
const writeId = "c5a8b73d-e598-4928-83e7-0de2759c9769";
const cover = { provider: "fixture", storageKey: "skystory/stories/qa-story/1/cover.webp" };
const story = { storyId, slug: "qa-story", releaseId, chapterCount: 1, cover, translations: [
  { locale: "en", title: "English story" }, { locale: "fr", title: "French story" },
] };
const chapter = { chapterId, slug: "chapter", ordinal: 1, durationMs: 12000, timelineRevision: 1,
  translations: [{ locale: "vi", title: "Vietnamese chapter" }] };
const initial = { timelineRevision: 1, positionMs: 0, furthestMs: 0, completedAt: null, revision: 0 };

// This drives the real HTTP handler with injected fixture dependencies. It does not start Next or verify Supabase Auth.
function fixture(identity = "fixture-owner-A") {
  const tokens = new Map();
  let revision = 1;
  const writes = [];
  const backend = {
    enabled: () => true,
    authenticate: async () => {
      if (!identity) throw new SkyStoryFault("unauthenticated");
      return identity;
    },
    catalog: async (_locales, _limit, after) => ({ revision, translations: [], items: after ? [] : [story], hasMore: !after }),
    story: async () => ({ story, chapters: [chapter] }),
    playback: async () => ({
      releaseId, timelineRevision: 1, durationMs: 12000, purgeGeneration: "fixture",
      original: { ...cover, locale: "en", timelineRevision: 1 }, dubs: [],
      subtitles: [{ ...cover, locale: "vi", timelineRevision: 1 }, { ...cover, locale: "vi-VN", timelineRevision: 2 }],
    }),
    progress: async () => initial,
    write: async (...args) => {
      writes.push(args);
      if (args[3] !== "fixture") throw new SkyStoryFault("invalid_progress_ticket");
      throw new SkyStoryFault("revision_conflict", initial);
    },
    sign: async () => ({ url: "https://fixture.invalid/asset", expiresAt: "2099-01-01T00:00:00.000Z" }),
    issue: (claims) => {
      const token = String(tokens.size + 1);
      tokens.set(token, claims);
      return token;
    },
    verify: (token) => tokens.get(token),
  };
  return { backend, writes, bumpRevision: () => revision++ };
}

async function call(backend, method, path, body, bearer = "fixture-session") {
  const request = new Request("http://localhost/" + path, {
    method, headers: { Authorization: "Bearer " + bearer, "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const response = await handleSkyStory(backend, request, path.split("?")[0].split("/"));
  assert.match(response.headers.get("content-type"), /^application\/json/);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("x-skystory-api-version"), "1");
  return { status: response.status, json: await response.json() };
}

async function issueProgressTicket(backend) {
  const { json } = await call(backend, "POST", `v1/chapters/${chapterId}/playback`, { releaseId, locale: "vi" });
  assert.ok(json.progressTicket);
  return json.progressTicket;
}

test("version, method, anonymous and dependency failures are JSON", async () => {
  const { backend } = fixture(null);
  assert.equal((await call(backend, "GET", "v1/catalog")).status, 401);
  assert.equal((await call(backend, "GET", "v2/catalog")).status, 404);
  assert.equal((await call(backend, "POST", "v1/catalog", {})).status, 405);
  const realShape = fixture().backend;
  realShape.catalog = async () => { throw new Error("private fixture detail"); };
  assert.deepEqual(await call(realShape, "GET", "v1/catalog"), { status: 503, json: { error: { code: "unavailable" } } });
});

test("catalog canonicalizes locale, fences cursor by locale and revision, and distinguishes empty", async () => {
  const { backend, bumpRevision } = fixture();
  const page = await call(backend, "GET", "v1/catalog?locale=fr-ca&limit=1");
  assert.equal(page.json.requestedLocale, "fr-CA");
  assert.equal(page.json.items[0].contentLocale, "fr");
  const cursor = page.json.nextCursor;
  assert.equal((await call(backend, "GET", "v1/catalog?locale=en&cursor=" + cursor)).status, 400);
  const empty = await call(backend, "GET", "v1/catalog?locale=fr-CA&cursor=" + cursor);
  assert.deepEqual(empty.json.items, []);
  assert.equal(empty.status, 200);
  bumpRevision();
  assert.equal((await call(backend, "GET", "v1/catalog?locale=fr-CA&cursor=" + cursor)).status, 409);
  assert.equal((await call(backend, "GET", "v1/catalog?locale=en&locale=vi")).status, 400);
  assert.equal((await call(backend, "GET", "v1/catalog?locale=en_US")).status, 400);
});

test("story and chapter independently fall back and absent poster uses cover", async () => {
  const { backend } = fixture();
  const { json } = await call(backend, "GET", "v1/stories/qa-story?locale=de-DE");
  assert.equal(json.story.contentLocale, "en");
  assert.equal(json.chapters[0].contentLocale, "vi");
  assert.deepEqual(json.chapters[0].poster, json.story.cover);
});

test("playback uses original audio when dub is absent while captions resolve on the current timeline", async () => {
  const { backend } = fixture();
  const { json, status } = await call(backend, "POST", `v1/chapters/${chapterId}/playback`, { releaseId, locale: "vi-VN" });
  assert.equal(status, 200);
  assert.equal(json.video.audioLocale, "en");
  assert.equal(json.defaultSubtitleLocale, "vi");
  assert.deepEqual(json.subtitles.map(({ locale, format }) => [locale, format]), [["vi", "vtt"]]);
  assert.equal(JSON.stringify(json).includes("storageKey"), false);
});

test("progress rejects client owner fields and cross-owner tickets before repository write", async () => {
  const { backend, writes } = fixture();
  const path = `v1/chapters/${chapterId}/progress`;
  const progressTicket = await issueProgressTicket(backend);
  const input = { timelineRevision: 1, positionMs: 1200, event: "seek", baseRevision: 0, writeId, progressTicket };
  assert.equal((await call(backend, "PUT", path, { ...input, userId: "fixture-owner-A" })).status, 400);
  assert.equal((await call({ ...backend, authenticate: async () => "fixture-owner-B" }, "PUT", path, input)).status, 409);
  assert.deepEqual(writes, []);
  assert.deepEqual(await call(backend, "PUT", path, input),
    { status: 409, json: { error: { code: "revision_conflict", current: initial } } });
  assert.equal(writes[0][0], "fixture-owner-A");
});

test("media key validation rejects off-namespace and path tricks", () => {
  assert.equal(contentKey(cover.storageKey), true);
  for (const key of ["/etc/passwd", "https://fixture.invalid/a", "skystory/stories/story/1/../a",
    "skystory/stories/story/1/%2e%2e/a", "skystory/stories/story/1/\\secret", "skystory/stories/story/01/a"]) {
    assert.equal(contentKey(key), false);
  }
});

test("progress accepts revisions above int32 through the safe integer limit", async () => {
  const { backend, writes } = fixture();
  const path = `v1/chapters/${chapterId}/progress`;
  const progressTicket = await issueProgressTicket(backend);
  const input = { timelineRevision: 1, positionMs: 1200, event: "seek", writeId, progressTicket };
  for (const baseRevision of [2147483648, Number.MAX_SAFE_INTEGER]) {
    assert.equal((await call(backend, "PUT", path, { ...input, baseRevision })).status, 409);
    assert.equal(writes.at(-1)[2].baseRevision, baseRevision);
  }
  assert.equal((await call(backend, "PUT", path, { ...input, baseRevision: Number.MAX_SAFE_INTEGER + 1 })).status, 400);
  assert.equal(writes.length, 2);
});

test("ticket rejects expired, different session, chapter, timeline and stale purge generation", async () => {
  const { backend, writes } = fixture();
  const progressTicket = await issueProgressTicket(backend);
  const path = `v1/chapters/${chapterId}/progress`;
  const input = { timelineRevision: 1, positionMs: 1200, event: "seek", baseRevision: 0, writeId, progressTicket };
  const expected = { status: 409, json: { error: { code: "invalid_progress_ticket" } } };
  assert.deepEqual(await call(backend, "PUT", path, input, "another-session"), expected);
  assert.deepEqual(await call(backend, "PUT", `v1/chapters/${storyId}/progress`, input), expected);
  assert.deepEqual(await call(backend, "PUT", path, { ...input, timelineRevision: 2 }), expected);
  const expired = [...backend.verify(progressTicket)];
  expired[6] = Math.floor(Date.now() / 1000) - 1;
  assert.deepEqual(await call(backend, "PUT", path, { ...input, progressTicket: backend.issue(expired) }), expected);
  assert.deepEqual(writes, []);
  const stale = [...backend.verify(progressTicket)];
  stale[4] = "stale-generation";
  assert.deepEqual(await call(backend, "PUT", path, { ...input, progressTicket: backend.issue(stale) }), expected);
  assert.equal(writes.length, 1, "DB boundary checks the current generation");
});

test("deletion lookup only accepts a valid empty result", () => {
  assert.doesNotThrow(() => checkDeletionLookup([]));
  assert.throws(() => checkDeletionLookup([{ id: writeId }]), { code: "deletion_pending" });
  for (const invalid of [null, undefined, {}, { length: 0 }, [null], [{}], [{ id: false }], [{ id: "malformed" }]]) {
    assert.throws(() => checkDeletionLookup(invalid), { code: "unavailable" });
  }
});

test("preferences requires auth, takes owner from bearer, and returns CAS and purge errors", async () => {
  const route = "v1/me/preferences";
  const { backend } = fixture();
  const defaults = { welcomeVersion: 1, welcomeVersionSeen: 0, revision: 0, autoplayNext: false };
  const saved = { ...defaults, welcomeVersionSeen: 1, revision: 1 };
  let calls = 0;
  backend.preferences = async (owner, receivedAt, update) => {
    calls++;
    assert.equal(owner, "fixture-owner-A");
    assert.ok(Number.isFinite(Date.parse(receivedAt)));
    if (!update) return defaults;
    assert.equal(update.welcomeVersionSeen, 1);
    if (update.baseRevision === 2) throw new SkyStoryFault("revision_conflict", saved);
    if (update.baseRevision === 3) throw new SkyStoryFault("preferences_purged");
    return saved;
  };
  assert.equal((await call(fixture(null).backend, "GET", route)).status, 401);
  assert.equal((await call(backend, "PATCH", route, { baseRevision: 0, welcomeVersionSeen: 1, userId: storyId })).status, 400);
  assert.equal(calls, 0);
  assert.deepEqual(await call(backend, "GET", route), { status: 200, json: defaults });
  assert.deepEqual(await call(backend, "PATCH", route, { baseRevision: 0, welcomeVersionSeen: 1 }), { status: 200, json: saved });
  assert.deepEqual(await call(backend, "PATCH", route, { baseRevision: 2, welcomeVersionSeen: 1 }),
    { status: 409, json: { error: { code: "revision_conflict", current: saved } } });
  assert.deepEqual(await call(backend, "PATCH", route, { baseRevision: 3, welcomeVersionSeen: 1 }),
    { status: 409, json: { error: { code: "preferences_purged" } } });
});
