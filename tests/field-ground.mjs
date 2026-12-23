import assert from 'node:assert/strict';
import * as T from '../public/three.module.js';
import {FIELD_RADIUS,DECK_RADIUS,FIELD_SPAN} from '../public/field.js';
import {R,SHELF,gantries,buildArena} from '../public/arena.js';
import {paintArena} from '../public/cpu-arena.js';
import {formations} from '../public/terrain.js';
import {makeSunShadows,arenaLights} from '../public/arena-light.js';
import {createMech} from '../public/mech.js';

assert.deepEqual([FIELD_RADIUS,DECK_RADIUS,FIELD_SPAN],[72,86,176]);
assert.equal(R,DECK_RADIUS);
for(const [x,,z,,,d,,a] of gantries()){
 assert.ok(x*Math.sin(a)+z*Math.cos(a)-d/2>FIELD_RADIUS+8,'camera clearance');
}
for(const zone of [1,2,4,5,6,7]){
 let nearest=Infinity,farthest=0;
 for(const {faces} of formations(zone))for(const tri of faces)for(let j=0;j<3;j++){
   const [x,,z]=tri[j],r=Math.hypot(x,z);
   nearest=Math.min(nearest,r);farthest=Math.max(farthest,r)
 }
 assert.ok(nearest>FIELD_RADIUS+6&&farthest>R&&farthest<=SHELF,[zone,nearest,farthest].join(' '));
}
const frame=createMech(4),batch=makeSunShadows(T);
frame.removeFromParent();frame.userData.assemble(1);
for(const [area,l] of arenaLights.entries()){
 frame.position.set(-l.sx*FIELD_RADIUS,0,-l.sz*FIELD_RADIUS);
 const p=batch.draw([frame],area).geometry.attributes.position;
 let far=0;
 for(let i=0;i<100;i++)far=Math.max(far,Math.hypot(p.getX(i),p.getZ(i)));
 assert.ok(far>FIELD_RADIUS+6&&far<DECK_RADIUS,'unclipped edge shadow '+far);
 assert.ok(l.density*2*FIELD_RADIUS<.8,'visibility across arena');
}

const noop=()=>{},grad=()=>({addColorStop:noop});
const image=(w,h)=>({data:new Uint8ClampedArray(w*h*4)});
// Encode floor UVs in the red and green channels of each mip level.
function sample(x,y,w,h){
 const img=image(w,h);
 if(w===h)for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const n=(i+w*j)*4;
   img.data[n]=255*i/w;img.data[n+1]=255*j/h
 }
 return img
}
globalThis.document={createElement:()=>{
 const canvas={};
 const context=new Proxy({canvas,createImageData:image,getImageData:sample,
   createLinearGradient:grad,createRadialGradient:grad},{get:(o,k)=>o[k]??noop});
 canvas.getContext=()=>context;return canvas
}};
const scene=new T.Scene();
buildArena(T,scene,{shadowMap:{enabled:true},capabilities:{maxTextureSize:2048,getMaxAnisotropy:()=>4}},[]);
const floor=scene.children.find(x=>x.geometry?.type==='CircleGeometry');
const {position:p,uv}=floor.geometry.attributes;
for(let i=0;i<uv.count;i++){
 assert.ok(Math.abs(uv.getX(i)-.5-p.getX(i)/FIELD_SPAN)<1e-5);
 assert.ok(Math.abs(uv.getY(i)-.5-p.getY(i)/FIELD_SPAN)<1e-5)
}
const sun=scene.children.find(x=>x.isDirectionalLight);
assert.ok(sun.shadow.camera.right>R&&sun.shadow.camera.far>2*R);
// Aim each centre ray at the expanded perimeter and verify CPU sampling.
const target=document.createElement('canvas'),ctx=target.getContext('2d');
target.width=target.height=99;
const camera=new T.PerspectiveCamera(48,1,.08,420);
let pixels;
ctx.putImageData=img=>{pixels=img.data};
for(const [x,z] of [[72,0],[-72,0],[0,72],[0,-72]]){
 camera.position.set(x,2,z+1);camera.lookAt(x,0,z);camera.updateMatrixWorld();
 paintArena(ctx,camera,T,0,[]);
 const mid=(pixels.length-4)/2;
 assert.ok(Math.abs(pixels[mid]-255*(.5+x/FIELD_SPAN))<1);
 assert.ok(Math.abs(pixels[mid+1]-255*(.5+z/FIELD_SPAN))<1)
}
console.log('8 arenas passed expanded CPU/GPU floor UVs, perimeter clearance, fog and shadow bounds');
