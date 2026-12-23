// The same solid footprint is retired for cover, radar and navigation.
// Keep all original city batches intact for the next sortie.
import * as T from './three.module.js';
import {blocks as activeBlocks} from './city.js';
import {blockName} from './metro-blocks.js';
import {crashSite,removeBlock,resetBlocks} from './cover.js';
const V=(x,y,z)=>new T.Vector3(x,y,z);
const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
const box=new T.BoxGeometry(1,1,1);
const steel=[0x354355,0x79848c,0x525869,0x826a56,0x9c9482].map(color=>
 new T.MeshStandardMaterial({color,roughness:.86,metalness:.23}));

// A left/right/front/back test always drives the suit into a real wall.
export function streetMark(axis){
 const id=axis.x>0?1:axis.z<0?3:0;
 const b=activeBlocks[id];
 return V(b.x,0,b.z).addScaledVector(axis,-(axis.x?b.w:b.d)*.5-4.35)
}
export function districtDamage(city,fx,sound){
 const blocks=city.blocks||activeBlocks;
 const gone=new Map(),impacts=[];
 const fragments=new T.Group();fragments.name='Collapsed floors';city.root.add(fragments);
 let radar=blocks;
 function shatter(hit,quiet){
   if(blocks!==activeBlocks)return false;
   const {id,point,normal}=hit,b=blocks[id];
   if(!b)return false;
   const group=city.root.getObjectByName(blockName(b,id));
   if(gone.has(id)||!group||!removeBlock(id))return false;
   radar=blocks.filter((_,i)=>i!==id&&!gone.has(i));
   group.userData.breached=true;group.visible=true;
   const seed=V(b.x,0,b.z);
   const record={group,point,normal,seed,time:0,pieces:[],duration:.32+Math.sqrt(b.h/16)};
   gone.set(id,record);
   // Deterministic masonry and torn lintels, without consuming combat RNG.
   let state=6349+id;
   const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
   for(let n=0;n<(quiet?7:15);n++){
     const slab=new T.Mesh(box,steel[n%steel.length]);
     const floor=n<5,beam=n%4===3;
     const len=(floor?1.6:beam?1:.35)*(.64+rnd()*1.18);
     slab.scale.set(len,.08+rnd()*.19,beam?.16:len*(.47+.28*rnd()));
     const offset=(rnd()-.5)*(floor?.79:.48);
     slab.position.copy(floor?seed:point);
     if(floor){
       slab.position.x+=offset*b.w;slab.position.z+=(rnd()-.5)*b.d;
       slab.position.y=b.bottom||((n+1)*b.h/6)
     }else{
       slab.position.x+=normal.z*offset*b.w;slab.position.z-=normal.x*offset*b.d;
       slab.position.y+=rnd()*1.8-.64
     }
     const v=V(rnd()*4-2,floor?-2:1+rnd()*3,rnd()*4-2).addScaledVector(normal,floor?0:1.3+rnd()*4.4);
     fragments.add(slab);
     record.pieces.push({slab,v,spin:(rnd()-.5)*9,delay:floor?.08*n:0,rest:false});
     slab.visible=!floor;
   }
   if(b.span){
     // The two piers and span share a load path. A broken pier removes
     // the whole crossing, including the overhead ballistic obstruction.
     for(const [other,block] of blocks.entries())if(block.span&&!gone.has(other)){
       const at=V(block.x,block.bottom||2.5,block.z);
       shatter({id:other,point:at,normal},true);
     }
   }
   fx.burst(point,'hit','#ffbd77',quiet?.6:1.1);
   fx.burst(point,'land','#bfa68f',quiet?.81:1.46);sound('crash',point);
   return true
 }
 function launch(w,e,axis,reach,quiet){
   const flat=axis.clone().setY(0).normalize();
   const hit=crashSite(w.group.position,flat,reach,e.radius);
   if(!hit||w.ground>0)return;
   const at=Math.max(.025,hit.distance/(e.big?13:17));
   w.ram={axis:flat,at,distance:hit.distance,yield:e.big?1.05:.63};
   w.travel.copy(flat).multiplyScalar(hit.distance+w.ram.yield);
   impacts.push({w,hit,at,quiet})
 }
 function update(dt){
   if(!(dt>0))return;
   for(let n=impacts.length-1;n>=0;n--){
     const {w,hit,at,quiet}=impacts[n];
     if(w.age<at&&w.group.parent)continue;
     impacts.splice(n,1);
     if(w.group.parent)shatter(hit,quiet)
   }
   for(const a of gone.values()){
     if(a.done)continue;
     const {group,seed,normal,point,duration}=a;
     const old=a.time,t=a.time+=dt;
     // The surviving upper structure tips on the failed load-bearing side,
     // then sinks as its floors give way under gravity.
     const fall=Math.max(0,t-.18);
     const theta=.24*ease(t/duration);
     group.rotation.set(normal.z*theta,0,-normal.x*theta);
     group.position.copy(seed).sub(seed.clone().applyQuaternion(group.quaternion));
     group.position.y-=16*fall*fall;
     if(old<.26&&t>=.26){
       fx.burst(point.clone().addScaledVector(normal,-.7),'explode','#fc7737',.83);
       sound('heavy',point)
     }
     if(old<duration*.73&&t>=duration*.73){
       fx.burst(seed,'land','#b4a799',1.65);
       fx.burst(point.clone().setY(.3),'smolder','#c78655',.75);sound('landing',seed)
     }
     if(t>=duration)group.visible=false;
     for(const p of a.pieces){
       if(p.rest||t<p.delay)continue;
       const {slab,v,spin}=p;
       slab.visible=true;
       let left=Math.min(dt,t-p.delay);
       while(left>0){
         const step=Math.min(left,1/90);left-=step;
         slab.position.addScaledVector(v,step);v.y-=32*step;
         slab.rotation.x+=spin*.43*step;slab.rotation.y+=spin*step;
         if(slab.position.y<slab.scale.y*.52){
           slab.position.y=slab.scale.y*.52;slab.rotation.x=spin*.013;
           if(v.y< -6&&!p.bounced){p.bounced=true;v.y*=-.18;v.x*=.43;v.z*=.43}
           else {p.rest=true;break}
         }
       }
     }
     a.done=t>=duration&&a.pieces.every(p=>p.rest)
   }
 }
 function clear(){
   for(const {group} of gone.values()){
     group.position.set(0,0,0);group.rotation.set(0,0,0);
     group.userData.breached=false;group.visible=true
   }
   fragments.clear();gone.clear();impacts.length=0;radar=blocks;resetBlocks(blocks)
 }
 return {launch,shatter,update,clear,get radar(){return radar},get count(){return gone.size}}
}
