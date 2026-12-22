// Read the same triangle buffers used by both the GPU and CPU paths.
import assert from 'node:assert/strict';
import * as T from '../public/three.module.js';
import {makeShards} from '../public/critical-debris.js';
import {setCity} from '../public/cover.js';
import {blocks} from '../public/city.js';

const v=(x,y,z)=>new T.Vector3(x,y,z);
const scene=new T.Scene();
const pool=()=>makeShards(T,scene);
function batch(shards){
 const [metal,heat]=shards.roots()[0].children.map(m=>m.geometry);
 // Six sides on each piece, 26 metal and 10 heated triangles.
 const count=metal.drawRange.count/78;
 const sparks=(heat.drawRange.count-count*30)/6;
 assert.ok(Number.isInteger(count)&&count>=0&&count<=24);
 assert.ok(Number.isInteger(sparks)&&sparks>=0&&sparks<=32);
 return {count,sparks,metal,heat}
}
function center(metal,i){
 const p=metal.attributes.position.array,base=i*78*3;
 return v().fromArray(p,base).lerp(v().fromArray(p,base+9),.5)
}

const point=v(0,8,0),debris=pool();
for(const [mode,kill,total] of [['soft',true,3],['break',false,5],['kill',true,8],['critical',false,11],[undefined,true,15]]){
 const dir=v(1,0,0);
 debris.strike(point,dir,1,'#ffcc77',kill,mode);
 const {count,metal}=batch(debris);
 assert.equal(count,total);
 const start=center(metal,0);
 assert.ok(start.distanceTo(point)<1);
 debris.update(.12);
 assert.ok(center(metal,0).x>start.x+.28,'primary plate follows impulse '+mode);
 assert.deepEqual(dir.toArray(),[1,0,0]);
 assert.deepEqual(point.toArray(),[0,8,0]);
 if(mode==='soft')for(let j=0;j<30&&debris.roots().length;j++){
   assert.equal(batch(debris).sparks,0);
   debris.update(.03)
 }
 debris.clear();
 assert.equal(scene.children.length,0)
}
for(const dir of [v(1,0,0),v(-1,0,0),v(0,0,1),v(0,0,-1),v(0,1,0),v(0,-1,0)]){
 const d=pool();
 d.strike(point,dir,1,'#ffa838',true);
 const {metal}=batch(d),starts=[0,1,2,3].map(i=>center(metal,i));
 d.update(.1);
 starts.forEach((p,i)=>assert.ok(center(metal,i).sub(p).dot(dir)>.38,'direction '+dir.toArray()));
 d.clear()
}

function outside(g){
 const p=g.attributes.position.array;
 assert.ok(g.drawRange.count<=g.attributes.position.count);
 for(let i=0;i<3*g.drawRange.count;i+=3){
   const x=p[i],y=p[i+1],z=p[i+2];
   assert.ok(Number.isFinite(x+y+z)&&y>=0);
   for(const b of blocks){
     if(y>=b.h||Math.abs(x-b.x)>=b.w*.5||Math.abs(z-b.z)>=b.d*.5)continue;
     assert.fail('vertex inside block at '+[x,y,z]+' for '+g.drawRange.count+' indices')
   }
 }
}
setCity(true);
function trajectory(hz,point,dir,axis,returnSign){
 const d=pool(),trace=[];
 d.strike(point,dir,1,'#ffc86e',true);
 const closest=Array(4).fill(Infinity),maxReturn=Array(4).fill(0);
 let maxSparks=0;
 for(let frame=0;frame<=hz;frame++){
   const {metal,heat,sparks}=batch(d);
   outside(metal);outside(heat);
   for(let i=0;i<4;i++){
     const p=center(metal,i),depth=p[axis]*returnSign;
     closest[i]=Math.min(closest[i],depth);
     maxReturn[i]=Math.max(maxReturn[i],depth-closest[i]);
     if(frame%(hz/6)===0)trace.push(p.toArray());
   }
   maxSparks=Math.max(maxSparks,sparks);
   d.update(1/hz)
 }
 assert.ok(maxSparks>0,'contact throws sparks');
 assert.ok(maxReturn.every(d=>d>.02)&&Math.max(...maxReturn)>.10,'plate rebounds '+axis+' '+maxReturn);
 d.update(1);
 assert.equal(d.roots().length,0);
 return trace
}
for(const args of [
 [v(-8.5,4,11),v(-1,0,0),'x',1],
 [v(-14,13.3,11),v(0,-1,0),'y',1],
 [v(-14,6,5),v(0,0,1),'z',-1]
]){
 const baseline=trajectory(30,...args);
 for(const hz of [60,90,144])assert.deepEqual(trajectory(hz,...args),baseline);
}
// Saturate the pool at the narrow roof lip, then leave the district.
// Clearing fragments must remove the group while keeping both buffers.
for(let i=0;i<12;i++){
 debris.strike(v(8.5,5.1,-31.04),v(.1,-.4,-1),2.2,'#ff8855',true);
 debris.update(1/30)
}
assert.equal(scene.children.length,1);
const sample=batch(debris);
assert.equal(sample.count,24);
outside(sample.metal);outside(sample.heat);
const old=sample.metal;
debris.clear();
setCity(false);
debris.strike(v(-14,13.3,11),v(0,-1,0),1,'#ff7733',true);
assert.equal(batch(debris).metal,old);
debris.update(.55);
assert.ok(center(old,0).y<12.6,'no phantom rooftop in other arenas');
debris.update(2);
assert.equal(scene.children.length,0);
console.log('Impact fragments, roof and facade bounces, fixed pool and low effects passed at 30/60/90/144 Hz');
