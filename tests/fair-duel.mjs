import assert from 'node:assert/strict';
import fs from 'node:fs';
import {duelSpec,duelArmour,duelPower,launchClock,inviteLink,inviteCode} from '../public/duel-rules.js';
import {configure,levels} from '../public/career.js';
import {critMultiplier} from '../public/critical.js';

// Room links are shared manually. Neither owner credentials nor query
// parameters may be forwarded and a malformed link cannot supply a code.
const link=inviteLink('https://example.com/game/?session=demo#play/sol','H2JL5R');
assert.equal(link,'https://example.com/game/#invite/H2JL5R');
assert.equal(inviteCode(new URL(link).hash),'H2JL5R');
for(const hash of ['#invite/ABC','AA45YY','#invite/XYZ789?extra=1','#invite/ABCDE%2F','#invite/ABCDEF/'])assert.equal(inviteCode(hash),'');
assert.throws(()=>inviteLink(link,'ABCDEF#fragment'));

// The server announces the same 4 s deadline to clients with unrelated
// monotonic clocks. A slow join is corrected before launch, never by
// adjusting the match clock in the middle of a battle.
const host=launchClock(),guest=launchClock();
guest.sample(14000,10000,200,1100);
host.sample(14000,10700,5890,5910);
assert.equal(host.started,9200);
assert.equal(guest.started,4650);
assert.equal(guest.sample(14000,11100,1330,1370),true);
assert.equal(guest.started,4250);
assert.equal(guest.sample(14000,11800,1900,2400),false);
assert.equal(guest.started,4250);

// Exercise the real battle entry point, even when a caller passes two
// fully upgraded loadouts, a non-standard difficulty and career enabled.
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
globalThis.devicePixelRatio=1;
await import('data:text/javascript,'+encodeURIComponent(read('./battle.mjs').match(/let noop=[\s\S]*?(?=const prog=)/)[0]));
const ui=read('../public/ui.js');
const game=read('../public/game.js').replaceAll("from './","from '"+new URL('../public/',import.meta.url).href);
const sim=await import('data:text/javascript,'+encodeURIComponent([game,ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted')),`
 cpu={};
 audio.start=audio.mode=audio.sfx=audio.contact=audio.thrust=audio.stop=()=>{};
 export {s,pilot,pilots,duel,difficulty,hurt,hostiles,hud,fight,missiles,keys};
`].join('\n')));
await sim.ready;
const maxed=(i,part)=>configure(sim.pilots[i],i,{xp:levels.at(-1),part,weapon:1});
for(const [id,base] of sim.pilots.entries()){
 assert.equal(duelArmour[id],base.hp*6);
 for(const part of [0,1,2,3]){
   const gear=maxed(id,part),snapshot=structuredClone(gear),standard=duelSpec(gear);
   assert.notEqual(gear,standard);
   assert.deepEqual(gear,snapshot);
   for(const key of ['hp','speed','interval','reload','slash','crit','gun'])assert.equal(standard[key],base[key]);
   assert.equal(standard.alternate,false);
   assert.equal(standard.level,1);
 }
 const average=(base.crit*critMultiplier+100-base.crit)/100;
 assert.ok(Math.abs(duelPower(base.crit,critMultiplier)-average)<1e-12);
 const hits=[];
 for(const slot of [0,1]){
   const rival=(id+1)%4;
   sim.start(maxed(id,2),id,slot?2:0,0,{
     slot,started:1000,waitForRival:true,rival:maxed(rival,3),
     snapshot(){},leave(){},hit(amount){hits.push(amount)}
   },1,true);
   assert.equal(sim.duel.started,1000);
   assert.equal(sim.s.run,null);
   assert.equal(sim.difficulty,1);
   assert.equal(sim.pilot.hp,duelArmour[id]);
   assert.equal(sim.pilot.gun,base.gun);
   assert.equal(sim.duel.rival.gun,sim.pilots[rival].gun);
   const e=sim.hostiles[0];
   assert.equal(e.hp,duelArmour[rival]);
   const before=hits.length;
   sim.hurt(e,125);
   assert.equal(hits.length,before,'first valid rival sample required');
   sim.receiveDuel({x:0,y:0,z:slot?13:-13,yaw:0,n:1,f:0});
   for(let i=0;i<12;i++)sim.hurt(e,125);
   assert.equal(hits.length,before+12);
   assert.ok(hits.every(v=>v===Math.round(125*average)));
   sim.receiveDuel({x:0,y:0,z:slot?13:-13,yaw:0,n:2,f:4});
   sim.hurt(e,125);
   assert.equal(hits.length,before+12,'invulnerability still cancels the entire attack')
 }
}
// A live network hold must still send poses while blocking movement,
 // queued ordnance, attack commands and repeated samples.
let blocked=false;
const samples=[],damage=[];
sim.start(sim.pilots[2],2,1,0,{
 slot:0,started:1000,waitForRival:true,rival:sim.pilots[0],
 snapshot:p=>samples.push(p),hit:n=>damage.push(n),leave(){},
 connection:()=>({blocked,kind:blocked?'lost':'ready',rtt:82,remaining:12})
});
const input={x:0,y:0,z:-13,yaw:0,n:1,f:0};
sim.receiveDuel(input);
sim.s.well=2;sim.s.slash=.3;sim.missiles.push({});sim.keys.add('KeyJ');
blocked=true;sim.interruptDuel();
assert.equal(sim.missiles.length,0);assert.equal(sim.s.well,0);assert.equal(sim.s.slash,0);
assert.equal(sim.keys.size,0);
for(let i=0;i<90;i++)sim.fight(1/90);
assert.ok(samples.length>=15);assert.ok(samples.every(p=>!p.b&&!p.h));
sim.hud(false);
assert.match(document.getElementById('duelNet').textContent,/내 연결 복구 중/);
blocked=false;sim.receiveDuel(input);sim.hurt(sim.hostiles[0],100);
assert.equal(damage.length,0);
sim.receiveDuel({...input,n:2});sim.fight(1/90);sim.hurt(sim.hostiles[0],100);
assert.equal(damage.length,1);
sim.hud(false);assert.ok(document.getElementById('duelNet').hidden);
assert.equal(document.getElementById('score').textContent,'82 ms');
sim.healthDuel(1,1,'unknown','network');
assert.equal(document.getElementById('resultTitle').textContent,'결과 미확인');
console.log('Duel standard loadouts, symmetric damage, buffs, connection grace, countdown and invitation link passed');
