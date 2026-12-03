import fs from 'node:fs/promises';
import path from 'node:path';

const inputPath = process.argv[2];
const outputDir = process.argv[3];
const voice = process.argv[4] || 'Thiện Minh';
const speed = Number(process.argv[5] || 0.82);
if (!inputPath || !outputDir) throw new Error('usage: node generate_narration_preview_v2.mjs <segments.json> <output-dir>');

const source = JSON.parse(await fs.readFile(inputPath, 'utf8'));
const all = source.segments.filter((item) => Number(item.start) < 180);
const ranges = [[0, 4], [4, 9], [9, 13], [13, 17], [17, all.length]];
const blocks = ranges.map(([from, to]) => all.slice(from, to)).filter((block) => block.length);

await fs.rm(outputDir, { recursive: true, force: true });
await fs.mkdir(outputDir, { recursive: true });
const manifest = [];
for (let index = 0; index < blocks.length; index += 1) {
  const block = blocks[index];
  const text = block.map((item) => String(item.vi).trim()).join(' ');
  const response = await fetch('http://127.0.0.1:8010/v1/audio/speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: text,
      language: 'vi-VN',
      voice,
      speed,
      format: 'wav',
    }),
  });
  if (!response.ok) throw new Error(`TTS block ${index + 1} failed: ${response.status} ${await response.text()}`);
  const file = `${String(index + 1).padStart(2, '0')}.wav`;
  await fs.writeFile(path.join(outputDir, file), Buffer.from(await response.arrayBuffer()));
  manifest.push({ index: index + 1, sourceStart: block[0].start, sourceEnd: block.at(-1).end, text, file });
  console.log(`block ${index + 1}/${blocks.length}: ${block[0].start}-${block.at(-1).end}s`);
}
await fs.writeFile(path.join(outputDir, 'manifest.json'), JSON.stringify({ source: inputPath, voice, speed, blocks: manifest }, null, 2));
