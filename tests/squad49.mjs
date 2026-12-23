import assert from 'node:assert/strict';
import * as T from '../public/three.module.js';
import {createMech,scene} from '../public/mech.js';
import {makeSquad} from '../public/squad.js';
import {makeSignatures} from '../public/signature.js';
import {makeFX} from '../public/vfx.js';
import {setCity,blocked} from '../public/cover.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const types=[0,1,4,5],fx=makeFX(T,scene),sig=makeSignatures(T);
const center=a=>a.mesh.position.clone().add(V(0,4.17*a.size,0));
const base=scene.children.length;
function testRig(index,roster){
 const hero=createMech(types[index]);
 hero.rotation.y=Math.PI;
 const enemies=[],hits=[],messages=[];
 const team=makeSquad({hero,index,roster,fx,sig,center,hurt:(...args)=>hits.push(args),announce:s=>messages.push(s)});
 function enemy(x=0,z=-25,y=0){
   const e={mesh:{position:V(x,y,z)},size:1,alive:true,cycle:0};
   enemies.push(e);return e
 }
 function step(t,goal=enemies[0],hz=60,danger=[],soft=false){
   for(let i=0;i<Math.round(t*hz);i++){
     fx.update(1/hz);sig.update(1/hz);team.update(1/hz,enemies,goal,danger,soft)
   }
 }
 function end(){
   team.clear();hero.removeFromParent();fx.clear();sig.clear();
   assert.equal(team.roots().length,0);
   assert.equal(scene.children.length,base)
 }
 return {hero,enemy,team,hits,step,messages,end}
}

for(const index of [0,1,2,3]){
 const {hero,team,enemy,hits,step,end}=testRig(index);
 const target=enemy();
 const hz=[30,60,144,30][index];
 step(4,target,hz,[],index===3);
 assert.equal(new Set([index,...team.units.map(a=>a.index)]).size,3);
 assert.equal(team.roots().length,2);
 for(const a of team.units){
   assert.ok(a.cycle>0,a.name+' did not engage');
   a.mesh.updateMatrixWorld(true);
   a.mesh.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),o.name));
   assert.equal(a.mesh.userData.type,types[a.index]);
   assert.ok(a.mesh.position.distanceTo(hero.position)>4)
 }
 assert.ok(hits.length>4);
 for(const [e,n,extra,k,p,v] of hits){
   assert.equal(e,target);assert.ok(n>0);assert.equal(k,'squad');
   assert.ok(Number.isFinite(p.x+p.y+p.z+v.lengthSq()))
 }
 if(index===0||index===3){
   assert.ok(hits.some(h=>h[1]===132),'rail');
   assert.ok(hits.some(h=>h[1]===19),'twin burst')
 }else{
   assert.ok(hits.some(h=>h[1]===68),'blade contact');
   assert.ok(hits.some(h=>h[1]===119),'piercing laser')
 }
 const second=enemy(-6,-21),third=enemy(6,-21);
 team.order('split');step(.4,target,hz);
 assert.notEqual(team.units[0].target,team.units[1].target);
 team.order('focus',second);step(.1,second,hz);
 assert.ok(team.units.every(a=>a.target===second));
 team.order('cover');step(.12,third,hz);
 assert.equal(team.mode,'cover');
 assert.ok(team.threat(third));third.tele=.5;
 const chosen=team.threat(third);third.cycle++;
 assert.equal(team.threat(third),chosen);
 assert.equal(team.threat({...third,big:true}),null);
 team.regroup();assert.ok(team.units.every(a=>a.v.length()===0));
 end()
}

{
 const {team,hero,enemy,hits,step,end}=testRig(1);
 const e=enemy(),[a,b]=team.units;
 assert.ok(!team.order('rescue'));
 const pt=center(a);
 assert.ok(team.intercept(pt.clone().add(V(0,0,-3)),{p:pt.clone().add(V(0,0,4)),n:120,v:V(0,0,40)}));
 assert.equal(a.hp,a.max-120);
 assert.equal(team.beam(pt.clone().add(V(-5,0,0)),V(1,0,0),8,100),1);
 assert.equal(team.blast(pt,4.75,70),1);
 assert.equal(a.hp,a.max-290);
 const m={p:pt.clone().add(V(0,0,-7)),v:V(0,0,35),n:10};
 step(1/60,e,60,[m]);assert.ok(a.evade>0);
 team.damage(a,3000,pt,V(0,0,1));
 assert.equal(a.alive,false);assert.ok(team.order('rescue'));
 step(3.25,e);
 assert.equal(a.alive,true);
 assert.equal(a.hp,Math.ceil(a.max*.48));
 assert.equal(team.mode,'split');
 team.damage(b,3000);b.mesh.position.copy(hero.position).add(V(3,0,0));
 step(1.6,e);assert.ok(b.alive);
 e.mesh.userData={body:{position:V()}};e.posture={remaining:.83};step(.79,e);
 assert.equal(hits.filter(h=>h[3]==='link').length,1);
 assert.ok(team.cooldown>13);
 assert.equal(team.order('link',e),false);
 // Final core can still be destroyed with both suits disabled.
 step(1,e);
 a.inv=b.inv=0;team.damage(a,3000);team.damage(b,3000);
 assert.ok(!a.alive&&!b.alive);
 assert.ok(team.finisher(e));step(.64,e,100);
 assert.equal(hits.filter(h=>h[3]==='link').length,1);
 step(.01,e,100);
 assert.equal(hits.filter(h=>h[3]==='link').length,2);
 assert.equal(hits.at(-1)[1],1200);
 end()
}
{
 setCity(true,true);
 const {team,hero,enemy,hits,step,end}=testRig(0);
 const e=enemy(23,11);
 e.hardpoint='gun';
 hero.position.set(4,0,11);
 for(const [i,a] of team.units.entries())a.mesh.position.set(5,0,10+i*3);
 assert.ok(blocked(center(team.units[0]),center(e)));
 assert.equal(team.order('link',e),false);
 step(.5,e);
 assert.equal(hits.length,0,'wall blocked salvo');
 step(5,e);
 for(const a of team.units)assert.ok(!blocked(center(a),center(a)));
 assert.ok(hits.length,'flank around cover to hardpoint');
 end();setCity(false)
}
console.log('V49 • all four lead pilots, wing weapons, cover, rescue, squad commands, collision, link and core finisher passed')

// Exercise the public command buttons, live projectile loop, AI and the two
// single-player branches without starting a renderer or opening an audio device.
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
async function battle(){
 process.chdir(fileURLToPath(new URL('../public/',import.meta.url)));
 let ms=1000,seed=20373;
 Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 globalThis.performance={now:()=>ms};globalThis.devicePixelRatio=1;
 const harness=fs.readFileSync(new URL('./battle.mjs',import.meta.url),'utf8');
 const dom=harness.match(/let noop=[\s\S]*?(?=const prog=)/)?.[0];
 await import('data:text/javascript,'+encodeURIComponent(dom));
 const ui=fs.readFileSync('ui.js','utf8');
 const pilots=ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted'));
 const game=fs.readFileSync('game.js','utf8').replaceAll("from './","from '"+pathToFileURL(process.cwd()).href+"/");
 const temp=fs.mkdtempSync(join(tmpdir(),'rift-wing-')),script=join(temp,'sim.mjs');
 let sim;
 try{
   fs.writeFileSync(script,[game,pilots,`
     cpu={};draw=()=>{};
     audio.start=audio.mode=audio.sfx=audio.contact=audio.thrust=audio.stop=()=>{};
     export {pilots,frame,mode,s,clock,hostiles,engage,squad,hero,center,danger,stepProjectiles,lock,fort,playerCenter,hurt,keys};
   `].join('\n'));
   sim=await import(pathToFileURL(script));await sim.ready;
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
 const el=id=>document.getElementById(id);
 const tick=(hz=60)=>{ms+=1000/hz;sim.frame(ms)};
 const choose=cmd=>{
   el('squadOpen').onclick();assert.ok(!el('orders').hidden);
   el('order-'+cmd).onclick();assert.ok(el('orders').hidden)
 };
 for(const [id,map,hz] of [[0,8,30],[1,9,60]]){
   sim.start({...sim.pilots[id],crit:100},id,1,map);
   sim.engage();
   const wing=sim.squad;
   assert.equal(wing.units.length,2);
   assert.ok(!el('squadOpen').hidden);
   assert.ok(!el('wingInfo').hidden);
   const ally=wing.units[0];
   choose('cover');assert.equal(wing.mode,'cover');
   choose('split');assert.equal(wing.mode,'split');
   const hp=sim.s.hp;
   const shot=(pos,n)=>{
     sim.danger.push({age:0,p:pos.clone().add(V(0,0,-1)),v:V(0,0,40),big:false,n,source:sim.hostiles[0]});
     sim.stepProjectiles(.04)
   };
   shot(sim.center(ally),110);
   assert.equal(sim.s.hp,hp);assert.equal(ally.hp,ally.max-110);
   sim.s.inv=0;
   shot(sim.playerCenter(),53);
   assert.ok(sim.s.hp<hp);assert.equal(ally.hp,ally.max-110);
   const enemy=sim.hostiles[0];
   sim.lock(enemy);
   choose('focus');assert.equal(wing.mode,'focus');
   for(const e of sim.hostiles)e.cd=12;
   for(let n=0;n<2*hz;n++)tick(hz);
   assert.ok(sim.hostiles.some(e=>e.hp<e.max)||sim.s.kills>0,'actual squad hits');
   assert.equal(sim.s.critCount,0,'allied rounds must not use pilot critical rate');
   const survivor=sim.hostiles.find(e=>e.alive);
   sim.hurt(survivor,18,false,'round',sim.center(survivor),V(0,0,-1));
   assert.equal(sim.s.critCount,1,'pilot rounds still use pilot critical rate');
   wing.damage(ally,5000);
   choose('rescue');assert.equal(wing.mode,'rescue');
   for(let n=0;n<7*hz&&!ally.alive;n++)tick(hz);
   assert.ok(ally.alive,'live rescue in '+map);
   assert.equal(sim.mode,'fight');
   sim.start(sim.pilots[id],id,1,3);
   assert.equal(wing.roots().length,0);
   assert.ok(!sim.squad&&el('squadOpen').hidden);
 }
 console.log('V49 • metro and raid game loop, AI fire, pilot crit isolation, interception, order buttons and recovery passed');
}
await battle()
