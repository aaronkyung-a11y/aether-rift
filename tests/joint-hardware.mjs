import assert from 'node:assert/strict';
import {Vector3} from '../public/three.module.js';
import {createMech} from '../public/mech.js';
import {jointHardware} from '../public/joint-hardware.js';
import {poseView} from '../public/pose-view.js';

// Reconstruct the new surfaces on the real sockets, then compare their
// triangles with the finished shared draw. A missing build hook must fail.
function checkGeometry(root){
 const batches=new Map();
 const {neck,type}=root.userData;
 function bake(node,material,vertices,indices){
   const key=node.name;
   if(!batches.has(key))batches.set(key,{points:[],triangles:[]});
   const {points,triangles}=batches.get(key);
   const v=vertices.map(p=>new Vector3(...p));
   points.push(...v);
   for(const i of indices)triangles.push(v[i])
 }
 jointHardware({root,type,neck,bake,colors:{}});
 const get=name=>root.getObjectByName(name);
 assert.deepEqual([...batches.keys()].sort(),['arm-1','arm1','elbow-1','elbow1','neck','torso']);
 let count=0;
 for(const [name,{triangles}] of batches){
   const plate=get(name+'Plates');
   assert.equal(plate.parent,get(name));
   assert.deepEqual(get(name).children.filter(p=>p.isMesh).map(p=>p.name),[plate.name]);
   assert.ok(plate.material.userData.frameMetal&&plate.castShadow&&plate.receiveShadow);
   const {position,normal,fabFinish}=plate.geometry.attributes;
   const offset=position.count-triangles.length;
   assert.ok(offset>0&&offset%3===0);
   count+=triangles.length/3;
   for(let i=0;i<triangles.length;i++){
     const n=i+offset;
     assert.ok(new Vector3().fromBufferAttribute(position,n).distanceTo(triangles[i])<1e-6,name+' bake');
     assert.ok(Math.abs(new Vector3().fromBufferAttribute(normal,n).length()-1)<1e-5,name+' normal');
     assert.ok(Number.isFinite(fabFinish.getX(n)+fabFinish.getY(n)+fabFinish.getZ(n)))
   }
 }
 assert.ok(count<2400,'mobile geometry budget');
 for(const key of ['arm','elbow']){
   const left=batches.get(key+'-1').points,right=batches.get(key+'1').points;
   assert.equal(left.length,right.length);
   left.forEach((p,i)=>{
     const q=right[i];
     assert.ok(q.x===-p.x&&q.y===p.y&&q.z===p.z,'mirrored '+key)
   })
 }
 return {batches,count}
}

let triangles=0;
const gap={neck:0,arm:0,elbow:0};
for(const [index,type] of [0,1,4,5].entries()){
 const root=createMech(type),{batches,count}=checkGeometry(root);
 const view=poseView(root,index);
 root.userData.assemble(1);
 // Compare both sides of each interface at rest and at the three action
 // stops. Use the actual plate transforms, including the scaled helmet.
 for(let stop=0;stop<4;stop++){
   if(stop)view.capture();
   root.updateMatrixWorld(true);
   const world=new Map();
   for(const [name,{points}] of batches){
     const {matrixWorld}=root.getObjectByName(name+'Plates');
     world.set(name,points.map(p=>p.clone().applyMatrix4(matrixWorld)))
   }
   for(const [name,part] of [['neck',''],['arm',-1],['arm',1],['elbow',-1],['elbow',1]]){
     const child=world.get(name+part),parent=world.get(name==='elbow'?'arm'+part:'torso');
     let closest=Infinity;
     for(const a of child)for(const b of parent)closest=Math.min(closest,a.distanceToSquared(b));
     gap[name]=Math.max(gap[name],Math.sqrt(closest))
   }
 }
 triangles=Math.max(triangles,count)
}
for(const [key,d] of Object.entries(gap)){
 assert.ok(d<.065,key+' connection separated, closest samples '+d)
}
console.log('joint hardware: 4 heroes, 16 poses, 6 existing plates per rig, max added triangles',triangles)
