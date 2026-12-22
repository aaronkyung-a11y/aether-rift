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
   export {pilots,frame,mode,s,clock,hostiles,engage,showcase,camera,wrecks,shards,hero,unfocused,missiles,stepProjectiles,take,center,playerCenter};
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
sim.startImpact(sim.pilots[0],0);
assert.equal(sim.mode,'impact');
assert.equal(sim.s.log,null);
assert.ok(!el('impactView').hidden&&el('hud').hidden);
assert.ok(!sim.hero.visible&&sim.hostiles.length===1);
const state=[];
for(const [i,key] of ['Left','Front','Right','Back'].entries()){
 const hz=[30,60,90,144][i];
 if(i)el('hit'+key).onclick();
 const e=sim.hostiles[0];
 assert.equal(phase(),'조준');
 assert.equal(sim.wrecks.roots().length,0);
 until(()=>phase()==='자세 붕괴',hz);
 assert.equal(sim.s.breaks,1);
 assert.equal(e.hp,430);
 assert.ok(sim.shards.roots().length);
 until(()=>sim.clock>.96,hz);
 const offset=e.mesh.worldToLocal(e.mesh.userData.torso.getWorldPosition(e.mesh.position.clone()));
 const dir=[offset.x,offset.z][i%2];
 assert.ok(dir*[1,-1,-1,1][i]>.15,'bad weight transfer '+key+' '+dir);
 const t=sim.clock;
 if(!i)sim.unfocused();else el('impactPause').onclick();
 tick(30);tick(30);
 assert.equal(sim.clock,t);
 assert.equal(el('impactPause').textContent,'계속 보기');
 el('impactPause').onclick();
 until(()=>phase()==='장갑 분리',hz);
 assert.equal(sim.s.kills,1);
 assert.equal(sim.wrecks.roots().length,1);
 until(()=>sim.clock>2.15,hz);
 const wreck=sim.wrecks.roots()[0];
 const chest=wreck.getObjectByName('torso');
 const position=chest.getWorldPosition(e.mesh.position.clone());
 state.push([key,dir.toFixed(2),position.x.toFixed(2),position.z.toFixed(2)]);
 assert.ok(Math.abs(position.clone().project(sim.camera).x)<.78);
 until(()=>!sim.showcase.running,hz);
 assert.equal(phase(),'격파 완료');
 assert.ok(el('impactPause').hidden);
 assert.ok(Math.abs(sim.clock-4.36)<1e-5);
 assert.equal(sim.wrecks.roots().length,1);
 assert.equal(sim.s.log,null)
}
assert.ok(Number(state[0][2])>0&&Number(state[2][2])<0);
el('impactSpeed').onclick();
assert.equal(el('impactSpeed').textContent,'0.5×');
assert.equal(sim.s.kills,0);
for(let i=0;i<24;i++)tick(60);
assert.ok(Math.abs(sim.clock-.2)<.01);
el('impactReplay').onclick();tick(60);
assert.ok(sim.clock<.01);
sim.showcase.keydown({code:'ArrowLeft',preventDefault(){}});
assert.equal(sim.hostiles.length,1);
el('impactExit').onclick();
assert.equal(sim.mode,'menu');
assert.ok(el('impactView').hidden&&!el('menu').hidden);
assert.equal(sim.wrecks.roots().length,0);
assert.equal(sim.shards.roots().length,0);

// Turn a rocket across the pilot's firing line. The final velocity, not
// the launcher's current position, must drive both the hit and the wreck.
sim.start({...sim.pilots[3],crit:0},3,1,-1);sim.engage();
assert.ok(sim.hero.visible);
const target=sim.hostiles[0];
target.mesh.position.set(0,0,4);
target.hp=1;
const p=sim.center(target),v=p.clone().set(46,0,0);
const before=p.clone().setX(-1.63);
sim.missiles.push({p:before,v,goal:target,age:.01});
sim.stepProjectiles(.01);
assert.equal(sim.s.kills,1);
sim.wrecks.update(.62);
const body=sim.wrecks.roots()[0].getObjectByName('torso');
assert.ok(body.getWorldPosition(p.clone()).x>1,'rocket pushed sideways');
assert.equal(v.x,46);
const incoming=v.clone().negate(),src=sim.hostiles[1];
sim.take(99999,sim.playerCenter().setX(1),src,{v:incoming});
assert.equal(sim.mode,'ending');
assert.ok(sim.s.lastWreck.impulse.x<-.99);
assert.equal(incoming.x,-46);
console.log('Directional stagger and destruction, pause, replay, speed, clean exit and rocket impacts passed',state)
