import assert from 'node:assert/strict';
import * as T from '../public/three.module.js';
import {blocks,createCity} from '../public/city.js';
import {blocked,groundAt,setCity} from '../public/cover.js';
import {arenaLights} from '../public/arena-light.js';

setCity(true);
const city=createCity(),root=city.root;
const v=(...coords)=>new T.Vector3(...coords);
const streetShade=root.getObjectByName('Crossroads-shade');
let draws=0,triangles=0,clock=0;
root.traverse(o=>{
  if(!o.isMesh)return;
  draws++;
  const geometry=o.geometry;
  triangles+=geometry.attributes.position.count/3;
  for(const attr of Object.values(geometry.attributes))assert(attr.array.every(Number.isFinite));
});
// Keep the original geometry budget, plus two batches per new bank
// and a bounded allowance for the added road, lamps and six batteries.
assert.equal(blocks.length,20);
assert(draws<=160+2*(blocks.length-14)&&triangles<28000+5000);

// The software projector and the desktop directional light must agree.
const light=arenaLights[3],low=new T.Box3().setFromObject(streetShade);
const x=Math.min(...blocks.map(b=>b.x-b.w*.5-b.h*light.sx*light.stretch));
const z=Math.max(...blocks.map(b=>b.z+b.d*.5-b.h*light.sz*light.stretch));
assert(Math.abs(low.min.x-x)<.0001&&Math.abs(low.max.z-z)<.0001);
const textures=new Set();
for(const [i,b] of blocks.entries()){
  const tower=root.getObjectByName((i<8?'Metro ':'Battery ')+i);
  const stone=tower.children.find(n=>n.name.endsWith('-stone'));
  textures.add(stone.material.map);
  assert.equal(stone.geometry.attributes.position.count,stone.geometry.attributes.uv.count);
  const shader={fragmentShader:'',uniforms:{}};
  stone.material.onBeforeCompile(shader);
  const fade=shader.uniforms.streetVisibility;
  const bounds=new T.Box3().setFromObject(tower,true);
  assert(Math.abs(bounds.max.y-b.h)<.009,'walkable hardware must be flush');
  assert.equal(groundAt(b.x,b.z),b.h);
  const p=v(b.x,b.h,b.z),side=v(b.x,0,b.z+b.d/2+1.28),behind=v(b.x,0,b.z-b.d/2-1.28);
  for(const cpu of [false,true]){
    // Hide a tower behind the pilot. Check the solid still stops a shot.
    city.update({position:v(b.x,2,b.z)},side,++clock,cpu);
    assert(cpu?!tower.visible:fade.value===0);
    assert(blocked(side,behind));
    assert(!blocked(side.clone().setY(b.h+.01),behind.clone().setY(b.h+.01)));
    for(const height of [1.5,3,5,7,10,14,18]){
      // The hold from the previous occlusion must not remove the deck.
      city.update({position:v(b.x,b.h+height,b.z+9)},p,clock+=.016,cpu);
      assert(tower.visible&&fade.value===1,'roof vanished beneath pilot');
      assert.equal(streetShade.visible,cpu)
    }
    city.update({position:v(b.x,7.6,side.z+9)},side,++clock,cpu);
    assert(tower.visible&&fade.value===1,'cover ahead should be opaque')
  }
  const nearEdge=p.clone().add(v(b.w*.49,0,b.d*.49));
  const q={position:nearEdge,visible:true,scale:v(1,1,1),ground:b.h};
  city.update({position:p.clone().add(v(0,6,9))},nearEdge,++clock,true,[],[q]);
  const contacts=root.children.filter(o=>o.name==='Contact'&&o.visible);
  assert.equal(contacts.length,1);
  const patch=new T.Box3().setFromObject(contacts[0],true);
  assert(Math.abs(patch.min.y-b.h-.023)<.001);
  assert(patch.max.x<=b.x+b.w/2+.001&&patch.max.z<=b.z+b.d/2+.001);
}
assert.equal(textures.size,1);
assert.equal([...textures][0].image.width,128);
console.log('District 9:',blocks.length,'roofs,',blocks.length*14,'sight lines, contact patches and shadows passed.',triangles,'triangles');
