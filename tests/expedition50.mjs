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
// Muting the browser output leaves all actual updates and weapon events intact.
const destroy=e=>sim.hurt(e,45000,true,'charged',sim.center(e),sim.center(e).sub(sim.playerCenter()).normalize());
for(const i of [2,0]){
 sim.start({...sim.pilots[i],crit:0},i,1,9,null,1,false);
 sim.engage();
 assert.equal(sim.fort.stage,1);assert.equal(sim.squad.units.length,2);
 const root=sim.fort.root;
 const gunner=sim.hostiles[0];
 sim.lock(gunner);sim.hud();sim.combatMenus();
 assert.equal(el('partOpen').hidden,false);
 el('partOpen').onclick();assert.equal(el('parts').hidden,false);
 el('part5').onclick();assert.equal(sim.selection(gunner).part,'core');
 el('squadOpen').onclick();el('order-cover').onclick();assert.equal(sim.squad.mode,'cover');
 for(const e of [...sim.hostiles])destroy(e);
 until(()=>sim.fort.stage===2);
 for(const stage of [2,3]){
   assert.equal(sim.stage,stage);assert.equal(sim.hostiles.length,stage===2?3:2);
   for(const e of [...sim.hostiles]){
     assert.ok(e.hardpoint);sim.lock(e);sim.hud();sim.combatMenus();
     assert.equal(el('partOpen').hidden,true);
     if(i===2){
       sim.s.gcd=0;const health=e.hp;sim.fire();
       assert.ok(e.hp<health,'unobstructed shot on '+e.label)
     }
     destroy(e);
     assert.ok(!e.alive);
   }
   until(()=>sim.fort.stage>stage)
 }
 assert.ok(sim.boss.coreBoss);assert.ok(sim.boss.alive);
 assert.ok(sim.ruins.count>0,'topple collapses one or more buildings');
 const core=sim.boss;
 destroy(core);
 assert.equal(core.hp,1);assert.ok(core.execution);
 until(()=>sim.mode==='ending');
 assert.equal(sim.s.won,true);assert.equal(core.alive,false);
 until(()=>sim.mode==='result');
 assert.equal(el('resultTitle').textContent,'레비아탄 격파');
 el('home').onclick();assert.equal(sim.squad,null);assert.equal(sim.fort,null);assert.equal(root.parent,null);
}
sim.start(sim.pilots[3],3,1,8);sim.engage();
assert.equal(sim.district.blocks.length,51);assert.ok(sim.squad);
for(const round of [1,2,3]){
 assert.equal(sim.stage,round);
 for(const e of [...sim.hostiles])if(e.alive)destroy(e);
 until(()=>round===3?sim.mode==='ending':sim.stage>round)
}
el('home').onclick();
sim.start(sim.pilots[3],3,1,3);sim.engage();
assert.equal(sim.district.blocks.length,20);assert.equal(sim.squad,null);assert.equal(sim.fort,null);
assert.equal(sim.ruins.count,0);
console.log('V50 actual wave loop · both pilots, five hardpoints, topple, core, link, score, cleanup, city transitions passed');
