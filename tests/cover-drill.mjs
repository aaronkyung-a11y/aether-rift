// Run the live camera, training stages and both alternating muzzle traces.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {COVER,stations,barrelMask,shotPath} from '../public/cover-drill.js';
import {Vector3} from '../public/three.module.js';
import {setCity} from '../public/cover.js';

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
const temp=fs.mkdtempSync(join(tmpdir(),'rift-cover-')),script=join(temp,'sim.mjs');
let sim;
try{
 fs.writeFileSync(script,[game,pilots,`
   cpu={};draw=()=>{};
   audio.start=audio.mode=audio.sfx=audio.contact=audio.thrust=audio.stop=()=>{};
   export {pilots,frame,mode,s,stage,trip,hostiles,pause,resume,hud,keys,tap,hero,target,gunClearance,playerCenter,center,waitWave};
 `].join('\n'));
 sim=await import(pathToFileURL(script));await sim.ready;
}finally{fs.rmSync(temp,{recursive:true,force:true})}

const el=id=>document.getElementById(id);
const v=(...a)=>new Vector3(...a);
const goal=v(-8,4.25,11),core=v(-8,4,32);
setCity(true);
assert.equal(shotPath(core,v(-8,4,26),goal).clear,false,'barrel cannot reach through an entire wall');
assert.equal(shotPath(v(-8,7,32),v(-8,7,26),goal).clear,true);
const flank=v(-5,4,31);
assert.equal(barrelMask(flank,v(-6,4,29),v(-4,4,29),v(-4,4,12)),1);
assert.equal(barrelMask(flank,v(-4,4,29),v(-6,4,29),v(-4,4,12)),2);
setCity(false);
assert.equal(shotPath(core,v(-8,4,26),goal).clear,true);
assert.equal(barrelMask(core,flank,flank,goal),0);
function tick(hz,count=1){
 for(let n=0;n<count;n++){ms+=1000/hz;sim.frame(ms)}
}
function wait(hz,cond,seconds=2){
 for(let n=0;n<hz*seconds&&!cond();n++)tick(hz);
 assert.ok(cond(),JSON.stringify({mode:sim.mode,stage:sim.stage,pos:sim.hero.position,hits:sim.s.lesson.hits,remaining:sim.s.lesson.remaining}))
}
const held=(hz,key,seconds)=>{
 sim.keys.add(key);tick(hz,Math.round(hz*seconds));sim.keys.delete(key)
};
for(const hz of [30,60,144]){
 sim.startCover(sim.pilots[2]);
 assert.equal(sim.mode,'fight');assert.equal(sim.trip,COVER);assert.equal(sim.s.log,null);
 for(const [i,station] of stations.entries()){
   assert.equal(sim.stage,i+1);
   sim.hud();assert.match(el('coverState').textContent,/엄폐 중/);
   held(hz,'KeyJ',.22);assert.equal(sim.s.lesson.hits,0);
   sim.tap('KeyQ');sim.tap('KeyE');assert.equal(sim.s.blade+sim.s.missile,0);
   const side=station.side;
   if(side)held(hz,side>0?'KeyD':'KeyA',.28);
   else held(hz,'Space',.23);
   sim.keys.add('KeyJ');
   wait(hz,()=>sim.s.lesson.hits===3);
   sim.keys.clear();
   if(!i){
     const remaining=sim.s.lesson.remaining;sim.pause();tick(hz,hz);
     assert.equal(sim.s.lesson.remaining,remaining);
     sim.resume();
     wait(hz,()=>sim.s.exposures===1,3);
     assert.equal(sim.s.lesson.hits,0);
     sim.keys.add('KeyJ');wait(hz,()=>sim.s.lesson.hits===3);sim.keys.clear()
   }
   if(side)held(hz,side>0?'KeyA':'KeyD',.28);
   wait(hz,()=>sim.s.lesson.done,3.1);
   wait(hz,()=>sim.stage===i+2||sim.mode==='ending');
   assert.equal(sim.s.exposures,1)
 }
 wait(hz,()=>sim.mode==='result');
 assert.match(el('resultDesc').textContent,/반격 차단 3회.*피격 1회/);
 assert.equal(sim.s.score,300);
}
el('restart').onclick();assert.equal(sim.stage,1);assert.equal(sim.s.exposures,0);
el('home').onclick();assert.equal(sim.mode,'menu');
sim.start(sim.pilots[2],2,1,0);
assert.equal(el('coverHud').hidden,true);
assert.ok(!sim.s.lesson);
console.log('District 9 cover and barrel tests: corners, pop-up, exposure, counter, pause, retry and exit at 30/60/144 Hz');
