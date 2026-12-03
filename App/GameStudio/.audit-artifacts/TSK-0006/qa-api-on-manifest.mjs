import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const [, , manifestPath, expectedHash] = process.argv;
assert.match(expectedHash ?? '', /^[0-9a-f]{64}$/i);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const manifestBytes = await readFile(manifestPath);
assert.equal(sha(manifestBytes), expectedHash.toLowerCase());
const manifest = JSON.parse(manifestBytes);
const origin = manifest.web.endpoints.apiProxy;
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
assert.match(manifest.backend.origin, /^http:\/\/127\.0\.0\.1:\d+$/);
assert.equal(manifest.database.project, 'healthclues-owner-demo');
assert.equal(manifest.database.authRestOrigin, 'http://127.0.0.1:54321');
if (process.argv.includes('--verified-static-on-disk')) {
  assert.equal(sha(await readFile(resolve(manifest.web.directory,manifest.web.entry.path))),manifest.web.entry.sha256);
  const campaign = await fetch(`${origin}/api/healthclues/mobile-detective/campaign`,{signal:AbortSignal.timeout(5000)});
  assert.equal(campaign.status,401);
} else {
  const entry = await fetch(`${origin}/${manifest.web.entry.path}`, { signal:AbortSignal.timeout(5000) });
  assert.ok(entry.ok);
  assert.equal(sha(Buffer.from(await entry.arrayBuffer())), manifest.web.entry.sha256);
}

const base = await readFile(new URL('../TSK-0003/db-data/test-purge-race-final.mjs', import.meta.url), 'utf8');
const marker = '  const submissions = baseline ? [await submit()] : await Promise.all([submit(),submit()]);';
assert.ok(base.includes(marker) && base.includes('http://127.0.0.1:3429'));
const fetchLine = '  const response = await fetch(url, {...options,signal:AbortSignal.timeout(7500)});';
assert.ok(base.includes(fetchLine));
const harness = base.replace('http://127.0.0.1:3429',origin).replace(fetchLine, `
  const response = await fetch(url, {...options,signal:AbortSignal.timeout(20000)}).catch(error => {
    console.error(JSON.stringify({ method:options?.method ?? 'GET', path:new URL(url).pathname.replace(/\\/message\\/[^/]+$/, '/message/[id]'), error:error.name }));
    throw error;
  });`).replace(marker, `${marker}
  const replay = await submit();
  assert.equal(replay.expAwarded, 0);
  assert.equal(replay.coinsAwarded, 0);
  console.log('Sequential authenticated replay: XP=0 Xu=0');`);

for (const mode of ['purge-first','solve-first']) {
  process.argv[2] = mode;
  try {
    await import(`data:text/javascript;base64,${Buffer.from(harness).toString('base64')}#${mode}`);
  } catch (error) {
    console.error(JSON.stringify({ mode, name:error.name, code:error.code ?? null, actual:typeof error.actual === 'number' ? error.actual : null }));
    process.exitCode = 1;
    break;
  }
}
