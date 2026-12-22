import assert from 'node:assert/strict';
import {Vector3,Group} from '../public/three.module.js';
import {moveSuit,suitFloor,groundAt,setCity,wallReaction} from '../public/cover.js';
import {beginCut,sweep} from '../public/blades.js';
import {clearance} from '../public/suspension.js';
const v=(...p)=>new Vector3(...p);
setCity(true);
const toe=v(-14.55,6,27.8);
assert.equal(groundAt(toe.x,toe.z),0,'dust and debris use real roof bounds');
assert.equal(suitFloor(toe),6);
assert.equal(clearance({position:toe},true),0);
for(const hz of [60,90,144]){
 const p=toe.clone(),vel=v(2,0,-1);
 let max=0,vy=0;
 for(let i=0;i<hz*.52;i++){
   const prev=p.clone();
   vy-=42/hz;
   p.addScaledVector(vel,1/hz);
   p.y+=vy/hz;
   moveSuit(p,prev,vel);
   if(suitFloor(p)===6){assert.equal(p.y,6);vy=0}
   max=Math.max(max,(p.x-prev.x)*hz);
   assert.equal(vel.x,2,'preserve outward momentum');
   assert.equal(vel.z,-1,'preserve tangent');
 }
 assert.ok(max<5.1,'no instantaneous ejection from roof '+hz+' Hz: '+max);
 assert.ok(p.y<4.5&&p.x>=-13.47,'clear the facade on descent');
}
for(const sign of [-1,1]){
 const p=v(-17+sign*3.55,0,1),prev=v(-17+sign*3.85,0,1),recoil=v(-sign*10,0,2);
 const hit=wallReaction(p,1.2,prev,recoil);
 assert.equal(hit.normal.x,sign);
 assert.equal(hit.speed,10);
 assert.equal(recoil.x,0);assert.equal(recoil.z,2);
}
const landing=v(-17,4.73,1);
assert.equal(wallReaction(landing,1.2,v(-17,4.8,1),v(1,0,2)),null);
assert.equal(landing.y,4.8);
const fx={bladeTrail(){},burst(){}};
function cut(y,base,collapsed,offset=0){
 const hero=new Group(),weapon=new Group();
 hero.position.y=offset;hero.add(weapon);
 weapon.position.y=y+.023;
 hero.userData={weapon,bladeR:{visible:true}};
 const enemy={alive:true,size:1,mesh:new Group(),posture:{remaining:collapsed?1:0}};
 enemy.mesh.position.set(0,base,-3.17);
 enemy.mesh.userData.body={position:{y:-1.45}};
 const swing=beginCut('slash');
 let count=0;
 for(let i=0;i<25;i++)sweep(swing,.01,hero,[enemy],fx,'#fff',()=>count++,()=>{});
 return count
}
for(const enabled of [true,false]){
 setCity(enabled);
 for(const off of [0,2,6]){
   assert.equal(cut(6,off,false,off),1);
   assert.equal(cut(6,off,true,off),0,'swing clears the low hull');
   assert.equal(cut(4,off,true,off),1,'only one hit per swing');
   assert.equal(cut(1,off+2,false,off),0);
   assert.equal(cut(3,off+2,false,off),1)
 }
}
console.log('Roof support, signed wall impacts and blade height tests passed');
