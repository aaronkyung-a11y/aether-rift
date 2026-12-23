// Exercise game.js through real inputs and the frame loop, including hit stop,
// enemy posture and the transition between drills. Only drawing and audio are muted.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';


process.chdir(fileURLToPath(new URL('../public/',import.meta.url)));
let ms=1000,seed=37941;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
globalThis.performance={now:()=>ms};
globalThis.devicePixelRatio=1;
const harness=fs.readFileSync(new URL('./battle.mjs',import.meta.url),'utf8');
const dom=harness.match(/let noop=[\s\S]*?(?=const prog=)/)?.[0];
await import('data:text/javascript,'+encodeURIComponent(dom));
const ui=fs.readFileSync('ui.js','utf8');
const pilots=ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted'));
const game=fs.readFileSync('game.js','utf8').replaceAll("from './","from '"+pathToFileURL(process.cwd()).href+"/");
const temp=fs.mkdtempSync(join(tmpdir(),'rift-impact-')),script=join(temp,'sim.mjs');
let sim;
try{
 fs.writeFileSync(script,[game,pilots,`
   cpu={};draw=()=>{};
   audio.start=audio.mode=audio.sfx=audio.contact=audio.thrust=audio.stop=()=>{};
   export {pilots,frame,mode,s,clock,hostiles,engage,showcase,camera,wrecks,shards,hero,unfocused,missiles,stepProjectiles,take,center,playerCenter,ruins,district,zone,partDebris,groundAt,blocked,enemy,hurt,finish,endCamera,spawn,stepEnemies,boss};
 `].join('\n'));
 sim=await import(pathToFileURL(script));await sim.ready;
}finally{fs.rmSync(temp,{recursive:true,force:true})}

const el=id=>document.getElementById(id);
function tick(hz){ms+=1000/hz;sim.frame(ms)}
function until(pred,hz=60){
 for(let j=0;j<hz*11&&!pred();j++)tick(hz);
 assert.ok(pred(),sim.mode+' '+sim.clock+' '+el('impactPhase').textContent)
}
const phase=()=>el('impactPhase').textContent;
const stats=[];
sim.startImpact(sim.pilots[0],0,true);
assert.equal(sim.zone,3);
for(const [i,key] of ['Left','Front','Right','Back'].entries()){
 const hz=[30,60,90,144][i];
 if(i)el('hit'+key).onclick();
 const e=sim.hostiles[0],total=sim.ruins.radar.length;
 const b=sim.ruins.radar[[1,3,0,0][i]],start=e.mesh.position.clone().setY(2);
 const end=start.clone().set(b.x,2,b.z);
 assert.equal(total,20);
 assert.equal(sim.groundAt(b.x,b.z),b.h);
 assert.ok(sim.blocked(start,end));
 until(()=>sim.clock>1.31,hz);
 assert.equal(e.hp,430);assert.equal(e.parts?.count,1);assert.match(phase(),/파손/);
 until(()=>sim.clock>3.62,hz);
 const ram=sim.s.lastWreck?.ram;
 assert.equal(phase(),'연쇄 폭발');
 assert.equal(sim.ruins.count,1);
 assert.equal(sim.ruins.radar.length,total-1);
 assert.equal(sim.s.kills,1);
 assert.equal(sim.groundAt(b.x,b.z),0);
 assert.ok(!sim.blocked(start,end));
 assert.ok(ram.at>0&&ram.at<.55);
 assert.ok(!sim.s.finale);
 until(()=>!sim.showcase.running,hz);
 assert.equal(phase(),'진입로 확보');
 assert.ok(sim.camera.position.toArray().every(Number.isFinite));
 stats.push([key,sim.s.partBreaks,sim.ruins.count])
}
el('impactExit').onclick();
assert.equal(sim.ruins.count,0);
assert.equal(sim.partDebris.roots().length,0);
console.log('V45 city destruction, sightlines, replay, recovery',stats);
// A live, nonlethal impact opens the same route in an ordinary sortie.
sim.start({...sim.pilots[0],crit:0},0,1,3);
sim.engage();
const unit=sim.hostiles[0],block=sim.ruins.radar[1];
unit.mesh.position.set(block.x-block.w*.5-unit.radius-.03,0,block.z);
unit.recoil.set(13,0,0);unit.breakTime=.3;
sim.stepEnemies(1/60);
assert.equal(sim.ruins.count,1);
assert.ok(unit.alive);
sim.spawn(3);
assert.ok(sim.boss?.big);
const point=sim.center(sim.boss);
sim.hurt(sim.boss,1e5,true,'charged',point,point.clone().set(0,0,-1));
sim.finish(true);
assert.ok(sim.s.finale);
for(let i=0;i<180;i++){
 tick(60);
 assert.ok(sim.camera.position.toArray().every(Number.isFinite));
 assert.ok(sim.camera.quaternion.toArray().every(Number.isFinite))
}
assert.ok(!sim.s.finale);
assert.equal(sim.mode,'ending');
console.log('Live knockback, boss ignition, tracking and pullback passed');
