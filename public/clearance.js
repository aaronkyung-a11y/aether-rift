// Cosmetic hinges only. Resolve after actuate() has rebuilt this tick's
// floating pauldrons, vanes and mantle from the animated skeleton.
import {Quaternion,Vector3} from './three.module.js';
import {blocks} from './city.js';

const rigs=new WeakMap(),hulls=new WeakMap();
const walls=blocks.map(({x,z,w,d,h})=>({x,z,w:w/2,d:d/2,h}));
const near=[],axis=new Vector3(),turn=new Quaternion(),parent=new Quaternion();
const stop=a=>({a,c:Math.cos(a),s:Math.sin(a)});
const stops=[0,1,-1,2,-2,3,-3,4,-4,5,-5].map(i=>stop(.18*i));

// Keep the outside corners of each horizontal slice. The rendered meshes
// share their baked geometry, so even a new sortie reuses these samples.
function outline(geometry){
 if(hulls.has(geometry))return hulls.get(geometry);
 const levels=new Map(),v=geometry.attributes.position;
 const dx=[1,-1,0,0,1,1,-1,-1],dz=[0,0,1,-1,1,-1,1,-1];
 for(let i=0;i<v.count;i++){
   const x=v.getX(i),y=v.getY(i),z=v.getZ(i),k=Math.floor(y*2);
   let rim=levels.get(k);
   if(!rim){rim=Array.from({length:8},()=>({d:-Infinity,i:0}));levels.set(k,rim)}
   for(let j=0;j<8;j++){
     const d=x*dx[j]+z*dz[j];
     if(rim[j].d<d){rim[j].d=d;rim[j].i=i}
   }
 }
 const points=[];
 for(const rim of levels.values()){
   for(const i of new Set(rim.map(p=>p.i)))points.push(new Vector3().fromBufferAttribute(v,i))
 }
 hulls.set(geometry,points);
 return points
}

// Prewarm when creating the player, before the assembly sequence.
export function prepareArmor(unit){
 if(rigs.has(unit))return rigs.get(unit);
 const joints=[],u=unit.userData;
 function hinge(node,parts,sign,bank=false){
   const surfaces=parts.map(p=>{
     const mesh=p.getObjectByName(p.name+'Plates');
     const points=outline(mesh.geometry);
     return {mesh,points,live:points.map(()=>new Vector3())}
   });
   // The swept vanes have more opening travel than a shoulder cap.
   // Use it only to unwind the existing rake, never to tuck farther in.
   const range=bank?[...stops,stop(-sign*1.08),stop(-sign*1.32)]:stops;
   joints.push({node,surfaces,sign,range,angle:0})
 }
 for(let i=0;i<2;i++){
   const sign=i?1:-1,cap=u.arms[i].getObjectByName('armCap'+sign);
   if(cap)hinge(cap,[cap],sign);
   // Kael's rail and Sol's drone take their shot origins from these
   // bearings. Leave the entire powered mount on its animation track.
   const wing=u.wings[i];
   if(wing.getObjectByName('hardware'+sign))continue;
   const bank=wing.getObjectByName('featherBank'+sign);
   const parts=[wing,bank,wing.getObjectByName('mantle'+sign)];
   hinge(wing,parts.filter(Boolean),sign,!!bank)
 }
 rigs.set(unit,joints);
 return joints
}

// Turn each rigid assembly around its own bearing. Use the worst contact
// against the finite facade, including the other face at a street corner.
// A small cost on travel discourages switching sides at a grazing angle.
function sweep(joint){
 const {node,surfaces,sign,angle}=joint;
 node.updateWorldMatrix(true,false);
 const e=node.matrixWorld.elements,x=e[12],z=e[14];
 for(const {mesh,points,live} of surfaces){
   mesh.updateWorldMatrix(true,false);
   for(let i=0;i<points.length;i++){
     const p=live[i].copy(points[i]).applyMatrix4(mesh.matrixWorld);
     p.x-=x;p.z-=z
   }
 }
 let best=Infinity,target=0;
 candidate: for(const {a,c,s} of joint.range){
   // Limit the backsweep so Lyra’s already raked port wing cannot
   // swing all the way through the opposite bank.
   const yaw=(a+node.rotation.y)*sign;
   if(a*sign>0&&yaw>1.17||a*sign<-.9&&yaw<-.84)continue;
   const travel=.15*a*a+.042*Math.abs(a-angle)+(a*sign<0?.025:0);
   let depth=0;
   for(const {live} of surfaces)for(const p of live){
     const px=x+c*p.x+s*p.z,pz=z+c*p.z-s*p.x;
     for(let j=0;j<near.length;j++){
       const b=near[j];
       if(p.y>=b.h+.12)continue;
       const gap=Math.min(b.w-Math.abs(px-b.x),b.d-Math.abs(pz-b.z));
       depth=Math.max(depth,Math.min(gap+.4,b.h+.12-p.y));
       if(depth+travel>=best)continue candidate
     }
   }
   if(!a&&!depth)return 0;
   if(depth+travel<best){best=depth+travel;target=a}
 }
 return target
}

export function foldArmor(unit,dt){
 const {x,y,z}=unit.position;
 near.length=0;
 for(const b of walls)if(y<b.h&&Math.abs(x-b.x)<b.w+7&&Math.abs(z-b.z)<b.d+7)near.push(b);
 let joints=rigs.get(unit);
 if(!joints&&!near.length)return;
 joints??=prepareArmor(unit);
 for(const joint of joints){
   const goal=near.length?sweep(joint):0;
   const step=(goal-joint.angle)*(1-Math.exp(-dt*(goal?19:10)));
   joint.angle+=Math.max(-9*dt,Math.min(step,9*dt));
   if(Math.abs(joint.angle)<.001){joint.angle=0;continue}
   const node=joint.node;
   node.parent.getWorldQuaternion(parent);
   axis.set(0,1,0).applyQuaternion(parent.invert());
   node.quaternion.premultiply(turn.setFromAxisAngle(axis,joint.angle))
 }
}
