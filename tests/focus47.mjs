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
   export {pilots,frame,mode,s,clock,hostiles,engage,showcase,camera,wrecks,shards,hero,unfocused,missiles,stepProjectiles,take,center,playerCenter,ruins,district,zone,partDebris,groundAt,blocked,enemy,hurt,finish,endCamera,spawn,stepEnemies,muzzle,clearShot,here,boss,squad,fort,stage,target,lock,fire,hud,combatMenus,sightPoint,selection,openSight,setPart,showcase as sh,trip,keys,mode as state,hero as bodyMesh};
 `].join('\n'));
 sim=await import(pathToFileURL(script));await sim.ready;
}finally{fs.rmSync(temp,{recursive:true,force:true})}

const el=id=>document.getElementById(id);
function tick(hz){ms+=1000/hz;sim.frame(ms)}
function until(pred,hz=60){
 for(let j=0;j<hz*11&&!pred();j++)tick(hz);
 assert.ok(pred(),sim.mode+' '+sim.clock+' '+el('impactPhase').textContent)
}
import {scar} from '../public/scars.js';
import {Vector3} from '../public/three.module.js';
for(const [part,bit] of [[0,256],[1,2],[2,1],[3,8],[4,64],[5,0]]){
 sim.start({...sim.pilots[2],crit:0},2,1,0);
 sim.engage();
 const e=sim.hostiles[0];e.mesh.updateMatrixWorld(true);
 sim.lock(e);el('partOpen').onclick();el('part'+part).onclick();
 const aim=sim.selection(e);
 assert.ok(aim&&aim.point.toArray().every(Number.isFinite));
 for(let n=0;n<13&&!e.exposedCore&&!e.parts?.broken;n++){
   sim.s.gcd=0;sim.fire()
 }
 if(part===5){
   assert.ok(e.exposedCore);
   const was=e.hp;sim.s.gcd=0;sim.fire();assert.equal(was-e.hp,41)
 }else{
   assert.equal(e.parts.broken,bit);
   assert.ok(e.lossUntil>0);
   if(part===1)assert.ok(e.disabledGun);
   if(part===2)assert.ok(e.parts.armor>1);
   if(part===3)assert.ok(e.parts.speed<1);
   if(part===4)assert.ok(e.parts.boost>1)
 }
 sim.lock(sim.hostiles[1]);assert.equal(sim.selection(sim.target),null);
}
const m=sim.hero;const p=sim.playerCenter(),v=new Vector3(0,0,-1);
const marks=new Set();
for(let t=0;t<25;t++){
 const node=scar(m,p,v,1,true,t+2);if(node)marks.add(node)
}
assert.equal(marks.size,9);
const scarred=[...marks][0];assert.ok(scarred.parent.name.endsWith('Plates'));
const start=scarred.getWorldPosition(new Vector3());m.position.x+=3;
assert.ok(Math.abs(scarred.getWorldPosition(new Vector3()).x-start.x-3)<.01);
el('home').onclick();sim.start(sim.pilots[2],2,1,0);sim.engage();
let leaked=false;sim.hero.traverse(node=>{if(marks.has(node))leaked=true});assert.equal(leaked,false);
console.log('V46 attached scorch surfaces with bounded reuse and V47 six live hardpoint choices passed');
