import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {transport} from '../public/duel-transport.js';
import {IDLE_MS,STALE_MS} from '../public/duel-window.js';
const root = fileURLToPath(new URL('..',import.meta.url));
const {duel} = await import(root+'/worker/duel.ts');
const sql = await fs.readFile(root+'/drizzle/0000_furry_catseye.sql','utf8');
let db,mf;
if (process.argv[2] === 'd1') {
  const {Miniflare} = await import(root+'/node_modules/miniflare/dist/src/index.js');
  mf = new Miniflare({script:'export default {fetch(){return new Response("ok")}}',modules:true,d1Databases:['DB']});
  db = await mf.getD1Database('DB');
  for(const stmt of sql.split('--> statement-breakpoint'))await db.prepare(stmt.trim()).run();
}else{
  const sqlite = new DatabaseSync(':memory:'); sqlite.exec(sql);
  db = {
    prepare(text) {
      return {
        bind(...vars){
          const args = /\?[0-9]/.test(text) ? [Object.fromEntries(vars.map((v,i)=>['?'+(i+1),v]))]:vars;
          try {
            const stmt = sqlite.prepare(text);
            return {
              first(){try{return stmt.get(...args)}catch(err){console.error(err);throw err}},
              all(){return {results:stmt.all(...args)}}
            }
          } catch(err) {console.error(err);throw err}
        }
      }
    },
    batch(stmts){return stmts.map(s=>s.all())}
  };
}
let now=Date.now();
Date.now=()=>now;
async function call(data, status=200){
  const r = await duel(new Request('https://localhost/api/duel',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}),db);
  const result = await r.json();
  assert.equal(r.status,status, 'status mismatch: '+JSON.stringify({action:data.action,expected:status,actual:r.status,error:result.error}));
  return result;
}
async function pair() {
  const host = await call({action:'create',pilot:0,map:3});
  const guest = await call({action:'join',pilot:1,code:host.code});
  return [host,guest];
}
const pose = {x:72,z:0,y:0,yaw:-3.1415,n:2,a:-1,b:39,f:0,k:0};
const sync = (p,seq,opts={},status=200)=> call({action:'sync',code:p.code,token:p.token,seq,...opts},status);
const leave = p=>call({action:'leave',code:p.code,token:p.token});
try{
assert.equal((await call({action:'create',pilot:4,map:0},400)).error,'invalid');
for(const map of [-1,8,4.3,'4'])assert.equal((await call({action:'create',pilot:0,map},400)).error,'invalid');
for(const map of [4,5,6,7]){
 const room=await call({action:'create',pilot:2,map});
 assert.equal((await call({action:'join',pilot:1,code:room.code})).map,map);
}
const h=await call({action:'create',pilot:2,map:1});
assert.match(h.code,/^[A-Z0-9]{6}$/);
assert.deepEqual(h.hp,[1,1]); assert.equal(h.slot,0);assert.equal(h.startAt,null);assert.equal(h.map,1);
assert.equal((await sync(h,1,{damage:30,signal:'test'})).hp[1],1);
const g=await call({action:'join',pilot:3,code:h.code});
assert.equal(g.startAt,now+4000); assert.equal(g.slot,1);assert.deepEqual(g.pilots,[2,3]);assert.equal(g.signal,undefined);
assert.equal((await call({action:'join',pilot:3,code:h.code},409)).error,'full');
assert.equal((await sync({...h,token:g.token.replace(/^1/,'0')},4,{},403)).error,'denied');
assert.equal((await sync(g,1,{wantSignal:true,signal:'reply',damage:200})).signal,'test');
const check=await sync(h,2,{wantSignal:true}); assert.equal(check.signal,'reply');assert.equal(check.token,undefined);assert.deepEqual(check.hp,[1,1]);
now+=4001;
assert.equal((await sync(h,3,{pose,damage:720})).hp[1],1-720/7440);
assert.equal((await sync(h,3,{damage:720})).hp[1],1-720/7440);
assert.equal((await sync(h,2,{damage:720})).hp[1],1-720/7440);
assert.deepEqual((await sync(g,3)).pose,pose);
for (const [x,z] of [[73,0],[0,-73],[55,55],[72,1.5]]) {
 assert.equal((await sync(h,4,{pose:{...pose,x,z}},400)).error,'invalid');
}
assert.equal((await sync(h,4,{pose:{...pose,b:'abc'}},400)).error,'invalid');
assert.equal((await sync(h,4,{pose:{...pose,unwanted:true}},400)).error,'invalid');
assert.equal((await sync(h,4,{damage:40000})).hp[1],3440/7440);
assert.equal((await sync(h,5,{damage:40000})).hp[1],3440/7440);
now+=500;
assert.equal((await sync(h,6,{damage:40000})).hp[1],2440/7440);
now+=1500;
assert.equal((await sync(h,7,{damage:40000})).winner,0);
assert.equal((await sync(g,4,{damage:40000})).reason,'ko');
assert.equal((await leave(h)).winner,0);
const [a,b]=await pair();
assert.equal((await leave(a)).winner,1);
assert.equal((await sync(b,1)).winner,1);
const [c,d]=await pair();now+=14500;await sync(d,1);
now+=500;
assert.equal((await sync(c,1)).winner,1);
assert.equal((await sync(d,2)).reason,'timeout');
const [e,f]=await pair();now+=4000;
for(let i=1;i<=30;i++){
 await sync(e,i,{damage:i===1?100:0});await sync(f,i);now+=10000;
}
assert.equal((await sync(f,33)).reason,'expired');assert.equal((await sync(e,33)).winner,0);
const one=await call({action:'create',map:2,pilot:1});
await leave(one);
assert.equal((await call({action:'join',pilot:3,code:one.code},410)).error,'expired');
const two=await call({action:'create',map:2,pilot:1});now+=46000;
assert.equal((await call({action:'join',pilot:3,code:two.code},410)).error,'expired');
const three=await call({action:'create',map:2,pilot:1});
const joins=await Promise.all([1,2,3,1].map(pilot=>duel(new Request('https://localhost/api/duel',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'join',pilot,code:three.code})}),db)));
assert.deepEqual(joins.map(r=>r.status).sort(),[200,409,409,409]);
assert.equal(STALE_MS,2200);assert.equal(IDLE_MS,15000);
{
  const [host,guest]=await pair();
  assert.equal(host.peerIdle,0);assert.equal(host.peerAway,false);
  assert.equal(guest.peerIdle,0);assert.equal(guest.peerAway,false);
  for(const opts of [{away:1},{away:null},{pose:{...pose,_away:1}}]){
    assert.equal((await sync(host,1,opts,400)).error,'invalid');
  }
  await sync(host,1,{away:true});
  now+=3900;
  const suspended=await sync(guest,1);
  assert.equal(suspended.peerAway,true);assert.equal(suspended.peerIdle,0);
  assert.equal(suspended.pose,null);assert.equal(suspended.token,undefined);
  now+=100;
  assert.deepEqual((await sync(host,2,{damage:500})).hp,[1,1]);
  const back=await sync(guest,2);
  assert.equal(back.peerAway,false);assert.equal(back.pose,null);
  await sync(guest,3,{pose});
  assert.deepEqual((await sync(guest,4,{away:true,damage:500})).hp,[1,1]);
  const away=await sync(host,3,{damage:4000});
  assert.deepEqual(away.hp,[1,1]);assert.equal(away.peerAway,true);
  assert.deepEqual(away.pose,pose);assert.equal(away.token,undefined);
  assert.deepEqual((await sync(guest,5,{away:false,damage:4000})).hp,[1,1]);
  await sync(guest,4,{away:true,damage:1000});
  const resumed=await sync(host,4,{damage:100});
  assert.equal(resumed.peerAway,false);assert.deepEqual(resumed.pose,pose);
  assert.equal(resumed.hp[0],1);assert.ok(resumed.hp[1]<1);
}
{
  const [host,guest]=await pair();
  // Staleness counts from the end of the countdown. An old packet must
  // neither extend the last heartbeat nor land its damage after recovery.
  now=guest.startAt+STALE_MS;
  const edge=await sync(host,1,{damage:100});
  assert.equal(edge.peerIdle,STALE_MS);assert.ok(edge.hp[1]<1);
  now+=1;
  const stale=await sync(host,2,{damage:100});
  assert.equal(stale.peerIdle,STALE_MS+1);assert.deepEqual(stale.hp,edge.hp);
  assert.deepEqual((await sync(guest,1,{damage:800})).hp,edge.hp);
  assert.deepEqual((await sync(host,2,{damage:100})).hp,edge.hp);
  assert.deepEqual((await sync(guest,1,{damage:800})).hp,edge.hp);
  const live=await sync(guest,2,{damage:100});
  assert.ok(live.hp[0]<1);assert.equal(live.peerIdle,0);
  now+=STALE_MS+1;
  await sync(guest,1,{damage:800});
  const both=await sync(host,3,{damage:100});
  assert.deepEqual(both.hp,live.hp);assert.equal(both.peerIdle,STALE_MS+1);
  assert.deepEqual((await sync(guest,3,{damage:100})).hp,live.hp);
}
{
  const [host,guest]=await pair();
  now=guest.startAt;
  await sync(host,1,{away:true,pose});
  await sync(guest,1);
  now+=IDLE_MS-1;
  await sync(host,2,{away:true});
  const pending=await sync(guest,2,{damage:300});
  assert.equal(pending.peerIdle,IDLE_MS-1);assert.equal(pending.peerAway,true);
  assert.equal(pending.winner,null);assert.deepEqual(pending.hp,[1,1]);
  now+=1;
  const timeout=await sync(host,3,{away:false,damage:4000});
  assert.equal(timeout.reason,'timeout');assert.equal(timeout.winner,1);
  assert.deepEqual(timeout.hp,[1,1]);
}
// Drive two real client transports against the room handler without RTC.
{
  const [host,guest]=await pair();
  now=guest.startAt;
  function pilot(info){
    let pump,last,response,n=0;
    const line=transport({
      auth:{code:info.code,token:info.token},now:()=>now,
      link:{send(){},close(){},accept(){}},interrupt(){},receive(){},
      schedule(fn){pump=fn;return fn},cancel(fn){if(fn===pump)pump=null},
      send(data){return response=call(data)},failed:assert.fail,warning:assert.fail,
      packet(data){last=data}
    });
    line.update(info,now);line.begin();
    return {line,async step(){
      now+=60;line.snapshot({...pose,n:++n});assert.ok(pump);await pump();return last
    },async hide(){line.sleep();await response},async show(){line.wake();await response}}
  }
  const a=pilot(host),b=pilot(guest);
  await a.step();await b.step();await a.step();
  assert.equal(a.line.connection().blocked,false);assert.equal(b.line.connection().blocked,false);
  a.line.hit(120);const battle=await a.step();
  assert.ok(battle.hp[1]<1);
  b.line.hit(200);await b.hide();a.line.hit(300);
  assert.deepEqual((await a.step()).hp,battle.hp);
  assert.equal(a.line.connection().kind,'rival');
  for(let j=0;j<6;j++){now+=980;a.line.hit(333);await a.step()}
  await b.show();await b.step();await a.step();
  assert.equal(a.line.connection().blocked,false);assert.equal(b.line.connection().blocked,false);
  assert.deepEqual((await b.step()).hp,battle.hp);
  b.line.hit(224);assert.ok((await b.step()).hp[0]<1);
  await a.hide();now+=8000;await b.step();now+=IDLE_MS-8000;const end=await b.step();
  assert.equal(end.reason,'timeout');assert.equal(end.winner,1);
  a.line.stop();b.line.stop()
}
console.log('OK '+(process.argv[2]||'sqlite')+' correct room membership/secret isolation, join contention, setup, signal relay, cooldown, duplicate/out-of-order, pose rejection, burst budget, 15s heartbeat, disconnects, 5min expiry, KO, stale and suspended peers, fair recovery');
}finally{await mf?.dispose()}
