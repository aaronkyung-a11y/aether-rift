import * as T from '../public/three.module.js';
import {createPilot} from '../public/human.js';
import {makeFallenPilot} from '../public/fallen-pilot.js';
import assert from 'node:assert/strict';
for(const id of [0,1,2,3,4]){
 const pilot=createPilot(T,id);
 const mesh=pilot.children[0],geo=mesh.geometry;
 const [name,start]=geo.userData.suitPanels.at(-1);
 assert.equal(name,'helmet');
 const released=makeFallenPilot(T,id);
 const face=released.root.getObjectByName('Suit-helmet').geometry;
 assert.equal(face.attributes.position.count,geo.attributes.position.count-start);
 const {position,normal}=geo.attributes,v=new T.Vector3();
 for(let k=start;k<position.count;k++){
   assert.ok(Number.isFinite(v.fromBufferAttribute(position,k).length()));
   assert.ok(v.fromBufferAttribute(normal,k).length()>.98);
 }
 if(id!==1&&id!==3)continue;
 // At the front edge the respirator must fall behind the visor, with
 // a smooth return between the metal face and the neck.
 let upper=0,lower=0;
 for(let k=start;k<position.count;k++){
   v.fromBufferAttribute(position,k);if(Math.abs(v.x)>.13)continue;
   if(v.y>=4.61&&v.y<4.76)upper=Math.max(upper,v.z);
   if(v.y>=4.37&&v.y<4.56)lower=Math.max(lower,v.z);
 }
 console.log(id,{upper,lower});assert.ok(upper>lower&&lower>.265);
}
