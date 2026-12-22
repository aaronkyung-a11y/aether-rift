import assert from 'node:assert/strict';
import {Box3,Vector3} from '../public/three.module.js';
import {createMech} from '../public/mech.js';
import {enemyMotion,impactMotion} from '../public/combat-motion.js';
import {setCity,wallReaction} from '../public/cover.js';
import {staggerHit,staggerPose,staggerWall} from '../public/stagger.js';

// Exercise every enemy silhouette, including the non-uniform thigh scales
// of the specialists and all four layouts of the commander's shoulders.
const variants=[[2,1.07],[6,1.17],[7,.96],[8,1.29],[9,.86],...[0,1,2,3].map(style=>[3,2.48,style])];
for(const [type,size,style=0] of variants){
 const mesh=createMech(type,size,style),u=mesh.userData;
 const foe={mesh,type,style,big:type===3,ace:type===6,attack:3,stun:0,tele:0,jet:0};
 const label='stagger '+type+' / '+style;
 const duration=foe.big?.98:type===8?1.48:1.34;
 mesh.position.set(3.4,0,-5.2);mesh.rotation.y=-.74;
 const root=mesh.position.clone(),facing=mesh.quaternion.clone();
 const joints=[u.neck,u.torso,...u.arms,...u.wings,...u.legs,...u.ankles,
   ...u.legs.map(hip=>hip.userData.knee),...u.arms.map(arm=>arm.userData.elbow)];
 const mounts=joints.map(part=>part.position.clone());
 let planted,last,maxDrop=0,lowestArm=0,deepestBend=0;
 impactMotion(mesh,new Vector3(.35,.06,-.87),1,true);
 for(let tick=1;tick<=108;tick++){
   const t=tick/108,age=t*duration;
   // Repeated hits must not snap a buckled enemy back to a standing pose.
   if(tick===43)impactMotion(mesh,new Vector3(.41,-.05,-.74),.7);
   if(tick===88)impactMotion(mesh,new Vector3(.91,-.2,.25),1,true);
   foe.breakTime=duration-age;
   foe.posture={remaining:foe.breakTime,refractory:tick===108?1:0};
   enemyMotion(foe,duration/108,root);
   const normal=tick===108?joints.map(j=>j.quaternion.clone()):null;
   staggerPose(mesh,age,duration);
   if(normal)for(const [i,joint] of joints.entries())assert.ok(joint.quaternion.equals(normal[i]),label+' final pose');
   u.actuate(age);mesh.updateMatrixWorld(true);
   assert.ok(mesh.position.equals(root)&&mesh.quaternion.equals(facing),label+' moved collider');
   for(const [i,joint] of joints.entries()){
     assert.ok(joint.position.equals(mounts[i]),label+' moved '+joint.name+' mount');
     assert.ok(Math.abs(joint.quaternion.length()-1)<1e-5,label+' invalid '+joint.name);
   }
   maxDrop=Math.max(maxDrop,-u.body.position.y);
   for(const leg of u.legs){
     const bend=leg.userData.knee.rotation.x;
     assert.ok(bend>0&&bend<2.28,label+' knee limits');
     deepestBend=Math.max(deepestBend,bend)
   }
   const now=u.ankles.map(a=>a.getWorldPosition(new Vector3()));
   if(last&&t>.79){
     for(const [i,pos] of now.entries())assert.ok(pos.distanceTo(last[i])/size<.26,label+' recovery foot snapped');
   }
   last=now;
   if(t>=.18&&t<=.77){
     planted??=now;
     for(const [i,a] of u.ankles.entries()){
       assert.ok(now[i].distanceTo(planted[i])<1e-4,label+' planted ankle slid');
       const sole=new Box3().setFromObject(a,true).min.y;
       assert.ok(Math.abs(sole)<1e-4,label+' ground contact '+sole)
     }
     lowestArm=Math.max(lowestArm,
       (u.arms[0].userData.elbow.getWorldPosition(new Vector3()).y-u.arms[1].userData.elbow.getWorldPosition(new Vector3()).y)/size)
   }
 }
 assert.ok(maxDrop>(foe.big?.83:1.18)&&maxDrop<(foe.big?1.05:1.78),label+' compression');
 assert.ok(deepestBend>(foe.big?1.31:1.62),label+' catch');
 assert.ok(lowestArm>.35,label+' shoulder separation');
 for(let tick=0;tick<54;tick++)enemyMotion(foe,1/75,root);
 assert.ok(Math.abs(u.body.position.y)<.1,label+' did not recover');
 // Against the two opposite faces of a real District 9 building, keep
 // the soles clear and track the rebound in the chassis' local frame.
 setCity(true);
 const radius=foe.big?2.27:type===8?1.56:type===9?.95:1.17;
 for(const [sign,yaw,when] of [[1,0,.03],[-1,0,.03],[1,Math.PI/2,.03],[-1,Math.PI/2,.03],[1,-Math.PI/4,.43]]){
   const edge=-17+sign*2.5,wallX=edge+sign*radius;
   mesh.rotation.y=yaw;
   mesh.position.set(wallX+sign*.07,0,1);
   const previous=mesh.position.clone(),rotation=mesh.quaternion.clone();
   const sample=age=>{
     foe.breakTime=duration-age;
     enemyMotion(foe,1/90,previous);
     staggerPose(mesh,age,duration);
     mesh.updateMatrixWorld(true);
     return u.ankles.map(a=>a.getWorldPosition(new Vector3()))
   };
   const before=sample(duration*when-1/90);
   mesh.position.x=wallX-sign*.04;
   const hit=wallReaction(mesh.position,radius,previous,new Vector3(-sign*11,0,0));
   assert.equal(hit.normal.x,sign,label+' wall normal');
   const fixed=mesh.position.clone();
   staggerWall(mesh,hit.normal,hit.speed,duration*when,radius);
   impactMotion(mesh,hit.normal,1);
   const first=sample(duration*when);
   if(when>.4)for(const [i,pos] of first.entries())
     assert.ok(pos.distanceTo(before[i])<.09,label+' late wall contact snapped');
   previous.copy(fixed);
   let feet;
   for(const t of [.22,.36,.51,.60,.74]){
     if(t<when)continue;
     const now=sample(t*duration);
     feet??=now;
     for(const [i,a] of u.ankles.entries()){
       const box=new Box3().setFromObject(a,true);
       assert.ok(Math.abs(box.min.y)<1e-4,label+' sole left ground');
       assert.ok(sign>0?box.min.x>=edge:box.max.x<=edge,label+' boot crossed facade');
       assert.ok(now[i].distanceTo(feet[i])<1e-4,label+' boot slid after impact');
       const bend=u.legs[i].userData.knee.rotation.x;
       assert.ok(bend>0&&bend<2.28,label+' wall knee limits')
     }
     assert.ok(mesh.position.equals(fixed)&&mesh.quaternion.equals(rotation),label+' wall moved collider');
     if(t===.51&&yaw===0){
       assert.ok(sign*(now[0].z-now[1].z)>.5*size,label+' wrong supporting foot');
       assert.ok(sign*u.torso.rotation.z<-.15,label+' torso leaned into wall');
       assert.ok(sign*(u.torso.getWorldPosition(new Vector3()).x-fixed.x)>.1*size,label+' pelvis loaded wrong side')
     }
     if(t===.51&&yaw===Math.PI/2)
       assert.ok(sign*(u.body.position.z+.525*(foe.big?.59:type===8?.79:type===6||type===9?1.08:1))>.15,label+' longitudinal response')
   }
   let prior=feet;
   for(let tick=75;tick<100;tick++){
     const now=sample(duration*tick/100);
     for(const [i,pos] of now.entries())assert.ok(pos.distanceTo(prior[i])/size<.26,label+' wall recovery snapped');
     prior=now
   }
 }
 // World-space shots must pick the correct leg after a yaw change.
 // Sample the real rig through a second hit and recovery, including a
 // wall that arrives before and after the boots have stopped moving.
 for(const hz of [30,60,144]){
   for(const [x,z,wallAt] of [[1,0],[-1,0],[0,1],[0,-1],[-.6,.8],[.6,-.8],[-1,0,.035],[1,0,.41]]){
     const note=label+' '+hz+' Hz, impulse '+[x,z,wallAt];
     const edge=-17-x*2.5;
     setCity(!!wallAt);
     mesh.rotation.y=wallAt?0:hz===30?Math.PI/2:hz===60?-.84:Math.PI;
     mesh.position.set(wallAt?edge-x*radius:3.4,0,wallAt?1:-5.2);
     const base=mesh.position.clone(),rotation=mesh.quaternion.clone();
     const dir=new Vector3(x,.2,z).applyQuaternion(rotation);
     impactMotion(mesh,dir,1,true);
     staggerHit(mesh,dir);
     const side=x?Math.sign(x):-z,foot=side===1?1:0;
     const local=part=>mesh.worldToLocal(part.getWorldPosition(new Vector3()));
     let feet,prior,checked=false;
     const frames=Math.ceil(hz*duration);
     for(let n=1;n<=frames;n++){
       const age=Math.min(n/hz,duration),t=age/duration;
       if(wallAt&&n===Math.ceil(hz*duration*wallAt)){
         const normal=new Vector3(-x,0,0);
         staggerWall(mesh,normal,10,age,radius);
         impactMotion(mesh,normal,1)
       }
       if(n===Math.round(frames*.32))impactMotion(mesh,dir.clone().negate(),.61);
       foe.breakTime=duration-age;
       foe.posture={remaining:foe.breakTime,refractory:n===frames?1:0};
       enemyMotion(foe,1/hz,base);
       const normal=n===frames?joints.map(j=>j.quaternion.clone()):null;
       staggerPose(mesh,age,duration);
       if(normal)for(const [i,joint] of joints.entries())assert.ok(joint.quaternion.equals(normal[i]),note+' final pose');
       assert.ok(mesh.position.equals(base)&&mesh.quaternion.equals(rotation),note+' collider');
       const now=u.ankles.map(local),knees=u.legs.map(h=>h.userData.knee.rotation.x);
       for(const angle of knees)assert.ok(angle>0&&angle<2.28,note+' knee');
       if(t>.18&&t<.77){
         feet??=now;
         for(const [i,a] of now.entries())assert.ok(a.distanceTo(feet[i])<1e-4,note+' planted slip');
       }
       if(t>.79)for(const [i,a] of now.entries())assert.ok(a.distanceTo(prior[i])<.35,note+' return snap');
       prior=now;
       if(n===Math.round(.092*frames)&&!wallAt){
         assert.ok(now[foot].y>now[1-foot].y+.045,note+' wrong catching step');
         if(!x)assert.ok(z*u.torso.rotation.x>.12,note+' axial shock');
         if(!z)assert.ok(-x*u.torso.rotation.z>.15,note+' lateral shock')
       }
       if(n===Math.round(.59*frames)){
         checked=true;
         mesh.updateMatrixWorld(true);
         for(const a of u.ankles){
           const box=new Box3().setFromObject(a,true);
           assert.ok(Math.abs(box.min.y)<1e-4,note+' ground');
           if(wallAt)assert.ok(x>0?box.max.x<=edge:box.min.x>=edge,note+' facade')
         }
         const center=local(u.torso);
         if(wallAt){
           assert.ok(-side*center.x>.15,note+' chest against wall');
           assert.ok(side*u.torso.rotation.z>.13,note+' wall roll')
         }else{
           assert.ok(knees[foot]>knees[1-foot]+.08,note+' weight on wrong knee');
           assert.ok(side*center.x>.17,note+' body missed support');
           if(!x)assert.ok(z*center.z>.26&&z*now[foot].z>.43,note+' axial catch');
           if(!z)assert.ok(side*center.x>.32&&-side*u.torso.rotation.z>.25,note+' lateral catch')
         }
       }
     }
     assert.ok(checked);
   }
 }
 setCity(false);
 mesh.removeFromParent()
}
console.log('Directional breaks at 30/60/144 Hz, wall reaction and recovery passed for all '+variants.length+' frames');
