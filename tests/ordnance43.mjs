import assert from 'node:assert/strict';
import * as T from '../public/three.module.js';
import {createMech} from '../public/mech.js';
import {paintModels} from '../public/cpu-models.js';
import {combatMotion,strike} from '../public/combat-motion.js';
import {makeCasings} from '../public/casings.js';
import {makeTracers,rememberFlight} from '../public/tracers.js';
import {makeArmorSparks} from '../public/armor-sparks.js';
import {makeSignatures} from '../public/signature.js';
import {blocks} from '../public/city.js';
import {setCity} from '../public/cover.js';

const V=(...v)=>new T.Vector3(...v);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' differs from '+b);
// A moving part hidden inside the housing would pass a transform test.
// Look through a phone-sized chase camera and compare the rendered pixels.
function checkVisible(mesh,part){
  let pixels;
  globalThis.OffscreenCanvas=class{
    getContext(){return {
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
      putImageData:image=>{pixels=image.data}
    }}
  };
  const ctx={canvas:{width:900,height:420},save(){},restore(){},setTransform(){},drawImage(){}};
  const cam=new T.PerspectiveCamera(54,900/420,.08,600);
  cam.position.set(0,6,-12);cam.lookAt(0,3,0);cam.updateMatrixWorld();
  mesh.updateMatrixWorld(true);
  paintModels(ctx,cam,T,[mesh]);const before=pixels.slice();
  part.visible=false;paintModels(ctx,cam,T,[mesh]);part.visible=true;
  let changed=0;
  for(let j=0;j<before.length;j+=4){
    const delta=Math.abs(before[j]-pixels[j])+Math.abs(before[j+1]-pixels[j+1])+Math.abs(before[j+2]-pixels[j+2]);
    if(delta>24)changed++
  }
  assert.ok(changed>18,part.name+' hidden inside weapon, visible pixels '+changed)
}

for(const hz of [30,60,144])for(const type of [1,4]){
  const mesh=createMech(type),u=mesh.userData;
  mesh.removeFromParent();u.assemble(1);
  const s={aimPoint:V(3,5,20),v:V(),firing:true};
  let frame=0;
  function step(){
    const stance=combatMotion(mesh,type===1?1:2,s,1/hz,mesh.position);
    u.actuate(++frame/hz,0,stance,false)
  }
  for(let i=0;i<hz*2;i++)step();
  const part=side=>mesh.getObjectByName((type===1?'railBuffer':'caseDoor')+side);
  const travel=side=>type===1?part(side).position.z+1.095:part(side).rotation.z*side;
  assert.equal(part(1).geometry,part(-1).geometry);
  for(const side of [-1,1]){
    near(travel(side),0);near(travel(-side),0);
    strike(mesh,'primary',side,1);
    assert.ok(travel(side)>(type===1?.025:1.3));
    near(travel(-side),0);
    let peak=0;
    for(let i=0;i<hz*1.5;i++){
      step();peak=Math.max(peak,travel(side));
      if(hz===60&&side===1&&i===1)checkVisible(mesh,part(side));
      if(type===4&&i/hz>.15)near(travel(side),0);
      for(const tip of [u.muzzleL,u.muzzle]){
        const d=s.aimPoint.clone().sub(tip.getWorldPosition(V())).normalize();
        assert.ok(d.dot(tip.getWorldDirection(V()))>.999999,'breech altered the line of fire')
      }
    }
    assert.ok(peak>(type===1?.36:1.3))
  }
}

const scene=new T.Scene(),brass=makeCasings(T,scene),rhea=createMech(4);
brass.eject(rhea,1,V());
const batch=scene.children[0],tint=new T.Color();
function read(i){
  batch.getColorAt(i,tint);
  const cpu=brass.roots()[i].userData.caseTint;
  for(const ch of ['r','g','b'])near(cpu[ch],tint[ch]);
  return tint.clone()
}
const hot=read(0);
brass.update(.33);
brass.eject(rhea,-1,V());
const cool=read(0);
assert.ok(hot.r>cool.r&&hot.g<cool.g&&hot.b<cool.b);
near(read(1).r,hot.r);
brass.clear();brass.eject(rhea,1,V(),true);
assert.ok(read(0).r<hot.r);
brass.clear();

const camera=new T.PerspectiveCamera(53,2,.08,600),player=V(0,0,-8);
camera.updateMatrixWorld();
const colors=[],strokes=[];
let x=0,y=0,rotation=0,depth=0,coords=[];
const ctx={
  canvas:{width:1440,height:720},save(){depth++},restore(){depth--},
  translate(a,b){x=a;y=b},rotate(r){rotation=r},drawImage(){},
  beginPath(){coords=[]},closePath(){},moveTo(a,b){this.lineTo(a,b)},
  lineTo(a,b){assert.ok(Number.isFinite(a+b));coords.push([a,b])},
  stroke(){strokes.push(coords)},
  fill(){
    assert.ok(this.globalAlpha>0&&this.globalAlpha<=1);
    colors.push({x,y,rotation,col:this.fillStyle,alpha:this.globalAlpha,coords})
  }
};
function render(sig,rockets=[],reduced=false){
  colors.length=strokes.length=0;
  (sig.drawShots||sig.draw)(ctx,camera,player,[],rockets,[],reduced);
  assert.equal(depth,0);
  return colors.slice()
}
const sig=makeSignatures(T);
function impact(mode,reduced){
  sig.clear();
  sig.armor(V(1,1,-18),V(.5,-.2,-1),mode,1,reduced,V(0,0,1));
  sig.update(.08);
  const ink=render(sig,[],reduced);
  sig.update(.30);assert.equal(render(sig).length,0);
  return ink
}
for(const [mode,outer,core] of [['glance','#ff9a3c','#ffe4a2'],['pierce','#5feaff','#d8ffff']]){
  const full=impact(mode,false),light=impact(mode,true);
  assert.ok(light.length>1&&light.length<full.length);
  assert.ok(light[0].alpha<full[0].alpha);
  for(const f of [light,full]){
    assert.equal(f[0].col,outer);
    assert.equal(f[1].col,core);
    assert.ok(f.every(ray=>ray.coords.every(([x])=>Math.abs(x)<=ctx.canvas.height*.125)))
  }
}
// Observe broadside. The same incoming vector must produce opposite
// departures, independently of the palette or flash intensity.
camera.position.set(18,1,-18);camera.lookAt(1,1,-18);camera.updateMatrixWorld();
assert.ok(Math.cos(impact('glance',false)[0].rotation)<0);
assert.ok(Math.cos(impact('pierce',false)[0].rotation)>0);
camera.rotation.set(0,0,0);
const fragments=makeArmorSparks();
for(let i=0;i<200;i++)fragments.emit(V(0,0,-12),V(0,0,-1),'pierce');
assert.equal(fragments.active,16);
fragments.update(.31);assert.equal(fragments.active,0);
fragments.emit(V(),V(),'glance');assert.equal(fragments.active,0);
const b=blocks[0];
setCity(true);
camera.position.set(b.x,2,b.z+25);camera.updateMatrixWorld();
player.copy(camera.position);
sig.armor(V(b.x,2,b.z-b.d),V(0,0,-1),'pierce');
assert.equal(render(sig).length,0);
setCity(false);
camera.position.set(0,0,0);camera.updateMatrixWorld();player.set(0,0,-8);

const shots=makeTracers(col=>col),rocket={p:V(-4,0,-20),age:.01,v:V(20,0,0)};
function fire(reduced=false){
  shots.place(scene,camera,player,[rocket]);
  return render(shots,[rocket],reduced)
}
const span=ink=>-Math.min(...ink[0].coords.map(([x])=>x));
const launch=fire();
for(let i=0;i<16;i++){
  rocket.age+=1/30;rememberFlight(rocket,1/30);rocket.p.addScaledVector(rocket.v,1/30)
}
const flight=fire();
assert.ok(span(launch)>span(flight));
assert.equal(flight.filter(f=>f.col==='#fff8c4').length,2);
assert.ok(strokes.length>2&&strokes.some(([p])=>p[1]!==360),'exhaust drifts off a level path');
const quiet=fire(true);
assert.ok(quiet.length<flight.length&&quiet[0].alpha<flight[0].alpha);
rocket.p.z=-1;
assert.equal(fire().length,0);assert.equal(rocket.lit,false);
console.log('V43 passed: independent breeches, cooling brass, visible and occluded armor impacts, staged rocket exhaust and reduced effects');
