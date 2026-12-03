import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

const repo = 'D:/botly';
const reports = resolve(repo,'App/GameStudio/reports');
const [, , webManifestFile, backendManifestFile, outputFile] = process.argv;
assert.ok(webManifestFile && backendManifestFile && outputFile);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const fromReports = path => {
  const resolved = resolve(reports,path);
  assert.ok(resolved.startsWith(reports + sep),'manifest must be inside GameStudio reports');
  return resolved;
};
const relativeToReports = path => relative(reports,path).split(sep).join('/');
const webPath = fromReports(webManifestFile);
const backendPath = fromReports(backendManifestFile);
const [webBytes, backendBytes] = await Promise.all([readFile(webPath),readFile(backendPath)]);
const web = JSON.parse(webBytes);
const api = JSON.parse(backendBytes);
assert.equal(api.backend.files.length,12);
assert.equal(api.database.migrations.length,7);
assert.equal(api.backend.origin,'http://127.0.0.1:3429');
assert.equal(api.proxy.origin,'http://127.0.0.1:3317');
assert.equal(api.database.project,'healthclues-owner-demo');
assert.equal(api.database.authRestOrigin,'http://127.0.0.1:54321');
for (const file of api.backend.files) {
  for (const root of [repo,api.backend.root]) assert.equal(sha(await readFile(resolve(root,file.path))),file.sha256,file.path);
}
for (const migration of api.database.migrations) {
  assert.ok(migration.presentInMigrationHistory);
  assert.equal(sha(await readFile(resolve(repo,migration.path))),migration.sha256,migration.path);
}
assert.ok(isAbsolute(web.outputPath));
const exportDirectory = fromReports(web.outputPath);
const entry = await readFile(resolve(exportDirectory,web.entry.path));
assert.equal(sha(entry),web.entry.sha256);
const walk = async folder => {
  const names = await readdir(folder,{withFileTypes:true});
  const paths = await Promise.all(names.map(item => item.isDirectory() ? walk(resolve(folder,item.name)) : resolve(folder,item.name)));
  return paths.flat();
};
const exportFiles = (await walk(exportDirectory)).map(path => relative(exportDirectory,path).split(sep).join('/')).sort();
assert.equal(exportFiles.length,web.fileCount);
const tree = (await Promise.all(exportFiles.map(async path => `${sha(await readFile(resolve(exportDirectory,path)))}  ${path}\n`))).join('');
assert.equal(sha(tree),web.treeSha256);
const fileHashes = fromReports(resolve(dirname(webPath),'expo-web-tree.sha256'));
assert.equal(sha(await readFile(fileHashes)),web.treeSha256);
assert.equal(web.endpoints.apiProxy,api.proxy.origin);
assert.equal(web.endpoints.auth,api.database.authRestOrigin);
if (!process.argv.includes('--pending-proxy')) {
  const served = await fetch(`${api.proxy.origin}/${web.entry.path}`,{signal:AbortSignal.timeout(5000)});
  assert.equal(served.status,200,'proxy must serve the new Expo entry');
  assert.equal(sha(Buffer.from(await served.arrayBuffer())),web.entry.sha256,'proxy served an entry with a different digest');
}
const manifest = {
  taskId:'TSK-0006',
  scope:'Isolated QA: exact Expo Web, World-capable API runtime and applied Owner Demo migrations. Native absent.',
  web:{upstreamManifest:relativeToReports(webPath),upstreamManifestSha256:sha(webBytes),directory:exportDirectory,source:web.source,entry:web.entry,exportTreeSha256:web.treeSha256,perFileHashes:relativeToReports(fileHashes),fileCount:web.fileCount,endpoints:web.endpoints},
  backend:{upstreamManifest:relativeToReports(backendPath),upstreamManifestSha256:sha(backendBytes),origin:api.backend.origin,runtime:api.backend.runtime,runtimeRoot:api.backend.root,fileCount:api.backend.files.length},
  database:api.database,
  native:{status:'not-provided'},
};
const out = `${JSON.stringify(manifest,null,2)}\n`;
await writeFile(fromReports(outputFile),out,{flag:'wx'});
console.log(JSON.stringify({manifestSha256:sha(out),webEntrySha256:web.entry.sha256,webTreeSha256:web.treeSha256,backendManifestSha256:sha(backendBytes)}));
