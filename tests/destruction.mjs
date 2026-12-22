import assert from 'node:assert/strict';
import * as T from '../public/three.module.js';
import {createMech} from '../public/mech.js';
import {makeWrecks} from '../public/destruction.js';
import {blocked,setCity} from '../public/cover.js';

const scene=new T.Scene(),v=(...a)=>new T.Vector3(...a),audio=[];
const wrecks=makeWrecks(T,scene,{burst(p){assert.ok(Number.isFinite(p.length()))}},cue=>audio.push(cue));
const basis=v(0,1,0);
const variants=[[2,1.07],[6,1.17],[7,.96],[8,1.29],[9,.86],...[0,1,2,3].map(style=>[3,2.48,style]),
  ...[0,1,4,5].map(i=>[i,1,0,true])];

function drop([type,size,style=0,player=false],x,z,side,yaw=0,origin=v()){
  wrecks.clear();audio.length=0;
  const unit=createMech(type,size,style);
  unit.position.copy(origin);unit.rotation.y=yaw;
  unit.userData.actuate(.38,.1,.12);unit.updateMatrixWorld(true);
  const arm='arm'+side+'Plates',plates=unit.getObjectByName(arm).geometry;
  const toWorld=p=>p.applyAxisAngle(basis,yaw);
  const hit=toWorld(v(side*size,.38*size,-z*.3)).add(unit.userData.torso.getWorldPosition(v()));
  const impulse=toWorld(v(x,0,z)),dir=impulse.clone();
  const w=wrecks.begin(unit,impulse,type===3,player,false,hit);
  assert.ok(impulse.equals(dir)&&hit.equals(w.contact));
  assert.equal(wrecks.begin(unit,impulse),undefined);
  assert.equal(w.struck,side);assert.ok(!unit.visible);
  const at=(t,hz=90)=>{
    while(w.age<t-1e-8)wrecks.update(Math.min(1/hz,t-w.age))
  };
  const pos=name=>w.bones.get(name).node.getWorldPosition(v()).sub(origin).applyAxisAngle(basis,-yaw).divideScalar(size);
  return {w,at,pos,arm,plates,unit}
}

// Keep the cap, its arm and the other shoulder distinct. The release must
// work on a live articulated player and on each baked hostile arm layout.
for(const [i,variant] of variants.entries()){
  const side=i%2?1:-1;
  const {w,at,arm,plates,unit}=drop(variant,-side,0,side,-.78,v(2,0,-3));
  at(.06);assert.equal(w.pieces.length,0);
  at(.09);
  const cap=w.pieces[0].pivot;
  assert.equal(cap.name,'debris-armCap'+side);
  assert.ok(w.bones.has('elbow'+side));
  assert.equal(unit.getObjectByName(arm).geometry,plates,'live rig untouched');
  if(!w.player){
    const shell=cap.children[0].geometry,inner=w.bones.get(arm).node.geometry;
    assert.ok(shell.attributes.position.count>100&&inner.attributes.position.count>100);
    assert.equal(inner.attributes.position.count+shell.attributes.position.count,plates.attributes.position.count);
    for(const key of ['normal','color','fabFinish'])assert.equal(shell.attributes[key].count,shell.attributes.position.count)
  }
  at(.19);
  assert.ok(w.pieces.some(p=>p.pivot.name==='debris-wing'+side));
  assert.ok(w.bones.has('wing'+(-side)));
  at(.39);
  assert.equal(w.bones.has('wing'+(-side)),false);
  assert.ok(w.pilot.root.visible&&w.chest&&w.pilot.root.parent===w.group);
  for(const p of w.pieces){
    assert.ok(Number.isFinite(p.velocity.length()+p.spin.length()+p.pivot.position.length()));
    assert.ok(Math.abs(p.pivot.quaternion.length()-1)<1e-6)
  }
  assert.equal(audio.filter(x=>x==='rupture').length,1);
  assert.equal(audio.filter(x=>x==='heavy').length,1);
}

// Compare the shove and the falling side with and without a rotated
// chassis. The shoulder that gets hit and the knee that gives way differ
// for a broadside. An axial shot buckles the knee underneath the hit.
let lo=Infinity,hi=0;
for(const hz of [30,60,144]){
  for(const d of [-1,1]){
    const {at,pos,w}=drop([2,1],d,0,-d,1.33,v(4,0,-6));
    at(.1,hz);assert.ok(d*pos('neck').x>.6);
    at(.3,hz);assert.ok(pos('knee'+d).y+1<pos('knee'+(-d)).y);
    at(.6,hz);
    const shove=d*pos('torso').x;
    assert.ok(shove>1.15);
    lo=Math.min(lo,shove);hi=Math.max(hi,shove);
    at(1.82,hz);
    assert.ok(audio.includes('crash')&&w.pilot.root.visible);
    for(const p of w.pieces)assert.ok(new T.Box3().setFromObject(p.pivot,true).min.y>=-.002,'debris below deck');
    wrecks.update(w.duration-w.age);
    assert.equal(wrecks.roots().length,0);assert.equal(scene.children.length,0)
  }
  for(const d of [-1,1]){
    for(const z of [-1,1]){
      const {at,pos,w}=drop([2,1],0,z,d,-.91);
      at(.1,hz);assert.ok(z*pos('neck').z>.6);
      const yaw=new T.Euler().setFromQuaternion(w.rest.clone().invert().multiply(w.frame.quaternion),'YXZ').y;
      assert.ok(-z*d*yaw>.18);
      at(.32,hz);assert.ok(pos('knee'+d).y+.64<pos('knee'+(-d)).y)
    }
  }
}
assert.ok(hi-lo<1e-4);

// A loose plate at the side of the 4.8 m District 9 block cannot slide
// straight through the wall after descending below the roof.
setCity(true);
const {w,at}=drop([2,1],0,-1,-1,0,v(-11.9,0,1));
at(.15);
const cap=w.pieces[0];
cap.pivot.position.set(-1.9,2,0);cap.velocity.set(-8,0,0);
at(.235);
assert.ok(cap.velocity.x>0);
assert.ok(!blocked(cap.pivot.getWorldPosition(v()),cap.pivot.getWorldPosition(v())));
wrecks.clear();setCity(false);
console.log('Destruction passed for 13 rigs, 30/60/144 Hz, mirrored falls, shoulder release, pilot, wall and cleanup. Lateral travel at 0.6 s:',lo.toFixed(3),hi.toFixed(3));
