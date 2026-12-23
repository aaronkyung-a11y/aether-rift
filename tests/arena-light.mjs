import assert from 'node:assert/strict';
import * as T from '../public/three.module.js';
import {arenaLights,makeSunShadows} from '../public/arena-light.js';
import {buildArena} from '../public/arena.js';
import {createMech} from '../public/mech.js';
import {blocks} from '../public/city.js';
import {paintModels} from '../public/cpu-models.js';

const frame=createMech(4);
frame.removeFromParent();frame.userData.assemble(1);frame.updateMatrixWorld(true);
const batch=makeSunShadows(T),mesh=batch.mesh;
assert.equal(mesh.material.depthWrite,false);
assert.equal(mesh.material.forceSinglePass,true);
assert.equal(mesh.material.blending,T.NormalBlending);
const {position:p,color:c}=mesh.geometry.attributes;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,[a,b].join(' vs '));
const maxAlpha=()=>Math.max(...Array.from({length:100},(_,i)=>c.getW(i)));
assert.equal(arenaLights.length,8);
assert.equal(new Set(arenaLights.map(l=>l.azimuth)).size,8);
for(const [area,l] of arenaLights.entries()){
 for(const d of [l.sun,l.fill,l.rim])close(Math.hypot(...d),1);
 assert.ok(l.stretch>=1&&l.stretch<=2);
 close(-l.sun[0]/l.sun[1],-l.sx*l.stretch);
 close(-l.sun[2]/l.sun[1],-l.sz*l.stretch);
 assert.equal(batch.draw([frame],area),mesh);
 const alpha=maxAlpha();
 assert.ok(alpha>.15&&alpha<.5);
 let along=0;
 for(let i=0;i<100;i++){
   const x=p.getX(i),z=p.getZ(i);
   close(p.getY(i),.021);
   assert.ok(Number.isFinite(x+z+c.getW(i)));
   along+=c.getW(i)*(x*l.sx+z*l.sz)
 }
 assert.ok(along<0,'shadow should project away from source');
 frame.position.y=5;
 batch.draw([frame],area);
 close(maxAlpha(),alpha*.5);
 frame.position.y=0
}
for(const b of blocks){
 frame.ground=b.h;
 frame.position.set(b.x+b.w/2-.2,b.h,b.z+b.d/2-.2);
 assert.equal(batch.draw([frame],3),mesh);
 for(let i=0;i<100;i++){
   close(p.getY(i),b.h+.021);
   assert.ok(Math.abs(p.getX(i)-b.x)<=b.w*.5+1e-5);
   assert.ok(Math.abs(p.getZ(i)-b.z)<=b.d*.5+1e-5)
 }
}
frame.ground=0;frame.position.set(0,0,0);frame.updateMatrixWorld(true);
batch.draw(Array(20).fill(frame),0);
assert.equal(mesh.geometry.drawRange.count,mesh.geometry.index.count);
assert.equal(batch.draw([],0),null);
assert.equal(mesh.geometry.drawRange.count,0);

// Exercise both scene paths with the real terrain and a recording canvas.
let pixels;
const noop=()=>{},gradient=()=>({addColorStop:noop});
const image=(w,h)=>({data:new Uint8ClampedArray(w*h*4)});
function canvas(){
 const target={width:320,height:180};
 const ctx=new Proxy({canvas:target,createImageData:image,getImageData:(x,y,w,h)=>image(w,h),
   createLinearGradient:gradient,createRadialGradient:gradient,putImageData:img=>{pixels=img.data}
 },{get:(o,k)=>o[k]??noop});
 target.getContext=()=>ctx;return target
}
globalThis.document={createElement:canvas};
const camera=new T.PerspectiveCamera(46,16/9,.08,420);
camera.position.set(0,6,15);camera.lookAt(0,3,0);camera.updateMatrixWorld();
const gpu=new T.Scene(),target=canvas().getContext('2d');
const landscape=area=>Object.assign([],{zone:area===3?0:area,city:area===3});
const renderer={shadowMap:{enabled:false},capabilities:{maxTextureSize:2048,getMaxAnisotropy:()=>4}};
const update=buildArena(T,gpu,renderer,landscape(0));
const sun=gpu.children.find(o=>o.isDirectionalLight),sunMesh=gpu.getObjectByName(mesh.name);
const count=gpu.children.length;
const {paintArena}=await import('../public/cpu-arena.js');
let previous;
for(const area of [0,3,1,2,4,5,6,7,0]){
 const sky=landscape(area);
 update(1,.016,camera,sky,[frame]);
 assert.equal(gpu.children.length,count);
 assert.ok(sunMesh.visible);
 close(sun.position.clone().normalize().distanceTo(new T.Vector3(...arenaLights[area].sun)),0);
 close(gpu.fog.density,arenaLights[area].density);
 const shade=paintArena(target,camera,T,1,sky,[frame]);
 assert.deepEqual(shade.geometry.attributes.position.array,sunMesh.geometry.attributes.position.array);
 paintModels(target,camera,T,[shade],sky.zone,area);
 assert.ok(pixels.some((v,i)=>i%4===3&&v>3),'visible projected pixels');
 paintModels(target,camera,T,[frame],sky.zone,area);
 if(previous)assert.notDeepEqual(previous,pixels);
 previous=pixels.slice()
}
console.log(`8 arena lights, map transitions, CPU and mobile shadows, ${blocks.length} roof clips and pool limits passed`);
