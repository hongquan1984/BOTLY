import fs from 'node:fs';

const [input, output] = process.argv.slice(2);
const data = JSON.parse(fs.readFileSync(input, 'utf8'));
const stamp = (seconds) => {
  const ms = Math.max(0, Math.round(Number(seconds) * 1000));
  const hh = Math.floor(ms / 3600000);
  const mm = Math.floor((ms % 3600000) / 60000);
  const ss = Math.floor((ms % 60000) / 1000);
  const mmm = ms % 1000;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}.${String(mmm).padStart(3, '0')}`;
};
const cues = data.segments.map((s) => `${stamp(s.start)} --> ${stamp(s.end)}\n${s.vi.trim()}\n`);
fs.writeFileSync(output, `WEBVTT\n\n${cues.join('\n')}`, 'utf8');
console.log(`Wrote ${data.segments.length} cues to ${output}`);
