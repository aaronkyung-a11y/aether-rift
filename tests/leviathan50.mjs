import assert from 'node:assert/strict';
import * as T from '../public/three.module.js';
import {leviathan} from '../public/leviathan.js';
import {createMech} from '../public/mech.js';
import {combatMotion,strike} from '../public/combat-motion.js';
import {beginCut,sweep} from '../public/blades.js';
import {paintModels} from '../public/cpu-models.js';
import {setCity,blocked,crashSite} from '../public/cover.js';
const V=(...a)=>new T.Vector3(...a),center=e=>e.mesh.position.clone().add(V(0,4.17*e.size,0));
const eye=V(0,3.99,-39);
setCity(true,true);
let pixels;
globalThis.OffscreenCanvas=class{
 getContext(){return {createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:i=>{pixels=i.data}}}
};
function raster(root){
 const width=480,height=288,cam=new T.PerspectiveCamera(44,width/height,.08,600);
 cam.position.set(4,7,-6);cam.lookAt(0,23,-95);cam.updateMatrixWorld();
 paintModels({canvas:{width,height},save(){},restore(){},setTransform(){},drawImage(){}},cam,T,[root],0,3);
 assert.ok(pixels.filter((a,i)=>i%4===3&&a).length>9000);
 return pixels.slice()
}
function session(level=1){
 const scene=new T.Scene(),sets=[],hits=[],spawns=[],crushed=[],events=[];
 const fort=leviathan({scene,level,soft:level===0,
   fx:{burst(p,kind){events.push([p,kind])}},
   sig:{emit(type){events.push([null,type])},tracer(){events.push([null,'drone'])}},
   onTargets:list=>sets.push(list),take:(n,p,e)=>hits.push([n,p,e]),
   onRelease:p=>spawns.push(p),onCrush:p=>{
     const hit=crashSite(p,V(p.x<0?-1:1,0,.12).normalize(),34,1.2);
     if(hit)crushed.push(hit)
   }});
 return {fort,scene,sets,hits,spawns,crushed,events}
}
function reachable(e,hz){
 // Real illuminated greatswords, articulation, blade timing and urban cover.
 assert.ok(!blocked(eye,center(e)),e.label+' not visible down the north approach');
 assert.ok(e.mesh.position.y>=0&&e.mesh.position.y<8.5,e.label+' above assisted flight ceiling');
 const hero=createMech(0),dt=1/hz,u=hero.userData;
 const cut=beginCut('rush'),state={cut,bladeTarget:e,v:V(),chain:2,thrust:0};
 hero.rotation.y=Math.PI;
 hero.position.copy(e.mesh.position).add(V(0,0,2.14+1.09*e.size));
 const start=hero.position.clone(),fx={burst(){},bladeTrail(){}},hits=[];
 strike(hero,'skill',1);
 for(let i=1;cut.age<cut.total;i++){
   state.slash=.46-i*dt;state.boostKick=Math.max(0,1-i*dt/.38);
   const pose=combatMotion(hero,0,state,dt,start);
   u.actuate(i*dt,0,pose,true);
   sweep(cut,dt,hero,[e],fx,'#fff',unit=>hits.push(unit),()=>{})
 }
 hero.removeFromParent();
 assert.deepEqual(hits.map(p=>p.hardpoint),[e.hardpoint],e.label+' Lyra attack at '+hz+'Hz')
}
for(const [index,hz] of [30,60,144].entries()){
 const {fort,scene,sets,hits,spawns,crushed,events}=session(index);
 const dt=1/hz,root=fort.root;
 const advance=t=>{for(let n=0;n<Math.round(t*hz);n++)fort.update(dt,eye)};
 assert.equal(fort.stage,1);
 assert.equal(scene.children.length,1);
 const box=new T.Box3().setFromObject(root,true);
 assert.ok(box.max.y>=52&&box.max.y<57);
 const before=root.position.z;advance(3);
 assert.ok(!sets.length&&!hits.length&&root.position.z>before);
 fort.arm();fort.arm();
 const guns=sets[0];
 assert.equal(sets.length,1);assert.equal(guns.length,3);assert.equal(fort.hp,fort.max);
 const screen=index===1?raster(root):null;
 advance(1.4);
 const marked=guns.find(e=>e.tele>0);
 assert.ok(marked);const waiting=marked.tele;
 fort.update(0,eye);assert.equal(marked.tele,waiting);
 for(const e of guns){
   reachable(e,hz);
   const hp=fort.hp;
   fort.hit(e,42);assert.equal(e.hp,e.max-42);assert.equal(fort.hp,hp-42);
   fort.hit(e,1e5);fort.hit(e,1e5);
   assert.ok(!e.alive&&e.hp===0&&!e.tele)
 }
 advance(.28);
 const legs=sets[1];
 assert.equal(fort.stage,3);assert.equal(legs.length,2);
 assert.equal(fort.hp,legs[0].max+legs[1].max);
 for(const e of legs){reachable(e,hz);fort.hit(e,1e5)}
 advance(1.3);
 assert.equal(fort.hp,0);assert.ok(fort.falling);assert.equal(spawns.length,0);
 advance(2.8);assert.equal(fort.stage,4);
 assert.equal(hits.length,0,'destroyed arm cannot fire');
 assert.ok(crushed.length>0,'exhaust impacts a city building');
 assert.ok(events.filter(([,name])=>name==='explode').length>=10);
 assert.ok(spawns[0].z>root.position.z+20);
 assert.ok(!fort.falling);assert.ok(!blocked(eye,spawns[0]));
 if(screen){
   const after=raster(root);
   assert.ok(after.filter((v,i)=>Math.abs(v-screen[i])>27).length>15000)
 }
 advance(.5);assert.equal(spawns.length,1);
 fort.clear();fort.clear();
 assert.ok(!scene.children.length);
 fort.arm();advance(.1);assert.equal(sets.length,2)
}
{
 const {fort,hits,events,sets}=session();fort.arm();
 for(let i=0;i<530;i++)fort.update(1/60,eye);
 assert.deepEqual(hits.slice(0,3).map(([,p,e])=>e.hardpoint),[1,2,3]);
 assert.equal(events.filter(([,n])=>n==='drone').length,3);
 for(const e of sets[0])fort.hit(e,1e5);
 const n=hits.length;for(let i=0;i<200;i++)fort.update(1/60,eye);
 assert.equal(hits[n][0],132);
 fort.clear()
}
setCity(false);
console.log('Leviathan: four phases, cover, turret fire, salvo, topple, CPU render and all five Lyra contacts at 30/60/144 Hz passed');
