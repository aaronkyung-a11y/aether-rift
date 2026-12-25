// Exercise the real service worker with the build's actual files. The network
// below is local to the simulation and throws on every offline request.
import assert from 'node:assert/strict';
import {webcrypto as crypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {runInNewContext} from 'node:vm';
const load=url=>readFileSync(url);
async function check(root,dir,home){
 const scope=new URL(root),events={},names=new Map(),url=f=>new URL(f,scope).href;
 const old='aether-rift:'+root+':old';
 const unrelated='aether-rift:https://example.org/unrelated/:v1';
 let rejected=true,online=true,claimed=false,stale='',requests=[];
 let other=true,skipped=0;
 const caches={
   open:async key=>{
     if(!names.has(key))names.set(key,new Map());
     const bucket=names.get(key);
     return {put:async(k,res)=>bucket.set(k,await res.arrayBuffer())}
   },
   keys:async()=>[...names.keys()],delete:async key=>names.delete(key),
   match:async (k,{cacheName})=>{
     const bytes=names.get(cacheName)?.get(k);
     return bytes&&new Response(bytes)
   }
 };
 await caches.open(old);await caches.open(unrelated);
 const fetch=async path=>{
   if(!online)throw Error('Network disabled');
   assert.ok(path.startsWith(root));
   requests.push(path);
   const original=path;
   path=path.split('?')[0];
   if(stale==='script'&&path.endsWith('/game.js'))return new Response('old release code');
   if(stale==='shell'&&path===root)return new Response('<b id="releaseTag">V40</b>',{headers:{'content-type':'text/html'}});
   if(stale==='edge'&&path.endsWith('/game.js')&&path===original)return new Response('outdated');
   if(rejected&&path.endsWith('/chain.js'))return new Response('',{status:503});
   const html=path===root;
   return new Response(load(html?home:new URL(path.slice(root.length),dir)),{headers:{'content-type':html?'text/html':'application/octet-stream'}})
 };
 const worker=load(new URL('sw.js',dir)).toString();
 const files=JSON.parse(worker.match(/const FILES = (\[[\s\S]*?\]);/)[1]);
 const self={location:scope,registration:{scope:root},skipWaiting(){skipped++},clients:{claim:()=>{claimed=true},matchAll:async()=>[
    {id:'current',url:root+'#missions'},{id:'different',url:'https://example.org/unrelated/'},
    ...(other?[{id:'rival',url:root+'index.html?test=1#duel/rhea/3'}]:[])
  ]},addEventListener:(n,fn)=>events[n]=fn};
 runInNewContext(worker,{URL,Response,Headers,self,caches,fetch,crypto});
 function wait(name){
   let job;
   events[name]({waitUntil:p=>{job=p}});
   return job
 }
 await assert.rejects(wait('install'),/chain.js/);
 assert.deepEqual(await caches.keys(),[old,unrelated]);
 rejected=false;
 // A good HTTP status by itself is not proof of a consistent release.
 for(stale of ['shell','script']){
   await assert.rejects(wait('install'),/Offline asset unavailable/);
   assert.deepEqual(await caches.keys(),[old,unrelated]);
 }
 stale='';
 await wait('install');assert.ok(!claimed&&names.has(old));
 const installed=[...names.keys()].at(-1);
 const bucket=names.get(installed);
 // Seed the previous cache without metadata, as in V40. Preserve the
 // active build if the update fails, then reuse all byte-identical files.
 const from=process.argv.indexOf('--from');
 let previous;
 if(from>0){
   // Optional exported V40 checkout, so the normal suite also runs without Git.
   const prior=new URL(scope.pathname==='/'?'public/':'out/',pathToFileURL(process.argv[from+1]+'/'));
   const oldList=JSON.parse(load(new URL('sw.js',prior)).toString().match(/const FILES = (\[[\s\S]*?\]);/)[1]);
   previous=new Map(oldList.map(file=>[url(file),load(new URL(
     scope.pathname==='/'&&file==='index.html'?'../game.html':file,prior))]));
 }else{
   previous=new Map(bucket);
   previous.delete(url('updates.js'));
   previous.set(url('game.js'),new Uint8Array([42]).buffer);
 }
 const before=previous.get(url('game.js'));
 const changed=files.filter(f=>f==='index.html'||!previous.has(url(f))||
   !Buffer.from(previous.get(url(f))).equals(Buffer.from(bucket.get(url(f)))));
 names.set(old,previous);names.delete(installed);
 stale='script';await assert.rejects(wait('install'),/game.js/);
 assert.ok(names.has(old)&&!names.has(installed));
 stale='edge';requests=[];await wait('install');
 assert.equal(requests.length,changed.length+1);assert.ok(requests.some(p=>p.includes('game.js?rift=')));
 assert.equal(names.get(old).get(url('game.js')),before);
 if(from>0)console.log(scope.pathname,'upgrade reused',files.length-changed.length,'of',files.length,
   'assets, changed bytes',changed.reduce((n,f)=>n+bucket.get(url(f)).byteLength,0),
   'total bytes',[...bucket.values()].reduce((n,data)=>n+data.byteLength,0));
 assert.ok(!claimed&&names.has(old)&&!skipped);
 async function message(type,source=root){
   let result,job;
   events.message({data:{type},source:{url:source,id:'current'},ports:[{postMessage:msg=>result=msg}],
     waitUntil:p=>job=p});
   await job;return result
 }
 assert.equal(await message('rift:apply','https://elsewhere.example/'),undefined);
 assert.equal((await message('rift:apply')).result,'busy');assert.equal(skipped,0);
 other=false;assert.equal((await message('rift:apply',root+'#training')).result,'accepted');
 assert.equal(skipped,1);
 stale='';
 await wait('activate');assert.ok(claimed&&!names.has(old)&&names.has(unrelated));
 online=false;
 function request(path,mode='cors',headers={},method='GET'){
   let answer;
   events.fetch({request:{url:url(path),mode,headers:new Headers(headers),method},respondWith:p=>{answer=p}});
   return answer
 }
 for(const name of files){
   const main=name==='index.html';
   const res=await request(main?'?installed=1#training/lyra':name,main?'navigate':'cors');
   assert.equal(res?.status,200,name);
   const actual=Buffer.from(await res.arrayBuffer());
   assert.ok(actual.equals(load(main?home:new URL(name,dir))),name);
   if(name==='manifest.webmanifest'){
     const manifest=JSON.parse(actual);
     assert.equal(manifest.display,'fullscreen');
     assert.equal(manifest.orientation,'landscape');
     for(const key of ['id','start_url','scope'])assert.equal(url(manifest[key]),root);
   }
 }
 online=true;
 names.get(installed).delete(url('battle-score.mp3'));
 const restored=await request('battle-score.mp3','cors',{Range:'bytes=4-12'});
 assert.equal(restored.status,206);assert.equal((await restored.arrayBuffer()).byteLength,9);
 online=false;
 assert.ok(Buffer.from(await (await request('battle-score.mp3')).arrayBuffer()).equals(load(new URL('battle-score.mp3',dir))));
 for(const name of ['battle-score.mp3','wreck.mp3']){
   const chunk=await request(name,'cors',{Range:'bytes=12-202'});
   assert.equal(chunk.status,206);
   assert.ok(Buffer.from(await chunk.arrayBuffer()).equals(load(new URL(name,dir)).subarray(12,203)));
   assert.equal((await request(name,'cors',{Range:'bytes=99999999-'})).status,416)
 }
 assert.equal(request('api/duel','cors',{},'POST'),undefined);
 assert.equal(request('game.js','cors',{Authorization:'test'}),undefined);
 assert.equal(request('https://example.net/other','navigate'),undefined);
 console.log('Offline simulation passed for',scope.pathname,files.length,'assets, range requests, failed update recovery and battle API isolation')
}
await check('https://example.org/',new URL('../public/',import.meta.url),new URL('../game.html',import.meta.url));
if(process.argv.includes('--export'))await check('https://example.org/aether-rift/',new URL('../out/',import.meta.url),new URL('../out/index.html',import.meta.url));
