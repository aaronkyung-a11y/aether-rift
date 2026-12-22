// Sweep the moving weapon from its guard to the lit tip against the vertical
// hull of each mech. Only an actual overlap may register a melee strike.
import {Quaternion,Vector3} from './three.module.js'
import {hullOffset} from './posture.js'
import {blocked,wallImpact} from './cover.js'
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const clamp=(x,low,high)=>Math.min(high,Math.max(low,x))
const thickness=.155

// Find the closest pair on a blade segment and the axis of a vertical
// capsule. Outside its cylindrical part the nearer cap determines the point.
function distanceSq(a,b,p,bottom,top,point){
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
 const dot=(p.x-a.x)*dx+(p.z-a.z)*dz,flat=dx*dx+dz*dz;
 let t=clamp(dot/(flat||1),0,1);
 const y=a.y+t*dy;
 if(y<bottom||y>top)t=clamp((dot+(clamp(y,bottom,top)-a.y)*dy)/(flat+dy*dy||1),0,1);
 point.lerpVectors(a,b,t);
 p.y=clamp(point.y,bottom,top);
 return point.distanceToSquared(p)
}

export function beginCut(kind,left=false){
 const [open,close,total,base]={
  slash:[.084,.215,.293,155],double:[.112,.288,.352,309],
  rush:[.205,.375,.435,435],fury:[.057,.164,.216,190],finish:[.053,.186,.219,585]
 }[kind];
 return {open,close,total,base,kind,age:0,blades:kind==='slash'||kind==='fury'?[left?-1:1]:[-1,1],
   hit:new Set(),prev:[],targets:new Map(),sound:false}
}

// Rotate around the grip. A straight chord between two tip positions cuts
// inside the swing, even making the blade disappear during a half turn.
function pose(grip,lit){
 const pivot=v(),q=new Quaternion(),scale=v();
 grip.updateWorldMatrix(true,false);
 grip.matrixWorld.decompose(pivot,q,scale);
 pivot.set(0,-.023,0).applyMatrix4(grip.matrixWorld);
 return {pivot,q,guard:.48*scale.z,reach:(lit?4.49:3.3)*scale.z}
}
function at({prior,now},u,{a,b,shoulder,start,origin,rotation,dir}){
 shoulder.lerpVectors(start,origin,u);
 rotation.slerpQuaternions(prior.q,now.q,u);
 dir.set(0,0,-1).applyQuaternion(rotation);
 a.lerpVectors(prior.pivot,now.pivot,u);
 b.copy(a).addScaledVector(dir,prior.reach+(now.reach-prior.reach)*u);
 a.addScaledVector(dir,prior.guard+(now.guard-prior.guard)*u)
}

// Distance to the *unclipped* blade gives a lower bound even if the weapon
// is presently behind cover. Return 0 for an occluded overlap, -1 for a hit.
function probe(frame,edge,target,u){
 const {a,b,axis,shoulder,point}=frame,{e,from,p,drop,offset,radius}=target;
 at(edge,u,frame);
 axis.lerpVectors(from,p,u);
 const bottom=axis.y+1.18*e.size,top=axis.y+5.58*e.size+drop+(offset-drop)*u;
 const d=distanceSq(a,b,axis,bottom,top,point);
 if(d>radius*radius)return d;
 if(blocked(shoulder,a))return 0;
 const wall=wallImpact(a,b);
 if(wall){
   b.copy(wall);
   if(distanceSq(a,b,axis,bottom,top,point)>radius*radius)return 0
 }
 // A rounded cap cannot reach around a corner or through a roof.
 if(blocked(shoulder,point)||blocked(shoulder,axis)||blocked(point,axis))return 0;
 // When the window opens with the blade already inside the hull, find
 // its entry through the skin instead of placing sparks at the axis.
 const skin=radius-thickness;
 if(point.distanceToSquared(axis)<skin*skin){
   const outside=frame.outside;
   for(const end of [a,b]){
     axis.y=clamp(end.y,bottom,top);
     if(end.distanceToSquared(axis)<skin*skin)continue;
     outside.copy(end);
     for(let i=0;i<12;i++){
       const mid=frame.mid.lerpVectors(outside,point,.5);
       axis.y=clamp(mid.y,bottom,top);
       if(mid.distanceToSquared(axis)>skin*skin)outside.copy(mid);
       else point.copy(mid)
     }
     break
   }
   axis.y=clamp(point.y,bottom,top);
   if(blocked(shoulder,axis)||blocked(point,axis))return 0
 }
 const normal=frame.normal.subVectors(point,axis);
 const distance=normal.length();
 if(distance>1e-8)normal.divideScalar(distance);
 else normal.copy(frame.dir).negate();
 // The outer edge is at most one blade half-width from its centreline.
 point.addScaledVector(normal,clamp(skin-distance,-thickness,0));
 return blocked(shoulder,point)?0:-1
}

// Search earlier intervals first. For any fixed pair of points on blade
// and hull, squared distance on their chord can dip below both samples by
// at most (relative travel / 2)^2. Add the blade arc's interpolation error
// (max acceleration * span^2 / 8) before rejecting even a grazing contact.
function firstContact(frame,edge,target,lo,hi){
 const {radius}=target;
 const speed=Math.max(edge.travel,frame.shoulderTravel)+target.motion;
 const check=u=>probe(frame,edge,target,u);
 const start=check(lo);
 if(start<0)return lo;
 if(lo===hi)return Infinity;
 function search(l,r,dl,dr,depth){
   const span=r-l,travel=speed*span;
   if(dr<0){
     if(depth>=16||travel<.0001)return r
   }else{
     const bound=radius+edge.curve*span*span/8;
     if(Math.min(dl,dr)>bound*bound+travel*travel*.25)return Infinity;
     if(depth>=16||travel<.0001)return Infinity;
     // Keep long, continuously blocked overlaps cheap. Where a covered
     // overlap changes to a miss, a brief clear hit may lie in between.
     if(dl===0&&dr===0&&(depth>=9||travel<.10))return Infinity
   }
   let mid=(l+r)*.5,dm=check(mid);
   if(dl>0&&dm>0&&dr>0&&(depth>=9||travel<.018)){
     // Estimate the minimum of squared distance on this short interval.
     // A fit can only propose a time. Require a real, unobstructed overlap.
     const bend=dl+dr-2*dm;
     if(bend<=0)return Infinity;
     const t=.5+(dl-dr)/(4*bend);
     if(t<=0||t>=1)return Infinity;
     mid=l+span*t;
     dm=check(mid);
     if(dm>0)return Infinity
   }
   const early=search(l,mid,dl,dm,depth+1);
   return early<Infinity?early:search(mid,r,dm,dr,depth+1)
 }
 return search(lo,hi,start,check(hi),0)
}

export function sweep(c,dt,hero,enemies,fx,color,hit,sound){
 const before=c.age;
 c.age+=dt;
 if((before>=c.close&&c.age>c.close+.025)||dt<=0)return c.age<=c.total;
 if(c.age<c.open-.05)return true;
 if(!c.sound&&c.age>=c.open-.026){
   c.sound=true;sound(c.blades.length===2?'combo':c.blades[0]===1?'blade':'blade2',c.blades[0]*.2)
 }
 const origin=hero.position.clone();origin.y+=3.99;
 const start=c.origin||origin,lo=c.origin?Math.max(0,(c.open-before)/dt):1;
 const hi=c.age<c.open?-1:Math.min(1,(c.close-before)/dt);
 c.origin=origin;
 const h=hero.userData,edges=[];
 const frame={start,origin,shoulderTravel:start.distanceTo(origin),shoulder:v(),a:v(),b:v(),axis:v(),point:v(),normal:v(),
   dir:v(),rotation:new Quaternion(),outside:v(),mid:v()};
 const {a,b,shoulder,point,normal}=frame;
 const min=v(Infinity,Infinity,Infinity),max=v(-Infinity,-Infinity,-Infinity);
 let pad=0;
 for(const side of c.blades){
   const now=pose(side<0?h.weaponL:h.weapon,(side<0?h.bladeFx:h.bladeR)?.visible);
   const prior=c.prev[side+1]||now;
   c.prev[side+1]=now;
   const angle=prior.q.angleTo(now.q),reach=Math.max(prior.reach,now.reach);
   const stretch=Math.max(Math.abs(now.guard-prior.guard),Math.abs(now.reach-prior.reach));
   const travel=prior.pivot.distanceTo(now.pivot)+angle*reach+stretch;
   const curve=angle*(angle*reach+2*stretch);
   const edge={side,prior,now,travel,curve};
   edges.push(edge);
   // Expand the endpoint bounds by the same arc error used in the search.
   pad=Math.max(pad,curve/8);
   at(edge,0,frame);min.min(a).min(b);max.max(a).max(b);
   at(edge,1,frame);min.min(a).min(b);max.max(a).max(b);
   const guard=wallImpact(origin,a),wall=guard||wallImpact(a,b);
   if(!guard&&c.age<=c.close+.025)fx.bladeTrail(a,wall||b,color,side);
   // Sample cover once per hand, independent of how many targets are near.
   if(!c.scraped&&before<c.close&&lo<=hi){
     const steps=clamp(Math.ceil(Math.max(travel,frame.shoulderTravel)*(hi-lo)/.18),1,48);
     for(let i=lo===0||lo===hi?1:0;i<=steps;i++){
       const u=i===steps?hi:lo+(hi-lo)*i/steps;
       if(u!==1)at(edge,u,frame);
       const scrape=u===1?wall:wallImpact(shoulder,a)||wallImpact(a,b);
       if(scrape){fx.burst(scrape,'hit','#ffc176',.57);c.scraped=true;break}
     }
   }
 }

 if(before>=c.close)return c.age<=c.total;
 const contacts=[];
 for(const e of enemies){
   if(!e.alive||c.hit.has(e))continue;
   const p=e.mesh.position,k=e.size,offset=hullOffset(e);
   const seen=c.targets.get(e),last=seen?.age===before?seen:null;
   const from=last?.p||p,drop=last?.offset??offset;
   c.targets.set(e,{p:p.clone(),offset,age:c.age});
   // A freshly spawned target has no earlier pose to interpolate.
   const begin=last?lo:1;
   if(begin>hi)continue;
   const radius=(e.scout?.87:e.heavy?1.30:1.05)*k+thickness,r=radius+pad;
   if(Math.min(from.x,p.x)>max.x+r||Math.max(from.x,p.x)<min.x-r||
      Math.min(from.z,p.z)>max.z+r||Math.max(from.z,p.z)<min.z-r||
      Math.min(from.y,p.y)+1.18*k>max.y+r||
      Math.max(from.y+drop,p.y+offset)+5.58*k<min.y-r)continue;
   const target={e,from,p,drop,offset,radius,motion:from.distanceTo(p)+Math.abs(offset-drop)};
   let best=Infinity,winner;
   for(const edge of edges){
     const u=firstContact(frame,edge,target,begin,Math.min(best,hi));
     if(u<best){best=u;winner=edge}
     if(best===begin)break
   }
   if(winner&&probe(frame,winner,target,best)<0){
     contacts.push({e,u:best,point:point.clone(),meta:{side:winner.side,normal:normal.clone(),age:before+dt*best}})
   }
 }
 // Crossed blades deal damage once per victim. Resolve the earliest hand
 // and time before a callback can change the pose of another opponent.
 contacts.sort((a,b)=>a.u-b.u);
 for(const contact of contacts){
   if(!contact.e.alive)continue;
   c.hit.add(contact.e);hit(contact.e,c.base,c.kind,contact.point,contact.meta)
 }
 return c.age<=c.total
}
