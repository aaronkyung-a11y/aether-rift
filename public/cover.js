// Buildings occupy real world space. Shots, sight tests and movement all use
// the same solid extents. Narrow alleys are expanded by the moving unit's radius.
import {blocks,selectBlocks} from './city.js';
import {bound,SPAWN_RADIUS,ENEMY_RADIUS,selectField,metropolis} from './field.js';
import {Vector3} from './three.module.js';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function footprints(){
 return blocks.map(({x,z,w,d,h,bottom=0},id)=>({id,l:x-w/2,r:x+w/2,f:z-d/2,b:z+d/2,h,bottom}))
}
let solids=footprints(),walls=solids;
export function resetBlocks(layout=blocks){
 if(layout!==blocks)return;
 if(walls!==solids){walls=solids;graphs.clear()}
}
export function removeBlock(id){
 if(!walls.some(w=>w.id===id))return false;
 walls=walls.filter(w=>w.id!==id);graphs.clear();return true
}
// Impact time of a swept chassis, excluding walls below its feet.
export function crashSite(p,axis,reach,radius){
 if(!enabled||axis.lengthSq()<.001||reach<=0)return null;
 const a=p.clone();a.y+=.18;
 const b=a.clone().addScaledVector(axis,reach);
 let first=2,wall;
 for(const w of walls){
   const t=entry(a,b,w,radius);
   if(t>=first||t>1)continue;
   const contact=a.clone().lerp(b,t);
   const x=clamp(contact.x,w.l,w.r),z=clamp(contact.z,w.f,w.b);
   const normal=V(contact.x-x,0,contact.z-z).normalize();
   if(normal.dot(axis)>-.42)continue;
   first=t;wall={id:w.id,distance:t*reach,point:V(x,Math.min(w.h-.12,p.y+2.9),z),normal}
 }
 return wall
}
let enabled=false;
export {enabled as cityEnabled};
export function setCity(v,large=false){
 enabled=v;
 if(metropolis!==!!(v&&large)){
   selectField(v&&large);selectBlocks();walls=solids=footprints();graphs.clear()
 }
}
function entry(a,b,o,pad=0){
 let near=0,far=1;
 for(let axis=0;axis<3;axis++){
  const left=axis===0?o.l:axis===1?o.f:o.bottom;
  const right=axis===0?o.r:axis===1?o.b:o.h;
  const start=axis===0?a.x:axis===1?a.z:a.y;
  const delta=(axis===0?b.x:axis===1?b.z:b.y)-start;
  const inset=axis===2?0:pad;
  if(Math.abs(delta)<1e-7){
   if(start<left-inset||start>right+inset)return 2;
  }else{
   const t=(left-inset-start)/delta,u=(right+inset-start)/delta;
   near=Math.max(near,Math.min(t,u));far=Math.min(far,Math.max(t,u));
   if(near>far)return 2
  }
 }
 return near
}
export function blocked(a,b,pad=0){
 if(!enabled)return false;
 for(const o of walls)if(entry(a,b,o,pad)<=1)return true;
 return false
}
export function wallImpact(a,b){
 if(!enabled)return null;
 let distance=2;
 for(const o of walls)distance=Math.min(distance,entry(a,b,o));
 return distance>1?null:a.clone().lerp(b,Math.max(0,distance-.001))
}
// Feet need a smaller footprint than shoulders. Round the transition so
// crossing a roof lip does not teleport the chassis by half its radius.
const suitRadius=1.28,footprint=suitRadius*.48;
export function suitFloor(p){
 return groundAt(p.x,p.z,p.y+.001,footprint)
}
export function moveSuit(p,prev,vel=null){
 return repel(p,suitRadius,prev,vel,true)
}
export function repel(p,radius=1.38,prev=null,vel=null,suit=false){
 if(!enabled)return false;
 let hit=false;
 for(let iter=0;iter<3;iter++){
  let moved=false;
  for(const o of walls){
   const r=suit?footprint+(radius-footprint)*clamp((o.h-p.y)/2,0,1):radius;
   const foot=suit?footprint:r*.48;
   if(p.y>=o.h-.001||p.x<=o.l-r||p.x>=o.r+r||p.z<=o.f-r||p.z>=o.b+r)continue;
   // The elevated deck supports walkers on top and leaves the road below
   // clear. A boost from inside the tunnel meets the soffit, never the roof.
   if(o.bottom){
     const maxY=o.bottom-Math.min(6.95,5.16*radius);
     if(p.y<=maxY)continue;
     if(prev&&prev.y<=maxY+.001&&prev.x>o.l-r&&prev.x<o.r+r&&prev.z>o.f-r&&prev.z<o.b+r){
       p.y=maxY;hit=true;continue
     }
   }
   if(prev&&prev.y>=o.h-.002&&p.x>o.l-foot&&p.x<o.r+foot&&p.z>o.f-foot&&p.z<o.b+foot){
    p.y=o.h;hit=true;continue
   }
   const distances=[p.x-o.l+r,o.r+r-p.x,p.z-o.f+r,o.b+r-p.z];
   let i=distances.indexOf(Math.min(...distances));
   if(prev){
    if(prev.x<=o.l-r+.0001)i=0;else if(prev.x>=o.r+r-.0001)i=1;
    else if(prev.z<=o.f-r+.0001)i=2;else if(prev.z>=o.b+r-.0001)i=3;
   }
   if(i<2){p.x=i?o.r+r:o.l-r;if(vel&&(i?vel.x<0:vel.x>0))vel.x=0}
   else{p.z=i===2?o.f-r:o.b+r;if(vel&&(i===2?vel.z>0:vel.z<0))vel.z=0}
   moved=hit=true
  }
  if(!moved)break
 }
 return hit
}
// Keep vertical landings separate from wall strikes. Only the part of
// recoil entering the wall is lost. An oblique hit can slide along it.
export function wallReaction(p,r,previous,velocity){
 const x=p.x,z=p.z,vx=velocity.x,vz=velocity.z;
 if(!repel(p,r,previous,velocity))return null;
 const n=V(p.x-x,0,p.z-z);
 if(n.lengthSq()<1e-10)return null;
 n.normalize();
 const speed=-(n.x*vx+n.z*vz);
 return speed>.12?{normal:n,speed}:null
}
// Clamp in the horizontal plane. A high aerial spawn may use the same
// outer road as a grounded unit without dropping altitude.
function boundSpawn(q){
 bound(q,SPAWN_RADIUS);
 return q
}
export function freeSpawn(p,origin,r,avoid){
 if(!enabled)return;
 const intended=boundSpawn(p.clone());
 let winner=null,score=Infinity;
 for(let i=0;i<72;i++){
  const a=i*2.39996,l=i===0?0:2.95*Math.sqrt(i);
  const q=boundSpawn(intended.clone().add(V(Math.cos(a)*l,0,Math.sin(a)*l)));
  repel(q,r+.24);
  if(Math.hypot(q.x,q.z)>SPAWN_RADIUS+1||q.distanceTo(origin)<8)continue;
  const obstructed=blocked(q.clone().setY(r),origin.clone().setY(3.99));
  const cost=q.distanceTo(intended)+(obstructed?10:0)+avoid.reduce((s,e)=>s+Math.max(0,r+e.size*1.5+2-q.distanceTo(e.mesh.position))*4,0);
  if(cost<score){score=cost;winner=q}
  if(cost<.1)break
 }
 if(winner)p.copy(winner);else repel(p.copy(intended),r)
}
// The graph is built once per hull size. Route to a visible street corner,
// including when the goal lies on the other side of a long block.
const graphs=new Map();
function graph(radius){
 if(graphs.has(radius))return graphs.get(radius);
 const nodes=[];
 for(const o of walls){
  if(o.bottom)continue;
  for(const x of [o.l-radius-.27,o.r+radius+.27])for(const z of [o.f-radius-.27,o.b+radius+.27]){
   const p=V(x,.25,z);
   if(Math.hypot(x,z)<ENEMY_RADIUS-.8&&!blocked(p,p,radius))nodes.push({p,edges:[]})
  }
 }
 for(let i=0;i<nodes.length;i++)for(let j=0;j<i;j++){
  const a=nodes[i],b=nodes[j];
  if(!blocked(a.p,b.p,radius)){
    const len=a.p.distanceTo(b.p);
    a.edges.push([j,len]);b.edges.push([i,len])
  }
 }
 graphs.set(radius,nodes);return nodes
}
export function steer(e,goal,r,dt){
 if(!enabled)return null;
 const a=e.mesh.position.clone().setY(.24),b=goal.clone().setY(.24),pad=r-.04;
 if(!blocked(a,b,pad)){e.route=null;return null}
 if(e.route&&(e.route.ttl-=dt)>0&&a.distanceTo(e.route.to)>.55)return e.route.to;
 const nodes=graph(e.big?2.31:e.size>1.22?1.58:1.23),n=nodes.length;
 const costs=[],first=[],done=new Set();
 let best=Infinity,via=null;
 for(let i=0;i<n;i++){
  first[i]=nodes[i].p;costs[i]=blocked(a,first[i],pad)?Infinity:a.distanceTo(first[i])
 }
 for(let count=0;count<n;count++){
  let pick=-1,min=Infinity;
  for(let i=0;i<n;i++)if(!done.has(i)&&costs[i]<min){pick=i;min=costs[i]}
  if(pick<0||min>=best)break;
  done.add(pick);
  const node=nodes[pick],end=min+node.p.distanceTo(b);
  if(end<best&&!blocked(node.p,b,.35)){best=end;via=first[pick]}
  for(const [i,d] of node.edges)if(costs[i]>min+d){costs[i]=min+d;first[i]=first[pick]}
 }
 if(!via)return null;
 e.route={to:via,ttl:.47};return via
}

// Highest support under a disabled chassis, including battery rooftops.
export function groundAt(x,z,ceiling=Infinity,pad=0){
 if(!enabled)return 0;
 let height=0;
 for(const b of walls)if(b.h<=ceiling&&x>=b.l-pad&&x<=b.r+pad&&z>=b.f-pad&&z<=b.b+pad)height=Math.max(height,b.h);
 return height
}

// Smallest horizontal translation to clear the lip of the supporting roof.
// The prone suit has an asymmetric footprint, especially with an arm extended.
export function ledgeDrift(bounds,level){
 const shift=V();
 if(!enabled||level<=0)return shift;
 for(const b of walls){
   if(Math.abs(b.h-level)>.01)continue;
   const {min,max}=bounds;
   if(max.x<b.l||min.x>b.r||max.z<b.f||min.z>b.b)continue;
   const dx=Math.abs(b.l-max.x)<Math.abs(b.r-min.x)?b.l-max.x-.04:b.r-min.x+.04;
   const dz=Math.abs(b.f-max.z)<Math.abs(b.b-min.z)?b.f-max.z-.04:b.b-min.z+.04;
   if(Math.abs(dx)<Math.abs(dz))shift.x=dx;else shift.z=dz;
   break
 }
 return shift
}
