// Exercise the rendered muzzle anchors and animated hardpoints without WebGL.
import assert from 'node:assert/strict';
import {Vector3} from '../public/three.module.js';
import {createMech} from '../public/mech.js';
import {combatMotion,podLaunch,strike} from '../public/combat-motion.js';

const vec=()=>new Vector3();
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} expected ${b} ±${e}`);
function build(index){
 const mesh=createMech([0,1,4,5][index]),u=mesh.userData;
 mesh.removeFromParent();u.assemble(1);
 const tips=index===3?[u.podL,u.podR]:[u.muzzleL,u.muzzle];
 // Keep Sol's pods deployed. A second, unfired rig measures their natural drift.
 const s={aimPoint:new Vector3(3,6,21),v:vec(),firing:true,ult:index===3?1:0};
 let time=0;
 function step(dt){
   const stance=combatMotion(mesh,index,s,dt,mesh.position.clone());
   u.actuate(time+=dt,0,stance,false);
   assert.ok(mesh.position.equals(vec())&&mesh.rotation.y===0,'stationary collider');
   if(time>1)for(const tip of tips){
     const to=s.aimPoint.clone().sub(tip.getWorldPosition(vec())).normalize();
     assert.ok(to.dot(tip.getWorldDirection(vec()))>.999999,'both muzzles stay on target');
   }
 }
 // Use the world-space location of the actual projectile socket on the
 // discharge frame. Retraction must start immediately, exactly down the bore.
 function shoot(side,weight=1,kind='primary'){
   const before=tips.map(t=>t.getWorldPosition(vec()));
   if(kind==='rocket')podLaunch(mesh,side);
   else strike(mesh,kind,side,weight);
   return tips.map((tip,i)=>{
     const move=before[i].sub(tip.getWorldPosition(vec()));
     const distance=move.dot(tip.getWorldDirection(vec()));
     near(distance,move.length());
     if((index===3&&kind!=='rocket')||i===(side<0?0:1))assert.ok(distance>.025);
     else near(distance,0);
     return distance;
   })
 }
 return {mesh,u,s,step,shoot};
}
for(const index of [1,2,3]){
 const rig=build(index),ref=index===3?build(index):null;
 const {u,s,shoot}=rig;
 function step(dt){rig.step(dt);ref?.step(dt)}
 function stroke(i){
   const h=u.hardware[i],base=ref?.u.hardware[i].position.z??0;
   return (base-h.position.z)/new Vector3(0,0,1).applyQuaternion(h.quaternion).z;
 }
 const peaks=[],samples=[];
 for(const hz of [30,60,90,144]){
   // Settle before the shot, including a change in target elevation.
   s.aimPoint.y=hz===90?1:6;
   for(let n=0;n<hz*1.5;n++)step(1/hz);
   shoot(1);
   let peak=0,returning=0,torso=0;
   for(let n=1;n<=hz;n++){
     step(1/hz);
     const x=stroke(1);
     near(stroke(0),index===3?x:0);
     if(n===hz/6)samples.push(x);
     peak=Math.max(peak,x);returning=Math.min(returning,x);
     torso=Math.max(torso,index===3?ref.u.torso.rotation.x-u.torso.rotation.x:u.torso.rotation.y);
   }
   assert.ok(peak>[0,.72,.25,.315][index]&&peak<[0,.82,.30,.35][index]);
   assert.ok(torso>.033,'upper body absorbs the discharge');
   assert.ok(returning<-.009&&returning>-.08,'small spring overshoot');
   near(stroke(1),0);
   peaks.push(peak.toFixed(3));
 }
 for(const x of samples)near(x,samples[0]);
 console.log(['','Kael','Rhea','Sol'][index],'peak travel (m) at 30/60/90/144 Hz',peaks.join(' / '));
 if(index===1){
   shoot(-1,.05);step(.044);
   assert.ok(stroke(0)>.22&&stroke(0)<.25,'tap is lighter than full charge');
   const left=stroke(0);
   shoot(1);near(stroke(0),left);
   step(.044);assert.ok(stroke(0)<.21&&stroke(1)>.79,'charge is local to the firing rail');
   s.ult=1;
   for(let n=0;n<120;n++)step(1/90);
   shoot(-1);step(.044);
   assert.ok(stroke(0)>.41&&stroke(0)<.44,'braced salvo');
 }else if(index===2){
   s.ult=1;
   for(let n=0;n<68;n++){
     const i=n%2;
     shoot(i?1:-1);
     for(let j=0;j<7;j++){
       step(.059/7);
       if(j===2)assert.ok(stroke(i)>.25);
       assert.ok(Math.abs(stroke(i))<.325&&Math.abs(stroke(1-i))<.14);
       near(u.torso.rotation.x,.106,.0002);
     }
   }
   for(let n=0;n<90;n++)step(1/90);
   near(stroke(0),0);near(stroke(1),0);
 }else{
   shoot(-1,1,'rocket');step(.036);
   assert.ok(stroke(0)>.21);near(stroke(1),0);
   step(.024);shoot(1,1,'rocket');step(.036);
   assert.ok(stroke(1)>.21&&stroke(0)<.08);
   const [left,right]=shoot(1,1,'skill');
   near(left,right);assert.ok(left>.1,'laser pulses both pods');
 }
}
