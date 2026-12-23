import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {missionRecords,newMission,advanceMission,missions,recordKey,saveMission,localOnly} from '../public/missions.js';
import {career,payout,CAREER_KEY} from '../public/career.js';

const storage=new Map();
let readOnly=false;
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
 getItem:key=>storage.get(key)??null,
 setItem(key,value){
   if(readOnly)throw new Error('Quota exceeded');
   storage.set(key,String(value))
 }
}});
const away={x:0,y:0,z:60},ground={x:0,y:0,z:0};
assert.equal(missions.length,8);
for(const zone of [-1,8,3.5,'2',null])assert.equal(newMission(zone),null);

// Shifts in frame rate cannot reduce hold requirements, drain banked
// progress when leaving the zone, or cause repeated timeout events.
for(const hz of [30,60,144]){
 const hold=newMission(0),dt=1/hz;
 const run=(time,pos)=>{for(let n=0;n<time*hz;n++)assert.equal(advanceMission(hold,dt,pos,[]),null)};
 run(5,ground);run(2,away);run(1,{...ground,y:1});
 assert.ok(Math.abs(hold.points[0].fill-.5)<1e-7);
 for(let n=1;n<5*hz;n++)assert.equal(advanceMission(hold,dt,ground,[]),null);
 assert.equal(advanceMission(hold,dt,ground,[]),'win');
 assert.equal(advanceMission(hold,dt,ground,[]),null);
 const collect=newMission(1);
 for(let n=1;n<collect.def.limit*hz;n++)assert.equal(advanceMission(collect,dt,away,[]),null);
 assert.equal(advanceMission(collect,dt,away,[]),'timeout');
 assert.equal(advanceMission(collect,dt,collect.route[0],[]),null);
 assert.equal(collect.remaining,0);
 assert.equal(saveMission(collect,0,100,100,0),undefined)
}

// At the exact deadline a finished objective still counts. Stars use
// inclusive thresholds, best time and best medal can come from different runs.
const last=newMission(0);
advanceMission(last,last.def.limit-10,away,[]);
assert.equal(advanceMission(last,11,ground,[]),'win');
assert.equal(last.elapsed,last.def.limit);
storage.set(recordKey,'{');
assert.equal(missionRecords(0)[0].clears,0);
storage.set(recordKey,JSON.stringify({'0-0':{stars:4,best:1,clears:2}}));
assert.equal(missionRecords(0)[0].stars,0);
const record=(zone,elapsed,hp,kills=0)=>{
 const job=newMission(zone);
 job.win=true;job.elapsed=elapsed;
 const report=saveMission(job,0,hp,100,kills);
 assert.equal(saveMission(job,0,100,100,99),report);
 return report
};
assert.equal(record(0,missions[0].par,50).stars,3);
assert.equal(record(0,12,49).stars,2);
assert.equal(record(0,28,49).stars,1);
assert.deepEqual(missionRecords(0)[0],{stars:3,best:12,clears:3});
assert.equal(record(5,35,50,4).stars,3);
assert.equal(record(5,35,49,7).stars,2);
assert.equal(record(5,35,49,1).stars,1);
assert.deepEqual(missionRecords(0)[5],{stars:3,best:7,clears:3});
assert.ok(missionRecords(1).every(row=>!row.clears));
storage.clear();

// Exercise the real start, combat, pause, reinforcement, death and result
// handlers. Tests move to checkpoints but use real ground and lift physics.
process.chdir(fileURLToPath(new URL('../public/',import.meta.url)));
const mock=fs.readFileSync(new URL('./battle.mjs',import.meta.url),'utf8').match(/let noop=[\s\S]*?(?=const prog=)/)[0];
globalThis.devicePixelRatio=1;
await import('data:text/javascript,'+encodeURIComponent(mock));
const ui=fs.readFileSync('ui.js','utf8');
const game=fs.readFileSync('game.js','utf8').replaceAll("from './","from '"+pathToFileURL(process.cwd()).href+"/");
const temp=fs.mkdtempSync(join(tmpdir(),'rift-missions-'));
let sim;
try{
 const file=join(temp,'sim.mjs');
 fs.writeFileSync(file,[game,ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted')),`
   cpu={};
   audio.start=audio.mode=audio.sfx=audio.thrust=audio.stop=audio.contact=()=>{};
   export {s,pilots,hero,mode,stage,engage,pause,resume,hurt,take,hostiles,boss,keys,hud,TIMED,IMPACT,RANGE,TRAINING,COVER};
   export function tick(){
     const dt=1/30;
     worldTime+=dt;
     fx.update(dt);sig.update(dt);wrecks.update(dt);shards.update(dt);
     if(mode==='fight')fight(dt);
     else if(mode==='ending'){finishTime-=dt;endCamera();if(finishTime<=0)result()}
   }
 `].join('\n'));
 sim=await import(pathToFileURL(file));await sim.ready
}finally{fs.rmSync(temp,{recursive:true,force:true})}

const launch=zone=>{
 sim.start(sim.pilots[2],2,1,zone,null,1,true,true);
 assert.equal(sim.mode,'sync');
 sim.engage();assert.equal(sim.mode,'fight');
 assert.equal(sim.s.job.zone,zone);
 assert.equal(sim.s.job.elapsed,0);
 sim.hud();
 return sim.s.job
};
const kill=enemy=>sim.hurt(enemy,enemy.max*3,false,'environment');
const wipe=()=>{sim.hostiles.forEach(kill);sim.tick()};
const ticks=n=>{for(let i=0;i<n;i++)sim.tick()};
const move=(p,y=0)=>{sim.hero.position.set(p.x,y,p.z);sim.s.v.set(0,0,0);sim.s.vy=0};
const finish=win=>{
 assert.equal(sim.mode,'ending');
 assert.equal(sim.s.won,win);
 for(let i=0;i<350&&sim.mode==='ending';i++)sim.tick();
 assert.equal(sim.mode,'result')
};
const retry=()=>{
 document.getElementById('restart').onclick();
 sim.engage();assert.equal(sim.mode,'fight');
 assert.equal(sim.s.job.elapsed,0);
 assert.equal(sim.s.job.done,0);
 assert.equal(sim.s.run.xp,0)
};

const failed=launch(1);
move(failed.route[1]);sim.tick();
assert.equal(failed.done,1);
sim.pause();assert.equal(sim.mode,'paused');
const whenPaused=failed.elapsed;
ticks(30);assert.equal(failed.elapsed,whenPaused);
sim.resume();
wipe();
assert.equal(sim.hostiles.length,0);
assert.equal(sim.mode,'fight');
assert.equal(sim.s.run.xp,0);
ticks(30*failed.def.limit);
finish(false);
assert.equal(failed.remaining,0);
assert.equal(missionRecords(1)[1].clears,0);
assert.equal(career().credits,0);
retry();assert.notEqual(sim.s.job,failed);
assert.equal(sim.s.job.zone,1);
sim.take(100000,null,null);
finish(false);
assert.equal(missionRecords(1)[1].clears,0);
assert.equal(career().credits,0);
retry();
assert.equal(sim.s.job.zone,1);

for(const zone of [1,0,2,3,4,5,6,7]){
 const initial=career(),job=zone===1?sim.s.job:launch(zone),route=job.route;
 sim.s.inv=100;
 switch(job.def.kind){
  case 'hold':
   wipe();assert.equal(sim.mode,'fight');
   sim.keys.add('KeyW');ticks(12);sim.keys.delete('KeyW');
   assert.ok(sim.hero.position.z<10);
   ticks(302);break;
  case 'collect':
   for(const i of [1,1,2,0]){move(route[i]);sim.tick()}
   assert.equal(job.done,3);break;
  case 'hunt':
   assert.equal(job.marker,sim.hostiles[0]);assert.ok(job.marker.heavy);
   kill(sim.hostiles[1]);sim.tick();assert.equal(sim.mode,'fight');
   assert.equal(job.points[0].x,job.marker.mesh.position.x);
   kill(job.marker);sim.tick();
   assert.ok(sim.hostiles.some(e=>e.alive),'escorts can survive extraction');break;
  case 'relay':
   wipe();move(route[1]);ticks(125);assert.equal(job.done,0);
   move(route[0]);ticks(120);assert.equal(job.done,1);
   move(route[1]);ticks(120);break;
  case 'race':
   move(route[2]);sim.tick();assert.equal(job.done,0);
   for(const p of route){move(p);sim.tick()}
   assert.equal(job.done,5);break;
  case 'survive':
   wipe();assert.equal(sim.mode,'fight');
   ticks(245);assert.ok(sim.hostiles.length>0,'a depleted patrol receives reinforcements');
   ticks(Math.round(30*job.remaining)-1);assert.equal(sim.mode,'fight');
   sim.tick();assert.equal(job.remaining,0);break;
  case 'air':
   move(route[2]);sim.tick();assert.equal(job.done,0);
   sim.keys.add('Space');ticks(12);sim.keys.delete('Space');assert.equal(job.done,1);
   for(const i of [0,1]){move(route[i],5);sim.tick()}
   assert.equal(job.done,3);break;
  case 'boss':
   assert.equal(sim.boss.style,3);
   sim.boss.hp=Math.floor(sim.boss.max/2);sim.tick();
   assert.equal(sim.hostiles.length,3);
   kill(sim.boss);sim.tick();break;
  default:assert.fail('Missing mission exercise')
 }
 finish(true);
 const reward=payout(zone===7,1);
 assert.equal(sim.s.run.last,1);
 assert.equal(sim.s.run.xp,reward.xp);
 assert.equal(career().frames[2].xp,initial.frames[2].xp+reward.xp);
 assert.equal(career().credits,initial.credits+reward.credits);
 assert.equal(missionRecords(1)[zone].clears,1)
}
const reloaded=await import('../public/missions.js?reopen');
assert.ok(reloaded.missionRecords(1).every(row=>row.clears===1));
assert.ok(reloaded.missionRecords(0).every(row=>row.clears===0));
const saved=storage.get(CAREER_KEY);
for(const [map,id] of [[-1,2],[sim.TIMED,2],[sim.IMPACT,2],[sim.RANGE,2],[sim.TRAINING,0],[sim.COVER,2]]){
 sim.start(sim.pilots[id],id,1,map,null,1,true,true);
 assert.ok(!sim.s.job)
}
sim.start(sim.pilots[2],2,1,3,null,1,true);
assert.ok(!sim.s.job);
const noop=()=>{};
sim.start(sim.pilots[2],2,1,3,{slot:0,rival:sim.pilots[0],snapshot:noop,hit:noop,leave:noop},1,true,true);
assert.ok(!sim.s.job);
assert.equal(storage.get(CAREER_KEY),saved);
readOnly=true;
assert.equal(record(0,13,100).saved,false);
assert.ok(localOnly());
assert.equal(missionRecords(0)[0].clears,1);
assert.equal(reloaded.missionRecords(0)[0].clears,0);
console.log('All eight special missions, deployment, movement, timeouts, retries, stars, rewards and mode isolation passed');
