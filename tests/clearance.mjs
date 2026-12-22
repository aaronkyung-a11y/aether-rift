import assert from 'node:assert/strict';
import {Vector3} from '../public/three.module.js';
import {createMech} from '../public/mech.js';
import {combatMotion,strike} from '../public/combat-motion.js';
import {foldArmor,prepareArmor} from '../public/clearance.js';
import {setCity} from '../public/cover.js';
import {blocks} from '../public/city.js';

setCity(true);
const wall=blocks[0],right=wall.x+wall.w/2,back=wall.z+wall.d/2;
const sites=[
 ['left',right+1.28,0,wall.z,0],
 ['right',right+1.28,0,wall.z,Math.PI],
 ['corner',right+1.28,0,back+1.28,0],
 ['opposite corner',right+1.28,0,back+1.28,Math.PI/2],
 ['rear',wall.x,0,back+1.28,0],
 ['roof',right-.1,wall.h,wall.z,0]
];
const parts=['armCap','wing','featherBank','mantle'];
const v=new Vector3();
// Independent full-mesh check. Measure the deepest vertex inside the
// building, in horizontal metres to its nearest side, at the actual pose.
function measure(hero){
 hero.updateMatrixWorld(true);
 return parts.map(name=>{
   let deepest=0;
   for(const side of [-1,1]){
     const mesh=hero.getObjectByName(name+side+'Plates');
     if(!mesh)continue;
     const a=mesh.geometry.attributes.position;
     for(let i=0;i<a.count;i++){
       v.fromBufferAttribute(a,i).applyMatrix4(mesh.matrixWorld);
       if(v.y>wall.h||v.y<0)continue;
       deepest=Math.max(deepest,Math.min(wall.w/2-Math.abs(v.x-wall.x),wall.d/2-Math.abs(v.z-wall.z)))
     }
   }
   return +deepest.toFixed(3)
 })
}
function test(id,hz,site){
 const hero=createMech([0,1,4,5][id]),u=hero.userData;
 const [name,x,y,z,yaw]=site,dt=1/hz;
 const rear=id===0&&name==='rear',last=[0,0];
 hero.position.set(x,y,z);hero.rotation.y=yaw;
 const state={v:new Vector3(),aimPoint:new Vector3(.1,3,15),thrust:0};
 for(let i=1;i<=hz;i++){
   const stance=combatMotion(hero,id,state,dt,hero.position);
   u.actuate(i*dt,0,stance,false);
   const before=i===hz&&measure(hero);
   const open=rear&&u.wings.map(wing=>wing.quaternion.clone());
   const roof=name==='roof'&&[...u.wings,...u.arms.map((arm,k)=>arm.getObjectByName('armCap'+(k?1:-1)))];
   const neutral=roof&&roof.map(node=>node.quaternion.clone());
   foldArmor(hero,dt);
   if(rear)for(const [k,wing] of u.wings.entries()){
     const angle=wing.quaternion.angleTo(open[k]);
     assert.ok(Math.abs(angle-last[k])<=9*dt+.00001,'no snap when opening vanes');
     assert.ok(Math.abs(wing.rotation.y)<.85,'limit forward wing travel');
     last[k]=angle
   }
   if(roof)for(const [k,node] of roof.entries())assert.ok(node.quaternion.equals(neutral[k]),'no fold above roof');
   if(i===hz){
     const after=measure(hero);
     const tag=[id,hz,name].join('/');
     if(id===0&&hz===60)console.log(tag,parts.join('/'),before,'->',after);
     if(name==='roof'){
       assert.deepEqual(before,[0,0,0,0]);
       assert.deepEqual(after,before)
     }else{
       if(name==='left'||name==='right'){
         assert.ok(before[0]>.7&&after[0]<before[0]-.1,tag+' shoulder');
         if(!id)assert.ok(after[0]<.55,tag+' Lyra cap')
       }
       if(!id||id===2){
         assert.ok(before[1]>.5&&after[1]<before[1]*.4,tag+' wing');
         if(!id){
           if(rear||name.includes('corner')){
             assert.ok(after[1]<.25&&after[2]<.16&&after[3]<.03,tag+' rear clearance')
           }
           assert.ok(before[2]>1&&after[2]<before[2]*.4,tag+' vane');
           assert.ok(before[3]>1&&after[3]<before[3]*.4,tag+' mantle')
         }
       }else assert.equal(before[1],after[1],tag+' powered mount')
     }
   }
 }
 hero.removeFromParent()
}
// Approach the right wall, turn under fire, then leave it. Do not refresh
// the entire scene graph before folding. Verify matrices against a second
// mech running only the original motion rig, including the aiming pass.
function moving(id,hz){
 const type=[0,1,4,5][id],a=createMech(type),b=createMech(type);
 prepareArmor(a);
 const dt=1/hz,u=a.userData;
 const state={v:new Vector3(),aimPoint:new Vector3(-.1,4,20),thrust:.4,firing:true};
 const nodes=[a,u.body,u.torso,u.neck,...u.arms,u.weapon,u.weaponL,u.muzzle,u.muzzleL,...u.hardware].filter(Boolean);
 const tracked=nodes.map(node=>[node,node===a?b:b.getObjectByName(node.name)]);
 const cap=a.getObjectByName('armCap1'),base=b.getObjectByName('armCap1');
 let last=0,max=0;
 for(let n=1;n<=hz*3;n++){
   const t=n*dt,prev=a.position.clone();
   const x=right+1.28+Math.max(0,.8-t,t-1.4)*9;
   state.v.x=n===1?0:(x-prev.x)*hz;
   for(const hero of [a,b]){
     hero.position.set(x,0,wall.z);
     hero.rotation.y=Math.PI+.3*Math.sin(t*4);
     if(n===hz)strike(hero,'primary');
     const stance=combatMotion(hero,id,state,dt,n===1?hero.position:prev);
     hero.userData.actuate(t,0,stance,false)
   }
   foldArmor(a,dt);
   a.updateMatrixWorld(true);b.updateMatrixWorld(true);
   for(const [node,ref] of tracked)assert.ok(node.matrixWorld.equals(ref.matrixWorld),node.name+' gameplay transform');
   const angle=cap.quaternion.angleTo(base.quaternion);
   assert.ok(Math.abs(angle-last)<=9*dt+.00001,'rate-limited correction');
   max=Math.max(angle,max);last=angle
 }
 assert.ok(max>.35&&last<.001,'fold and restore the live pose');
 for(const side of [-1,1]){
   for(const part of ['wing','armCap']){
     const name=part+side;
     assert.ok(a.getObjectByName(name).matrixWorld.equals(b.getObjectByName(name).matrixWorld),'no drift after release')
   }
 }
 a.removeFromParent();b.removeFromParent()
}
for(const id of [0,1,2,3])for(const hz of [30,60,144]){
 for(const site of sites)test(id,hz,site);
 moving(id,hz)
}
console.log('District 9 armor, corner, roof and moving weapon checks passed at 30/60/144 Hz');
