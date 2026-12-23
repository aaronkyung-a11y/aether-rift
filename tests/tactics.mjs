import assert from 'node:assert/strict';
import fs from 'node:fs';
import {coordinatePatrol} from '../public/tactics.js';
const base=import.meta.url;
const read=name=>fs.readFileSync(new URL(name,base),'utf8');
const mock=read('./battle.mjs').match(/let noop=[\s\S]*?(?=const prog=)/)[0];
globalThis.devicePixelRatio=1;
await import('data:text/javascript,'+encodeURIComponent(mock));
const ui=read('../public/ui.js');
const game=read('../public/game.js').replaceAll("from './","from '"+new URL('../public/',base).href);
const sim=await import('data:text/javascript,'+encodeURIComponent([game,ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted')),`
 cpu={};audio.start=audio.mode=audio.sfx=audio.contact=audio.thrust=audio.stop=()=>{};
 export {here,playerCenter,center,hostiles,blocked};
 export function enter(zone){
   start({...pilots[2],crit:0},2,1,zone);engage();s.hp=1e6;s.inv=300
 }
 export function tick(dt){clock+=dt;stepEnemies(dt);stepProjectiles(dt)}
`].join('\n')));
await sim.ready;
let seed=32601;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
// The actual District 9 opener has an accessible corner for the rail unit.
// Verify the physical sight line, warning and recovery, not just the state.
for(const hz of [30,60,144]){
 sim.enter(3);
 const rail=sim.hostiles.find(e=>e.sniper),starts=[];
 let held=0,out=false,aim=false,fired=false;
 for(let frame=0;frame<5*hz;frame++){
   const cycles=sim.hostiles.map(e=>e.cycle);
   sim.tick(1/hz);
   const hidden=sim.blocked(sim.center(rail),sim.playerCenter());
   if(rail.orders.plan?.phase==='hold'){
     assert.ok(hidden&&!rail.tele);held+=1/hz
   }
   if(held&&rail.orders.plan?.phase==='out'&&!hidden)out=true;
   sim.hostiles.forEach((e,i)=>{
     if(e.cycle===cycles[i])return;
     assert.ok(!sim.blocked(sim.center(e),sim.playerCenter()));
     assert.ok(e.tele>=e.wait-1/hz-.001);
     if(e===rail){assert.ok(out&&e.attack===1&&e.wait>=.95);aim=true}
     const n=starts.length;
     if(n)assert.ok(frame/hz-starts[n-1]>=(n%2?.57:1.06)-.001);
     starts.push(frame/hz)
   });
   if(aim&&!rail.tele&&rail.cd>0)fired=true;
 }
 assert.ok(held>.47&&out&&aim&&fired&&starts.length>=3,'Ambush and normal volleys at '+hz+' Hz')
}
// On the open field the left and right wing take different arcs and depths.
sim.enter(0);
const [lead,rail,scout]=sim.hostiles;
for(let i=0;i<360;i++)sim.tick(1/60);
const distance=e=>e.mesh.position.distanceTo(sim.here());
assert.equal(rail.orders.wing,-scout.orders.wing);
assert.ok(rail.mesh.position.x<0&&scout.mesh.position.x>0);
assert.ok(distance(rail)>33&&distance(rail)<45&&distance(scout)<25);
assert.ok(!rail.orders.plan);
lead.alive=false;sim.tick(1/60);
assert.equal(rail.orders.team.pivot,rail);

// Damage cannot cancel an existing warning. During recovery a hit can
// provoke a delayed, committed sidestep, followed by a real cooldown.
sim.enter(0);sim.tick(1/60);
const e=sim.hostiles[0];
e.cd=0;sim.tick(1/60);
assert.ok(e.tele>0);
e.hp-=5;sim.tick(1/60);assert.ok(e.tele>0&&!e.hop&&!e.orders.dodge);
while(e.tele>0)sim.tick(1/60);
e.cd=2;e.reboost=3;e.hp-=5;
for(let i=0;i<8;i++)sim.tick(1/60);
assert.ok(!e.hop);
for(let i=0;i<8;i++)sim.tick(1/60);
assert.ok(e.hop&&e.orders.label==='회피');
for(let i=0;i<36;i++)sim.tick(1/60);
e.hp-=5;
for(let i=0;i<21;i++)sim.tick(1/60);
assert.ok(!e.hop&&e.orders.dodgeDelay>0);

// Wingmen yield during boss wind-ups. Non-patrol actors keep their own AI.
sim.enter(0);
const wing=sim.hostiles[0],boss={alive:true,big:true,mesh:sim.hostiles[1].mesh,tele:1};
const others=[boss,{alive:true,hunter:true},{alive:true,drill:true},{alive:true,dummy:true}];
const choose=()=>coordinatePatrol([wing,...others],sim.playerCenter(),1/60,1);
wing.cd=0;assert.ok(!choose());
boss.tele=0;boss.cd=.29;assert.equal(choose(),wing);
assert.ok(others.every(a=>!a.orders));
console.log('Patrol: covered ambush, volley pacing at 30/60/144 Hz, two flanks, delayed dodge and boss priority');
