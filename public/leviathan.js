// Leviathan. The same five sockets drive the armature, the lock reticle,
// the hit capsules, the warnings and the origins of incoming fire.
import * as T from './three.module.js';
import {blocked,wallImpact} from './cover.js';
import {postureFor} from './posture.js';
import {buildFortress} from './leviathan-rig.js';
const V=(...a)=>new T.Vector3(...a);
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);


const noop=()=>{};
export function leviathan({scene,fx,sig,level=1,soft=false,announce=noop,sound=noop,take=noop,
                           onTargets=noop,onRelease=noop,onCrush=noop}){
 const rig=buildFortress(soft),root=rig.root;
 scene.add(root);
 let tilt=1,stage=1,elapsed=0,travel=0,fall=-1,fallen=false,
     active=[],aiming=null,cooldown=1.18,slot=0,cleared=false;
 const names=['좌현 주포','우현 주포','미사일 발사대','좌측 관절','우측 관절'];
 const all=rig.mounts.map((mount,i)=>{
   const size=[1.6,1.6,1.57,1.46,1.46][i],radius=size*1.2;
   const hp=Math.round([1150,1150,960,1275,1275][i]*[.74,1,1.18][level]);
   const mesh=new T.Group();
   mesh.name='Leviathan '+names[i];
   mesh.visible=false;
   const torso=new T.Group();torso.position.y=4.17*size;mesh.add(torso);
   const muzzle=mount.muzzle;
   mesh.userData={torso,muzzle,muzzleL:muzzle,mortars:[muzzle,muzzle],thrusters:[]};
   const e={mesh,label:names[i],hardpoint:i+1,size,radius,type:5,style:i===2?1:-1,big:false,
     hp,max:hp,alive:false,hit:0,stun:0,marks:0,tele:0,wait:0,cycle:0,offset:i*2,cd:Infinity,
     attack:i<2?1:2,recoil:V(),reboost:Infinity,rush:0,side:1,jet:0,bank:0,hover:0,aim:V()};
   e.posture=postureFor(e);
   return e
 });
 const max=all.reduce((v,e)=>v+e.max,0);
 function anchor(){
   root.updateMatrixWorld(true);
   for(const e of all){
     const mount=rig.mounts[e.hardpoint-1];
     mount.node.getWorldPosition(e.mesh.position);
     e.mesh.position.y-=4.17*e.size
   }
 }
 function deploy(next){
   stage=next;slot=0;cooldown=1.18;aiming=null;
   active=stage===2?all.slice(0,3):all.slice(3);
   for(const e of active){e.alive=true;rig.mounts[e.hardpoint-1].light.visible=true}
   anchor();onTargets(active.slice());
   announce(stage===2?'주포 2문과 미사일 발사대를 파괴하세요':'방어막 해제 · 양쪽 다리 관절을 노리세요',2);
   sound('boss',root.position)
 }
 function arm(){if(!cleared&&stage===1)deploy(2)}
 function hit(e,damage,impact){
   if(cleared||!e?.alive||!active.includes(e)||!(damage>0))return;
   const i=e.hardpoint-1,mount=rig.mounts[i];
   const p=mount.node.getWorldPosition(V());
   e.afterHp=Math.max(e.afterHp||0,e.hp);e.afterTime=.16;
   e.hp=Math.max(0,e.hp-damage);e.hit=1;
   if(e.hp>0){
     fx.burst(impact||p,'hit','#ffbc59',damage>150?.92:.46);
     sound(damage>150?'cut':'ricochet',p);
     return
   }
   e.alive=false;e.tele=0;
   if(aiming===e){aiming=null;cooldown=.82}
   if(i>=3)tilt=mount.s;
   rig.destroy(i);
   fx.burst(p,'explode','#ff802e',soft?.72:1.73);
   fx.burst(p,'smolder','#ab6136',1.32);
   sound('rupture',p);announce(e.label+' 파괴',.76)
 }
 function fire(e,eye){
   const mount=rig.mounts[e.hardpoint-1],from=mount.muzzle.getWorldPosition(V());
   if(e.attack===1){
     const axis=e.aim.clone().sub(from).normalize();
     const goal=e.aim.clone().addScaledVector(axis,20);
     const end=wallImpact(from,goal)||goal;
     sig.emit('laser',from,end,'#ff5321',soft?.78:1.56);
     fx.burst(from,'muzzle','#ffdd8c',1.63);
     fx.burst(end,'hit','#ff903c',.83);sound('heavy',from);
     const offset=eye.clone().sub(from),d=offset.dot(axis);
     if(d>=0&&d<end.distanceTo(from)&&offset.addScaledVector(axis,-d).length()<1.65&&!blocked(from,eye))
       take(159,from,e)
   }else{
     const mid=e.aim.clone().setY(.08),points=[mid];
     if(e.style===1){
       const axis=mid.clone().sub(e.mesh.position).setY(0).normalize();
       const side=V(-axis.z,0,axis.x);
       for(const sign of [-1,1])points.push(mid.clone().addScaledVector(side,10*sign))
     }
     let contact=null;
     for(const point of points){
       const wall=wallImpact(from,point),at=wall||point;
       if(e.style===1)sig.tracer(from,at,'drone',true);
       else sig.emit('shock',from,at,'#ff9427',6.7/18);
       fx.burst(at,e.style===1?'explode':'land','#ff7537',soft?.74:1.32);
       if(!wall&&flat(eye,point)<6.7&&eye.y<7.89&&!blocked(point,eye))contact=point
     }
     sound(e.style===1?'explode':'quake',mid);
     if(contact)take(e.style===1?168:132,contact,e)
   }
   mount.kick=1
 }
 function attack(dt,eye){
   if(!aiming){
     cooldown-=dt;
     if(cooldown>0)return;
     for(let j=0;j<active.length;j++){
       const e=active[slot++%active.length];
       if(!e.alive)continue;
       const origin=e.mesh.userData.torso.getWorldPosition(V());
       if(blocked(origin,eye))continue;
       aiming=e;e.cycle++;
       e.wait=e.tele=(e.attack===1?1.27:1.79)*[1.16,1,.89][level];
       e.aim.copy(eye);sound('alarm',origin);
       break
     }
     if(!aiming)cooldown=.34;
     return
   }
   const e=aiming;
   if(e.tele>e.wait*(e.attack===1?.49:.62))e.aim.copy(eye);
   e.tele=Math.max(0,e.tele-dt);
   if(!e.tele){
     aiming=null;cooldown=[1.26,.86,.57][level];fire(e,eye)
   }
 }
 function topple(dt){
   const before=fall;fall+=dt;
   const cross=t=>before<t&&fall>=t;
   // Fire runs up the spine as the two front bogies fold. The escape hatch
   // opens on a separate actuator only after the hull has grounded.
   for(const [i,t] of [.09,.53,.95,1.31,1.62].entries())if(cross(t)){
     const point=rig.vents[i].getWorldPosition(V());
     fx.burst(point,'explode','#ff973c',soft?.85:1.58+.13*i);
     sound(i===4?'crash':'explode',point)
   }
   if(cross(1.66)){
     for(const side of [-1,0,1]){
       const p=root.position.clone().add(V(12*side,.27,19));
       if(side)p.z=-68;
       fx.burst(p,'land','#cfb99a',2.3);if(side===tilt)onCrush(p)
     }
     sound('quake',root.position)
   }
   if(cross(2.35)){
     const from=rig.core.getWorldPosition(V());
     fx.burst(from,'sync','#60e6ff',1.7);
     sound('deploy',from)
   }
   if(cross(3.46)){
     stage=4;fallen=true;
     const spawn=root.position.clone().add(V(0,0,32));
     const origin=rig.core.getWorldPosition(V());
     sig.emit('rail',origin,spawn.clone().setY(7),'#73e8ff',1.74);
     fx.burst(spawn,'land','#ff9a39',1.87);sound('landing',spawn);
     onRelease(spawn)
   }
 }
 function update(dt,eye){
   if(cleared||!(dt>0))return;
   elapsed+=dt;
   if(!fallen){
     if(fall<0){
       // Diminishing drive as the two leading leg assemblies fail.
       const speed=stage===1?.76:stage===2?1.15:.63;
       travel=Math.min(25,travel+dt*speed);
       root.position.z=-95+travel;
       if(stage>1&&!active.some(e=>e.alive)){
         if(stage===2)deploy(3);
         else {fall=0;announce('레비아탄 전복 · 격납고 개방',2.4);sound('crash',root.position)}
       }
     }
     for(const e of active){
       e.hit=Math.max(0,e.hit-dt*7);
       if(e.afterTime>0)e.afterTime-=dt;
       else e.afterHp=Math.max(e.hp,(e.afterHp||0)-e.max*dt*1.8);
     }
   }
   rig.pose(dt,elapsed,travel,fall,all,tilt);
   anchor();
   if(fall>=0&&!fallen)topple(dt);
   else if(stage>1&&stage<4&&eye)attack(dt,eye)
 }
 function clear(){
   if(cleared)return;
   cleared=true;for(const e of all){e.alive=false;e.tele=0}
   root.removeFromParent();rig.dispose()
 }
 root.position.set(0,0,-95);rig.pose(0,0,0,-1,all);anchor();
 // Collision follows the moving chassis. Keep a gap in front of the
 // knees and lance sockets so Lyra can finish a thrust at contact range.
 const hull=[[0,-2,10.4],[-13,7.5,3.15],[13,7.5,3.15],[-17,-11,3.4],[17,-11,3.4]];
 function repel(p){
   let hit=false;
   for(const [x,z,r] of hull){
     const dx=p.x-x,dz=p.z-root.position.z-z,d=Math.hypot(dx,dz);
     if(d>=r)continue;
     p.x=x+(d?dx*r/d:0);p.z=root.position.z+z+(d?dz*r/d:r);hit=true
   }
   return hit
 }
 function occludes(eye,look){
   if(eye.y>35)return false;
   const axis=new T.Line3(eye,look);
   return hull.some(([x,z,r])=>{
     const c=V(x,eye.y,root.position.z+z);
     const p=axis.closestPointToPoint(c,true,V());
     return flat(c,p)<r-.4
   })
 }
 return {root,arm,hit,update,clear,max,repel,occludes,
   get stage(){return stage},get falling(){return fall>=0&&!fallen},
   get hp(){return all.reduce((sum,e)=>sum+e.hp,0)},
   get objective(){
     if(stage===1)return '호위 기체 섬멸';
     if(fall>=0&&!fallen)return '기동 정지 · 격납고 개방';
     if(stage===4)return '레비아탄 · 코어 기체 격파';
     const n=active.filter(e=>!e.alive).length;
     return stage===2?'주포 · 발사대 파괴  '+n+' / 3':'다리 관절 절단  '+n+' / 2'
   }
 }
}
