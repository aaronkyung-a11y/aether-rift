// Run the actual training state machine and threat HUD with the battle harness.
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
const temp=fs.mkdtempSync(join(tmpdir(),'rift-alarms-')),script=join(temp,'sim.mjs');
let sim;
try{
 fs.writeFileSync(script,[game,pilots,`
   cpu={};draw=()=>{};
   audio.start=audio.mode=audio.sfx=audio.contact=audio.thrust=audio.stop=()=>{};
   export const sounds=[];
   audio.sfx=(...args)=>sounds.push(args);audio.contact=(...args)=>sounds.push(args);
   audio.whenReady=cb=>cb();audio.canPlay=()=>true;
   import {armorLightEnabled} from '${pathToFileURL(process.cwd()).href}/armor-light.js';
   export {pilots,frame,mode,s,hostiles,camera,casings,hero,unfocused,practice,audio,drill,armorLightEnabled,caution,engage,updateCaution,playerCenter,pause,resume,restorePrefs};
   export const trial=()=>{const v=hostiles[0];return {gun:v.mesh.userData.muzzle.getWorldPosition(V()),target:center(v),camera}};

 `].join('\n'));
 sim=await import(pathToFileURL(script));await sim.ready;
}finally{fs.rmSync(temp,{recursive:true,force:true})}

const el=id=>document.getElementById(id);
function tick(hz){ms+=1000/hz;sim.frame(ms)}
const click=id=>el(id).onclick();
const count=name=>sim.sounds.filter(c=>c[0]===name).length;
const run=(hz,seconds)=>{for(let i=0;i<seconds*hz;i++)tick(hz)};
function until(hz,pred){
 for(let i=0;i<5*hz;i++){
   if(pred())return;
   tick(hz)
 }
 assert.fail('Training stalled at '+el('alertTitle').textContent)
}
const preference=[];
sim.audio.alertMix=v=>preference.push(v);
const settings={};
globalThis.localStorage={getItem:key=>settings[key],setItem:(key,val)=>{settings[key]=val}};
const press=code=>sim.practice.keydown({code,preventDefault(){}});
for(const hz of [30,60,90,144]){
 sim.sounds.length=0;sim.startRange(sim.pilots[2],'alert');
 assert.equal(sim.mode,'range');assert.equal(sim.s.log,null);
 assert.ok(sim.drill.active&&sim.practice.running);
 assert.equal(sim.hostiles.length,1);
 assert.ok(el('practiceGuns').hidden&&!el('practiceAlerts').hidden);
 click('alertOld');assert.equal(sim.armorLightEnabled(),false);assert.equal(preference.at(-1),false);
 click('alertNew');assert.equal(sim.armorLightEnabled(),true);assert.equal(preference.at(-1),true);
 tick(hz);
 const view=sim.trial();
 for(const p of [view.target,view.gun,sim.playerCenter()]){
   p.project(view.camera);assert.ok(Math.abs(p.x)<.92&&Math.abs(p.y)<.7&&p.z>0&&p.z<1)
 }
 click('alertStart');click('alertRise');
 let completed=0;
 for(let i=1;i<=5;i++){
   until(hz,()=>sim.drill.warning);
   const cue=sim.drill.warning;
   assert.equal(cue.kind==='beam'?'회피':'상승',el('threatAction').textContent);
   assert.ok(!el('threatPanel').hidden&&!el('alertRise').disabled);
   assert.equal(count('alarm'),i);assert.ok(sim.drill.firing&&count('twin')>0);
   const shots=count('twin');run(hz,.18);assert.ok(count('twin')>shots);
   if(i!==4){
     const success=i!==3;
     const beam=(cue.kind==='beam')===success;
     press(beam?'KeyA':'Space');
     click(beam?'alertRise':'alertDodge');
     assert.ok(el('alertRise').disabled);
     run(hz,.24);
     if(success){
       completed++;
       assert.ok(beam?sim.hero.position.x>4:sim.hero.position.y>2.5)
     }else assert.ok(sim.hero.position.length()<.1)
   }
   until(hz,()=>!sim.drill.warning);
   assert.equal(el('alertScore').textContent,completed+' / 5');
   assert.ok(el('threatPanel').hidden)
 }
 run(hz,1.42);
 assert.equal(el('alertStart').textContent,'다시 도전');
 assert.equal(count('damage'),2);assert.equal(count('alarm'),5);
 assert.ok(!sim.practice.firing&&sim.hero.position.length()<.01);
 click('alertStart');until(hz,()=>sim.drill.warning);
 sim.unfocused();assert.ok(sim.drill.paused&&!sim.practice.running);
 const n=sim.sounds.length;run(hz,2);
 assert.ok(el('threatPanel').hidden);assert.equal(sim.sounds.length,n);
 press('KeyP');tick(hz);assert.ok(sim.drill.warning&&!el('threatPanel').hidden);
 click('alertOld');click('tabGuns');
 assert.ok(sim.armorLightEnabled()&&preference.at(-1));
 assert.ok(!sim.drill.active&&sim.hostiles.length===0);
 assert.ok(el('threatPanel').hidden);
 click('rangeBurst');run(hz,.35);assert.equal(el('roundsFired').textContent,'003');
 click('tabAlerts');click('alertStart');run(hz,.32);click('tabEars');
 assert.equal(sim.hostiles.length,0);assert.equal(sim.casings.roots().length,0);
 click('tabAlerts');press('Escape');assert.equal(sim.mode,'menu')
}
// In a live fight only one alert plays per enemy cycle, including after cover
// and pause. Both preferences survive a temporary V30 comparison.
sim.sounds.length=0;
sim.start(sim.pilots[2],2,1,0);sim.engage();
const e=sim.hostiles[0];
e.tele=e.wait=.94;e.attack=1;e.aim=sim.playerCenter();e.cycle++;
sim.updateCaution();sim.updateCaution();
assert.equal(count('alarm'),1);assert.equal(el('threatAction').textContent,'회피');
assert.equal(el('threatClock').textContent,'1.0초');
sim.pause();assert.ok(el('threatPanel').hidden);
for(const id of ['alertMode','armorMode'])el(id).onchange({target:{value:'classic'}});
sim.resume();sim.updateCaution();assert.equal(count('alarm'),1);
e.tele=0;sim.updateCaution();assert.ok(el('threatPanel').hidden);
e.tele=.85;e.attack=4;e.cycle++;sim.updateCaution();
assert.equal(count('alarm'),1,'shock too far away');
e.mesh.position.copy(sim.hero.position);e.mesh.position.z-=9;sim.updateCaution();
assert.equal(count('alarm'),2);assert.equal(el('threatAction').textContent,'상승');
e.alive=false;sim.updateCaution();assert.ok(el('threatPanel').hidden);
click('home');sim.restorePrefs();
sim.startRange(sim.pilots[2],'alert');assert.ok(sim.armorLightEnabled());
click('practiceExit');assert.ok(!sim.armorLightEnabled()&&!preference.at(-1));
console.log('5 rounds at 30/60/90/144 Hz: fire, alerts, timed dodge/ascend, wrong/late choice, replay, cover, audio and armor preference isolation passed')
