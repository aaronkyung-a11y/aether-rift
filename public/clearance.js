// Cosmetic hinges only. Resolve after actuate() has rebuilt this tick's
// floating pauldrons, vanes and mantle from the animated skeleton.
import {Quaternion,Vector3} from './three.module.js';
import {blocks} from './city.js';

const rigs=new WeakMap(),hulls=new WeakMap();
const walls=blocks.map(({x,z,w,d,h})=>({x,z,w:w/2,d:d/2,h}));
const near=[],axis=new Vector3(),turn=new Quaternion(),parent=new Quaternion();
const stop=a=>({a,c:Math.cos(a),s:Math.sin(a)});
const stops=[0,1,-1,2,-2,3,-3,4,-4,5,-5].map(i=>stop(.18*i));
const capStops=[...stops,stop(1.08),stop(-1.08),stop(1.26),stop(-1.26)];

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

// Prewarm the player before assembly. Hostiles only allocate their rig
// when they actually approach cover.
export function prepareArmor(unit){
 if(rigs.has(unit))return rigs.get(unit);
 const joints=[],u=unit.userData;
 function hinge(node,parts,sign,shoulder=false,spindle=null,bearing=null){
   const surfaces=parts.map(p=>{
     const mesh=p.isMesh?p:p.getObjectByName(p.name+'Plates');
     const points=outline(mesh.geometry);
     return {mesh,points,live:spindle?null:points.map(()=>new Vector3())}
   });
   const range=shoulder?capStops:parts.length>1?[...stops,stop(-sign*1.08),stop(-sign*1.32)]:stops;
   joints.push({node,surfaces,sign,range,angle:0,spindle,shoulder,bearing,
     rest:node.position.clone(),offset:new Vector3(),travel:bearing ? .20 : spindle ? .15 : shoulder ? .32 : .25})
 }
 for(let i=0;i<2;i++){
   const sign=i?1:-1,arm=u.arms[i],cap=arm.getObjectByName('armCap'+sign);
   if(cap)hinge(cap,[cap],sign,true);
   else{
     // Hostiles bake the upper arm and pauldron together. Twist just
     // that shell on the shoulder-to-elbow axis, never the arm rig.
     const shell=arm.getObjectByName('arm'+sign+'Plates');
     const spindle=arm.userData.elbow.position.clone().normalize().negate();
     const bearing=u.type===3||u.type===8?{
       axis:arm.userData.elbow.position.clone().negate(),tilt:new Quaternion()
     }:null;
     hinge(shell,[shell],sign,true,spindle,bearing)
   }
   // Exclude the entire bearing for powered and spine-mounted weapons.
   const wing=u.wings[i];
   if(wing.getObjectByName('hardware'+sign)||u.type===3||u.type>=7)continue;
   const bank=wing.getObjectByName('featherBank'+sign);
   const parts=[wing,bank,wing.getObjectByName('mantle'+sign)];
   hinge(wing,parts.filter(Boolean),sign)
 }
 rigs.set(unit,joints);
 return joints
}

// Turn each rigid assembly around its own bearing. Use the worst contact
// against the finite facade, including the other face at a street corner.
// A small cost on travel discourages switching sides at a grazing angle.
const goal=new Vector3(),point=new Vector3(),tilt=new Quaternion();
function sweep(joint){
 const {node,surfaces,sign,angle,spindle}=joint;
 node.updateWorldMatrix(true,false);
 const e=node.matrixWorld.elements,x=e[12],z=e[14];
 if(!spindle)for(const {mesh,points,live} of surfaces){
   mesh.updateWorldMatrix(true,false);
   for(let i=0;i<points.length;i++){
     const p=live[i].copy(points[i]).applyMatrix4(mesh.matrixWorld);
     p.x-=x;p.z-=z
   }
 }
 let best=Infinity,target=0,contact=null,retract=0;
 candidate: for(const {a,c,s} of joint.range){
   if(!joint.shoulder){
     const yaw=(a+node.rotation.y)*sign;
     if(a*sign>0&&yaw>1.17||a*sign<-.9&&yaw<-.84)continue;
   }
   const travel=.15*a*a+.042*Math.abs(a-angle)+(a*sign<0?.025:0);
   if(spindle)turn.setFromAxisAngle(spindle,a);
   let depth=0,wall=null;
   for(const surface of surfaces)for(const p of spindle?surface.points:surface.live){
     let px,py,pz;
     if(spindle){
       point.copy(p).applyQuaternion(turn).applyMatrix4(node.matrixWorld);
       px=point.x;py=point.y;pz=point.z
     }else{
       px=x+c*p.x+s*p.z;py=p.y;pz=z+c*p.z-s*p.x
     }
     for(let j=0;j<near.length;j++){
       const b=near[j];
       if(py>=b.h+.12)continue;
       const gap=Math.min(b.w-Math.abs(px-b.x),b.d-Math.abs(pz-b.z));
       // Only taper the correction right at the roof edge.
       const hit=(gap+.4)*Math.min(1,(b.h+.12-py)/.16);
       if(hit>depth){depth=hit;wall=b}
       if(depth+travel>=best)continue candidate
     }
   }
   if(!a&&!depth)return 0;
   if(depth+travel<best){
     best=depth+travel;target=a;contact=wall;retract=depth-.29
   }
 }
 // Allow .4 m for a turning vane, but slide the bearing only inside
 // the last .11 m. At a corner follow both faces toward the chassis.
 if(contact&&retract>0){
   goal.set(contact.nx,0,contact.nz).setLength(retract);
   goal.x+=x;goal.y=e[13];goal.z+=z;
   node.parent.worldToLocal(goal).sub(joint.rest).clampLength(0,joint.travel)
 }
 return target
}

export function foldArmor(unit,dt){
 const {x,y,z}=unit.position;
 near.length=0;
 for(const b of walls)if(y<b.h&&Math.abs(x-b.x)<b.w+7&&Math.abs(z-b.z)<b.d+7){
   b.nx=x-b.x-Math.max(-b.w,Math.min(b.w,x-b.x));
   b.nz=z-b.z-Math.max(-b.d,Math.min(b.d,z-b.z));
   near.push(b)
 }
 let joints=rigs.get(unit);
 if(!joints&&!near.length)return;
 joints??=prepareArmor(unit);
 for(const joint of joints){
   const {node,offset,rest,spindle,bearing}=joint;
   // Caps and wings have already been animated. Only the hostile shell
   // retains a local turn from the previous tick.
   node.position.copy(rest);
   if(spindle)node.quaternion.identity();
   goal.set(0,0,0);
   const target=near.length?sweep(joint):0;
   offset.lerp(goal,1-Math.exp(-dt*(goal.lengthSq()?19:10)));
   if(offset.lengthSq()<1e-7)offset.set(0,0,0);
   node.position.add(offset);
   const step=(target-joint.angle)*(1-Math.exp(-dt*(target?19:10)));
   joint.angle+=Math.max(-9*dt,Math.min(step,9*dt));
   if(Math.abs(joint.angle)<.001)joint.angle=0;
   if(spindle){
     node.quaternion.setFromAxisAngle(spindle,joint.angle);
     // Artillery and command shells can pivot about the elbow as well
     // as twist around the upper arm. Apply R*v-v at the shoulder so
     // that this extra tilt never separates the plate from the elbow.
     if(bearing){
       const {axis,tilt:q}=bearing;
       tilt.identity();
       if(goal.lengthSq()){
         point.copy(axis).addScaledVector(goal,2.3).normalize();
         tilt.rotateTowards(turn.setFromUnitVectors(spindle,point),.34)
       }
       q.slerp(tilt,1-Math.exp(-dt*(goal.lengthSq()?19:10)));
       if(q.w>1-1e-8)q.identity();
       node.quaternion.premultiply(q);
       node.position.add(point.copy(axis).applyQuaternion(q).sub(axis))
     }
     continue
   }
   if(!joint.angle)continue;
   node.parent.getWorldQuaternion(parent);
   axis.set(0,1,0).applyQuaternion(parent.invert());
   node.quaternion.premultiply(turn.setFromAxisAngle(axis,joint.angle))
 }
}
