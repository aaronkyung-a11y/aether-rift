// Exercise the real service worker with the build's actual files. The network
// below is local to the simulation and throws on every offline request.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const load=url=>readFileSync(url);
async function check(root,dir,home){
 const scope=new URL(root),events={},names=new Map(),url=f=>new URL(f,scope).href;
 const old='aether-rift:'+root+':old';
 const unrelated='aether-rift:https://example.org/unrelated/:v1';
 let rejected=true,online=true,claimed=false;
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
   if(rejected&&path.endsWith('/chain.js'))return new Response('',{status:503});
   const html=path===root;
   return new Response(load(html?home:new URL(path.slice(root.length),dir)),{headers:{'content-type':html?'text/html':'application/octet-stream'}})
 };
 const worker=load(new URL('sw.js',dir)).toString();
 const files=JSON.parse(worker.match(/const FILES = (\[[\s\S]*?\]);/)[1]);
 const self={location:scope,registration:{scope:root},clients:{claim:()=>{claimed=true}},addEventListener:(n,fn)=>events[n]=fn};
 runInNewContext(worker,{URL,Response,Headers,self,caches,fetch});
 function wait(name){
   let job;
   events[name]({waitUntil:p=>{job=p}});
   return job
 }
 await assert.rejects(wait('install'),/chain.js/);
 assert.deepEqual(await caches.keys(),[old,unrelated]);
 rejected=false;
 await wait('install');assert.ok(!claimed&&names.has(old));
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
 for(const name of ['aaronk.mp4','battle-score.mp3']){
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
