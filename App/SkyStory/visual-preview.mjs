import {createRequire} from 'node:module';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const req=createRequire(resolve('word3d/package.json'));
const sharp=createRequire(resolve('../package.json'))('sharp');
const {chromium}=createRequire(resolve('3DHOME/package.json'))('playwright-core');
const root=resolve('SkyStory'), media=resolve('healthclues-mobile'), deps=resolve(media,'node_modules');
const out=resolve(root,'evidence/visual-rework');
mkdirSync(out,{recursive:true});
const {outputFiles}=await req('esbuild').build({
 bundle:true,write:false,loader:{'.png':'dataurl'},jsx:'automatic',platform:'browser',
 alias:{react:resolve(deps,'react'),'react-dom':resolve(deps,'react-dom'),'react-native':resolve(deps,'react-native-web'),'react-native-safe-area-context':resolve(deps,'react-native-safe-area-context')},
 resolveExtensions:['.web.js','.web.tsx','.web.ts','.tsx','.ts','.js','.json'],
 plugins:[{name:'no-media-visual-only',setup(build){build.onResolve({filter:/^expo-av$/},()=>({path:'visual-only',namespace:'fixture'}));build.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export const Video=()=>null; export const ResizeMode={CONTAIN:"contain"};'}));}}],
 stdin:{resolveDir:resolve('.'),loader:'tsx',contents:`
 import React from 'react';
 import {createRoot} from 'react-dom/client';
 import {SafeAreaProvider} from 'react-native-safe-area-context';
 import {SkyStory} from './SkyStory/SkyStory';
 const story={storyId:'qa',slug:'qa',releaseId:'qa',title:'Truyện kiểm thử giao diện',summary:'Dữ liệu kiểm tra bố cục và chữ tiếng Việt.',narratorCredit:'Maren',contentLocale:'vi',chapterCount:4};
 const chapters=Array.from({length:4},(_,i)=>({chapterId:'c'+i,ordinal:i+1,title:'Chương '+(i+1),summary:'',durationMs:30000,timelineRevision:1,contentLocale:'vi'}));
 const send=async path=>{
 if(path.includes('/preferences')) return {welcomeVersion:1,welcomeVersionSeen:0,revision:1};
 if(path.includes('/catalog')) return {items:[story]};
 if(path.includes('/stories/')) return {story,chapters};
 if(path.endsWith('/progress')) return {timelineRevision:1,positionMs:path.includes('/c1/')?9000:0,completedAt:path.includes('/c0/')?'2026-11-29':undefined,revision:0};
 throw new Error('No media in visual fixture');
 };
 createRoot(document.getElementById('root')).render(<SafeAreaProvider><SkyStory previewArtwork locale="vi" send={send} lumi="/lumi.png" muted close={()=>{}} openKnowledge={()=>{}} suspendBgm={async()=>()=>{}}/></SafeAreaProvider>);
 `}
});
const fonts=['Spectral-Bold','BeVietnamPro-Regular','BeVietnamPro-SemiBold'];
const css=fonts.map(font=>`@font-face{font-family:'${font}';src:url('/${font}.ttf')}`).join('');
const server=createServer((req,res)=>{
 const map={'/lumi.png':['image/png','assets/game/ui/lumi_fox_clean.png'],...Object.fromEntries(fonts.map(font=>['/'+font+'.ttf',['font/ttf','assets/fonts/'+font+'.ttf']]))};
 if(req.url==='/entry.js')return res.writeHead(200,{'content-type':'text/javascript'}).end(outputFiles[0].contents);
 if(map[req.url])return res.writeHead(200,{'content-type':map[req.url][0]}).end(readFileSync(resolve(media,map[req.url][1])));
 res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}html,body,#root{height:100%;margin:0}#root{display:flex;flex-direction:column}</style><div id="root"></div><script src="/entry.js"></script>`);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try {
 for(const [width,height] of [[390,844],[844,390]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:'+server.address().port);
  const btn=(name)=>page.getByRole('button',{name,exact:true});
  const capture=async name=>{
   await page.evaluate(()=>document.fonts.ready);
   for(const button of await page.getByRole('button').all()){
    const box=await button.boundingBox();
    assert(box&&box.width>=44&&box.height>=44,name+" "+JSON.stringify(box));
   }
   const shot=await page.screenshot({animations:"disabled",path:resolve(out,`${width}x${height}-${name}.png`)});
   const pixel=await sharp(shot).extract({left:2,top:30,width:1,height:1}).raw().toBuffer();
   assert(pixel[0]<100 && pixel[1]<100, name+' must show the painted navy header');
  };
  await btn('Sky Stories').waitFor(); await capture('entry');
  await btn('Sky Stories').tap();await btn('Vào thư viện').waitFor();await capture('welcome');
  await btn('Vào thư viện').tap();await btn('Mở truyện').waitFor();await page.getByText('Ảnh tham chiếu',{exact:true}).waitFor();await capture('library');
  await btn('Mở truyện').tap();await btn('2 · Chương 2 · Nghe tiếp').waitFor();await capture('detail');
  await btn('2 · Chương 2 · Nghe tiếp').tap();await btn('Phát / Tiếp tục').waitFor();await capture('player');
  await btn('Phát / Tiếp tục').tap();await btn('Thử lại').waitFor();await capture('player-error');
  assert.deepEqual(errors,[]);
  await page.close();
 }
 writeFileSync(resolve(out,'result.json'),JSON.stringify({scope:'visual fixture; without real API or media',viewports:[[390,844],[844,390]],minimumControlSize:44,runtimeErrors:0},null,2));
} finally {await browser.close();server.close();}
