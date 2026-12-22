// Run the actual solo loop, including wave transitions, destruction and results.
// Only rendering, input, sound and the time between hits are simulated.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {makeOperation,zoneNames} from '../public/operations.js';

process.chdir(fileURLToPath(new URL('../public/',import.meta.url)));
// Share the battle harness's DOM and canvas mocks without running its duel suite.
const harness=fs.readFileSync(new URL('./battle.mjs',import.meta.url),'utf8');
const dom=harness.match(/let noop=[\s\S]*?(?=const prog=)/)?.[0];
assert.ok(dom?.includes('globalThis.document'), 'Expected the Node DOM fixture in battle.mjs');
globalThis.devicePixelRatio=1;
await import('data:text/javascript,'+encodeURIComponent(dom));
const ui=fs.readFileSync('ui.js','utf8');
const pilots=ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted'));
const game=fs.readFileSync('game.js','utf8').replaceAll("from './","from '"+pathToFileURL(process.cwd()).href+"/");
const temp=fs.mkdtempSync(join(tmpdir(),'rift-campaign-'));
const script=join(temp,'sim.mjs');
let sim;
try{
 fs.writeFileSync(script,[game,pilots,`
   cpu={};
   audio.start=audio.mode=audio.sfx=audio.thrust=audio.stop=()=>{};
   export {pilots,mode,s,stage,wave,operation,zone,boss,phase,hostiles,engage,pause,hurt,hud,take,hero,keys,vents,shocks,salvo};
   export function commanderRound(round){
     for(const e of hostiles)scene.remove(e.mesh);
     hostiles=[];spawn(round)
   }
   export function tick(){
     const dt=1/30;
     worldTime+=dt;
     fx.update(dt);sig.update(dt);wrecks.update(dt);shards.update(dt);
     if(mode==='fight')fight(dt);
     else if(mode==='ending'){finishTime-=dt;endCamera();if(finishTime<=0)result()}
   }
 `].join('\n'));
 sim=await import(pathToFileURL(script));
 await sim.ready;
}finally{
 fs.rmSync(temp,{recursive:true,force:true});
}

const living=()=>sim.hostiles.filter(e=>e.alive);
const types=units=>units.map(e=>e.type).sort((a,b)=>a-b);
const hit=(e,n)=>sim.hurt(e,n,false,'environment'); // Exclude random crits.
const commandersSeen=new Set();
function launch(map,from=1){
 sim.start(sim.pilots[0],0,1,map,null,from);
 assert.equal(sim.mode,'sync');
 sim.engage();
 assert.equal(sim.mode,'fight');
 assert.equal(sim.stage,from);
 assert.equal(sim.zone,makeOperation(map)[from-1].zone);
 assert.deepEqual(sim.operation,makeOperation(map));
}
function checkBoss(spec){
 const boss=sim.boss;
 assert.equal(living().length,1);
 assert.ok(boss?.big);
 assert.equal(boss.mesh.userData.type,3);
 assert.equal(boss.mesh.userData.bossStyle,spec.style);
 assert.equal(boss.max,spec.bossHP);
 assert.equal(sim.phase,0);
 hit(boss,Math.floor(boss.max*.47));
 sim.tick();
 assert.equal(sim.phase,0,'no reinforcements above 52%');
 assert.equal(living().length,1);
 hit(boss,Math.ceil(boss.max*.02));
 sim.tick();
 assert.equal(sim.phase,1,'phase two below 52%');
 const reinforcements=living().filter(e=>e!==boss);
 assert.deepEqual(types(reinforcements),[...spec.types].sort((a,b)=>a-b));
 sim.tick();
 assert.equal(living().length,3,'reinforcements must spawn exactly once');
 commandersSeen.add(spec.style);
}
function run(map){
 const route=makeOperation(map),total=map===-1?12:3;
 assert.equal(route.length,total);
 launch(map);
 let kills=0;
 for(const [index,spec] of route.entries()){
   const stage=index+1,context='arena '+map+', wave '+stage;
   assert.equal(sim.mode,'fight',context);
   assert.equal(sim.stage,stage,context);
   assert.equal(sim.zone,map===-1?spec.zone:map,context);
   assert.deepEqual(sim.wave,spec,context);
   sim.hud();
   if(spec.boss)checkBoss(spec);
   else{
     assert.ok(!sim.boss,context);
     assert.deepEqual(types(living()),[...spec.types].sort((a,b)=>a-b),context);
   }
   const enemies=living();
   kills+=enemies.length;
   for(const enemy of enemies){
     const {x,y,z}=enemy.mesh.position;
     assert.ok([x,y,z].every(Number.isFinite),context);
     hit(enemy,enemy.max*2);
   }
   assert.equal(living().length,0,context);
   assert.equal(sim.s.kills,kills,context);
   // Never call spawn or advance stage by hand. An early mission end or a
   // stuck transition fails here instead of hanging the test process.
   for(let k=0;k<300&&sim.mode==='fight'&&sim.stage===stage;k++)sim.tick();
   if(stage<total){
     assert.equal(sim.mode,'fight',context);
     assert.equal(sim.stage,stage+1,context);
   }
 }
 assert.equal(sim.mode,'ending');
 for(let k=0;k<450&&sim.mode==='ending';k++)sim.tick();
 assert.equal(sim.mode,'result');
 assert.equal(sim.s.won,true);
 assert.ok(sim.s.score>0);
 console.log(map===-1?'Campaign':zoneNames[map],total,'waves,',kills,'kills');
}

run(-1);
assert.deepEqual([...commandersSeen].sort(),[0,1,2,3]);
assert.equal(zoneNames.length,8);
for(let map=0;map<zoneNames.length;map++)run(map);
for(const from of [1,4,7,10]){
 launch(-1,from);
 // A retry from the middle of a chapter must rewind to that chapter only.
 for(const e of living())hit(e,e.max*2);
 for(let k=0;k<300&&sim.stage===from;k++)sim.tick();
 assert.equal(sim.stage,from+1);
 sim.pause();
 assert.equal(sim.mode,'paused');
 document.getElementById('restart').onclick();
 assert.equal(sim.mode,'sync');
 sim.engage();
 assert.equal(sim.mode,'fight');
 assert.equal(sim.stage,from);
 assert.equal(sim.zone,makeOperation(-1)[from-1].zone);
 assert.equal(sim.s.hp,sim.pilots[0].hp);
 assert.equal(sim.s.kills,0);
}
// A real defeat must use the same retry as the pause screen.
sim.take(9999);
assert.equal(sim.mode,'ending');
for(let i=0;i<400&&sim.mode==='ending';i++)sim.tick();
assert.equal(sim.mode,'result');
assert.equal(sim.s.won,false);
document.getElementById('restart').onclick();
sim.engage();assert.equal(sim.stage,10);

// Check the actual hit volumes and boost economy with no automatic firing.
const move=(zone,key,ticks)=>{
 launch(zone);sim.keys.add(key);
 for(let i=0;i<ticks;i++)sim.tick();
 sim.keys.delete(key);
 return {en:sim.s.en,height:sim.hero.position.y,speed:sim.s.v.length()};
};
const sand=move(4,'ShiftLeft',10),normal=move(0,'ShiftLeft',10);
assert.ok(sand.en>normal.en&&sand.speed>normal.speed);
const air=move(0,'Space',12);
for(let i=0;i<9;i++)sim.tick();
const normalHeight=sim.hero.position.y;
const moon=move(6,'Space',12);
for(let i=0;i<9;i++)sim.tick();
assert.ok(moon.en>air.en&&sim.hero.position.y>normalHeight);
launch(7);hit(living()[0],240);assert.equal(sim.s.od,10);
launch(5);
for(const e of living())e.stun=10;
for(let i=0;i<141;i++)sim.tick();
assert.ok(sim.vents.length);
sim.hero.position.y=7;
sim.keys.add('Space');
for(let i=0;i<33;i++)sim.tick();
assert.equal(sim.s.hp,sim.pilots[0].hp-136);
assert.ok(living().some(e=>e.hp<e.max));
sim.keys.clear();

// Exercise the complete wind-up and discharge instead of only spawning the bosses.
for(const round of [3,6,9,12]){
 launch(-1);
 sim.commanderRound(round);
 const unit=sim.boss;
 unit.mesh.position.set(0,0,0);
 sim.s.inv=32;
 if(round===12){hit(unit,Math.ceil(unit.max*.51));sim.tick()}
 const fired=new Set();
 let double=false;
 for(let i=0;i<420;i++){
  const old=unit.tele;
  sim.tick();
  if(old>0&&unit.tele===0){
   fired.add(unit.attack);
   if(round===6&&unit.attack===2)assert.equal(sim.salvo(unit).length,3);
  }
  if(sim.shocks.some(s=>s.delayed))double=true;
  assert.equal(sim.mode,'fight');
  assert.ok(Number.isFinite(unit.mesh.position.x+unit.mesh.position.z));
 }
 assert.ok(fired.size>=2);
 if(round===6)assert.ok(fired.has(2));
 if(round===9)assert.ok(fired.has(3)&&fired.has(1));
 if(round===12)assert.ok(double);
}
console.log('Campaign, arenas, boss attacks, defeat and checkpoint checks passed');
