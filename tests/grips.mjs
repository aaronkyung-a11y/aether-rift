import assert from 'node:assert/strict';
import {Raycaster,Vector3} from '../public/three.module.js';
import {createMech} from '../public/mech.js';
import {combatMotion,impactMotion,strike} from '../public/combat-motion.js';
import {beginCut} from '../public/blades.js';

// Measure the actual inner faces of the fingers against the rendered grip.
// In particular, matching one pivot is insufficient if the gun can swivel
// independently of the hand around that point.
function contacts(unit,side){
  const u=unit.userData,type=u.type;
  const grip=side>0?u.weapon:u.weaponL;
  const elbow=unit.getObjectByName('elbow'+side);
  const hand=unit.getObjectByName('palm'+side)||unit.getObjectByName('wrist'+side)||elbow;
  const glove=unit.getObjectByName(hand.name+'Plates');
  const tag=type+'/'+side;
  if(!grip){
    assert.ok((type===1||type===5)&&side<0);
    // Neither the rail nor the drone pilot holds a second weapon.
    const a=glove.geometry.attributes.position;
    let low=0;
    for(let i=0;i<a.count;i++)low=Math.min(low,a.getY(i));
    assert.ok(low< -1.39,'uncurled left fingers '+tag);
    return
  }
  const shaft=unit.getObjectByName(grip.name+'Plates');
  const y=type===0?-.023:type===4?-.012:-.018;
  const center=type===4?new Vector3(-side*.498,y,-.167):new Vector3(0,y,0);
  const palm=hand===elbow?new Vector3(.071*side,-1.01+y,.21):new Vector3(0,type===0?0:y,0);
  return function check(surface){
    const world=palm.clone().applyMatrix4(hand.matrixWorld);
    const gripPoint=center.clone().applyMatrix4(grip.matrixWorld);
    assert.ok(world.distanceTo(gripPoint)<1e-6,'grip alignment '+tag);
    const axis=hand.getWorldDirection(new Vector3());
    assert.ok(axis.dot(grip.getWorldDirection(new Vector3()))>.999999,'grip axis '+tag);
    if(!surface)return;
    const down=new Vector3(side*.012,-1,0).transformDirection(hand.matrixWorld);
    const out=new Vector3(side,0,0).transformDirection(hand.matrixWorld);
    const scale=unit.scale.x;
    for(const z of [.167,.055,-.057,-.169]){
      const start=world.clone().addScaledVector(axis,z*scale);
      const contact=new Raycaster(start,down).intersectObject(glove,false)[0];
      const ray=d=>new Raycaster(start.clone().addScaledVector(d,.3*scale),d.clone().negate());
      const hilt=ray(down).intersectObject(shaft,false)[0];
      const cap=ray(out).intersectObject(glove,false)[0];
      assert.ok(contact&&hilt&&cap,'closed hand '+tag);
      const gap=(contact.distance+hilt.distance)/scale-.3;
      assert.ok(gap<.002&&gap>-.025,'finger contact '+tag+' '+gap);
      assert.ok(cap.distance/scale<.096,'armoured knuckle '+tag)
    }
  }
}

for(const [index,type] of [0,1,4,5].entries()){
  for(const hz of [30,60,120]){
    const unit=createMech(type,1.12),u=unit.userData;
    unit.removeFromParent();unit.position.set(3,1,-5);unit.rotation.y=.57;
    u.assemble(1);
    const checks=[-1,1].map(s=>contacts(unit,s)).filter(Boolean);
    const v=new Vector3(),aimPoint=new Vector3();
    const state={v,aimPoint,thrust:0,firing:true,chain:3};
    const dt=1/hz;
    for(let n=1;n<=hz;n++){
      const t=n*dt;
      aimPoint.set(13*Math.cos(t*6),5+11*Math.sin(t*6),17);
      if(n===1||n===hz/2){
        strike(unit,'primary',n===1?-1:1);
        if(index===0)state.cut=beginCut('double',n===1)
      }
      if(state.cut&&(state.cut.age+=dt)>=state.cut.total)state.cut=null;
      if(n===hz/3)impactMotion(unit,new Vector3(1,0,-.3),.8);
      const load=combatMotion(unit,index,state,dt,unit.position);
      u.actuate(t,0,load,false);
      unit.updateMatrixWorld(true);
      for(const check of checks)check(n===1||n===hz/2||n===hz)
    }
  }
}
console.log('Both palms, four finger contacts per grip, alternating shots and rolling blades at 30/60/120 Hz');
