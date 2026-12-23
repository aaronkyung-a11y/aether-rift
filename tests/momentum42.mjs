// Use the game rig and actual sole positions. A root-only check would
// miss both feet floating above the ground during a stationary sword cut.
import assert from 'node:assert/strict';
import {Vector3} from '../public/three.module.js';
import {createMech} from '../public/mech.js';
import {combatMotion,strike,groundEvents} from '../public/combat-motion.js';

const speeds=[13.8,9.8,15.6,11.7];
function rig(id,hz){
 const mesh=createMech([0,1,4,5][id]),u=mesh.userData,dt=1/hz;
 mesh.removeFromParent();u.assemble(1);
 const s={v:new Vector3(),aimPoint:new Vector3(0,4.2,21),boostKick:0};
 const prev=new Vector3(),fixed=new Vector3();
 function tick(yaw=0,height=0){
   prev.copy(mesh.position);
   mesh.position.addScaledVector(s.v,dt);mesh.position.y=height;
   mesh.rotation.y=Math.atan2(Math.sin(yaw),Math.cos(yaw));
   fixed.copy(mesh.position);const facing=mesh.quaternion.clone();
   combatMotion(mesh,id,s,dt,prev);
   assert.ok(mesh.position.equals(fixed)&&mesh.quaternion.equals(facing),'pose changed collider');
   return u.ankles.map(a=>a.localToWorld(new Vector3(0,-.335,0)).sub(fixed))
 }
 return {mesh,u,s,tick,dt}
}
let drift=0;
for(const hz of [30,60,144]){
 const {mesh,u,s,tick,dt}=rig(0,hz);
 const home=tick();
 for(const chain of [1,3])for(const d of [-1,1]){
   s.chain=chain;strike(mesh,'primary',d);
   let coil=0,release=0,hips=0,shoulders=0;
   for(let i=1;i<=hz*.6;i++){
     const feet=tick();
     for(let j=0;j<2;j++)drift=Math.max(drift,feet[j].distanceTo(home[j]));
     const waist=u.body.rotation.y*d,forward=u.torso.getWorldDirection(new Vector3());
     const chest=d*Math.atan2(forward.x,forward.z);
     coil=Math.max(coil,waist);release=Math.min(release,waist);
     if(waist<-.2&&!hips)hips=i*dt;
     if(chest<-.55&&!shoulders)shoulders=i*dt
   }
   assert.ok(coil>.219&&release<-.265,'load and drive both hips');
   assert.ok(hips>0&&hips<shoulders,'lower body leads the follow-through');
   assert.ok(Math.abs(u.body.rotation.y)<1e-7,'hips reset')
 }
}
assert.ok(drift<1e-6,'a planted foot slid or lifted during a cut');

for(const hz of [30,60,144])for(const id of [0,1,2,3]){
 const {mesh,u,s,tick,dt}=rig(id,hz);
 tick();
 for(const dir of [-1,1]){
   let lifted=0,count=0;
   for(let n=0;n<=hz*1.6;n++){
     const feet=tick(dir*Math.min(1.2,n*dt)*5);
     const a=feet[0].y,b=feet[1].y;
     assert.ok(Math.abs(Math.min(a,b))<.012,'one planted boot through pivot and heading wrap');
     const side=b>.184?1:a>.184?-1:0;
     if(side){
       assert.ok(u.body.position.x*side<-.074,'weight transfers to supporting side');
       if(side!==lifted){count++;lifted=side}
     }
   }
   assert.ok(count>=4,'both boots alternate on sharp turns');
   assert.ok(Math.abs(u.body.position.x)<.001,'turn settled');
   tick();
   s.v.z=dir*speeds[id];
   for(let n=0;n<hz;n++)tick();
   s.v.z=0;
   let stops=0,slide=0,follow=0,pitch=0;
   for(let n=0;n<hz*1.35;n++){
     const feet=tick();
     if(groundEvents(mesh).brake)stops++;
     slide=Math.max(slide,dir*u.body.position.z);
     if(dir*u.torso.rotation.x>pitch){pitch=dir*u.torso.rotation.x;follow=n*dt}
     assert.ok(Math.min(...feet.map(p=>p.y))>-.012,'braking boots above ground')
   }
   assert.equal(stops,1);
   assert.ok(slide>.29&&follow>.08&&pitch>.07,'the shoulders follow a hard stop');
   assert.ok(Math.abs(u.body.position.z)<.002,'no residual braking drift')
 }
 let impacts=0,peak=0,second=0,trough=1,wing=0;
 const mass=[.89,1.21,.8,1.04][id];
 for(let n=-Math.round(.4*hz);n<=hz;n++){
   const feet=tick(0,Math.max(0,-n*dt*15));
   if(groundEvents(mesh).landing)impacts++;
   if(n<0)continue;
   for(const p of feet)assert.ok(Math.abs(p.y)<.025,'landing soles remain planted');
   const t=n*dt/mass,depth=-u.body.position.y;
   if(t<.18)peak=Math.max(peak,depth);
   else if(t<.35)trough=Math.min(trough,depth);
   else if(t<.5)second=Math.max(second,depth);
   wing=Math.max(wing,Math.abs(u.wings[1].rotation.x));
 }
 assert.equal(impacts,1);
 assert.ok(peak>.31&&trough<second&&second<peak*.38&&wing>.11,'damped leg rebound and wing response')
}
console.log('V42 hip drive, turns, stops and secondary landing stroke passed at 30/60/144 Hz. Max sole drift during steady cuts (m)',drift);
