import fs from 'node:fs/promises';
import path from 'node:path';

const inputPath = process.argv[2];
const outputDir = process.argv[3];
const cutoff = Number(process.argv[4] || 180);
if (!inputPath || !outputDir) throw new Error('usage: node generate_natural_preview.mjs <segments.json> <output-dir> [seconds]');

const source = JSON.parse(await fs.readFile(inputPath, 'utf8'));
const segments = source.segments.filter((item) => Number(item.start) < cutoff);
const blocks = [];
let current = [];
let chars = 0;
for (const segment of segments) {
  const text = String(segment.vi || '').trim();
  if (!text) continue;
  const nextChars = chars + (current.length ? 1 : 0) + text.length;
  if (current.length && nextChars > 650) {
    blocks.push(current);
    current = [];
    chars = 0;
  }
  current.push(segment);
  chars += (current.length > 1 ? 1 : 0) + text.length;
}
if (current.length) blocks.push(current);

await fs.rm(outputDir, { recursive: true, force: true });
await fs.mkdir(outputDir, { recursive: true });
const manifest = [];
for (let index = 0; index < blocks.length; index += 1) {
  const block = blocks[index];
  const text = block.map((item) => String(item.vi).trim()).join(' ');
  const response = await fetch('http://127.0.0.1:8010/v1/audio/speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ input: text, language: 'vi-VN', voice: 'Thiện Minh', speed: 0.94, format: 'wav' }),
  });
  if (!response.ok) throw new Error(`TTS block ${index + 1} failed: ${response.status} ${await response.text()}`);
  const target = path.join(outputDir, `${String(index + 1).padStart(2, '0')}.wav`);
  await fs.writeFile(target, Buffer.from(await response.arrayBuffer()));
  manifest.push({ index: index + 1, start: block[0].start, end: block.at(-1).end, text, file: path.basename(target) });
  console.log(`block ${index + 1}/${blocks.length}: ${block[0].start}-${block.at(-1).end}s, ${text.length} chars`);
}
await fs.writeFile(path.join(outputDir, 'manifest.json'), JSON.stringify({ source: inputPath, cutoff, blocks: manifest }, null, 2));
console.log(`generated ${blocks.length} natural blocks`);
