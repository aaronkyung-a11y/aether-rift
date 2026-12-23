// Local damage for the hostile rigs. The pilot rig, the duel protocol and
// timing of attack warnings don't depend on the condition of enemy plating.
import {BufferAttribute,BufferGeometry,Mesh,Quaternion,Vector3} from './three.module.js';
import {groundAt,wallReaction} from './cover.js';

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const systems={
  head:    {base:8,bone:'neck',label:'머리 센서',effect:'추적 오차 증가',load:.86},
  arm:     {base:0,bone:'elbow',label:'팔',effect:'조준·연사 저하',load:1},
  leg:     {base:2,bone:'knee',label:'다리',effect:'이동 둔화',load:1.04},
  shoulder:{base:4,bone:'arm',label:'어깨 장갑',effect:'추가 피해',load:1.1},
  booster: {base:6,bone:'wing',label:'부스터',effect:'재점화 지연',load:.86}
};

// Every chassis is baked into unindexed rigid meshes. The armor plates
// on an articulated limb are closed parts. Separate whole welded shells,
// keeping all pivots, weapon sockets and ankle controllers in the rig.
const cuts=new WeakMap();
function exterior(part,x,y,z){
  if(part==='shoulder')return (y>-.22&&x>.12)||x>.41;
  if(part==='arm')return y>-.61&&(x>.087||Math.abs(z)>.108||y<-.11&&z>.01);
  if(part==='leg')return y> -1.66&&(z>.105||x>.19||y<-.25&&z>.005);
  // Leave dorsal weapons and their mounts attached on the rail and mortar rigs.
  return z<.39&&(x>.325||z<-.182||y>.82)
}
function split(geometry,part){
  if(cuts.has(geometry))return cuts.get(geometry);
  const p=geometry.attributes.position;
  const count=p.count/3,parents=Int32Array.from({length:count},(_,i)=>i),corners=new Map();
  function root(i){
    while(parents[i]!==i)i=parents[i]=parents[parents[i]];
    return i
  }
  for(let i=0;i<p.count;i++){
    const key=(Math.round(p.getX(i)*2048)*32768+Math.round(p.getY(i)*2048))*32768+Math.round(p.getZ(i)*2048);
    const face=i/3|0,other=corners.get(key);
    if(other===undefined)corners.set(key,face);else parents[root(face)]=root(other)
  }
  const bounds=new Map(),sets=[[],[]];
  for(let i=0;i<p.count;i++){
    const id=root(i/3|0),x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const b=bounds.get(id);
    if(!b)bounds.set(id,[x,y,z,x,y,z]);
    else{
      b[0]=Math.min(x,b[0]);b[1]=Math.min(y,b[1]);b[2]=Math.min(z,b[2]);
      b[3]=Math.max(x,b[3]);b[4]=Math.max(y,b[4]);b[5]=Math.max(z,b[5])
    }
  }
  for(let i=0;i<count;i++){
    const b=bounds.get(root(i));
    const outer=exterior(part,Math.abs(b[0]+b[3])*.5,(b[1]+b[4])*.5,(b[2]+b[5])*.5);
    sets[+outer].push(i)
  }
  if(!sets[0].length||!sets[1].length)return null;
  const [inside,shell]=sets.map(faces=>{
    const g=new BufferGeometry();
    for(const [name,attr] of Object.entries(geometry.attributes)){
      const stride=attr.itemSize*3,src=attr.array,out=new src.constructor(faces.length*stride);
      for(let j=0;j<faces.length;j++){
        const offset=faces[j]*stride;
        for(let k=0;k<stride;k++)out[j*stride+k]=src[offset+k]
      }
      g.setAttribute(name,new BufferAttribute(out,attr.itemSize,attr.normalized))
    }
    g.computeBoundingBox();g.computeBoundingSphere();
    return g
  });
  // Blackened structural steel and a narrow heated seam. Never recolor
  // the geometry of another copy of this frame or of a loose panel.
  const {color,fabFinish,position}=inside.attributes;
  if(color&&fabFinish){
    for(let i=0;i<position.count;i++){
      const x=Math.abs(position.getX(i)),y=position.getY(i),z=position.getZ(i);
      const seam=Math.abs(.53*x+y+.16*z+(part==='leg'?.6:part==='arm'?.32:.12))<.045;
      if(seam||fabFinish.getZ(i)>.1){
        color.setXYZ(i,.81,.103,.019);fabFinish.setXYZ(i,.48,.49,1.16)
      }else{
        color.setXYZ(i,color.getX(i)*.28+.035,color.getY(i)*.21+.017,color.getZ(i)*.2+.013);
        fabFinish.setXYZ(i,.66,.6,0)
      }
    }
  }
  const offset=shell.boundingBox.getCenter(V());
  shell.translate(-offset.x,-offset.y,-offset.z);
  const positionList=shell.attributes.position,points=[];
  corners.clear();
  for(let i=0;i<positionList.count;i++){
    const x=positionList.getX(i),y=positionList.getY(i),z=positionList.getZ(i);
    const key=(Math.round(x*256)*8192+Math.round(y*256))*8192+Math.round(z*256);
    if(!corners.has(key)){points.push(x,y,z);corners.set(key,i)}
  }
  const result={inside,shell,offset,hull:new Float32Array(points)};
  cuts.set(geometry,result);return result
}

function locate(mesh,point,dir,kind,extra){
  // Contacts and velocity are in world space. Undo the yaw and the boss
  // scale before classifying. At the centerline, use the entry side.
  const local=mesh.worldToLocal(point.clone());
  const flight=dir.clone().normalize().applyQuaternion(mesh.quaternion.clone().invert());
  const side=Math.sign(Math.abs(local.x)>.12?local.x:-flight.x)||1;
  const y=local.y-(mesh.userData.body?.position.y||0);
  const rear=local.z<-.32||flight.z>.55&&local.z<.25;
  const cut=kind==='blade',pierce=kind==='charged'||kind==='perfect';
  const splash=extra&&kind==='normal';
  let part;
  if(y<3.4||cut&&y<4.19||splash&&y<3.99)part='leg';
  else if(rear)part='booster';
  else if(y>4.68||y>4.34&&Math.abs(local.x)<.69||pierce&&Math.abs(local.x)<.73||splash&&flight.y<-.24)part='shoulder';
  else part='arm';
  const force=cut?1.3:pierce?1.24:splash?1.15:1;
  return {part,side,force}
}

function penalties(e,part){
  const p=e.parts,k=e.big?.58:1;
  if(part==='arm'){
    p.aim-=.27*k;p.cycle+=.22*k;
    if(e.cd>0&&!e.tele)e.cd+=.24*k
  }else if(part==='leg')p.speed-=.24*k;
  else if(part==='shoulder')p.armor+=.12*k;
  else{
    p.boost+=.68*k;
    if(Number.isFinite(e.reboost))e.reboost=Math.max(0,e.reboost)+1.15*k
  }
}

// Return one event per destroyed subsystem, even if a later beam or
// exploding rocket hits exactly the same point. A lethal hit is owned by
// the existing wreck simulation and must not throw the same panel twice.
export function damagePart(e,impact,dir,damage,kind,critical=false,extra=false,selected=null){
  if(!e?.alive||e.drill||e.dummy||e.hp<=0||!(e.max>0)||!(damage>0)||!Number.isFinite(damage)||
      kind==='environment'||!e.mesh?.worldToLocal||!impact?.isVector3||!dir?.isVector3)return null;
  if(selected?.part==='core')return null;
  const {part,side,force}=selected||locate(e.mesh,impact,dir,kind,extra);
  const def=systems[part],id=def.base+(side>0?1:0);
  const p=e.parts??={count:0,armor:1,speed:1,cycle:1,boost:1,aim:1,broken:0,wear:new Float32Array(9)};
  if(p.broken&(1<<id))return null;
  const limit=Math.max(1,e.max*(e.big?.096:.225)*def.load);
  p.wear[id]=Math.min(1,p.wear[id]+damage*force*(critical?1.08:1)/limit);
  if(p.wear[id]<.99999)return null;
  if(part==='head'){
    p.broken|=256;p.count++;p.aim*=e.big?.69:.4;
    return {part,side:0,label:def.label,effect:def.effect,point:impact.clone()}
  }
  const plate=e.mesh.getObjectByName(def.bone+side+'Plates');
  if(!plate?.geometry||plate.geometry.index)return null;
  const cut=split(plate.geometry,part);
  if(!cut)return null;
  plate.geometry=cut.inside;
  if(part==='booster'){
    // The controller still animates the nozzle; suppress its flame only.
    const jet=e.mesh.userData.thrusters[side>0?1:0];
    jet?.traverse(child=>{if(child.isMesh)child.visible=false})
  }
  p.broken|=1<<id;p.count++;penalties(e,part);
  const point=plate.localToWorld(cut.offset.clone());
  const rotation=plate.getWorldQuaternion(new Quaternion()),scale=plate.getWorldScale(V());
  const outward=V(side,0,part==='booster'?-1:.16).normalize().applyQuaternion(e.mesh.quaternion);
  return {part,side,label:(side>0?'우측 ':'좌측 ')+def.label,effect:def.effect,point,
    shell:cut.shell,hull:cut.hull,rotation,scale,material:plate.material,outward}
}

// The original rigid part leaves from its own moving joint. Use welded
// vertices for floor support so long plates bounce and settle on an edge.
export function makePartDebris(scene){
  const live=[],up=V(),previous=V(),inverse=new Quaternion();
  const remove=i=>{scene.remove(live[i].mesh);live.splice(i,1)};
  function release(hit,dir){
    if(!hit?.shell)return;
    if(live.length>=8)remove(0);
    const mesh=new Mesh(hit.shell,hit.material);
    mesh.name='torn-'+hit.part+hit.side;
    mesh.position.copy(hit.point);mesh.quaternion.copy(hit.rotation);mesh.scale.copy(hit.scale);
    const velocity=hit.outward.clone().multiplyScalar(6.45).addScaledVector(dir.clone().normalize(),4.1);
    velocity.y=Math.max(2.1,velocity.y+4.5);
    const spin=V(-4.7,hit.side*3.1,hit.side*-6.3).multiplyScalar(1/Math.sqrt(mesh.scale.x));
    scene.add(mesh);mesh.updateMatrixWorld(true);
    live.push({mesh,hull:hit.hull,velocity,spin,age:0})
  }
  function step(piece,dt){
    const {mesh,hull,velocity,spin}=piece,p=mesh.position;
    previous.copy(p);p.addScaledVector(velocity,dt);p.y-=13*dt*dt;velocity.y-=26*dt;
    mesh.rotateX(spin.x*dt);mesh.rotateY(spin.y*dt);mesh.rotateZ(spin.z*dt);
    const wall=wallReaction(p,Math.min(.68,mesh.geometry.boundingSphere.radius*mesh.scale.x*.41),previous,velocity);
    if(wall){velocity.addScaledVector(wall.normal,wall.speed*.29);spin.multiplyScalar(.6)}
    up.set(0,1,0).applyQuaternion(inverse.copy(mesh.quaternion).invert()).multiply(mesh.scale);
    let low=0;
    for(let j=0;j<hull.length;j+=3)low=Math.min(low,up.x*hull[j]+up.y*hull[j+1]+up.z*hull[j+2]);
    const floor=groundAt(p.x,p.z,Math.max(previous.y,p.y)+.001);
    if(p.y+low<floor){
      p.y=floor-low;
      velocity.y=velocity.y< -2.65?-velocity.y*.25:Math.max(0,velocity.y);
      const brake=Math.exp(-8*dt);
      velocity.x*=brake;velocity.z*=brake;spin.multiplyScalar(brake)
    }
  }
  function update(dt){
    for(let i=live.length-1;i>=0;i--){
      const piece=live[i];
      piece.age+=dt;
      if(piece.age>=2.2){remove(i);continue}
      const steps=Math.ceil(dt*90);
      for(let j=0;j<steps;j++)step(piece,dt/steps);
      piece.mesh.updateMatrixWorld(true)
    }
  }
  return {release,update,roots:()=>live.map(piece=>piece.mesh),clear(){while(live.length)remove(live.length-1)}}
}
