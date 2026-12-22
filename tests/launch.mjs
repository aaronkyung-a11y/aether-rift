// Run the production firing and damage paths. The harness supplies a DOM
// and records the arguments passed to the sound mixer instead of playing them.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

process.chdir(fileURLToPath(new URL('../public/',import.meta.url)));
let seed=3684;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
globalThis.devicePixelRatio=1;
const harness=fs.readFileSync(new URL('./battle.mjs',import.meta.url),'utf8');
const dom=harness.match(/let noop=[\s\S]*?(?=const prog=)/)[0];
await import('data:text/javascript,'+encodeURIComponent(dom));
const ui=fs.readFileSync('ui.js','utf8');
const pilots=ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted'));
const game=fs.readFileSync('game.js','utf8').replaceAll("from './","from '"+pathToFileURL(process.cwd()).href+"/");
const temp=fs.mkdtempSync(join(tmpdir(),'rift-launch-')),script=join(temp,'sim.mjs');
let sim;
try{
 fs.writeFileSync(script,[game,pilots,`
   cpu={};draw=()=>{};
   audio.start=audio.mode=audio.contact=audio.thrust=audio.stop=()=>{};
   export const sounds=[],flashes=[],rails=[];
   audio.sfx=(name,cue)=>sounds.push({name,cue});
   const burst=fx.burst,emit=sig.emit;
   fx.burst=(p,kind,...args)=>{
     if(kind==='muzzle')flashes.push(p.clone());
     return burst(p,kind,...args)
   };
   sig.emit=(kind,p,...args)=>{
     if(kind==='rail')rails.push(p.clone());
     return emit(kind,p,...args)
   };
   export {pilots,engage,hero,s,hostiles,lock,volley,missiles,stepProjectiles,combatMotion,rail,
           center,playerCenter,camera,stereo,take,hurt};
 `].join('\n'));
 sim=await import(pathToFileURL(script));await sim.ready;
}finally{fs.rmSync(temp,{recursive:true,force:true})}

const sounds=name=>sim.sounds.filter(e=>e.name===name).map(e=>e.cue);
const near=(a,b)=>assert.ok(a.distanceTo(b)<1e-6,'position mismatch '+a.toArray()+' vs '+b.toArray());
const point=(x,y,z)=>sim.playerCenter().set(x,y,z);
const socket=node=>node.getWorldPosition(point(0,0,0));
function enter(id,zone=0){
 sim.start({...sim.pilots[id],crit:0},id,1,zone);sim.engage();
 sim.hero.position.set(0,0,0);sim.hero.rotation.y=Math.PI;
 sim.camera.position.set(0,5,9);sim.camera.rotation.set(0,0,0);sim.camera.updateMatrixWorld();
 sim.s.aimPoint.set(0,4,26);
 sim.hostiles[0].mesh.position.set(0,0,-26);
 sim.lock(sim.hostiles[0]);
 sim.sounds.length=sim.flashes.length=sim.rails.length=0;
 return sim.hero.userData;
}
{
 const u=enter(3),dt=1/90;
 sim.volley();
 const queue=sim.missiles.slice(),backup=sim.hostiles[1];
 assert.equal(queue.length,10);
 assert.equal(sounds('launch').length,0,'queueing is silent');
 assert.ok(queue.slice(0,4).every(m=>m.goal===sim.hostiles[0]));
 // Lose the original target before the next projectile leaves. Only one
 // replacement is in range. Move both the pilot and the pod cradles.
 for(const enemy of sim.hostiles)enemy.alive=enemy===backup;
 backup.mesh.position.set(3,0,-29);
 let total=0;
 for(let n=0;n<55;n++){
   const prev=sim.hero.position.clone();
   sim.hero.position.x+=.04;
   sim.combatMotion(sim.hero,3,sim.s,dt,prev);
   const launch=queue.find(m=>!m.launched&&m.age+dt>0);
   const tip=launch?.side<0?u.podL:u.podR;
   const before=socket(tip);
   sim.stepProjectiles(dt);
   if(launch){
     assert.equal(launch,queue[total]);
     assert.equal(launch.side,total%2?-1:1);
     assert.ok(launch.launched&&launch.goal===backup,'track the remaining target');
     near(launch.trail[0],before);
     near(sim.flashes[total],before);
     assert.ok(socket(tip).distanceTo(before)>.035,'recoil on launch frame');
     const cue=sounds('launch')[total],pan=cue?.pan??cue;
     assert.ok(pan*(before.x-sim.hero.position.x)>0,'sound follows the visible pod');
     total++
   }
   assert.equal(sounds('launch').length,total,'one sound per launch');
 }
 assert.equal(total,10);
 // With no surviving target a queued rocket must never fire.
 sim.s.missile=0;sim.lock(backup);sim.volley();
 assert.equal(sim.missiles.filter(m=>!m.launched).length,10);
 backup.alive=false;
 for(let n=0;n<55;n++)sim.stepProjectiles(dt);
 assert.equal(sim.missiles.length,0);
 assert.equal(sounds('launch').length,10);
}
{
 const u=enter(1),e=sim.hostiles[0];
 e.hp=1000;
 sim.s.charge=1;
 for(let n=0;n<60;n++)sim.combatMotion(sim.hero,1,sim.s,1/60,sim.hero.position.clone());
 const before=socket(u.muzzle),idle=socket(u.muzzleL);
 sim.rail();sim.rail();
 assert.equal(sim.rails.length,1);assert.equal(sounds('rail').length,1);
 assert.equal(sim.s.charge,0);assert.ok(sim.s.gcd>0&&e.hp<600);
 near(sim.rails[0],sim.flashes[0]);
 near(socket(u.muzzleL),idle);
 assert.ok(socket(u.muzzle).distanceTo(before)>.12,'charged rail slides on release');
 assert.ok(e.recoil.z<0,'target pushed downrange');
 // Sound follows camera orientation, including when the pilot faces elsewhere.
 const ear=sim.playerCenter(),left=ear.clone().setX(-12),right=ear.clone().setX(12);
 assert.ok(sim.stereo(left).pan<-.85&&sim.stereo(right).pan>.85);
 sim.camera.rotation.y=-Math.PI/2;sim.camera.updateMatrixWorld();
 const front=sim.stereo(right),rear=sim.stereo(left);
 assert.ok(rear.rear>.99&&rear.cutoff<front.cutoff&&rear.gain<front.gain);
 assert.ok(sim.stereo(ear.clone().setZ(12)).pan>.85);
 sim.camera.rotation.y=0;sim.camera.updateMatrixWorld();
 // The shooter is on the left, but the projectile reaches us from the right.
 const incoming=point(-46,0,0);
 e.mesh.position.x=-9;
 sim.take(80,right,e,{v:incoming});
 assert.ok(sounds('damage').at(-1).pan>.85&&sim.s.kick.x<0);
 assert.ok(Math.sin(sim.s.bearings.at(-1).angle)>.99);
 assert.equal(incoming.x,-46);
 // The impact is on the right. Knockback follows travel independently.
 e.recoil.set(0,0,0);sim.hurt(e,15,false,'normal',right,incoming);
 assert.ok(sounds('hit').at(-1).pan>.85&&e.recoil.x<0);
 assert.equal(incoming.x,-46);
}
{
 enter(1,3);
 const open=sim.stereo(point(-23,4,0));
 // The same horizontal distance across the first Metro tower.
 sim.hero.position.z=11;
 const hidden=sim.stereo(point(-23,4,11));
 assert.ok(!open.covered&&hidden.covered&&hidden.zone===3);
 assert.ok(hidden.gain<open.gain&&hidden.cutoff<open.cutoff&&hidden.pan<0);
}
console.log('Live pod launches, retargeting, rail fire, impact bearings, camera rotation and Metro cover passed');
