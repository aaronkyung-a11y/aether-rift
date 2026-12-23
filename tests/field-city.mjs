import assert from 'node:assert/strict';
import * as T from '../public/three.module.js';
import {blocks,createCity} from '../public/city.js';
import {FIELD_RADIUS,FIELD_SPAN} from '../public/field.js';
import {setCity,blocked,groundAt,freeSpawn,steer,wallImpact} from '../public/cover.js';

const v=(...coords)=>new T.Vector3(...coords);
const radial=(r,i,n,y=.25)=>v(r*Math.cos(i*2*Math.PI/n),y,r*Math.sin(i*2*Math.PI/n));
setCity(true);
assert.equal(groundAt(-8,28),4.59);
assert.equal(groundAt(8,29),4.59);
// Wide chassis can circle the old core or flank behind the new banks.
for(const r of [44,66])for(let i=0;i<144;i++){
  assert(!blocked(radial(r,i,144),radial(r,i+1,144),2.27),'closed lane at radius '+r)
}
const banks=blocks.slice(14);
assert.equal(banks.length,6);
for(const b of banks){
  const start=v(b.x,0,b.z-b.d/2-6),goal=v(b.x,0,b.z+b.d/2+6);
  const impact=wallImpact(start,goal);
  assert(impact&&Math.abs(impact.z-(b.z-b.d/2))<.03);
  assert.equal(groundAt(b.x,b.z),b.h);
  const spawn=v(b.x,0,b.z);
  freeSpawn(spawn,v(),2.27,[]);
  assert(!blocked(spawn,spawn,2.27));
  assert(spawn.length()>41&&spawn.length()<=FIELD_RADIUS-3);
  for(const [r,size] of [[1.17,1.07],[2.27,2.48]]){
    const unit={mesh:{position:start.clone()},size,big:r>2},p=unit.mesh.position;
    for(let step=0;step<4;step++){
      const route=steer(unit,goal,r,.6);
      if(!route)break;
      assert(!blocked(p,route,r-.04));
      assert(route.length()>41&&route.length()<FIELD_RADIUS);
      p.copy(route)
    }
    assert(!blocked(p,goal,r-.04),'failed to route around outer cover')
  }
}
const aerial=v(0,25,95);
freeSpawn(aerial,v(),1.17,[]);
assert.equal(aerial.y,25);
assert.equal(aerial.z,FIELD_RADIUS-4);

const {root}=createCity(),street=root.getObjectByName('Crossroads-road');
const {position,uv}=street.geometry.attributes;
for(let i=0;i<position.count;i++){
  assert(Math.abs(uv.getX(i)-(.5+position.getX(i)/FIELD_SPAN))<1e-6);
  assert(Math.abs(uv.getY(i)-(.5-position.getZ(i)/FIELD_SPAN))<1e-6);
}
for(let i=0;i<72;i++){
  const ray=new T.Raycaster(radial(FIELD_RADIUS,i,72,1),v(0,-1,0));
  assert(ray.intersectObject(street).length>0,'uncovered street near perimeter');
}
// Scenery without physics stays outside the playable area.
const scenery=root.children.filter(o=>/^(Crash barrier|Skyline|Transit|Express) /.test(o.name));
assert(scenery.length>40);
for(const group of scenery)group.traverse(o=>{
  if(!o.isMesh)return;
  const attr=o.geometry.attributes.position,p=v();
  for(let i=0;i<attr.count;i++){
    p.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld);
    assert(Math.hypot(p.x,p.z)>FIELD_RADIUS,group.name+' inside playable field')
  }
});
console.log('District 9: both flank lanes, six outer batteries, AI navigation, road and scenery bounds passed.');
