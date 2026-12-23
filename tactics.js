// A patrol shares a firing rhythm and a point of reference. State is held on
// live units, so a restart, wave change or checkpoint starts with a clean slate.
import {Vector3} from './three.module.js';
import {blocks} from './city.js';
import {cityEnabled,blocked} from './cover.js';
import {ENEMY_RADIUS} from './field.js';

const range=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const limit=x=>Math.max(-1,Math.min(1,x));
const ready=e=>!e.hop&&!e.tele&&!(e.rush>0||e.stun>0||e.breakTime>0);
const regular=e=>e.alive&&!e.big&&!e.hunter&&!e.drill&&!e.dummy;

// Search nearby corners rather than the whole route graph. A real hiding
// spot, a clear return shot and both walking segments must all be feasible.
// A sniper can peek from either end; no clipping or teleporting to cover.
export function findAmbush(e,eye,mates){
 const p=e.mesh.position,foot=p.clone().setY(.2),height=4.17*e.size,pad=e.radius+.08;
 let best=null,score=Infinity;
 for(const b of blocks){
   if(b.h<height+.1||range(p,b)>16)continue;
   for(let axis=0;axis<2;axis++){
     const face=axis?'x':'z',across=axis?'z':'x';
     const half=(axis?b.w:b.d)/2,width=(axis?b.d:b.w)/2;
     if(Math.abs(eye[face]-b[face])<half)continue;
     const back=b[face]+Math.sign(b[face]-eye[face])*(half+pad+.38);
     for(const dir of [-1,1])for(const inset of [3.3,1.4]){
       const seat=new Vector3(b.x,.2,b.z);
       seat[face]=back;seat[across]+=dir*Math.max(0,width-inset);
       const distance=range(foot,seat);
       if(distance>10||distance>=score||blocked(foot,seat,pad))continue;
       if(!blocked(seat.clone().setY(height),eye))continue;
       if(mates.some(a=>a!==e&&a.alive&&range(a.mesh.position,seat)<4))continue;
       for(const reach of [2.8,4.3,6.4,8.2]){
         const peek=seat.clone();peek[across]+=dir*reach;
         if(distance+reach>14||Math.hypot(peek.x,peek.z)>ENEMY_RADIUS-1||blocked(seat,peek,pad))break;
         if(range(peek,eye)<10||blocked(peek.clone().setY(height),eye,.58))continue;
         if(mates.some(a=>a!==e&&a.alive&&range(a.mesh.position,peek)<3.2))continue;
         const cost=distance+reach;
         if(cost<score){score=cost;best={seat,peek,phase:'in',hold:.53,ttl:3.85}}
         break
       }
     }
   }
 }
 return best
}

function advanceAmbush(e,eye,dt){
 const a=e.orders.plan,p=e.mesh.position;
 a.ttl-=dt;
 if(a.ttl<=0||!ready(e)||range(eye,p)<8||
    !blocked(a.seat.clone().setY(4.17*e.size),eye)||
    blocked(a.peek.clone().setY(4.17*e.size),eye))return null;
 if(a.phase==='in'&&range(p,a.seat)<.28)a.phase='hold';
 if(a.phase==='hold'&&(a.hold-=dt)<=0)a.phase='out';
 const out=a.phase==='out';
 e.orders.label=out?'기습':'엄폐';
 return out?a.peek:a.seat
}

function assign(group,team,boss,eye){
 // When the lead is lost, retain side assignments until a successor forms up.
 const pivot=boss||group.find(e=>!e.scout&&!e.sniper)||group[0];
 team.pivot=pivot;team.count=group.length;
 const lead=pivot.mesh.position;
 let left=0,right=0;
 for(const e of group){
   const p=e.mesh.position;
   const cross=(lead.x-eye.x)*(p.z-eye.z)-(lead.z-eye.z)*(p.x-eye.x);
   const wing=e===pivot?0:cross<0?-1:cross>0?1:left<=right?-1:1;
   const slot=wing<0?++left:wing>0?++right:0;
   const o=e.orders??={team,hp:e.hp,hideDelay:0,evade:0,dodgeDelay:0};
   // Stepped flank angles keep the second line out of the first one's wake.
   o.arc=wing*((e.sniper?.69:e.heavy?.84:e.scout?1.41:1.12)+(slot-1)*.58);
   o.wing=wing;
 }
}

export function coordinatePatrol(hostiles,eye,dt,difficulty){
 const group=hostiles.filter(regular);
 if(!group.length)return;
 const boss=hostiles.find(e=>e.big&&e.alive);
 const team=group.find(e=>e.orders)?.orders.team||{delay:0,shots:0,cover:0};
 if(team.count!==group.length||!team.pivot?.alive||group.some(e=>!e.orders))assign(group,team,boss,eye);
 team.delay-=dt;team.cover-=dt;
 const leader=team.pivot.mesh.position,axis=Math.atan2(leader.z-eye.z,leader.x-eye.x);
 let shooter=null;
 // A long wind-up yields the lane to the boss. A second attack may begin
 // near the end of a short warning, never over an existing rush.
 const waiting=team.delay>0||boss&&(boss.tele>0||boss.rush>0||boss.cd>0&&boss.cd<.14)||
   group.some(e=>e.rush>0||e.tele>[.05,.24,.34][difficulty]);
 for(const e of group){
   const p=e.mesh.position,o=e.orders,d=range(p,eye);
   // An observed hit opens a delayed sidestep once per recovery interval.
   // Never read a pilot's input, cut short a telegraph or dodge the first shot.
   o.dodgeDelay-=dt;
   if(e.hp<o.hp&&ready(e)&&e.cycle>0&&o.dodgeDelay<=0&&d>8&&e.cd>.62){
     o.evade=.89;o.dodgeDelay=e.heavy?6:4.6;
     e.reboost=Math.min(e.reboost,.21)
   }
   o.hp=e.hp;o.evade-=dt;o.hideDelay-=dt;
   if(!ready(e)){o.plan=o.waypoint=null;continue}
   const angle=axis+o.arc-Math.atan2(p.z-eye.z,p.x-eye.x);
   const error=Math.atan2(Math.sin(angle),Math.cos(angle));
   o.ideal=e.sniper?39:e.heavy?24:e.ace?7:e.scout?17:15;
   // The side vector in the combat loop is relative to the unit's inward
   // facing, the opposite sign to positive polar rotation about the pilot.
   o.strafe=o.wing?-limit(error*1.8):e.side*(e.sniper?.29:e.heavy?.32:.57);
   o.label=e.sniper?'저격':e.heavy?'제압':o.wing<0?'좌익':o.wing>0?'우익':'선봉';
   o.dodge=o.evade>0&&d>8&&e.cycle>0&&e.reboost<=dt&&e.cd>.34;
   if(cityEnabled&&!o.plan&&team.cover<=0&&o.hideDelay<=0&&!e.scout&&!e.heavy&&
      d>12&&d<53&&e.cd>.75&&(e.sniper||o.evade>0||e.cycle>0)){
     o.plan=findAmbush(e,eye,hostiles);
     o.hideDelay=o.plan?6:.55;
     if(o.plan)team.cover=3.85
   }
   o.waypoint=o.plan&&advanceAmbush(e,eye,dt);
   if(!o.waypoint)o.plan=null;
   else e.route=null;
   if(o.waypoint&&(o.plan.phase!=='out'||range(p,o.waypoint)>.38))continue;
   if(waiting||e.cd>dt||shooter&&shooter.cd<=e.cd)continue;
   const chest=p.clone();chest.y+=4.17*e.size;
   if(blocked(chest,eye))continue;
   if(cityEnabled){
     const muzzle=e.mesh.userData.muzzle.getWorldPosition(new Vector3());
     if(blocked(chest,muzzle)||blocked(muzzle,eye))continue;
   }
   shooter=e
 }
 if(!shooter)return;
 team.delay=++team.shots>=(difficulty===2?3:2)?[1.34,1.06,.87][difficulty]:[.77,.57,.48][difficulty];
 if(team.shots>=(difficulty===2?3:2))team.shots=0;
 return shooter
}
