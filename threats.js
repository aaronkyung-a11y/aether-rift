// A forecast only. Sample the live attack clocks so pause, hit stop and
// interrupted windups cannot leave a wall-clock countdown on the HUD.
import {patternContact} from './boss-patterns.js';
const kinds=[null,'beam','salvo','rush','shock','signature'];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const socket=(hook,fallback)=>hook?hook.getWorldPosition(fallback.clone()):fallback;

function inBeam(e,source,chest,blocked){
 const from=socket(e.mesh.userData?.muzzle,source);
 const axis=e.aim.clone().sub(from),reach=Math.max(9,axis.length()+20);
 const offset=chest.clone().sub(from),along=offset.dot(axis.normalize());
 if(along<0||along>=reach||offset.addScaledVector(axis,-along).length()>=(e.big?2.35:1.65))return false;
 // The shot can strike a corner before the point nearest to the player.
 return !blocked(from,chest)&&!blocked(from,axis.multiplyScalar(along).add(from))
}

function inSalvo(e,source,feet,chest,salvo,blocked){
 const u=e.mesh.userData;
 for(const [i,at] of salvo(e).entries()){
   if(distance(feet,at)>=6.7||blocked(at,chest))continue;
   const from=socket(u?.mortars?.[i%2]||u?.muzzle,source);
   if(!blocked(from,at))return true
 }
 return false
}

function inRush(e,feet){
 // The dash has a capped velocity and stops after .39 simulation seconds.
 const from=e.mesh.position;
 const path=e.aim.clone().sub(from).setY(0).clampLength(6,28).multiplyScalar(2.73*.39);
 const t=feet.clone().sub(from).dot(path)/(path.lengthSq()||1);
 return distance(feet,path.multiplyScalar(Math.max(0,Math.min(1,t))).add(from))<4.75
}

// Pass the current player foot and chest positions, not the camera position.
// owner identifies the event's existing object; do not mutate it from the HUD.
export function nextThreat(hostiles,vents,shocks,zone,playerPosition,playerCenter,center,salvo,blocked){
 const feet=playerPosition,chest=playerCenter;
 let best=null;
 function consider(kind,source,remaining,duration,owner){
   if(remaining>0&&remaining<=duration&&Number.isFinite(duration)&&(!best||remaining<best.remaining)){
     best={kind,source,remaining,duration,owner}
   }
 }
 for(const vent of vents){
   if(!(vent.time>0)||(zone!==5&&zone!==2))continue;
   if(distance(feet,vent.at)<vent.r&&(zone===5||feet.y<4.5)){
     consider(zone===5?'storm':'lava',vent.at,vent.time,1.48,vent)
   }
 }
 // Once emitted, even a defeated boss's wave remains dangerous. Time the
 // leading edge at the player's current radius, including the second pulse.
 for(const ring of shocks){
   if(ring.hit||ring.age>=1.3||feet.y>=2.05)continue;
   const d=distance(feet,ring.at);
   if(d>=19||blocked(ring.at,chest))continue;
   const arrival=Math.max(0,d-1)*1.3/18;
   consider('shock',ring.at,arrival-ring.age,1.3+(ring.windup??(ring.delayed?.76:0)),ring)
 }
 for(const e of hostiles){
   const kind=kinds[e.attack];
   if(!kind||!e.alive||e.hp<=0||!(e.tele>0&&e.tele<=e.wait)||!Number.isFinite(e.wait))continue;
   if(e.stun>0||e.breakTime>0||e.posture?.remaining>0||(!e.aim&&kind!=='shock'))continue;
   if(best&&best.remaining<=e.tele)continue;
   const source=center(e);
   if(kind==='signature'){
     if(patternContact(e.pattern,feet,chest,source,blocked))consider(kind,source,e.tele,e.wait,e);
     continue
   }
   if(blocked(source,chest))continue;
   // While tracking, an apparent miss can still follow the player. Only
   // test the final corridor or landing circles after the aim is committed.
   const locked=e.tele<=e.wait*(e.attack===1?.49:.62);
   if(kind==='beam'&&locked&&!inBeam(e,source,chest,blocked))continue;
   if(kind==='salvo'&&(feet.y>=3.9||locked&&!inSalvo(e,source,feet,chest,salvo,blocked)))continue;
   if(kind==='rush'&&(Math.abs(e.mesh.position.y-feet.y)>=3.2||locked&&!inRush(e,feet)))continue;
   if(kind==='shock'){
     const d=distance(e.mesh.position,feet);
     if(feet.y>=2.05||d>=19)continue;
     // Count down to the wavefront crossing the pilot, so the clock
     // does not jump from zero to a second countdown on release.
     consider(kind,source,e.tele+Math.max(0,d-1)*1.3/18,e.wait+1.3,e)
   }else consider(kind,source,e.tele,e.wait,e)
 }
 return best
}
