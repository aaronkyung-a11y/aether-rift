import {Vector3} from './three.module.js';
import {wallImpact,blocked} from './cover.js';

// Visual-only hot fragments. Simulate them in world space so the impact
// stays on the hit surface while a player pans or enters a finishing shot.
const V=(x,y,z)=>new Vector3(x,y,z),limit=16;
export function makeArmorSparks(){
 const pool=Array.from({length:limit},()=>({life:0,age:0,hit:V(),rays:
   Array.from({length:7},()=>({from:V(),to:V(),width:0}))}));
 const axis=V(),right=V(),up=V(),normal=V(),start=V(),end=V();
 let cursor=0,serial=0,active=0;
 function emit(point,incoming,mode,scale=1,reduced=false,surface=null){
   if(!point||!incoming||!Number.isFinite(point.lengthSq()+incoming.lengthSq()+scale)||
      incoming.lengthSq()<1e-8)return;
   const glance=mode==='glance';
   const i=cursor++%limit,hit=pool[i],side=(serial++&1)?-1:1;
   if(!hit.life)active++;
   hit.life=(glance?.29:.235)*(reduced?.76:1);hit.age=0;
   hit.hit.copy(point);hit.glance=glance;hit.reduced=reduced;
   hit.count=reduced?3:glance?5:7;
   hit.scale=Math.min(1.55,Math.max(.75,scale));
   axis.copy(incoming).normalize();
   right.set(-axis.z,0,axis.x);
   if(right.lengthSq()<.00001)right.set(1,0,0);
   right.normalize();up.crossVectors(right,axis).normalize();
   if(glance){
     if(surface&&surface.lengthSq()>.01)normal.copy(surface).normalize();
     else normal.copy(axis).negate();
     // Deflect outwards from a sloping shoulder plate. For a near normal
     // strike, bias toward the bevel rather than firing back down the bore.
     if(normal.dot(axis)>0)normal.negate();
     normal.addScaledVector(right,.38*side).addScaledVector(up,.28).normalize();
     axis.reflect(normal).normalize();
     right.set(-axis.z,0,axis.x);
     if(right.lengthSq()<.00001)right.set(1,0,0);
     right.normalize();up.crossVectors(right,axis).normalize()
   }
   for(let j=0;j<hit.count;j++){
     const ray=hit.rays[j],a=serial*2.39996+j*2.39996;
     // The penetrator exits on the far side and throws a forward cone
     // of spall. A ricochet throws its fragments from the entry surface.
     ray.from.copy(point);
     if(!glance){
       ray.from.addScaledVector(axis,1.42*hit.scale);
       const edge=wallImpact(point,ray.from);
       if(edge){ray.from.copy(edge);ray.to.copy(edge);ray.width=0;continue}
     }
     const spread=j===0?0:(glance?.82:1.27)*(1+.25*Math.sin(a*2));
     const range=j===0?(glance?6.4:4.9):1.4+.61*Math.cos(a*.72);
     ray.to.copy(ray.from).addScaledVector(axis,range*hit.scale)
       .addScaledVector(right,Math.sin(a)*spread).addScaledVector(up,Math.cos(a)*spread);
     ray.to.y=Math.max(.07,ray.to.y);
     const wall=wallImpact(ray.from,ray.to);
     if(wall)ray.to.copy(wall);
     ray.width=j===0?1:.57
   }
 }
 function update(dt){
   if(!active)return;
   for(const hit of pool)if(hit.life&&(hit.age+=dt)>=hit.life){hit.life=0;active--}
 }
 function draw(c,player,project,inView,span,soft,facet){
   if(!active)return;
   for(const hit of pool){
     if(!hit.life||blocked(player,hit.hit))continue;
     const t=hit.age/hit.life,head=.085+.915*t*(1.8-.8*t);
     const tail=Math.max(0,head-.36*(1-t)),warm=hit.glance;
     const fade=(1-t*t)*((soft||hit.reduced)?.7:1);
     for(let j=0;j<hit.count;j++){
       const ray=hit.rays[j];if(!ray.width)continue;
       start.lerpVectors(ray.from,ray.to,tail);
       end.lerpVectors(ray.from,ray.to,head);
       const a=project(start),b=project(end);
       if(!inView(a)||!inView(b))continue;
       const dx=b.x-a.x,dy=b.y-a.y;
       const len=Math.min(span*.125,Math.hypot(dx,dy));
       if(!(len>.4))continue;
       const width=Math.max(.86,span*.0032)*ray.width*hit.scale;
       c.save();c.translate(b.x,b.y);c.rotate(Math.atan2(dy,dx));
       facet(warm?'#ff9a3c':'#5feaff',.88*fade,0,0,-len*.32,-width,-len,0,-len*.56,width*.68);
       if(!j)facet(warm?'#ffe4a2':'#d8ffff',.94*fade,0,0,-len*.45,-width*.52,-len*.94,0,-len*.36,width*.4);
       c.restore()
     }
   }
 }
 return {emit,update,draw,get active(){return active},
   clear(){for(const h of pool)h.life=0;cursor=serial=active=0}}
}
