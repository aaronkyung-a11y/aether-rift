// Exercise the actual streamed batch and the alternate Canvas path. No GL
// context or game input is required to inspect these world-space attributes.
import assert from 'node:assert/strict';
import * as T from '../public/three.module.js';
import {makeFX} from '../public/vfx.js';
import {setCity} from '../public/cover.js';
const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,16/9,.08,600);
const light=new T.PointLight(0xff8855,1);
const point=new T.Vector3(),travel=new T.Vector3(1,0,0);
camera.position.set(0,7,15);camera.lookAt(0,2,0);camera.updateMatrixWorld();
const fx=makeFX(T,scene);
const draw=soft=>fx.illuminate(light,camera,soft);
const contact=(kind,zone=0)=>fx.contact(kind,point,travel,1,zone);
contact('step');draw();
const mesh=scene.getObjectByName('Surface contacts');
assert.ok(mesh?.visible&&mesh.material.forceSinglePass);
assert.equal(scene.children.length,1);
assert.equal(mesh.material.blending,T.NormalBlending);
assert.equal(mesh.material.depthTest,true);
assert.equal(mesh.material.depthWrite,false);
assert.equal(mesh.material.toneMapped,false);
assert.equal(light.intensity,0);
const geo=mesh.geometry,attr=geo.attributes;
const count=()=>geo.drawRange.count*2/3;
function maxAlpha(){
 let high=0;
 for(let i=0;i<count();i++)high=Math.max(high,attr.color.getW(i));
 return high
}
function bounds(){
 assert.equal(geo.drawRange.count%6,0);
 assert.ok(count()<=attr.position.count);
 for(const a of Object.values(attr))for(let i=0;i<count()*a.itemSize;i++){
   const v=a.array[i];
   assert.ok(Number.isFinite(v));
   if(a!==attr.position)assert.ok(v>=0&&v<=1);
 }
}
const surfaces=new Set();
for(let i=0;i<8;i++){
 fx.clear();contact('land',i);fx.update(.085);draw();
 assert.ok(count()>44);
 bounds();
 const {color}=attr;
 surfaces.add([color.getX(0),color.getY(0),color.getZ(0)].join(','));
 const full=maxAlpha();draw(true);
 assert.ok(full>.65&&maxAlpha()<full*.56);
 fx.update(.92);draw();
 assert.equal(count(),8,'only the paired tread marks remain');
 fx.update(3);draw();assert.equal(mesh.visible,false);
}
assert.equal(surfaces.size,8);
// Marks keep their world-space origin, even if the calling vector moves.
function centre(i,axis='x'){
 let sum=0;
 for(let j=i;j<i+4;j++)sum+=axis==='x'?attr.position.getX(j):attr.position.getZ(j);
 return sum*.25
}
for(const sign of [-1,1]){
 fx.clear();travel.set(sign,0,0);point.set(0,0,0);contact('brake');
 point.set(6,7,8);fx.update(.06);draw();
 assert.ok(centre(0)*sign<-.4&&centre(4)*sign<-.4);
 assert.ok(centre(0,'z')*centre(4,'z')<0);
 let sum=0;for(let i=8;i<count();i+=4)sum+=centre(i);
 assert.ok(sum*sign<0,'scuffs follow behind the travel direction');
}
// Steps crossing a roof edge never leave a print suspended in thin air.
setCity(true);
camera.position.set(-14,19.6,26);camera.lookAt(-14,14.6,11);camera.updateMatrixWorld();
point.set(-14,12.6,11);fx.clear();contact('step',3);fx.update(.98);draw();
assert.equal(count(),4);
point.x=-9.55;fx.clear();contact('step',3);fx.update(.98);draw();
assert.equal(mesh.visible,false);
setCity(false);
camera.position.set(0,7,15);camera.lookAt(0,2,0);camera.updateMatrixWorld();
point.set(0,3,0);fx.clear();contact('parry');draw();
const sparks=count();
assert.ok(sparks>60);
assert.deepEqual([light.intensity,maxAlpha()<=1],[0,true]);
fx.clear();contact('break');draw();assert.ok(count()>28&&count()<sparks);
// Overflow recycles quads and keeps draw calls, material and buffers fixed.
const floats=attr.position.array;
for(let i=0;i<400;i++)contact(i%2?'land':'parry',i%8);
fx.update(.04);draw();bounds();
assert.equal(scene.children.length,1);
assert.equal(attr.position.array,floats);
assert.ok(count()<=4*144&&maxAlpha()<.8);
fx.clear();assert.equal(geo.drawRange.count,0);
// Near-camera and behind-camera contacts cannot fill the viewport.
point.copy(camera.position);contact('parry');draw();
assert.equal(mesh.visible,false);
point.z+=10;contact('break');draw();assert.equal(mesh.visible,false);
fx.clear();
// Verify the same event is only drawn once after switching render modes.
const saved=globalThis.document;
let calls=0,tiles=0;
globalThis.document={createElement:()=>({getContext:()=>({
 createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
 putImageData(image){assert.ok(image.data.some((v,i)=>i%4===3&&v>35));tiles++}
})})};
const ctx={canvas:{width:960,height:540},save(){},restore(){},
 transform(...values){assert.ok(values.every(Number.isFinite))},
 drawImage(){assert.ok(this.globalAlpha>0&&this.globalAlpha<=1);calls++}};
try{
 point.set(0,2,0);contact('parry');fx.update(.08);
 fx.draw(ctx,camera,0,false);assert.equal(calls,0);
 fx.draw(ctx,camera,0,true);assert.ok(calls>10);
 const built=tiles;fx.draw(ctx,camera,0,true);assert.equal(tiles,built);
}finally{globalThis.document=saved}
let disposed=0;
for(const object of [mesh.material.map,mesh.material,geo])
 object.addEventListener('dispose',()=>disposed++);
fx.dispose();
assert.equal(scene.children.length,0);assert.equal(disposed,3);
console.log('Surface contacts, eight biomes, parry, posture break, pooling and fallback passed');
