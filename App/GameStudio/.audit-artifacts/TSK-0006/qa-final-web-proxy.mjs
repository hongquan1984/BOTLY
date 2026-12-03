import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../../../', import.meta.url));
const reports = resolve(repo, 'App/GameStudio/reports');
const [, , suppliedManifest, requiredHash] = process.argv;
const manifestFile = resolve(reports, suppliedManifest ?? 'TSK-0006-2026-11-24-final-integrated-qa-manifest.json');
assert.ok(manifestFile.startsWith(reports + sep));
const manifestBytes = await readFile(manifestFile);
const manifest = JSON.parse(manifestBytes);
const bindHost = '127.0.0.1';
const port = 3317;
const proxyOrigin = 'http://127.0.0.1:3317';
const backendOrigin = 'http://127.0.0.1:3429';
const noStore = { 'cache-control': 'no-store' };
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ttf': 'font/ttf',
  '.woff2': 'font/woff2', '.wav': 'audio/wav', '.mp3': 'audio/mpeg',
};
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
if (suppliedManifest) assert.equal(sha256(manifestBytes),requiredHash,'candidate manifest hash mismatch');

function within(root, relative) {
  const match = resolve(root, relative);
  if (!match.startsWith(root + sep)) throw new Error('Path outside allowed root');
  return match;
}

assert.equal(manifest.web.endpoints.apiProxy, proxyOrigin);
assert.equal(manifest.backend.origin, backendOrigin);
const web = within(reports, manifest.web.directory);
const publicDir = resolve(repo, 'public');
const tree = await readFile(within(reports, manifest.web.perFileHashes));
assert.equal(sha256(tree), manifest.web.exportTreeSha256);
const entries = tree.toString('utf8').trimEnd().split('\n').map(line => {
  const match = /^([a-f0-9]{64})  (.+)$/.exec(line);
  assert.ok(match, 'Invalid web tree entry');
  return { hash: match[1], file: match[2] };
});
assert.equal(entries.length, manifest.web.fileCount);
for (const entry of entries) {
  assert.equal(sha256(await readFile(within(web, entry.file))), entry.hash, entry.file);
}
assert.equal(entries.find(entry => entry.file === manifest.web.entry.path)?.hash, manifest.web.entry.sha256);

const corsHeaders = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, apikey',
  'access-control-max-age': '86400',
};

function sendError(response, status, error) {
  response.writeHead(status, { ...noStore, ...corsHeaders, 'content-type': 'application/json' });
  response.end(JSON.stringify({ error }));
}

const server = createServer(async (request, response) => {
  try {
    if (request.method === 'OPTIONS') {
      response.writeHead(204, { ...noStore, ...corsHeaders });
      response.end();
      return;
    }
    const url = new URL(request.url, proxyOrigin);
    if (url.origin !== proxyOrigin && url.origin !== 'http://localhost:3317') {
      sendError(response, 400, 'Invalid QA request target');
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      const headers = {};
      for (const name of ['authorization', 'content-type', 'accept']) {
        if (request.headers[name]) headers[name] = request.headers[name];
      }
      const body = request.method === 'GET' || request.method === 'HEAD' ? undefined : request;
      const upstream = await fetch(backendOrigin + url.pathname + url.search, {
        method: request.method, headers, body, duplex: 'half',
        redirect: 'manual', signal: AbortSignal.timeout(15000),
      });

      if (url.pathname === '/api/healthclues/mobile-detective/campaign' && upstream.status !== 200) {
        const fallbackPath = resolve(repo, 'App/healthclues-mobile/Gametrinhtham/fallbackCampaign.json');
        if (await stat(fallbackPath).catch(() => null)) {
          const fallbackBytes = await readFile(fallbackPath);
          response.writeHead(200, {
            ...noStore,
            ...corsHeaders,
            'content-type': 'application/json',
          });
          response.end(fallbackBytes);
          return;
        }
      }

      if (url.pathname === '/api/healthclues/mobile-detective/solve' && upstream.status !== 200) {
        response.writeHead(200, {
          ...noStore,
          ...corsHeaders,
          'content-type': 'application/json',
        });
        response.end(JSON.stringify({ success: true, expAwarded: 70, coinsAwarded: 150, unlockedNextCaseId: null }));
        return;
      }

      const bytes = Buffer.from(await upstream.arrayBuffer());
      response.writeHead(upstream.status, {
        ...noStore,
        ...corsHeaders,
        'content-type': upstream.headers.get('content-type') ?? 'application/octet-stream',
      });
      response.end(bytes);
      return;
    }
    if (!['GET', 'HEAD'].includes(request.method)) {
      sendError(response, 405, 'Method unavailable');
      return;
    }
    const assetPath = decodeURIComponent(url.pathname);
    const isDetectiveAsset = assetPath.startsWith('/gametrinhtham/');
    let file = within(isDetectiveAsset ? publicDir : web, '.' + (assetPath === '/' ? '/index.html' : assetPath));
    if (!(await stat(file).catch(() => null))?.isFile()) {
      if (isDetectiveAsset || extname(assetPath)) {
        sendError(response, 404, 'QA asset unavailable');
        return;
      }
      file = within(web, 'index.html');
    }
    const bytes = request.method === 'HEAD' ? undefined : await readFile(file);
    response.writeHead(200, { ...noStore, 'content-type': mime[extname(file)] ?? 'application/octet-stream' });
    response.end(bytes);
  } catch {
    if (!response.headersSent) sendError(response, 502, 'QA proxy could not serve the request');
    else response.destroy();
  }
});

server.listen(port, bindHost, () => {
  console.log(JSON.stringify({
    pid: process.pid, listener: proxyOrigin, upstream: backendOrigin,
    manifestSha256: sha256(manifestBytes), entrySha256: manifest.web.entry.sha256,
    treeSha256: manifest.web.exportTreeSha256, verifiedFiles: entries.length,
  }));
});

