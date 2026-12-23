// Exercise actual flight, projectiles and spawns at the new perimeter.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FIELD_RADIUS,SPAWN_RADIUS,ENEMY_RADIUS,inField,bound} from '../public/field.js';
import {Vector3} from '../public/three.module.js';
import {traceLaser} from '../public/laser.js';
import {blocked} from '../public/cover.js';
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
const mock=read('./battle.mjs').match(/let noop=[\s\S]*?(?=const prog=)/)[0];
globalThis.devicePixelRatio=1;
await import('data:text/javascript,'+encodeURIComponent(mock));
const ui=read('../public/ui.js');
const game=read('../public/game.js').replaceAll("from './","from '"+new URL('../public/',import.meta.url).href);
const sim=await import('data:text/javascript,'+encodeURIComponent([game,ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted')),`
 cpu={};
 audio.start=audio.mode=audio.sfx=audio.contact=audio.thrust=audio.stop=()=>{};
 export {keys,s,hero,hostiles,here,center,playerCenter,stepPlayer,stepProjectiles,stepEnemies,
   spawn,volley,rail,missiles,lock,danger,track,project};
 export function enter(id,zone){
   start({...pilots[id],crit:0},id,1,zone);engage();
   const e=hostiles[0];hostiles=[];
   return e
 }
 export function face(e){
   hostiles=[e];here().set(0,0,72);e.mesh.position.set(0,0,-70);
   e.hp=e.max=10000;hero.rotation.y=PI;
   lock(e);track(1,true);hero.updateMatrixWorld(true);
 }
`].join('\n')));
await sim.ready;
const radius=p=>Math.hypot(p.x,p.z);
assert.equal(FIELD_RADIUS,72);
for(let n=0;n<360;n++){
 const a=n*Math.PI/180,p=new Vector3(180*Math.cos(a),8.5,180*Math.sin(a));
 bound(p);assert.ok(Math.abs(radius(p)-72)<1e-8);assert.equal(p.y,8.5);
 assert.ok(inField(Math.round(p.x*100)/100,Math.round(p.z*100)/100));
 assert.ok(!inField(p.x*1.001,p.z*1.001))
}
const timing=[];
for(let zone=0;zone<8;zone++){
 sim.enter(2,zone);
 const pos=sim.here();
 // A clear axis in all zones including the avenue in District 9.
 pos.set(0,0,0);sim.keys.add('KeyS');sim.keys.add('ShiftLeft');
 let old=0,edge=0;
 for(let n=1;n<=120;n++){
   sim.stepPlayer(1/60);
   if(!old&&pos.z>=41)old=n;
   if(!edge&&pos.z>=71.999)edge=n;
   assert.ok(inField(pos.x,pos.z));
 }
 assert.ok(edge>old*1.5&&old>0,'Room to boost on map '+zone);
 if(zone===0)timing.push(old/60,edge/60);
 sim.keys.clear();
 sim.spawn(2);
 assert.equal(sim.hostiles.length,5);
 for(const e of sim.hostiles){
   const p=e.mesh.position;
   assert.ok(radius(p)<=(zone===3?SPAWN_RADIUS+1:SPAWN_RADIUS)+.001);
   assert.ok(p.distanceTo(pos)>=8&&!blocked(p,p,e.radius-.01))
 }
 assert.ok(sim.hostiles.some(e=>radius(e.mesh.position)>41));
 for(let i=0;i<45;i++)sim.stepEnemies(1/60);
 assert.ok(sim.hostiles.every(e=>radius(e.mesh.position)<=ENEMY_RADIUS+.001));
}
for(const hz of [30,60,144]){
 const e=sim.enter(3,0);sim.face(e);
 const beam=traceLaser(sim.playerCenter(),sim.center(e),[e],sim.center);
 assert.equal(beam.hits.length,1);assert.ok(beam.hits[0].distance>140);
 sim.volley();assert.equal(sim.missiles.length,10);
 for(let i=0;i<5*hz;i++)sim.stepProjectiles(1/hz);
 assert.equal(sim.missiles.length,0);assert.ok(e.hp<e.max,'Missiles must cross the deck');
 const heavy=sim.enter(1,0);sim.face(heavy);sim.s.charge=1;sim.rail();
 assert.ok(heavy.hp<heavy.max,'Long-range rail');
 const foe=sim.enter(0,0);sim.face(foe);
 const chest=sim.playerCenter(),origin=sim.center(foe);
 sim.danger.push({p:origin,v:chest.clone().sub(origin).setLength(21),age:0,n:75,source:foe});
 const hp=sim.s.hp;
 for(let i=0;i<7*hz;i++)sim.stepProjectiles(1/hz);
 assert.ok(sim.s.hp<hp,'Incoming fire must reach the far side');
 sim.s.reflect.push({p:chest,v:origin.clone().sub(chest).setLength(64),source:foe,age:0,n:140});
 for(let i=0;i<3*hz;i++)sim.stepProjectiles(1/hz);
 assert.equal(sim.s.reflect.length,0);assert.ok(foe.hp<foe.max);
}
console.log('Field: 8 boosts, edge waves, 360 headings and 142m combat at 30/60/144 Hz. Rhea crossed 41m / 72m in',timing,'seconds');
