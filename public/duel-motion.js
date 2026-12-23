import {bound} from './field.js';
import {traceLaser,emitLaser} from './laser.js';
// The network carries root motion and action counters. The receiver rebuilds
// the normal pilot rig locally, without ever simulating opponent damage.
import {Vector3} from './three.module.js';
import {combatMotion,strike} from './combat-motion.js';
import {beginCut,sweep} from './blades.js';
import {blocked,moveSuit,steer} from './cover.js';
import {audio} from './audio.js';
const V=()=>new Vector3(),rad=x=>Math.atan2(Math.sin(x),Math.cos(x)),pct=x=>Math.round(100*x);
const BOOST=1,FIRE=2,INV=4,PARRY=8,FORT=16,ULT=32,SIDE=64,HOT=128,LEFT=256,AIM=2048;
const HZ=15,STEP=1/HZ,STALE=.8,LEAD=.095,TAIL=LEAD-STEP;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,Number.isFinite(v)?v:0));
export function makeDuel(link){
 const rival=link.rival,id=[0,1,4,5].indexOf(rival.type);
 return {link,id,rival,n:0,elapsed:0,out:{b:0,e:0,g:0,i:0,j:0,k:0,c:0},
  goal:V(),velocity:V(),age:0,samples:[],cursor:0,interval:STEP,jitter:0,recovering:false,
  remote:{v:V(),aimPoint:V(),thrust:0,boostKick:0}};
}
export function snapshot(d,hero,s,target){
 const p=hero.position;
 const f=(s.dashing?BOOST:0)|(s.firing?FIRE:0)|(s.inv>0?INV:0)|(s.parry>0?PARRY:0)|(s.fort>0?FORT:0)|
   (s.ult>0?ULT:0)|(s.side>0?SIDE:0)|(s.hot>0?HOT:0)|(s.left?LEFT:0)|((s.chain||0)<<9)|(target?AIM:0);
 d.link.snapshot({x:pct(p.x)/100,y:pct(p.y)/100,z:pct(p.z)/100,yaw:Math.round(rad(hero.rotation.y)*1000)/1000,
   n:++d.n,f,a:pct(s.strafe),d:pct(s.charge),h:Math.round(1000*s.slash),...d.out});
}
// Keep the sequence watermark when the connection stalls. Delayed relay
// copies must not restart prediction, animations or a gravity pull.
export function resetRival(d){
 d.recovering=true;d.seen=d.input;d.age=Math.max(d.age,STALE);
 d.samples.length=0;d.interval=STEP;d.jitter=0;
 d.velocity.set(0,0,0);d.remote.v.set(0,0,0);
 d.remote.cut=null;d.remote.dashing=d.remote.firing=false;
 d.remote.boostKick=d.remote.thrust=d.remote.slash=d.remote.charge=0;
 d.drag=0;d.anchor=null;
 if(d.unit)d.unit.route=null
}
export function acceptPose(d,p){
 const from=d.input;
 if(!p||![p.x,p.y,p.z,p.yaw].every(Number.isFinite)||!Number.isSafeInteger(p.n)||p.n<=(from?.n||0)||p.n>1e6)return;
 // The sender numbers snapshots at 15 Hz. Keep this timeline independent
 // of receive cadence, including when both peer and relay deliver a pose.
 const gap=(p.n-(from?.n||0))/HZ;
 if(!d.recovering&&(gap>=STALE||d.age>=STALE))resetRival(d);
 if(from&&!d.recovering){
  d.interval+=.18*(Math.min(.22,gap)-d.interval);
  d.jitter+=.16*(Math.min(.12,Math.abs(d.age-gap))-d.jitter);
  d.velocity.set(p.x-from.x,p.y-from.y,p.z-from.z).multiplyScalar(1/gap).clampLength(0,60);
  // A brief application pause can skew the sender and display clocks.
  d.cursor=clamp(d.cursor,p.n/HZ-.26,p.n/HZ+LEAD);
 }else d.cursor=p.n/HZ-.04;
 d.goal.set(p.x,p.y,p.z);d.age=0;
 const sample={x:p.x,y:p.y,z:p.z,yaw:p.yaw,n:p.n,f:p.f|0,
  a:clamp(p.a,-100,100),d:clamp(p.d,0,100),h:clamp(p.h,0,460),c:clamp(p.c,0,100)};
 // Counters are cumulative for this room. A resumed pose is a baseline,
 // not a request to replay every action since the last visible frame.
 for(const key of ['b','e','g','i','j','k'])sample[key]=Math.max(from?.[key]||0,clamp(p[key],0,1e6));
 if(d.recovering){d.seen=sample;d.remote.dashing=!!(sample.f&BOOST);d.recovering=false}
 d.input=sample;
 d.samples.push(sample);if(d.samples.length>6)d.samples.shift()
}
function moveRival(d,dt,prev){
 const latest=d.input,queue=d.samples,e=d.unit,m=e.mesh;
 if(!queue.length)return;
 // About 40 ms for a clean peer connection, up to 135 ms for a jittery
 // relay. Slew the playback clock rather than jumping on packet arrival.
 const lag=Math.min(.135,.04+.72*(d.interval-STEP)+d.jitter);
 const error=latest.n/HZ+d.age-lag-(d.cursor+dt);
 d.cursor+=dt*(1+clamp(error*4,-.22,.3));
 while(queue.length>1&&queue[1].n/HZ<=d.cursor)queue.shift();
 const [a,b]=queue,target=V().copy(a);
 let yaw=a.yaw;
 if(b){
   const t=clamp((d.cursor*HZ-a.n)/(b.n-a.n),0,1);
   target.lerp(b,t);yaw+=rad(b.yaw-a.yaw)*t
 }else{
   // Run out of samples gracefully. Coast for at most 95 ms of travel
   // and settle back to the last measured point when the feed goes quiet.
   const lead=Math.max(0,d.cursor-a.n/HZ);
   const coast=lead<STEP?lead:LEAD-TAIL*Math.exp(-(lead-STEP)/TAIL);
   target.addScaledVector(d.velocity,coast*clamp((.55-d.age)/.25,0,1))
 }
 bound(target);target.y=clamp(target.y,0,8.5);
 // Reconciliation across a missing corner must respect the same hull
 // and street geometry as local driving, even after a long suspension.
 if(prev.distanceToSquared(target)>4&&blocked(prev,target,1.2)){
   const corner=steer(e,target,1.26,dt);
   if(corner)target.set(corner.x,Math.max(prev.y,target.y),corner.z)
 }else e.route=null;
 const delta=target.sub(prev).multiplyScalar(1-Math.exp(-dt*38));
 delta.clampLength(0,78*Math.min(dt,.04));
 m.position.add(delta);moveSuit(m.position,prev);
 m.rotation.y+=rad(yaw-m.rotation.y)*(1-Math.exp(-dt*32))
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
 if(!p||!(dt>0))return;
 d.age+=dt;
 const live=d.age<.58,f=live?p.f:0;
 moveRival(d,dt,prev);
 r.v.copy(m.position).sub(prev).multiplyScalar(1/dt).clampLength(0,60);
 if(!r.dashing&&(f&BOOST)){r.boostKick=1;audio.sfx('jet',pan)}
 r.boostKick=Math.max(0,r.boostKick-dt/.38);r.thrust=Math.max(0,r.thrust-dt*7);
 r.dashing=!!(f&BOOST);r.strafe=live?p.a/100:0;r.firing=!!(f&FIRE);r.charge=live?p.d/100:0;
 r.parry=+(!!(f&PARRY));r.fort=+(!!(f&FORT));r.ult=+(!!(f&ULT));r.side=+(!!(f&SIDE));r.hot=+(!!(f&HOT));r.chain=f>>9&3;
 r.slash=Math.max(0,p.h/1000-d.age);
 if(!live)d.seen=p;
 else if(d.seen!==p)remoteAction(d,e,p,player,fx,sig,pan,onBlock);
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
