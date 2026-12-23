import assert from 'node:assert/strict';
import {Quaternion,Vector3} from '../public/three.module.js';
import {createMech} from '../public/mech.js';
import {combatMotion,strike} from '../public/combat-motion.js';
import {beginCut} from '../public/blades.js';

const vec=(...v)=>new Vector3(...v);
const neutral=new Quaternion();
function rig(id,hz){
 const mesh=createMech([0,1,4,5][id]),u=mesh.userData;
 mesh.removeFromParent();u.assemble(1);
 const dt=1/hz,aimPoint=vec(0,5.6,16);
 const s={aimPoint,v:vec(),firing:true,ult:id===3?1:0,thrust:0};
 let time=0;
 function step(n=1){
   for(let j=0;j<n;j++){
     const load=combatMotion(mesh,id,s,dt,mesh.position);
     u.actuate(time+=dt,0,load,false);
     if(s.cut)s.cut.age+=dt;
   }
   assert.ok(mesh.position.equals(vec())&&mesh.quaternion.equals(neutral),'stationary collider');
 }
 return {mesh,u,s,step};
}

// Reverse target direction above and below eye level. The head starts the
// turn before the firing arm catches up. Check the real muzzle anchors.
let largestWrist=0;
for(const hz of [30,60,144])for(const id of [0,1,2,3]){
 const {mesh,u,s,step}=rig(id,hz);
 const tips=id===3?[u.podL,u.podR]:[u.muzzleL,u.muzzle];
 step(hz);
 const arm=u.arms[1].quaternion.clone(),head=u.neck.quaternion.clone();
 const targets=[[7,12,16],[-7,0,16]];
 if(id===2)targets.push([9,13,12],[-9,13,12],[9,-9,12],[-9,-9,12]);
 for(const [x,y,z] of targets){
   s.aimPoint.set(x,y,z);
   step(Math.round(.05*hz));
   const earlyHead=head.angleTo(u.neck.quaternion),earlyArm=arm.angleTo(u.arms[1].quaternion);
   step(hz);
   const line=u.neck.getWorldDirection(vec());
   assert.ok(line.x*Math.sign(x)>.20&&line.y*Math.sign(y-5.6)>.09,'visor follows target');
   if(x===7&&id){
     const raised=arm.angleTo(u.arms[1].quaternion);
     assert.ok(raised>.06&&earlyArm>0&&earlyArm/raised<earlyHead/head.angleTo(u.neck.quaternion),'head leads arm');
   }
   if(id)for(const tip of tips){
     const to=s.aimPoint.clone().sub(tip.getWorldPosition(vec())).normalize();
     assert.ok(tip.getWorldDirection(vec()).dot(to)>1-1e-10,'bore convergence');
   }
   if(id===2)for(const d of [-1,1]){
     const wrist=mesh.getObjectByName('wrist'+d);
     largestWrist=Math.max(largestWrist,wrist.quaternion.angleTo(neutral));
     const el=u.arms[d<0?0:1].userData.elbow;
     assert.ok(d*u.torso.worldToLocal(el.getWorldPosition(vec())).x>1.3,'inside elbow clears chest');
   }
 }
}
assert.ok(largestWrist<.53,'share steep aim between shoulder, elbow and wrist');

// These are the pre-change positions of the actual sword tips at the
// double-cut crossing and late recovery. Both points must survive the swivel.
const reference=new Map([
 [19,[[.380791658,4.453888913,6.769611644],[.062426169,4.244818724,6.644956964]]],
 [32,[[4.409459669,5.903601765,3.349908598],[-1.579887839,2.921875513,4.332215693]]]
]);
let closest=Infinity,recovery=Infinity;
for(const hz of [30,60,100,120,144])for(const side of [-1,1]){
 const {mesh,u,s,step}=rig(0,hz);
 s.cut=beginCut('double',side===-1);s.cut.finisher=true;s.chain=3;
 strike(mesh,'primary',side);
 for(let n=1;n<=hz*.43;n++){
   step();
   const gap=u.weapon.getWorldPosition(vec()).distanceTo(u.weaponL.getWorldPosition(vec()));
   closest=Math.min(closest,gap);
   if(n/hz>=.32&&n/hz<=.35)recovery=Math.min(recovery,gap);
   for(const d of [-1,1]){
     const grip=d<0?u.weaponL:u.weapon,palm=mesh.getObjectByName('palm'+d);
     const normal=vec(0,1,0).applyQuaternion(palm.quaternion).applyQuaternion(grip.quaternion);
     assert.ok(normal.y>=-1e-8,'palm faces the wrist bearing');
     assert.ok(palm.getWorldPosition(vec()).distanceTo(grip.localToWorld(vec(0,-.023,0)))<1e-8,'hilt through palm');
     if(hz===100&&side===-1&&reference.has(n)){
       const tip=grip.localToWorld(vec(0,-.023,-4.49));
       assert.ok(tip.distanceTo(vec(...reference.get(n)[d<0?0:1]))<1e-7,'unchanged edge trajectory');
     }
   }
 }
}
assert.ok(closest>.18&&recovery>.57,'separate hands after the active sweep');

// The guard starts from the stowed blades. Crossing the yaw seam used to
// spin a wrist by more than a right angle in a single ten-millisecond step.
{
 const {mesh,u,s,step}=rig(0,100);
 const previous=[u.weaponL.quaternion.clone(),u.weapon.quaternion.clone()];
 strike(mesh,'volley');s.parry=.68;
 for(let n=0;n<68;n++){
   step();s.parry-=.01;
   for(const [i,hand] of [u.weaponL,u.weapon].entries()){
     assert.ok(previous[i].angleTo(hand.quaternion)<.52,'continuous guard raise and release');
     previous[i].copy(hand.quaternion);
   }
 }
}
console.log('Four-pilot aim and posing passed. Rhea peak settled wrist',Math.round(largestWrist*180/Math.PI),
 'degrees. Lyra minimum hand separation (m), full double cut / late recovery',closest.toFixed(3),'/',recovery.toFixed(3));
