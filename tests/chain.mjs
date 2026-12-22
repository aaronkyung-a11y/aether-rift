// Exercise game.js through real inputs and the frame loop, including hit stop,
// enemy posture and the transition between drills. Only drawing and audio are muted.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {TRAINING,FINISH_DAMAGE,drills} from '../public/chain.js';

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
const temp=fs.mkdtempSync(join(tmpdir(),'rift-combo-')),script=join(temp,'sim.mjs');
let sim;
try{
 fs.writeFileSync(script,[game,pilots,`
   cpu={};draw=()=>{};
   audio.start=audio.mode=audio.sfx=audio.contact=audio.thrust=audio.stop=()=>{};
   export {pilots,frame,mode,s,stage,trip,hostiles,engage,pause,resume,hud,keys,tap,lock,hero,target,duel,take};
 `].join('\n'));
 sim=await import(pathToFileURL(script));await sim.ready;
}finally{fs.rmSync(temp,{recursive:true,force:true})}

const el=id=>document.getElementById(id);
const launch=(id=0,map=TRAINING,link=null)=>{
 sim.start({...sim.pilots[id],crit:0},id,1,map,link);
 if(map===TRAINING&&!id)assert.equal(sim.mode,'fight');
 if(sim.mode==='sync')sim.engage();
 return sim.hostiles[0]
};
const tick=(hz=90)=>{ms+=1000/hz;sim.frame(ms)};
function until(test,why,seconds=2,hz=90){
 for(let i=0;i<hz*seconds&&!test();i++)tick(hz);
 assert.ok(test(),why+' '+JSON.stringify({stage:sim.stage,mode:sim.mode,links:sim.s.links,kills:sim.s.kills,finishes:sim.s.finishes}))
}
function run(seconds){for(let i=0;i<Math.round(90*seconds);i++)tick()}

// A held attack alone completes ground, aerial and roof drills, without
// camera steering or repositioning either fighter from the test.
for(const hz of [30,90,144]){
 launch();
 assert.equal(sim.trip,TRAINING);
 sim.s.od=100;
 for(const key of ['KeyQ','KeyE','KeyR'])sim.tap(key);
 assert.ok(!sim.s.slash&&!sim.s.ult&&!sim.s.parry);
 sim.keys.add('KeyJ');
 for(const [i,drill] of drills.entries()){
   until(()=>sim.stage===i+1,'start '+drill.name,2,hz);
   const dummy=sim.hostiles[0];
   assert.ok(dummy.drill&&sim.target===dummy);
   assert.equal(sim.s.links,0);
   until(()=>sim.s.links===1,'first cut',1,hz);
   assert.equal(dummy.max-dummy.hp,155);
   until(()=>sim.s.links===2,'second cut',1,hz);
   assert.equal(dummy.max-dummy.hp,310);
   sim.hud();
   assert.equal(el('chainPips').hidden,false);
   until(()=>sim.s.cut?.finisher,'linked third',1,hz);
   assert.equal(sim.s.cut.base,FINISH_DAMAGE);
   until(()=>!dummy.alive,'drill kill',1,hz);
   assert.equal(sim.s.finishes,i+1);
   assert.equal(sim.s.kills,i+1);
   assert.equal(sim.hostiles.length,0);
   assert.equal(sim.s.links,0);
   until(()=>sim.s.gcd<=.22,'follow-through after lethal contact',1,hz);
   const u=sim.hero.userData;
   assert.ok(u.bladeR.visible&&u.bladeFx.visible,'keep both sword strokes through the kill');
 }
 until(()=>sim.mode==='result','training results',9,hz);
 assert.equal(sim.s.won,true);
 assert.equal(sim.s.hp,sim.pilots[0].hp);
 assert.match(el('resultDesc').textContent,/3 \/ 3/);
 assert.match(el('resultDesc').textContent,/낙성참 3회/);
}
el('restart').onclick();
assert.equal(sim.stage,1);
assert.equal(sim.s.finishes,0);
assert.equal(sim.mode,'fight');

// An early tap before contact cannot build a link. Several recovery taps
// fill one slot. Pausing cancels pending input and freezes the link timer.
sim.tap('KeyJ');sim.tap('KeyJ');
assert.equal(sim.s.buffer,0);
until(()=>sim.s.links===1&&sim.s.gcd<.16,'first recovery');
sim.tap('Pointer');
assert.ok(sim.s.buffer>0);
sim.pause();
const remaining=sim.s.chainTime;
run(2);
assert.equal(sim.mode,'paused');
assert.equal(sim.s.chainTime,remaining);
assert.equal(sim.s.buffer,0);
sim.resume();
run(.25);
assert.equal(sim.s.links,1);
assert.equal(sim.s.gcd,0);
sim.tap('KeyJ');
until(()=>sim.s.links===2&&sim.s.gcd<.16,'second recovery');
sim.tap('Pointer');sim.tap('Pointer');sim.tap('KeyJ');
assert.ok(sim.s.buffer>0);
assert.equal(sim.s.chain,2);
until(()=>sim.s.finishes===1,'finish from a single buffered input');
assert.equal(sim.s.buffer,0);
until(()=>sim.stage===2,'no repeats after buffered attack');
run(.6);
assert.equal(sim.hostiles[0].hp,sim.hostiles[0].max);
assert.ok(!sim.s.cut);

// Move the target away after a swing has committed. A miss must cost
// the chain and the following strike must start again at normal damage.
const dummy=launch();
sim.tap('KeyJ');
until(()=>sim.s.links===1&&!sim.s.gcd,'open second strike');
sim.tap('KeyJ');
assert.equal(sim.s.cut.ordinal,2);
const pos=dummy.mesh.position.clone();
dummy.mesh.position.z-=10;
run(.37);
assert.equal(sim.s.links,0);
assert.equal(sim.s.buffer,0);
assert.equal(dummy.max-dummy.hp,155);
dummy.mesh.position.copy(pos);
sim.tap('KeyJ');
assert.equal(sim.s.cut.ordinal,1);
until(()=>sim.s.links===1,'restart after miss');
run(1.1);
assert.equal(sim.s.links,0);
assert.equal(sim.s.finishes,0);

// In campaign the finisher has a higher base and returns energy once.
// Use a stationary enemy to isolate the damage and energy calculations.
const unit=launch(0,-1);
for(const e of sim.hostiles)e.stun=15;
unit.hp=unit.max=2000;
unit.mesh.position.set(0,0,8.8);
unit.posture.capacity=1e5;
sim.lock(unit);
sim.s.en=52;sim.s.friction=6;
sim.keys.add('KeyJ');
until(()=>sim.s.finishes===1,'campaign finisher');
sim.keys.clear();
assert.equal(unit.max-unit.hp,155*2+FINISH_DAMAGE);
assert.equal(sim.s.en,64);
run(.6);
assert.equal(sim.s.finishes,1);
assert.equal(sim.s.en,64);
sim.tap('KeyJ');
until(()=>sim.s.links===1,'next chain');
sim.take(50000);
until(()=>sim.mode==='result','campaign death',9);
assert.equal(sim.s.won,false);
el('restart').onclick();sim.engage();
assert.equal(sim.s.links,0);
assert.equal(sim.s.finishes,0);
assert.equal(sim.s.buffer,0);

// The drill shortcut cannot put another pilot into training. Firing
// those weapons must not charge or show Lyra's chain meter.
for(const id of [1,2,3]){
 const enemy=launch(id,TRAINING);
 assert.equal(sim.trip,-1);
 for(const e of sim.hostiles)e.stun=10;
 sim.lock(enemy);
 sim.keys.add('KeyJ');run(.52);sim.keys.clear();run(.24);
 sim.hud();
 assert.equal(el('chainPips').hidden,true);
 assert.equal(sim.s.finishes,0);
 assert.equal(sim.s.links,0);
 assert.equal(sim.s.buffer,0);
 assert.ok(!sim.s.cut);
 assert.ok(enemy.hp<enemy.max,'primary fire '+id)
}

const damage=[];
const rival=launch(0,0,{slot:0,rival:sim.pilots[1],snapshot(){},hit:n=>damage.push(n)});
rival.mesh.position.set(0,0,8.8);
sim.lock(rival);
sim.tap('KeyJ');
until(()=>damage.length===1&&sim.s.gcd<.15,'duel first strike');
sim.tap('KeyJ');
assert.equal(sim.s.buffer,0);
sim.keys.add('KeyJ');
until(()=>damage.length===3,'duel third strike');
assert.deepEqual(damage,[155,155,309]);
assert.equal(sim.duel.out.b,3);
assert.equal(sim.s.bladeTarget,null);
assert.equal(sim.s.finishes,0);
assert.equal(sim.s.links,0);
sim.hud();assert.equal(el('chainPips').hidden,true);
console.log('Three Lyra drills at 30/90/144 Hz, buffered taps, pause, misses, campaign, death, other pilots and duel passed');
