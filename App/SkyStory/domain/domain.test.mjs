import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveAudio, resolveMetadata, resolveSubtitle } from './locale.ts';
import {
  applyProgressWrite, boundSeek, initialProgress, isCurrentPlayback, resolveResume, selectResumeChapter,
} from './progress.ts';

const chapter = { storyId: 'sky-station', chapterId: 'departure', timelineRevision: 1, durationMs: 60_000 };
const newCut = { ...chapter, timelineRevision: 2, durationMs: 70_000 };
const firstTime = '2026-11-28T09:00:00Z';
const secondTime = '2026-11-28T09:01:00Z';
const write = (id, overrides = {}) => ({
  timelineRevision: 1, positionMs: 10_000, event: 'checkpoint', baseRevision: 0,
  writeId: `550e8400-e29b-41d4-a716-44665544000${id}`, ...overrides,
});

test('a resume checkpoint stays under the canonical chapter when locale or track changes', () => {
  const state = initialProgress(chapter);
  const saved = applyProgressWrite(chapter, state, write(1), firstTime);
  assert.equal(saved.kind, 'saved');
  for (const appearance of [{ locale: 'vi', audioTrack: 'dub' }, { locale: 'en', subtitle: 'off' }]) {
    assert.deepEqual(resolveResume({ ...chapter, ...appearance }, [saved.progress]), {
      kind: 'resume', positionMs: 10_000, completed: false,
    });
  }
  assert.equal(resolveResume({ ...chapter, storyId: 'other-story' }, [saved.progress]).kind, 'start');
});

test('immediate retry is idempotent, concurrent/stale revision loses, and a new seek may lower position', () => {
  const first = write(1);
  const saved = applyProgressWrite(chapter, initialProgress(chapter), first, firstTime).progress;
  assert.deepEqual(applyProgressWrite(chapter, saved, first, secondTime), { kind: 'duplicate', progress: saved });
  assert.deepEqual(applyProgressWrite(chapter, saved, write(2), secondTime), { kind: 'revision-conflict', progress: saved });

  const seek = write(3, { positionMs: 2_000, baseRevision: 1, event: 'seek' });
  const moved = applyProgressWrite(chapter, saved, seek, secondTime).progress;
  assert.equal(moved.positionMs, 2_000);
  assert.equal(moved.furthestMs, 10_000);
  assert.deepEqual(applyProgressWrite(chapter, moved, first, secondTime), { kind: 'revision-conflict', progress: moved });
  assert.deepEqual(applyProgressWrite(newCut, initialProgress(newCut), seek, secondTime), { kind: 'timeline-conflict' });
});

test('seek bounds are safe and only a near-end ended event marks completion', () => {
  assert.equal(boundSeek(-5, chapter.durationMs), 0);
  assert.equal(boundSeek(90_000, chapter.durationMs), chapter.durationMs);
  assert.equal(boundSeek(100.6, chapter.durationMs), 101);
  assert.equal(boundSeek(Infinity, chapter.durationMs), undefined);
  assert.equal(boundSeek(0, 0), undefined);
  const state = initialProgress(chapter);
  for (const positionMs of [-1, NaN, Infinity, 1.5, chapter.durationMs + 1]) {
    assert.equal(applyProgressWrite(chapter, state, write(1, { positionMs }), firstTime).kind, 'invalid-write');
  }
  assert.equal(applyProgressWrite(chapter, state, write(1, { event: 'ended' }), firstTime).kind, 'invalid-write');
  const atEnd = applyProgressWrite(chapter, state, write(1, { event: 'seek', positionMs: 60_000 }), firstTime).progress;
  assert.equal(atEnd.completedAt, null);
  const ended = applyProgressWrite(chapter, atEnd, write(2, { event: 'ended', positionMs: 59_500, baseRevision: 1 }), secondTime).progress;
  assert.equal(ended.positionMs, chapter.durationMs);
  assert.equal(ended.completedAt, secondTime);
  assert.deepEqual(resolveResume(newCut, [ended]), { kind: 'replay', positionMs: 0, completed: true });
  const replay = applyProgressWrite(newCut, initialProgress(newCut), write(3, { timelineRevision: 2, positionMs: 2_000 }), secondTime).progress;
  assert.equal(resolveResume(newCut, [ended, replay]).completed, true);
  const paused = applyProgressWrite(chapter, ended, write(4, { event: 'pause', positionMs: 500, baseRevision: 2 }), firstTime).progress;
  assert.equal(paused.completedAt, secondTime);
});

test('late player events fail the active-session check before any save', () => {
  const active = { ...chapter, sessionId: 'new-session' };
  assert.equal(isCurrentPlayback(active, active), true);
  assert.equal(isCurrentPlayback(active, { ...active, sessionId: 'disposed-session' }), false);
  assert.equal(isCurrentPlayback(active, { ...active, chapterId: 'arrival' }), false);
  assert.equal(isCurrentPlayback(active, { ...active, timelineRevision: 2 }), false);
  assert.equal(isCurrentPlayback(null, active), false);
});

test('a new timeline requires confirmation without a valid approved mapping and preserves history', () => {
  const previous = applyProgressWrite(chapter, initialProgress(chapter), write(1), firstTime).progress;
  const reset = { kind: 'confirm-timeline-reset', previousTimelineRevision: 1, positionMs: 0, completed: false };
  assert.deepEqual(resolveResume(newCut, [previous, initialProgress(newCut)]), reset);
  const mapping = {
    storyId: chapter.storyId, chapterId: chapter.chapterId, fromTimelineRevision: 1, toTimelineRevision: 2,
    anchors: [{ fromMs: 0, toMs: 0 }, { fromMs: 20_000, toMs: 30_000 }, { fromMs: 60_000, toMs: 70_000 }],
  };
  assert.deepEqual(resolveResume(newCut, [previous], [mapping]), { kind: 'mapped-resume', positionMs: 15_000, completed: false });
  assert.deepEqual(resolveResume(newCut, [previous], [{ ...mapping, chapterId: 'other' }]), reset);
  assert.deepEqual(resolveResume(newCut, [previous], [{ ...mapping, anchors: [mapping.anchors[2], mapping.anchors[1]] }]), reset);
  const acceptedReset = applyProgressWrite(newCut, initialProgress(newCut), write(2, { timelineRevision: 2, positionMs: 0 }), secondTime).progress;
  assert.equal(resolveResume(newCut, [previous, acceptedReset]).kind, 'start');
  assert.equal(resolveResume(chapter, [previous, acceptedReset]).positionMs, 10_000);
});

test('story resume prefers the most recent available unfinished chapter, then canonical order', () => {
  const first = { ...chapter, ordinal: 1, available: true };
  const second = { ...first, ordinal: 2, chapterId: 'arrival' };
  const chapters = [second, first];
  const firstSaved = applyProgressWrite(first, initialProgress(first), write(1), firstTime).progress;
  const secondSaved = applyProgressWrite(second, initialProgress(second), write(2), secondTime).progress;
  assert.equal(selectResumeChapter(first.storyId, chapters, [firstSaved, secondSaved]), second);
  assert.equal(selectResumeChapter(first.storyId, [{ ...second, available: false }, first], [firstSaved, secondSaved]), first);
  assert.equal(selectResumeChapter(first.storyId, chapters, []), first);
  const firstDone = { ...firstSaved, completedAt: firstTime };
  assert.equal(selectResumeChapter(first.storyId, chapters, [firstDone]), second);
  assert.equal(selectResumeChapter(first.storyId, chapters, [firstDone, { ...secondSaved, completedAt: secondTime }]), first);
});

test('locale, dub and subtitles resolve independently and reject incompatible timeline tracks', () => {
  const vi = { locale: 'vi', timelineRevision: 1 };
  const en = { locale: 'en', timelineRevision: 1 };
  const regional = { locale: 'vi-VN', timelineRevision: 2 };
  assert.equal(resolveMetadata('vi-vn', [vi, regional, en]), regional);
  assert.equal(resolveMetadata('vi-VN', [vi, en]), vi);
  assert.equal(resolveMetadata('de-DE', [vi, en]), en);
  assert.equal(resolveMetadata('de-DE', [vi]), vi);
  assert.deepEqual(resolveAudio('vi-VN', 1, en, [vi]), { kind: 'dub', value: vi });
  assert.deepEqual(resolveAudio('vi-VN', 1, en, [regional, en]), { kind: 'original', value: en });
  assert.equal(resolveSubtitle('vi-VN', 1, [regional, vi, en]), vi);
  assert.equal(resolveSubtitle('vi-VN', 1, [regional, en]), en);
  assert.equal(resolveSubtitle('vi-VN', 1, [regional]), undefined);
  assert.equal(resolveSubtitle('vi-VN', 1, [vi], 'off'), undefined);
  assert.equal(resolveSubtitle('vi-VN', 1, [vi, en], { locale: 'en' }), en);
});
