import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const base = new URL(process.env.SKYSTORY_TEST_API ?? "http://127.0.0.1:3367");
assert.equal(base.origin, base.href.slice(0, -1), "Use an API origin without path, query or credentials.");
assert.equal(base.hostname, "127.0.0.1", "Point the harness at a verified isolated local API.");

async function call(path, status, { bearer, method = "GET", body } = {}) {
  const response = await fetch(new URL("/api/healthclues/skystory/" + path, base), {
    method, redirect: "error", signal: AbortSignal.timeout(20000),
    headers: { ...(bearer ? { Authorization: "Bearer " + bearer } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  assert.equal(response.status, status, `${method} ${path.split("?")[0]}`);
  assert.match(response.headers.get("content-type"), /^application\/json/);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("x-skystory-api-version"), "1");
  return response.json();
}

async function main() {
  assert.equal((await call("v1/catalog?locale=vi", 401)).error.code, "unauthenticated");
  assert.equal((await call("v2/catalog", 404)).error.code, "not_found");
  if (process.argv.includes("--anonymous-only")) {
    console.info("PASS actual Next route: anonymous 401 JSON, unknown API version 404 JSON");
    return;
  }

  const { SKYSTORY_TEST_BEARER_A: a, SKYSTORY_TEST_BEARER_B: b, SKYSTORY_TEST_STORY_SLUG: slug } = process.env;
  assert.ok(a && b && a !== b && slug, "Provide two current isolated Supabase sessions and a published staging story.");
  assert.equal(process.env.SKYSTORY_TEST_DATASET, "isolated-staging", "Use a verified isolated database with disposable QA accounts.");
  const first = await call("v1/catalog?locale=vi-VN", 200, { bearer: a });
  const second = await call("v1/catalog?locale=en", 200, { bearer: b });
  assert.equal(first.requestedLocale, "vi-VN");
  assert.equal(second.requestedLocale, "en");
  const detail = await call("v1/stories/" + encodeURIComponent(slug) + "?locale=vi-VN", 200, { bearer: a });
  const { chapterId, timelineRevision, durationMs } = detail.chapters[0];
  const chapter = "v1/chapters/" + encodeURIComponent(chapterId);
  const playback = await call(chapter + "/playback", 200, {
    method: "POST", bearer: a, body: { locale: "vi-VN", releaseId: detail.story.releaseId },
  });
  const media = new URL(playback.video.url);
  assert.equal(media.protocol, "https:");
  const range = await fetch(media, { headers: { Range: "bytes=0-1" }, redirect: "error", signal: AbortSignal.timeout(15000) });
  await range.body?.cancel();
  assert.equal(range.status, 206);
  assert.match(range.headers.get("content-range"), /^bytes 0-1\//);

  const progress = chapter + "/progress";
  const initialA = await call(progress, 200, { bearer: a });
  const initialB = await call(progress, 200, { bearer: b });
  assert.equal(initialA.revision, 0, "Account A must start with no progress for this chapter.");
  assert.equal(initialB.revision, 0, "Account B must start with no progress for this chapter.");
  const input = { timelineRevision, positionMs: Math.floor(durationMs / 2), event: "checkpoint", baseRevision: 0, writeId: randomUUID(), progressTicket: playback.progressTicket };
  assert.equal((await call(progress, 409, { bearer: b, method: "PUT", body: input })).error.code, "invalid_progress_ticket");
  assert.equal((await call(progress, 400, { bearer: a, method: "PUT", body: { ...input, userId: randomUUID() } })).error.code, "invalid_request");
  await call(progress, 401, { method: "PUT", body: input });
  const attempts = await Promise.all([call(progress, 200, { bearer: a, method: "PUT", body: input }), call(progress, 200, { bearer: a, method: "PUT", body: input })]);
  assert.deepEqual(attempts[0], attempts[1]);
  assert.equal(attempts[0].revision, 1);
  const conflict = await call(progress, 409, { bearer: a, method: "PUT", body: { ...input, writeId: randomUUID() } });
  assert.equal(conflict.error.code, "revision_conflict");
  assert.deepEqual(conflict.error.current, attempts[0]);
  assert.deepEqual(await call(progress, 200, { bearer: a }), attempts[0]);
  assert.deepEqual(await call(progress, 200, { bearer: b }), initialB);
  await call(progress, 401);
  console.info("PASS isolated runtime: locale reads, signed media 206, two-session scope, concurrent retry, conflict and readback");
}

// Keep network errors, signed URL and bearer credentials out of evidence.
main().catch((error) => {
  const message = error?.name === "AssertionError" && !error?.generatedMessage ? error.message : error?.name ?? "Error";
  console.error("SkyStory runtime check did not pass", message);
  process.exitCode = 1;
});
