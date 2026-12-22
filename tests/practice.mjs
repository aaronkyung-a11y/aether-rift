// Drive both practice modes with the real simulation and a controllable audio bank.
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
const temp=fs.mkdtempSync(join(tmpdir(),'rift-practice-')),script=join(temp,'sim.mjs');
let sim;
try{
 fs.writeFileSync(script,[game,pilots,`
   cpu={};draw=()=>{};
   audio.start=audio.mode=audio.sfx=audio.contact=audio.thrust=audio.stop=()=>{};
   export const sounds=[];
   audio.sfx=(...args)=>sounds.push(args);audio.contact=(...args)=>sounds.push(args);
   audio.whenReady=cb=>cb();audio.canPlay=()=>true;
   export {pilots,frame,mode,s,hostiles,camera,casings,hero,unfocused,practice,audio};
 `].join('\n'));
 sim=await import(pathToFileURL(script));await sim.ready;
}finally{fs.rmSync(temp,{recursive:true,force:true})}

const el=id=>document.getElementById(id);
function tick(hz){ms+=1000/hz;sim.frame(ms)}
const click=id=>el(id).onclick();
const count=name=>sim.sounds.filter(c=>c[0]===name).length;
const run=(hz,seconds)=>{for(let i=0;i<seconds*hz;i++)tick(hz)};
for(const hz of [30,60,90,144]){
 sim.startRange(sim.pilots[2]);
 sim.sounds.length=0;
 assert.equal(sim.mode,'range');assert.equal(sim.s.log,null);
 assert.equal(sim.hostiles.length,0);assert.ok(sim.hero.visible);
 click('rangeBurst');run(hz,.4);
 assert.equal(count('twin'),3);assert.equal(el('roundsFired').textContent,'003');
 assert.equal(sim.casings.roots().length,3);
 click('rangeAuto');run(hz,1.2);
 assert.equal(count('twin'),18);assert.equal(el('roundsFired').textContent,'018');
 run(hz,1);
 assert.equal(count('casing'),18);
 assert.ok(!sim.practice.firing);
 click('rangeZoom');assert.ok(sim.camera.fov<35);
 const finger={pointerId:17,button:0,preventDefault(){}};
 el('rangeFire').ev.pointerdown(finger);run(hz,.6);
 assert.ok(count('twin')>23);
 el('rangeFire').ev.pointerup(finger);
 const last=count('twin');run(hz,.4);assert.equal(count('twin'),last);
 el('rangeFire').ev.pointerdown(finger);run(hz,2.48);assert.ok(sim.s.hot>0);
 sim.unfocused();assert.ok(!sim.practice.firing);
 run(hz,2.5);assert.equal(sim.s.hot,0);
 click('rangeAuto');run(hz,.22);assert.ok(sim.practice.firing);
 click('tabEars');assert.equal(sim.casings.roots().length,0);assert.ok(!sim.practice.running);
 const entries=sim.sounds.length;run(hz,2);assert.equal(entries,sim.sounds.length);
 click('practiceExit');assert.equal(sim.mode,'menu');assert.ok(el('practiceView').hidden)
}
sim.startRange(sim.pilots[2],true);
assert.ok(!sim.practice.running);assert.ok(el('practiceGuns').hidden);
for(let i=0;i<4;i++){
 click('earFx'+i);click(i%2?'earFar':'earNear');click('earFloor'+(i%3));
 const random=Math.random;Math.random=()=>i/4+.01;
 click('hearCue');Math.random=random;
 const report=sim.sounds.at(-1),cue=report.at(-1);
 assert.equal(report[0],['enemy','jet','damage','land'][i]);
 assert.equal(cue.distance,i%2?32:6);assert.equal(cue.zone,i%3);
 assert.equal(Math.sign(cue.pan),[0,1,0,-1][i]);assert.equal(cue.rear,i===2?1:0);
 click('hearCue');assert.deepEqual(sim.sounds.at(-1),report);
 click('earDir'+i);click('earDir'+i);
 assert.equal(el('hearScore').textContent,(i+1)+' / '+(i+1));
}
click('hearReset');assert.equal(el('hearScore').textContent,'0 / 0');
sim.audio.canPlay=()=>false;click('hearCue');assert.ok(el('earDir2').disabled);
sim.audio.canPlay=()=>true;
let pending;sim.audio.whenReady=cb=>pending=cb;
click('hearCue');const before=sim.sounds.length;
click('tabGuns');pending();assert.equal(before,sim.sounds.length);
assert.equal(el('roundsFired').textContent,'000');
click('practiceExit');assert.equal(sim.mode,'menu');
console.log('Range at 30/60/90/144 Hz, 3 + 15 rounds, brass, hold/release, heat, interruption, 4 spatial cues, scoring, replay and stale callbacks passed');
