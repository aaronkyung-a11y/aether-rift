// Check the actual articulated models on reproducible movement trajectories.
// Exercise the simulation clocks directly, without requiring WebGL.
import assert from 'node:assert/strict';
import {Vector3} from '../public/three.module.js';
import {createMech} from '../public/mech.js';
import {combatMotion,groundEvents,strike} from '../public/combat-motion.js';
import {setCity} from '../public/cover.js';

const type=[0,1,4,5],speeds=[13.8,9.8,15.6,11.7];
const near=(a,b,eps=.002)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<eps,`${a} expected ${b} ±${eps}`);
function setup(id,hz){
 const dt=1/hz,mesh=createMech(type[id]),u=mesh.userData;
 mesh.removeFromParent();u.assemble(1);
 const s={v:new Vector3(),aimPoint:new Vector3(0,4.2,21),boostKick:0};
 const p=mesh.position;
 function tick(y=p.y,yaw=mesh.rotation.y){
   const prev=p.clone();
   p.addScaledVector(s.v,dt);p.y=y;mesh.rotation.y=yaw;
   const fixed=p.clone();
   combatMotion(mesh,id,s,dt,prev);
   assert.ok(fixed.equals(p));near(mesh.rotation.y,yaw);
   mesh.updateMatrixWorld(true);
   const feet=u.ankles.map(a=>a.localToWorld(new Vector3(0,-.335,0)).sub(p));
   const ev=groundEvents(mesh);
   assert.ok(Number.isFinite(u.body.position.y));
   assert.ok(feet[0].distanceTo(feet[1])>.69,'intersecting boots');
   return {feet,ev}
 }
 return {s,u,p,tick,mesh,dt}
}
function drop(id,hz,height,gravity,terminal,floor=0){
 const {u,p,tick,dt}=setup(id,hz);
 p.set(floor?-19:0,height+floor,floor?27.8:0);
 let vy=gravity?0:terminal,loads=0,peak=0,strength=0,peakAt=0,bend=0;
 let previous;
 for(let i=0;i<hz*4;i++){
   const y=Math.max(floor,p.y-vy*dt);
   vy=Math.min(terminal,vy+gravity*dt);
   const {feet,ev}=tick(y);
   if(ev.landing){
     assert.equal(y,floor);loads++;strength=ev.landing
   }
   if(previous&&y===floor&&height>1)for(let j=0;j<2;j++){
     assert.ok(feet[j].distanceTo(previous[j])<.49,'unfold legs smoothly before impact')
   }
   previous=feet;
   if(y===floor){
     for(const foot of feet)near(foot.y,0,.025);
     for(const a of u.ankles)near(a.localToWorld(new Vector3(0,-.335,.61)).y,floor,.025);
     const h=-u.body.position.y;
     if(h>peak){peak=h;peakAt=i}
     bend=Math.max(bend,u.legs[0].userData.knee.rotation.x);
     if(i-peakAt>hz*.99)break;
   }
 }
 assert.equal(loads,1,'single touchdown');
 assert.ok(bend>.5,'suspension loads the knee');
 near(u.body.position.y,-.041,.025);
 return {peak,strength}
}

function stop(id,hz,sign,dash=false){
 const {s,u,p,tick,dt}=setup(id,hz),speed=speeds[id];
 let braking=0,landing=0,steps=0,prior=0,windup=0,braced=0;
 for(let i=0;i<hz*2.3;i++){
   s.dashing=i<hz&&dash;
   s.boostKick=dash?Math.max(0,1-i*dt/.38):0;
   s.v.z+=((i<hz?sign*speed*(dash?2.79:1):0)-s.v.z)*(1-Math.exp(-dt*(s.dashing?28:10)));
   const {ev,feet}=tick();
   if(ev.landing){landing++;assert.ok(ev.landing>.32&&i>=hz)}
   if(ev.brake){braking++;assert.ok(sign*ev.vz>speed*.8&&i>=hz)}
   if(ev.step){
     near(feet[ev.step>0?1:0].y,0,.045);
     if(i<hz){assert.notEqual(prior,ev.step);prior=ev.step;steps++}
   }
   if(!dash||landing)for(const foot of feet)assert.ok(foot.y>-.028,'boot entered ground');
   if(i<hz*.3)windup=Math.max(windup,sign*u.body.rotation.x);
   if(i>=hz)braced=Math.max(braced,-sign*u.body.rotation.x);
 }
 if(dash){assert.equal(landing,1);assert.equal(braking,0)}
 else{
   assert.ok(windup>.018&&braced>.018,'counterpitch on reversal of acceleration');
   assert.ok(steps>=3,'boot contacts');
   assert.equal(braking,1);assert.equal(landing,0)
 }
 near(u.body.position.y,-.041,.025);
 near(u.body.rotation.x,0,.002);near(u.body.rotation.y,0,.002);
 assert.ok(sign*p.z>2)
}

for(const id of [0,1,2,3]){
 const depths=[];
 for(const hz of [60,90,144]){
   depths.push(drop(id,hz,7.8,42,16).peak);
   for(const sign of [-1,1]){stop(id,hz,sign);stop(id,hz,sign,true)}
 }
 near(Math.min(...depths),Math.max(...depths),.018);
 const soft=drop(id,90,2.2,16,6),hard=drop(id,90,6,0,11);
 assert.ok(soft.strength<hard.strength&&soft.peak+.09<hard.peak);
 assert.ok(depths[0]>.32&&depths[0]<.7);
 console.log(`frame ${id+1} peak chassis compression (m)`,depths.map(x=>x.toFixed(3)).join(' / '));
}
setCity(true);drop(1,90,2,42,16,6);setCity(false);

// During a held burst, animated barrels move independently of the spine.
// Wrapping the camera through ±π cannot kick the chest the wrong way.
{
 const {u,tick,mesh,s,dt}=setup(2,90);
 let lag=0;
 s.firing=true;
 for(let i=0;i<200;i++){
   const yaw=i<90?2.7+1.9*dt*i:4.6;
   if(i%8===0)strike(mesh,'primary',i%16?1:-1);
   tick(0,Math.atan2(Math.sin(yaw),Math.cos(yaw)));
   lag=Math.min(lag,u.body.rotation.y);
   assert.ok(u.body.rotation.y<=.001&&u.body.rotation.y>-.11);
   if(i>51)near(u.torso.rotation.x,.106,.0002);
 }
 assert.ok(lag<-.03);near(u.body.rotation.y,0)
}
for(const id of [0,2]){
 const {s,tick}=setup(id,90);
 for(let i=0;i<120;i++){
   s.v.z=i<20?43:0;
   if(id===0)s.slash=i<20?.23:0;else s.side=i<20?.23:0;
   const {ev}=tick();assert.ok(!ev.landing&&!ev.brake,'no false landing in evasive or sword clips')
 }
}
console.log('Suspension, rooftop, boost, braking, turn and fire checks passed');
