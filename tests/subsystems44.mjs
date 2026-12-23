import assert from 'node:assert/strict';
import fs from 'node:fs';
import {TIMED} from '../public/sprint.js';
import * as T from '../public/three.module.js';
import {createMech,scene} from '../public/mech.js';
import {paintModels} from '../public/cpu-models.js';
import {makeWrecks} from '../public/destruction.js';
import {enemyMotion} from '../public/combat-motion.js';
import {damagePart,makePartDebris} from '../public/subsystems.js';

const v=(...a)=>new T.Vector3(...a);
function rig(type=2,size=1,style=0,yaw=.83){
  const mesh=createMech(type,size,style);
  mesh.position.set(4,0,-7);mesh.rotation.y=yaw;
  mesh.userData.assemble(1);mesh.updateMatrixWorld(true);
  return {mesh,type,size,big:type===3,alive:true,max:1000,hp:800,tele:0,cd:1,reboost:1,hit:0,jet:1}
}
function shoot(e,x,y,z,damage=300,kind='round',dir=v(0,0,-z),extra=false){
  const at=e.mesh.localToWorld(v(x,y,z)),travel=dir.clone().applyQuaternion(e.mesh.quaternion);
  const p=damagePart(e,at,travel,damage,kind,false,extra);
  assert.ok(at.equals(e.mesh.localToWorld(v(x,y,z))));
  assert.ok(travel.equals(dir.clone().applyQuaternion(e.mesh.quaternion)));
  return p
}

const layouts=[[2,1.07],[6,1.17],[7,.96],[8,1.29],[9,.86],...[0,1,2,3].map(style=>[3,2.48,style])];
const fx=makePartDebris(scene);
const wrecks=makeWrecks(T,scene,{burst(p){assert.ok(Number.isFinite(p.length()))}},()=>{});
for(const [i,layout] of layouts.entries()){
  const e=rig(...layout),other=rig(...layout),mesh=e.mesh;
  const travel=v(0,0,-1).applyQuaternion(mesh.quaternion);
  for(const [part,bone,y,z] of [['arm','elbow',4,1],['leg','knee',1,1],['shoulder','arm',5,1],['booster','wing',4.7,-1]]){
    for(const side of [-1,1]){
      const name=bone+side+'Plates',component=mesh.getObjectByName(name);
      const before=component.geometry,peer=other.mesh.getObjectByName(name);
      const hit=shoot(e,side,y,z);
      assert.equal(hit?.part,part);assert.equal(hit.side,side);
      assert.ok(hit.label&&hit.effect);
      assert.equal(shoot(e,side,y,z),null,'repeated hit');
      assert.equal(peer.geometry,before,'other copy of the same chassis');
      for(const key of ['position','normal','color','fabFinish']){
        assert.ok(hit.shell.attributes[key].count>0&&component.geometry.attributes[key].count>0);
        assert.equal(hit.shell.attributes[key].count+component.geometry.attributes[key].count,before.attributes[key].count)
      }
      fx.release(hit,travel);
      const detached=fx.roots().at(-1);
      assert.ok(detached.position.equals(hit.point));
      assert.equal(detached.material,component.material)
    }
  }
  const p=e.parts;
  assert.equal(p.broken,255);assert.equal(p.count,8);
  assert.ok(p.aim>0&&p.aim<1&&p.speed>0&&p.speed<1&&p.armor>1&&p.boost>1&&p.cycle>1);
  assert.ok(e.cd>1&&e.reboost>1);
  if(e.big)assert.ok(p.aim>.66&&p.speed>.7&&p.armor<1.15);
  const panels=fx.roots(),hz=[30,60,144][i%3];
  assert.equal(panels.length,8);
  for(let frame=0;frame<hz;frame++){
    const previous=mesh.position.clone();
    mesh.position.x+=2/hz;
    enemyMotion(e,1/hz,previous);
    fx.update(1/hz);
    for(const panel of panels){
      assert.ok(panel.position.y>=0&&Number.isFinite(panel.position.length()));
      assert.ok(Math.abs(panel.quaternion.length()-1)<1e-5)
    }
  }
  for(const jet of mesh.userData.thrusters)jet.traverse(child=>{if(child.isMesh)assert.equal(child.visible,false)});
  const w=wrecks.begin(mesh,travel,e.big,false,false,mesh.localToWorld(v(1,4,1)));
  for(let f=0;f<28;f++)wrecks.update(1/60);
  assert.ok(w.pieces.length>0);
  assert.ok(!w.pieces.some(item=>item.pivot.name.startsWith('debris-armCap')),'already detached');
  wrecks.clear();
  fx.update(1.21);
  assert.equal(fx.roots().length,0);assert.ok(panels.every(p=>!p.parent));
  scene.remove(mesh,other.mesh)
}

// Identical centerline contact, different incoming direction or weapon.
const e=rig();
assert.equal(shoot(e,0,4,0,300,'round',v(.9,0,-.1)).side,-1);
assert.equal(shoot(e,0,4,0,300,'round',v(-.9,0,-.1)).side,1);
assert.equal(shoot(e,0,4,0,300,'round',v(0,0,1)).part,'booster');
assert.equal(shoot(e,0,4,0,300,'charged').part,'shoulder');
assert.equal(shoot(e,0,4,0,300,'blade').part,'leg');
const normal=rig();
assert.equal(shoot(normal,1,4,1,160),null);
assert.equal(shoot(normal,-1,4,1,100),null);
normal.tele=.34;
assert.equal(shoot(normal,1,4,1,65).part,'arm');
assert.equal(normal.cd,1,'preserve the current warning');
assert.equal(normal.parts.count,1);
for(const opts of [{drill:true},{dummy:true},{alive:false},{hp:0}]){
  const target=Object.assign(rig(),opts);
  assert.equal(shoot(target,1,4,1),null);assert.ok(!target.parts)
}
assert.equal(shoot(normal,-1,4,1,300,'environment'),null);

// Draw both the scorched arm and the separating plate in the real fallback renderer.
let pixels;
globalThis.OffscreenCanvas=class{
 getContext(){return {
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData:image=>{pixels=image.data}
 }}
};
const width=410,height=236;
const ctx={canvas:{width,height},save(){},restore(){},setTransform(){},drawImage(){}};
const eye=new T.PerspectiveCamera(44,width/height,.08,600);
eye.position.set(1.3,4.85,12);eye.lookAt(0,3.3,0);eye.updateMatrixWorld();
function paint(roots){
  paintModels(ctx,eye,T,roots,0);
  return pixels.slice()
}
const subject=rig(2,1,0,0);
subject.mesh.position.set(0,0,0);subject.mesh.updateMatrixWorld(true);
const before=paint([subject.mesh]),plate=shoot(subject,1,5,1);
fx.release(plate,v(0,0,-1));fx.update(.24);
const after=paint([subject.mesh]),both=paint([subject.mesh,...fx.roots()]);
const diff=(a,b)=>a.reduce((n,c,i)=>n+(c!==b[i]),0);
assert.ok(diff(before,after)>80&&diff(after,both)>80);
fx.clear();assert.equal(fx.roots().length,0);
console.log('V44 subsystems • 72 plates, animation, targeting, AI penalties, software render and wreck handoff OK');

// Drive the real single-player mission with a held primary button and a
// deterministic pilot. No direct calls into the damage handler here.
delete globalThis.OffscreenCanvas;
globalThis.devicePixelRatio=1;
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
const mock=read('./battle.mjs').match(/let noop=[\s\S]*?(?=const prog=)/)[0];
await import('data:text/javascript,'+encodeURIComponent(mock));
const ui=read('../public/ui.js');
const game=read('../public/game.js').replaceAll("from './","from '"+new URL('../public/',import.meta.url).href);
const sim=await import('data:text/javascript,'+encodeURIComponent([game,ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted')),`
  cpu={};audio.start=audio.mode=audio.sfx=audio.contact=audio.thrust=audio.stop=()=>{};
  export {hostiles,s,partDebris};
  export function enter(zone,special){
    start({...pilots[2],crit:0},2,1,zone,null,1,false,special);engage();s.hp=1e6;s.inv=300;
    keys.add('KeyJ')
  }
  export function tick(dt){
    worldTime+=dt;updateEffects(dt);
    if(mode==='fight')fight(dt)
  }
`].join('\n')));
await sim.ready;
let seed=32601;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
for(const hz of [30,60,144]){
  sim.enter(hz===30?-1:0,hz===144);
  const seen=new Set(),shooters=new Set();
  let panels=0;
  assert.equal(sim.partDebris.roots().length,0);
  for(let frame=0;frame<7*hz;frame++){
    sim.tick(1/hz);
    panels=Math.max(panels,sim.partDebris.roots().length);
    for(const bot of sim.hostiles){
      if(bot.parts?.count){
        assert.match(bot.loss,/파손/);
        seen.add(bot)
      }
      if(bot.cycle>0)shooters.add(bot);
      assert.ok(Number.isFinite(bot.mesh.position.length()+bot.hp+bot.cd))
    }
  }
  assert.ok(seen.size>0&&panels>0&&panels<=8,'primary fire separates hostile armor');
  assert.ok(sim.s.partBreaks>=seen.size);
  assert.ok([...seen].some(bot=>!bot.alive),'a damaged bot should still be defeatable');
  assert.ok(shooters.size>0,'bots should fight back');
}
console.log('V44 campaign, stage and special mission • live fire, panel debris, enemy attacks and kills at 30/60/144 Hz OK');
sim.enter(TIMED,false);
const hunter=sim.hostiles[0];
for(let frame=0;frame<150;frame++)sim.tick(1/60);
assert.ok(hunter.hp<hunter.max,'a timed target was hit');
assert.ok(!hunter.parts&&!sim.s.partBreaks&&!sim.partDebris.roots().length,'keep timed scores comparable');
