import assert from 'node:assert/strict';
import {Vector3} from '../public/three.module.js';
import {createMech} from '../public/mech.js';
import {combatMotion,enemyMotion,strike} from '../public/combat-motion.js';
import {staggerPose} from '../public/stagger.js';
import {beginCut,sweep} from '../public/blades.js';

const fx={bladeTrail(){},burst(){}};
const rates=[30,45,60,90,144],yaw=.79;
function opponent(scout,down){
 const size=scout?.86:1.07,mesh=createMech(scout?9:2,size);
 const e={mesh,size,scout,alive:true,posture:{remaining:down?.72:0}};
 mesh.rotation.y=yaw+Math.PI;
 enemyMotion(e,1/60,mesh.position);
 if(down)staggerPose(mesh,.62,1.34);
 mesh.removeFromParent();
 return e
}

// Pose a fresh rig for each replay. Hold the same separation on both runs
// so the flight assist, knockback and random crits cannot alter the result.
function swing(e,move,dy,range,hz,aim){
 const hero=createMech(0),u=hero.userData,dt=1/hz;
 const rush=move==='rush',double=move.startsWith('double')||move==='linked';
 const left=move==='left'||move==='double'||move==='linked';
 const cut=beginCut(rush?'rush':double?'double':'slash',left);
 cut.finisher=move==='linked';
 hero.rotation.y=yaw;
 hero.position.set(7,Math.max(0,-dy),-3);
 e.mesh.position.copy(hero.position).add(new Vector3(0,dy,range).applyQuaternion(hero.quaternion));
 const start=hero.position.clone(),facing=hero.quaternion.clone();
 const state={cut,bladeTarget:aim?e:null,v:new Vector3(),chain:double?3:left?1:2,thrust:0};
 const hands=cut.blades.map(side=>{
   const grip=side===1?u.weapon:u.weaponL,fx=side===1?u.bladeR:u.bladeFx;
   return {grip,fx,wrist:hero.getObjectByName('wrist'+side),mount:grip.position.clone()}
 });
 const hits=[],poses=[];
 strike(hero,rush?'skill':'primary',left?-1:1);
 for(let i=1;cut.age<=cut.total;i++){
   const t=i*dt;
   state.slash=rush?.46-t:0;
   state.boostKick=rush?Math.max(0,1-t/.38):0;
   const stance=combatMotion(hero,0,state,dt,start);
   u.actuate(t,0,stance,!!hero.position.y||rush);
   assert.ok(hero.position.equals(start)&&hero.quaternion.equals(facing));
   const tips=[];
   for(const {grip,fx,wrist,mount} of hands){
     assert.ok(grip.position.equals(mount)&&grip.quaternion.equals(wrist.quaternion));
     assert.ok(grip.getWorldPosition(new Vector3()).distanceTo(wrist.getWorldPosition(new Vector3()))<1e-6);
     if(t>=cut.open&&t<=cut.close){
       assert.ok(fx.visible);
       const guard=fx.getWorldPosition(new Vector3()),tip=grip.localToWorld(new Vector3(0,-.023,-4.49));
       assert.ok(Math.abs(guard.distanceTo(tip)-4.01)<1e-6,'rigid lit blade');
       assert.ok(tip.distanceTo(fx.localToWorld(new Vector3(0,-4.01,0)))<1e-6,'edge on rendered sword');
       tips.push(tip);
     }
   }
   poses[i]=tips;
   sweep(cut,dt,hero,[e],fx,'#fff',(_e,_damage,_kind,point)=>hits.push(point),()=>{});
 }
 hero.removeFromParent();
 assert.ok(hits.length<=1,'one wound per swing');
 return {hit:hits.length,poses}
}

const soldier=opponent(false,false),scout=opponent(true,true);
const cases=[[soldier,0],[soldier,-3],[soldier,5],[opponent(false,true),-1.5],[scout,0]];
let baseline=0,aimed=0,total=0,misses=0;
for(const hz of rates)for(const move of ['left','right','double','doubleR','rush']){
 for(const [e,dy] of cases)for(const range of [2.9,3.8,5.7,6.5]){
   const free=swing(e,move,dy,range,hz,false),locked=swing(e,move,dy,range,hz,true);
   baseline+=free.hit;aimed+=locked.hit;total++;
   assert.equal(locked.hit,1,[move,hz,dy,range,e.size].join('/'));
   if(e===soldier&&dy===0)assert.deepEqual(locked.poses,free.poses,'level swing unchanged');
 }
 for(const [dy,range] of [[0,9.5],[-8.5,5.5],[8.5,8.2]]){
   assert.equal(swing(soldier,move,dy,range,hz,true).hit,0,'outside natural reach');
   misses++;
 }
}
for(const hz of rates)assert.equal(swing(scout,'linked',0,3.3,hz,true).hit,1,'linked finisher on stagger');
assert.ok(aimed>baseline);
const normal=swing(soldier,'double',0,3.8,100,true).poses;
const linked=swing(soldier,'linked',0,3.8,100,true).poses;
for(const i of [0,1]){
 assert.ok(linked[12][i].y>normal[12][i].y+1,'raised windup');
 assert.deepEqual(linked[19][i],normal[19][i],'same crossing');
 assert.ok(linked[27][i].y<normal[27][i].y-1,'downward follow-through')
}
console.log('Lyra blade contacts at '+rates.join('/')+' Hz, free '+baseline+'/'+total+', aimed '+aimed+'/'+total+', out-of-reach misses '+misses);
