// Posture is strictly local to the solo simulation. Base impulse is independent
// of the damage critical multiplier so a burst of small crits won't stun-lock.
export const OPEN_BONUS=1.35;
// Track the upper hull during collapse, with the lower hull rooted at
// the legs. Keep the shoulder camera on its stable, uncompressed anchor.
export function hullOffset(e){
 return e.posture?.remaining>0 ? .87*Math.min(0,e.mesh.userData.body.position.y)*e.size : 0
}
export function postureFor(e){
 const capacity=e.big?1370:e.heavy?555:e.ace?475:e.scout?295:e.sniper?345:390;
 return {capacity,load:0,delay:0,remaining:0,duration:0,refractory:0}
}
export function advancePosture(e,dt){
 const p=e.posture;
 if(!p)return;
 if(p.remaining>0){
   p.remaining=Math.max(0,p.remaining-dt);
   if(!p.remaining)p.refractory=e.big?2.8:1.32;
   return
 }
 p.refractory=Math.max(0,p.refractory-dt);
 p.delay=Math.max(0,p.delay-dt);
 if(!p.delay)p.load=Math.max(0,p.load-dt*p.capacity*(e.big?.19:.32))
}
export function strain(e,amount,kind,critical){
 const p=e.posture;
 if(!p||!e.alive||e.hp<=0||p.remaining>0||p.refractory>0||kind==='environment')return false;
 const impulse=kind==='blade'?amount*1.01+67:kind==='charged'?amount*.94+48:
   kind==='round'?amount*1.03:kind==='perfect'?p.capacity:amount*.76;
 p.delay=e.big?1.65:1.12;
 p.load+=impulse*(critical?1.13:1)*(e.tele>0?1.13:1);
 if(p.load+.0001<p.capacity)return false;
 p.load=0;
 p.remaining=p.duration=e.big?.98:e.heavy?1.48:1.34;
 // Interrupt only attacks still being prepared. Shots already in the air
 // and shock fronts are real projectiles, independent of the attacker's state.
 e.breakTime=p.duration;
 e.rush=e.tele=e.jet=e.hover=e.bank=0;
 e.hop=null;e.struck=true;e.cd=Math.max(.44,e.cd);
 e.reboost=Math.max(e.reboost,.72);
 e.recoil.multiplyScalar(e.big?.45:.65);
 return true
}
// Draw only when a target has taken stress, directly below its armour.
// A draining cyan strip marks the actual damage window in simulation time.
export function drawPosture(ctx,p,x,y,w,sc){
 if(!p||(!p.remaining&&p.load<=0))return;
 const down=p.remaining>0,fill=down?p.remaining/p.duration:p.load/p.capacity;
 const h=(down?4:2.8)*sc,offset=down?0:1;
 ctx.fillStyle='#040e18df';ctx.fillRect(x-sc,y-sc,w+2*sc,h+2*sc);
 ctx.fillStyle=down?'#9affed':fill>.75?'#ffe5a5':'#f7af44';
 ctx.fillRect(x,y,w*fill,h);
 if(offset){
   ctx.fillStyle='#111c29';for(let i=1;i<4;i++)ctx.fillRect(x+w*i*.25,y,sc,h)
 }
}
