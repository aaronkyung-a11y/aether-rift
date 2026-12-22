import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Raycaster} from '../public/three.module.js';

// Exercise the shipped game with the shared headless DOM and real camera.
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
const harness=read('./battle.mjs');
const dom=harness.match(/let noop=[\s\S]*?(?=const prog=)/)[0];
globalThis.devicePixelRatio=1;
await import('data:text/javascript,'+encodeURIComponent(dom));
const ui=read('../public/ui.js');
const game=read('../public/game.js').replaceAll("from './","from '"+new URL('../public/',import.meta.url).href);
const sim=await import('data:text/javascript,'+encodeURIComponent([game,ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted')),`
 cpu={};
 audio.start=audio.mode=audio.sfx=audio.thrust=audio.stop=()=>{};
 export {keys,s,hero,camera,track,center,playerCenter,project,target,toggleLock,tap,yaw,freeAim};
 export function setup(id,dist,city=false){
  start({...pilots[id],crit:0},id,1,city?3:0);engage();
  const e=hostiles[0];hostiles=[e];
  e.stun=10;e.hp=e.max=10000;
  hero.position.set(0,0,0);hero.rotation.y=PI;
  e.mesh.position.set(0,0,-dist);e.mesh.rotation.y=0;
  lock(e);track(1,true);
  return e
 }
 export function tick(dt){worldTime+=dt;fight(dt)}
 export function second(x,z){
  const e=enemy(here().clone(),false,0);
  e.stun=10;e.hp=e.max=10000;
  e.mesh.position.set(x,0,z);
  return e
 }
 export {selectContact};
`].join('\n')));
await sim.ready;
function sample(){
 const p=sim.project(sim.playerCenter(),1,1),q=sim.project(sim.center(sim.target),1,1);
 return {p,q,gap:(q.x-p.x)*sim.camera.aspect}
}
// Cast through a grid around the lock marker. Count only samples hitting
// opponent geometry, then determine which hit our own visible armour first.
function visible(){
 const ray=new Raycaster();
 const meshes=root=>{
  root.updateMatrixWorld(true);
  const list=[];root.traverseVisible(o=>{if(o.isMesh)list.push(o)});
  return list
 };
 const us=meshes(sim.hero),them=meshes(sim.target.mesh);
 const anchor=sim.center(sim.target).project(sim.camera);
 let seen=0,total=0;
 for(let x=-4;x<=4;x++)for(let y=-6;y<=6;y++){
  ray.setFromCamera({x:anchor.x+x*.032/sim.camera.aspect,y:anchor.y+y*.03},sim.camera);
  const hit=ray.intersectObjects(them,false)[0];
  if(!hit)continue;
  total++;
  if(!(ray.intersectObjects(us,false)[0]?.distance<hit.distance))seen++;
 }
 assert.ok(total>=25);
 return seen/total
}

const rates=[60,90,144,240];
const pct=n=>(100*n).toFixed(1)+'%';
globalThis.innerWidth=640;globalThis.innerHeight=360;
for(const index of [0,1,2,3]){
 const e=sim.setup(index,3);
 for(let j=0;j<120;j++)sim.tick(1/90);
 const {gap}=sample();
 assert.ok(gap>.15&&gap<.25,'separate the fighters at 3m');
 if(!index){
  const seen=visible();
  console.log('3m gap', (gap*360).toFixed(1),'px, visible samples',pct(seen));
  assert.ok(seen>.90)
 }
 // A collapsed torso changes weapon aim while leaving the lens steady.
 const before=sim.camera.matrixWorld.clone(),standing=sample().q;
 e.posture.remaining=1;e.mesh.userData.body.position.y=-1.45;
 for(let j=0;j<45;j++)sim.track(1/90);
 assert.ok(sample().q.y>standing.y+.04);
 assert.ok(before.elements.every((v,i)=>Math.abs(v-sim.camera.matrixWorld.elements[i])<.0001));

 sim.toggleLock();sim.track(0);
 assert.equal(sim.target,null);
 assert.ok(sim.camera.matrixWorld.elements.every((v,i)=>Math.abs(v-before.elements[i])<.0001));
 sim.keys.add('ArrowRight');
 const yaw=sim.yaw;
 for(let j=0;j<90;j++){
  sim.track(1/90);
  const ray=sim.project(sim.freeAim(),1,1);
  assert.ok(Math.abs(ray.x-.5)<1e-6&&Math.abs(ray.y-.43)<1e-6)
 }
 assert.ok(Math.abs(sim.yaw-yaw-2.25)<1e-6);
 assert.ok(Math.abs(sim.s.rig.orbit)<.01)
}

for(const hz of rates){
 globalThis.innerWidth=640;globalThis.innerHeight=360;
 const foe=sim.setup(0,21);
 sim.tap('KeyQ');
 let first=0;
 for(let i=0;i<hz*.7;i++){
  const previous=sim.camera.quaternion.clone();
  sim.tick(1/hz);
  const {p,q,gap}=sample();
  assert.ok(q.x>.4&&q.x<.65&&q.y>.32&&q.y<.61);
  assert.ok(p.x>.3&&p.x<.55&&p.y>.3&&p.y<.7);
  assert.ok(previous.angleTo(sim.camera.quaternion)*hz<3.4);
  if(!first&&foe.hp<foe.max){
   first=gap;
   const seen=visible();
   console.log(hz+' Hz Q contact', (gap*360).toFixed(1),'px, visible samples',pct(seen));
   assert.equal(foe.max-foe.hp,435);
   assert.ok(seen>.70);
  }
  if(first)assert.ok(gap>.15,'follow the hit through recovery')
 }
 assert.ok(first>.15&&first<.21);

 // Reverse two short boosts beside a target, then repeat at a roof edge.
 globalThis.innerWidth=568;globalThis.innerHeight=320;
 for(const roof of [false,true]){
  const e=sim.setup(0,3,roof);
  if(roof){
   sim.hero.position.set(-14.55,6,27.8);e.mesh.position.set(-14.55,6,24.8);
   sim.track(1,true)
  }
  const start=roof?'KeyD':'KeyA',reverse=roof?'KeyA':'KeyD';
  sim.keys.add('ShiftLeft');sim.keys.add(start);
  for(let i=0;i<hz*1.3;i++){
   if(i===Math.ceil(.15*hz))sim.keys.clear();
   if(i===Math.ceil(.29*hz)){sim.keys.add('ShiftLeft');sim.keys.add(reverse)}
   if(i===Math.ceil(.46*hz))sim.keys.clear();
   const pos=sim.camera.position.clone(),rot=sim.camera.quaternion.clone();
   sim.tick(1/hz);
   assert.ok(sim.target===e);
   const {p,q}=sample();
   assert.ok(q.x>.3&&q.x<.76&&q.y>.23&&q.y<.62,'keep clear of touch controls');
   assert.ok(p.x>.22&&p.x<.68&&p.y>.3&&p.y<.87);
   assert.ok(pos.distanceTo(sim.camera.position)*hz<84);
   assert.ok(rot.angleTo(sim.camera.quaternion)*hz<3.35)
  }
  if(roof)assert.ok(sim.hero.position.y<.1)
 }
}
console.log('Close framing, Q, posture, free look and double boosts passed');

// A speed cap alone permits reversing from full left to full right in a
// single frame. Measure the change of the rendered heading rate as well.
globalThis.innerWidth=568;globalThis.innerHeight=320;
for(const hz of [30,...rates])for(const roof of [false,true]){
 const first=sim.setup(0,roof?3:21,roof);
 const other=roof?sim.second(-8,22):sim.second(10,-17);
 if(roof){
  sim.hero.position.set(-14.55,6,27.8);
  first.mesh.position.set(-14.55,6,24.8)
 }
 sim.track(1,true);
 for(let i=0;i<hz;i++)sim.tick(1/hz);
 if(roof){sim.keys.add('ShiftLeft');sim.keys.add('KeyD')}
 else sim.tap('KeyQ');
 let rate=0,peak=0,expected=first;
 for(let i=0;i<hz*1.5;i++){
  const at=t=>i===Math.ceil(t*hz);
  if(roof){
   if(at(.15)||at(.46))sim.keys.clear();
   if(at(.29)){sim.keys.add('ShiftLeft');sim.keys.add('KeyA')}
   if(at(.68)){sim.toggleLock();expected=null}
   if(at(.75)){sim.selectContact(first);expected=first}
  }else if(at(.38))sim.tap('KeyQ');
  if(roof?(at(.10)||at(.24)||at(.32)||at(.41)):(at(.15)||at(.21)||at(.30))){
   sim.tap(expected===first?'KeyX':'KeyZ');
   expected=expected===first?other:first
  }
  const yaw=sim.camera.rotation.y,rot=sim.camera.quaternion.clone();
  sim.tick(1/hz);
  assert.ok(sim.target===expected,'switch without losing lock');
  const next=(sim.camera.rotation.y-yaw)*hz;
  peak=Math.max(peak,Math.abs(next-rate)*hz);rate=next;
  assert.ok(rot.angleTo(sim.camera.quaternion)*hz<3.4);
  const p=sim.project(sim.playerCenter(),1,1);
  assert.ok(p.x>.22&&p.x<.68&&p.y>.3&&p.y<.87);
  assert.equal(sim.camera.fov,54)
 }
 console.log(hz+' Hz',roof?'roof':'combo','peak pan acceleration',peak.toFixed(1),'rad/s²');
 assert.ok(peak<(roof?80:135),'avoid an abrupt turn on retarget');
 if(roof)assert.ok(sim.hero.position.y<.1);
 else {
  assert.equal(first.max-first.hp,435);
  assert.equal(other.max-other.hp,310)
 }
}
