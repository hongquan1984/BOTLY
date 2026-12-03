import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('D:/botly/App/SkyStory/work');
const slug = process.argv[2] ?? 'a-dream-inside-a-dream';
const inputNames = process.argv.slice(3);
const files = (inputNames.length > 0 ? inputNames : [
  'dream-0-600.vi.json',
  'dream-600-1200.vi.json',
  'dream-1200-1800.vi.json',
  'dream-1800-2160.vi.json',
]).map((name) => path.join(root, 'translations', name));

const segments = files.flatMap((file) => {
  const value = JSON.parse(fs.readFileSync(file, 'utf8'));
  return value.segments;
});
segments.sort((a, b) => a.start - b.start || a.id - b.id);

const ids = new Set();
for (const segment of segments) {
  if (!segment.vi?.trim()) throw new Error(`Missing vi translation at ${segment.start}`);
  if (ids.has(segment.id)) throw new Error(`Duplicate segment id ${segment.id}`);
  if (!(segment.end > segment.start)) throw new Error(`Invalid timeline at ${segment.id}`);
  ids.add(segment.id);
}

fs.writeFileSync(
  path.join(root, 'translations', `${slug}-vi-segments.json`),
  JSON.stringify({ storySlug: slug, locale: 'vi', segments }, null, 2) + '\n',
  'utf8',
);
console.log(`Merged ${segments.length} translated segments; ${segments.at(0).start}s–${segments.at(-1).end}s`);
