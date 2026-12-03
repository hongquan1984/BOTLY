import test from 'node:test';
import assert from 'node:assert/strict';
import {createRepository, mediaUrl, parseCaptions, positionFor} from './repository.ts';
import {skyStrings} from './strings.ts';

test('catalog preserves API locale and passes opaque cursors', async () => {
  const server = {items: [{contentLocale: 'en'}], nextCursor:'next'};
  const api = createRepository(async (path) => {
    assert.equal(path, '/api/healthclues/skystory/v1/catalog?locale=vi-VN&cursor=a%2Fb');
    return server;
  }, 'vi-VN');
  assert.equal(await api.catalog('a/b'), server);
  assert.equal(skyStrings('vi-VN').back,'Quay lại');
  assert.equal(skyStrings('en').back,'Back');
});
test('caption timestamps support VTT and SRT independently of playback audio', () => {
  for (const text of ['WEBVTT\n\n00:01.000 --> 00:02.500\nOne', '1\r\n00:00:01,000 --> 00:00:02,500\r\nOne']) {
    assert.deepEqual(parseCaptions(text), [{start:1000,end:2500,text:'One'}]);
  }
});
test('resume is scoped to active incomplete timeline, media requires HTTPS', () => {
  const plan = {timelineRevision:2,durationMs:1000};
  assert.equal(positionFor({timelineRevision:2,positionMs:1500},plan),1000);
  assert.equal(positionFor({timelineRevision:1,positionMs:600},plan),0);
  assert.equal(positionFor({timelineRevision:2,positionMs:600,completedAt:'2026-11-28'},plan),0);
  assert.equal(mediaUrl({url:'http://example.invalid/media'}),undefined);
});
test('UI locale dictionaries resolve exact/base/fallback locales', () => {
  assert.equal(skyStrings('vi-VN').back, 'Quay lại');
  assert.equal(skyStrings('en-US').back, 'Back');
  assert.equal(skyStrings('fr-CA').back, 'Back');
  assert.equal(skyStrings('').back, 'Back');
});
