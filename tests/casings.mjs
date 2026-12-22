import assert from 'node:assert/strict';
import * as T from '../public/three.module.js';
import {makeCasings} from '../public/casings.js';
import {paintModels} from '../public/cpu-models.js';
import {createMech} from '../public/mech.js';
import {setCity} from '../public/cover.js';
import {blocks} from '../public/city.js';

const V=(x,y,z)=>new T.Vector3(x,y,z);
const near=(x,y,t=1e-6)=>assert.ok(Math.abs(x-y)<t,`${x} differs from ${y}`);
const scene=new T.Scene(),hits=[];
const pool=()=>makeCasings(T,scene,(p,speed)=>hits.push({p:p.clone(),speed}));
const brass=pool(),rhea=createMech(4);
rhea.position.set(10,1,-4);rhea.rotation.y=.8;
for(const side of [-1,1]){
  const gun=side<0?rhea.userData.weaponL:rhea.userData.weapon;
  brass.eject(rhea,side,V());
  const m=brass.roots().at(-1),local=gun.worldToLocal(m.position.clone());
  near(local.x*side,.69);near(local.y,-.063);near(local.z,-.28);
  // The port is behind the bore. Looking through the mouth reaches the
  // bottom inside the casing. A ray just outside the opening hits its lip.
  const cast=x=>new T.Raycaster(m.localToWorld(V(x,0,1)),V(0,0,-1)
    .applyQuaternion(m.quaternion)).intersectObject(m)[0].distance;
  near(cast(0),1.16);near(cast(.067),.73)
}
const batch=scene.children[0],matrix=new T.Matrix4();
assert.ok(batch.isInstancedMesh&&batch.material.metalness>.5);
function checkMatrices(){
  assert.equal(batch.count,brass.roots().length);
  brass.roots().forEach((m,i)=>{
    batch.getMatrixAt(i,matrix);
    assert.equal(batch.geometry,m.geometry);
    assert.equal(batch.material,m.material);
    matrix.elements.forEach((v,j)=>near(v,m.matrixWorld.elements[j],.00001))
  })
}
checkMatrices();
const before=brass.roots().map(m=>m.position.clone());
brass.update(.12);checkMatrices();
brass.roots().forEach((m,i)=>{
  const travel=m.position.clone().sub(before[i]).applyQuaternion(rhea.quaternion.clone().invert());
  assert.ok((i?1:-1)*travel.x>.5&&travel.z<-.1);
  assert.ok(m.quaternion.angleTo(rhea.quaternion)>.5)
});
brass.clear();assert.equal(scene.children.length,0);
assert.equal(hits.length,0);

const gun=new T.Group(),hero={userData:{weapon:gun,weaponL:gun}};
gun.position.set(0,3,0);
// Actual software rasterizer at a typical phone resolution and chase range.
let pixels;
globalThis.OffscreenCanvas=class{
  getContext(){return {
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData:image=>{pixels=image.data}
  }}
};
const ctx={canvas:{width:900,height:420},save(){},restore(){},setTransform(){},drawImage(){}};
const camera=new T.PerspectiveCamera(54,900/420,.08,600);
camera.position.set(0,6,-12);camera.lookAt(0,3,0);camera.updateMatrixWorld();
brass.eject(hero,1);brass.update(.1);
paintModels(ctx,camera,T,brass.roots());
let gold=0;
for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]&&pixels[i]>pixels[i+2]+45)gold++;
assert.ok(gold>15,`Only ${gold} brass pixels`);
brass.clear();

function path(fps,y=0,x=0,z=0,wall=false){
  const effect=pool(),positions=[],vertex=V();
  hits.length=0;
  gun.position.set(x,y+3,z);
  effect.eject(hero,1);
  let lifted=false,rebounded=false,lastY=Infinity;
  for(let i=0;i<fps*1.5;i++){
    const [m]=effect.roots();
    if(m.position.y>lastY+.001){
      if(hits.length)rebounded=true;
      else lifted=true
    }
    lastY=m.position.y;
    const a=m.geometry.attributes.position;
    for(let j=0;j<a.count;j++){
      vertex.fromBufferAttribute(a,j).applyMatrix4(m.matrixWorld);
      assert.ok(vertex.y>=y-.00001,'buried in the deck');
      if(wall)assert.ok(vertex.x<=blocks[1].x-blocks[1].w/2+.00001,'entered facade')
    }
    if(i%(fps/6)===0)positions.push(m.position.clone());
    effect.update(1/fps)
  }
  if(!wall)assert.ok(lifted&&rebounded,'expected lift and rebound');
  assert.equal(hits.length,1);near(hits[0].p.y,y);
  assert.ok(hits[0].speed>9);
  assert.equal(effect.roots().length,0);assert.equal(scene.children.length,0);
  return positions
}
const arc=path(60);
assert.ok(arc.at(-1).distanceTo(arc.at(-2))<.02,'roll did not settle');
for(const fps of [30,90,144])path(fps).forEach((p,i)=>near(p.distanceTo(arc[i]),0));
setCity(true);
const roof=blocks[0];
for(const fps of [30,60,90,144]){
  path(fps,roof.h,roof.x-3,roof.z).forEach((p,i)=>near(p.y-arc[i].y,roof.h));
  const wall=path(fps,0,8.5,11,true);
  assert.ok(wall[1].x>wall[0].x&&wall[3].x<wall[1].x)
}
path(60,0,10.5,11,true); // receiver already inside the wall
setCity(false);

gun.position.set(0,3,0);
for(const soft of [false,true]){
  hits.length=0;
  const limit=soft?12:26,instances=new Set(),motion=V(3,0,1);
  for(let i=0;i<120;i++){
    brass.eject(hero,i%2?1:-1,motion,soft);
    brass.update(1/60);
    checkMatrices();
    for(const m of brass.roots())instances.add(m)
  }
  assert.deepEqual(motion,V(3,0,1));
  assert.equal(instances.size,limit);
  assert.equal(batch.count,limit);
  assert.equal(scene.children.length,1);
  assert.equal(hits.length,0);
  brass.clear();brass.update(1);
  assert.equal(brass.roots().length,0);assert.equal(hits.length,0);
  // Even at Rhea's peak cadence, every case reaches the deck before reuse.
  for(let i=0;i<50;i++){
    brass.eject(hero,i%2?1:-1,motion,soft);
    brass.update(.059)
  }
  brass.update(1.5);
  assert.equal(hits.length,50);
  assert.equal(scene.children.length,0)
}
console.log(`Rhea brass: both ports, hollow geometry, ${gold} gold pixels, instance parity, floor/roof/wall contacts at 30–144 Hz, pool reuse and light effects passed`)
