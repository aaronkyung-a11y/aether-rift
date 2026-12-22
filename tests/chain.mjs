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
   export {pilots,frame,mode,s,stage,trip,hostiles,engage,pause,resume,hud,keys,tap,lock,hero,target,duel,take,toggleLock,selectContact,lockBtn};
 `].join('\n'));
 sim=await import(pathToFileURL(script));await sim.ready;
}finally{fs.rmSync(temp,{recursive:true,force:true})}

const el=id=>document.getElementById(id);
const launch=(id=0,map=TRAINING,link=null,from=1)=>{
 sim.start({...sim.pilots[id],crit:0},id,1,map,link,from);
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

// A second pointer must not cancel the held primary. Exercise the real
// touch handlers and the single-drill shortcut, including its restart.
launch(0,TRAINING,null,4);
const pointer=(type,pointerId)=>({type,pointerId,clientX:40,clientY:40,pointerType:'touch',button:0,preventDefault(){}});
el('shootBtn').ev.pointerdown(pointer('pointerdown',31));
until(()=>sim.s.links===2,'held touch');
const [left,right]=sim.hostiles;
sim.lockBtn.ev.pointerdown(pointer('pointerdown',32));
sim.lockBtn.ev.pointerup(pointer('pointerup',32));
assert.ok(sim.keys.has('KeyJ')&&sim.target===right);
el('shootBtn').ev.pointerup(pointer('pointerup',31));
assert.ok(!sim.keys.has('KeyJ'));
until(()=>sim.s.finishes===1,'immediate switch from recovery');
assert.equal(left.hp,left.max-310);
assert.equal(right.hp,0);
until(()=>sim.mode==='result','one drill result',9,30);
assert.match(el('resultDesc').textContent,/표적 전환 성공.*\n낙성참 1회/);
el('restart').onclick();
assert.equal(sim.stage,4);
assert.equal(sim.s.links,0);

// Switch the instant the second swing connects, while its blade is
// still sweeping. A light impact before or after a tap must neither
// swallow the buffered third swing nor enqueue an extra one.
for(const hz of [30,60,144]){
 const a=launch(0,-1),b=sim.hostiles[1];
 for(const e of sim.hostiles){e.stun=10;e.hp=e.max=3000;e.posture.capacity=1e5}
 a.mesh.position.set(...drills[3].goal);b.mesh.position.set(...drills[3].other);
 sim.s.en=50;sim.s.friction=8;sim.lock(a);sim.keys.add('KeyJ');
 until(()=>sim.s.links===2,'campaign second',1,hz);
 sim.keys.clear();
 assert.equal(sim.s.secondTarget,a);
 sim.tap('KeyZ');
 assert.equal(sim.target,b);
 tick(hz);
 if(sim.s.cut.age<sim.s.cut.close)assert.equal(sim.s.bladeTarget,a);
 until(()=>sim.s.gcd<=.16,'campaign recovery',1,hz);
 const hp=sim.s.hp;
 if(hz===30)sim.take(35,null,a);
 sim.tap('Pointer');sim.tap('KeyJ');
 if(hz!==30)sim.take(35,null,a);
 assert.equal(sim.s.hp,hp-35);
 assert.ok(sim.s.buffer>0);
 until(()=>sim.s.finishes===1,'switched finisher after hit',1,hz);
 until(()=>!sim.s.gcd,'finish recovery',1,hz);
 assert.equal(a.max-a.hp,310);
 assert.equal(b.max-b.hp,FINISH_DAMAGE);
 assert.equal(sim.s.en,62);
 assert.equal(sim.s.buffer,0);
 assert.equal(sim.s.finishes,1);
 assert.equal(sim.s.links,0);
 assert.equal(sim.s.secondTarget,null)
}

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
   assert.equal(dummy.max-dummy.hp,310,drill.name+' '+hz+' '+sim.s.secondTarget.label);
   sim.hud();
   assert.equal(el('chainPips').hidden,false);
   const second=sim.hostiles[1];
   if(drill.other){
     assert.equal(el('lockText').textContent,'전환');
     assert.match(el('objective').textContent,/전환/);
     until(()=>!sim.s.cut,'second recovery',1,hz);
     for(let j=0;j<2*hz;j++)tick(hz);
     assert.equal(sim.s.links,2,'only this drill holds the window open');
     assert.equal(sim.s.finishes,i);
     assert.equal(second.hp,second.max,'spare target untouched');
     sim.keys.clear(); // only one thumb required
     if(hz===30)sim.toggleLock();
     else if(hz===90)sim.tap('KeyX');
     else sim.selectContact(second);
     assert.equal(sim.target,second);
   }
   until(()=>sim.s.cut?.finisher,'linked third',1,hz);
   assert.equal(sim.s.cut.base,FINISH_DAMAGE);
   until(()=>!dummy.alive,'drill kill',1,hz);
   if(second){assert.equal(second.hp,0);assert.equal(dummy.hp,2690)}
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
 assert.match(el('resultDesc').textContent,/4 \/ 4/);
 assert.match(el('resultDesc').textContent,/낙성참 4회/);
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
sim.keys.clear();
until(()=>sim.s.gcd<=.16,'queued attack before lethal input');
sim.tap('KeyJ');
assert.ok(sim.s.buffer>0);
sim.take(50000);
assert.equal(sim.s.buffer,0);
assert.equal(sim.s.cut,null);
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
console.log('Four Lyra drills at 30/90/144 Hz, buffered taps, pause, misses, campaign, death, other pilots and duel passed');
