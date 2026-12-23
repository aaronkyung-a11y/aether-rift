import {bound} from './field.js';
import {traceLaser,emitLaser} from './laser.js';
// The network carries root motion and action counters. The receiver rebuilds
// the normal pilot rig locally, without ever simulating opponent damage.
import {Vector3} from './three.module.js';
import {combatMotion,strike} from './combat-motion.js';
import {beginCut,sweep} from './blades.js';
import {blocked,repel} from './cover.js';
import {audio} from './audio.js';
const V=()=>new Vector3(),rad=x=>Math.atan2(Math.sin(x),Math.cos(x)),pct=x=>Math.round(100*x);
const BOOST=1,FIRE=2,INV=4,PARRY=8,FORT=16,ULT=32,SIDE=64,HOT=128,LEFT=256,AIM=2048;
export function makeDuel(link){
 const rival=link.rival,id=[0,1,4,5].indexOf(rival.type);
 return {link,id,rival,n:0,elapsed:0,out:{b:0,e:0,g:0,i:0,j:0,k:0,c:0},
  goal:V(),velocity:V(),age:0,remote:{v:V(),aimPoint:V(),thrust:0,boostKick:0}};
}
export function snapshot(d,hero,s,target){
 const p=hero.position;
 const f=(s.dashing?BOOST:0)|(s.firing?FIRE:0)|(s.inv>0?INV:0)|(s.parry>0?PARRY:0)|(s.fort>0?FORT:0)|
   (s.ult>0?ULT:0)|(s.side>0?SIDE:0)|(s.hot>0?HOT:0)|(s.left?LEFT:0)|((s.chain||0)<<9)|(target?AIM:0);
 d.link.snapshot({x:pct(p.x)/100,y:pct(p.y)/100,z:pct(p.z)/100,yaw:Math.round(rad(hero.rotation.y)*1000)/1000,
   n:++d.n,f,a:pct(s.strafe),d:pct(s.charge),h:Math.round(1000*s.slash),...d.out});
}
export function acceptPose(d,p){
 if(!p||![p.x,p.y,p.z,p.yaw,p.n].every(Number.isFinite)||p.n<=(d.input?.n||0))return;
 const from=d.input;
 if(from){
  // Packet numbers count 15 Hz samples, not requests. A delayed poll can
  // contain several frames of motion; never apply its velocity indefinitely.
  d.velocity.set(p.x-from.x,p.y-from.y,p.z-from.z).multiplyScalar(15/(p.n-from.n)).clampLength(0,55);
 }
 d.goal.set(p.x,p.y,p.z);d.age=0;
 // Optional animation data must never inject NaN into the rig or the camera.
 d.input={...p,a:(p.a||0),d:Math.min(p.d||0,100),h:Math.min(p.h||0,460),c:Math.min(p.c||100,100)};
}
export function armorFactor(d){
 const f=d.input?.f||0;
 if(d.age<.42&&(f&(INV|PARRY))){d.out.j++;return 0}
 return d.age>.6 ? 1 : (f&FORT) ? .34 : (f&ULT) ? .65 : 1;
}
function remoteAction(d,e,p,player,fx,sig,pan,onBlock){
 const r=d.remote,m=e.mesh,u=m.userData,id=d.id,t=d.rival.tint,prev=d.seen||{};
 const changed=key=>p[key]>(prev[key]||0);
 const origin=m.position.clone();origin.y+=4.17;
 const clear=!blocked(origin,player);
 if(changed('j'))onBlock();
 if(id===0&&changed('i')){strike(m,'counter');r.cut=beginCut('double');audio.sfx('deflect',pan)}
 if(changed('e')){
  strike(m,'volley');audio.sfx(['deflect','gravity','enemy','swarm'][id],pan);
  if(id===0)fx.burst(origin,'sync',t,.55);
  if(clear&&id===1){sig.emit('vortex',origin,player,t);d.anchor=player.clone();d.drag=.95}
  if(clear&&id===2)sig.emit('inferno',origin,player,t,.68);
  if(clear&&id===3){
   sig.salvo(u.podL.getWorldPosition(V()),u.podR.getWorldPosition(V()),player);
  }
 }
 if(changed('g')){
  strike(m,'skill');
  if(id===0)r.cut=beginCut('rush');
  if(id===3){
   const from=m.position.clone();from.y+=3.99;
   emitLaser(m,traceLaser(from,player),'#ff4520',fx,sig);
  }else fx.burst(m.position,id===1?'sync':'boost',t,.7);
  audio.sfx(['boost','heavy','vent','rail'][id],pan);
 }
 if(changed('k')){fx.burst(origin,'ult',t,.7);audio.sfx('ult',pan)}
 if(p.f&ULT&&clear&&changed('b')&&id===3)sig.emit('nova',player.clone().add(V().set(0,21,0)),player,t,1.17);
 if(changed('b')){
  const side=p.f&LEFT?-1:1;
  strike(m,'primary',side,(p.c||100)/100);r.thrust=1;
  if(id===0)r.cut=beginCut(r.ult?(r.chain===3?'finish':'fury'):r.chain===3?'double':'slash',side<0);
  else{
   const aimed=clear&&(p.f&AIM),goal=aimed?player:origin.clone().addScaledVector(V().set(Math.sin(p.yaw),0,Math.cos(p.yaw)),62);
   if(!blocked(origin,goal)){
    const guns=id===3?[u.podL,u.podR]:[side<0?u.muzzleL:u.muzzle];
    for(const gun of guns){
     const muzzle=gun.getWorldPosition(V());
     fx.burst(muzzle,'muzzle',t,id===1?.9:.4);
     if(id===1)sig.emit('rail',muzzle,goal,'#ff4520',1);
     else sig.tracer(muzzle,goal,id===3?'drone':'twin',true);
    }
   }
   audio.sfx(id===1?'rail':id===3?'drone':'enemy',pan);
  }
 }
 d.seen=p;
}
export function stepRival(d,dt,worldTime,player,fx,sig,pan,onBlock){
 const e=d.unit,p=d.input,m=e.mesh,u=m.userData,r=d.remote,prev=m.position.clone();
 e.hit=Math.max(0,e.hit-dt*6);e.stun=Math.max(0,e.stun-dt);
 if(e.afterTime>0)e.afterTime-=dt;else e.afterHp=Math.max(e.hp,(e.afterHp||e.hp)-e.max*dt*1.74);
 if(!p)return;
 d.age+=dt;
 const f=d.age<.58?p.f:0;
 const target=d.goal.clone().addScaledVector(d.velocity,Math.min(.076,d.age)*Math.max(0,1-d.age*2));
 bound(target);
 target.y=Math.max(0,Math.min(8.5,target.y));
 m.position.lerp(target,1-Math.exp(-dt*23));
 repel(m.position,1.28);
 m.rotation.y+=rad(p.yaw-m.rotation.y)*(1-Math.exp(-dt*24));
 r.v.copy(m.position).sub(prev).multiplyScalar(1/dt).clampLength(0,60);
 if(!r.dashing&&(f&BOOST)){r.boostKick=1;audio.sfx('jet',pan)}
 r.boostKick=Math.max(0,r.boostKick-dt/.38);r.thrust=Math.max(0,r.thrust-dt*7);
 r.dashing=!!(f&BOOST);r.strafe=p.a/100;r.firing=!!(f&FIRE);r.charge=p.d/100;
 r.parry=+(!!(f&PARRY));r.fort=+(!!(f&FORT));r.ult=+(!!(f&ULT));r.side=+(!!(f&SIDE));r.hot=+(!!(f&HOT));r.chain=f>>9&3;
 r.slash=Math.max(0,p.h/1000-d.age);
 if(d.seen!==p)remoteAction(d,e,p,player,fx,sig,pan,onBlock);
 if(f&AIM){
  const look=r.aimPoint.copy(player).sub(m.position),c=Math.cos(m.rotation.y),s=Math.sin(m.rotation.y);
  look.set(look.x*c-look.z*s,look.y,look.z*c+look.x*s);
 }else r.aimPoint.set(0,4,64);
 const airy=m.position.y>.05||r.dashing||r.side>0||r.slash>0,thrust=r.dashing||r.ult>0?1:0;
 for(const jet of u.thrusters){jet.visible=airy||!!thrust;jet.scale.y=.73+thrust*1.75}
 // Use the interpolated movement seen here, independent of packet cadence.
 const stance=combatMotion(m,d.id,r,dt,prev);
 u.actuate(worldTime,thrust,stance,airy);
 if(r.cut&&!sweep(r.cut,dt,m,[],fx,d.rival.tint,null,key=>audio.sfx(key,pan)))r.cut=null;
 if(r.dashing||r.slash>.17||r.side>0)for(const jet of u.thrusters)fx.exhaust(jet.getWorldPosition(V()),r.v,d.rival.tint);
}
