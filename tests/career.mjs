import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {CAREER_KEY,career,fit,isTemporary,levels,beginSortie,payout} from '../public/career.js';

const store=new Map();
let writes=0,readOnly=false;
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
 getItem:k=>store.get(k)??null,
 setItem(k,v){
   if(readOnly)throw new Error('Quota exceeded');
   if(k===CAREER_KEY)writes++;
   store.set(k,String(v))
 }
}});
const initial=career();
assert.deepEqual(initial.owned,[true,true,false,false]);
assert.equal(initial.frames.length,4);
assert.equal(initial.credits,0);
store.set(CAREER_KEY,'{invalid json');
assert.deepEqual(career(),initial,'a malformed save falls back to stock frames');
assert.equal(isTemporary(),false);
assert.ok(fit(0,1,1));
assert.equal(JSON.parse(store.get(CAREER_KEY)).frames[0].part,1,'next write repairs malformed data');
store.set(CAREER_KEY,JSON.stringify({credits:-25,owned:[null,false,'yes',1],frames:[
 {xp:-50,weapon:3,part:2},{xp:'500',weapon:1,part:3},{xp:9000,part:-1}
]}));
const repaired=career();
assert.deepEqual(repaired.owned,initial.owned);
assert.equal(repaired.credits,0);
assert.deepEqual(repaired.frames[0],initial.frames[0]);
assert.deepEqual(repaired.frames[1],{xp:0,weapon:1,part:0});
assert.equal(repaired.frames[2].xp,levels.at(-1));
store.delete(CAREER_KEY);
for(const args of [[-1,0,1],[4,1,0],[1,3,1],[1,0,-1],[0,1,2,true]]){
 assert.equal(fit(...args),false);
 assert.deepEqual(career(),initial)
}
assert.deepEqual([0,1,2].map(i=>payout(true,i).credits),[100,125,150]);
assert.deepEqual([0,1,2].map(i=>payout(false,i).credits),[20,25,30]);

// Use the actual solo simulation, scene transitions and restart button.
process.chdir(fileURLToPath(new URL('../public/',import.meta.url)));
const mock=fs.readFileSync(new URL('./battle.mjs',import.meta.url),'utf8').match(/let noop=[\s\S]*?(?=const prog=)/)[0];
globalThis.devicePixelRatio=1;
await import('data:text/javascript,'+encodeURIComponent(mock));
const ui=fs.readFileSync('ui.js','utf8');
const game=fs.readFileSync('game.js','utf8').replaceAll("from './","from '"+pathToFileURL(process.cwd()).href+"/");
const temp=fs.mkdtempSync(join(tmpdir(),'rift-career-'));
let sim;
try{
 const file=join(temp,'sim.mjs');
 fs.writeFileSync(file,[game,ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted')),`
   cpu={};
   audio.start=audio.mode=audio.sfx=audio.thrust=audio.stop=audio.contact=()=>{};
   export {s,pilots,pilot,mode,stage,engage,pause,hurt,hostiles,boss,TIMED,IMPACT,RANGE,TRAINING,COVER};
   export function tick(){
     const dt=1/30;
     worldTime+=dt;
     fx.update(dt);sig.update(dt);wrecks.update(dt);shards.update(dt);
     if(mode==='fight')fight(dt);
     else if(mode==='ending'){finishTime-=dt;endCamera();if(finishTime<=0)result()}
   }
 `].join('\n'));
 sim=await import(pathToFileURL(file));
 await sim.ready
}finally{fs.rmSync(temp,{recursive:true,force:true})}

const [base,rival]=sim.pilots,original=structuredClone(base);
const restart=()=>document.getElementById('restart').onclick();
const clear=()=>{
 const stage=sim.stage;
 assert.ok(sim.hostiles.length);
 for(const e of sim.hostiles)if(e.alive)sim.hurt(e,e.max*2,false,'environment');
 for(let i=0;i<300&&sim.mode==='fight'&&sim.stage===stage;i++)sim.tick();
 assert.ok(sim.stage>stage||sim.mode==='ending')
};
assert.ok(fit(0,1,1));
sim.start(base,0,1,0,null,1,true);
sim.engage();
const run=sim.s.run;
assert.equal(sim.pilot.alternate,true);
assert.equal(sim.pilot.hp,Math.round(base.hp*.94));
assert.equal(sim.pilot.speed,base.speed*1.12);
assert.equal(run.level,1);
const before=writes;
for(const stage of [1,2,3]){
 assert.equal(sim.stage,stage);
 assert.equal(!!sim.boss,stage===3);
 clear();
 assert.equal(run.last,stage);
 assert.equal(run.xp,[25,50,125][stage-1]);
 assert.equal(run.credits,[25,50,175][stage-1]);
 assert.equal(run.clear(stage,stage===3),null,'a repeated wave completion pays nothing');
 assert.equal(writes,before+stage);
 assert.equal(career().frames[0].xp,run.xp);
 assert.equal(career().credits,run.credits)
}
assert.equal(run.clear(4,false),null);
assert.equal(run.bosses,1);
assert.equal(run.level,2);
assert.equal(sim.pilot.level,1,'new stats apply on the next launch');
for(let i=0;i<400&&sim.mode==='ending';i++)sim.tick();
assert.equal(sim.mode,'result');
assert.equal(writes,before+3,'result screen never repeats the award');
assert.equal(career().frames[1].xp,0);
assert.equal(fit(0,1,2),false,'purchase requires explicit confirmation');
assert.equal(fit(0,1,3,true),false,'cannot overspend');
assert.ok(fit(0,1,2,true));
assert.equal(career().credits,75);
assert.ok(fit(2,1,2,true));
assert.equal(career().credits,75,'ownership shared across pilots');
const reopened=await import('../public/career.js?reopen');
assert.deepEqual(reopened.career(),career());
assert.deepEqual(reopened.career().frames[0],{part:2,weapon:1,xp:125});

const expectedHP=Math.round(original.hp*1.03*1.18);
for(let n=0;n<3;n++){
 restart();
 assert.equal(sim.mode,'sync');
 sim.engage();
 assert.equal(sim.s.hp,expectedHP,'restart uses base HP, never a previously boosted copy');
 assert.equal(sim.s.run.xp,0);
 assert.equal(sim.s.run.credits,0);
 assert.equal(sim.pilot.level,2);
 assert.equal(sim.pilot.speed,original.speed*.91);
 assert.equal(sim.pilot.reload,original.reload*.98);
 assert.deepEqual(base,original);
 sim.pause()
}

// The opt-out API, training, time trial, both previews and duel all use
// stock stats even if the selected frame owns an upgraded part and gun.
const saved=career();
sim.start(base,0,1,0);
sim.engage();
assert.ok(!sim.s.run);
assert.equal(sim.s.hp,base.hp);
clear();
for(const [map,id] of [[sim.TRAINING,0],[sim.COVER,2],[sim.TIMED,0],[sim.IMPACT,0],[sim.RANGE,0]]){
 const spec=sim.pilots[id];
 sim.start(spec,id,1,map,null,1,true);
 if(sim.mode==='sync')sim.engage();
 assert.ok(!sim.s.run);
 assert.equal(sim.s.hp,spec.hp);
 assert.equal(sim.pilot.speed,spec.speed);
 assert.ok(!sim.pilot.alternate)
}
const noop=()=>{};
sim.start(base,0,1,0,{rival,slot:0,hit:noop,snapshot:noop,leave:noop},1,true);
assert.equal(sim.mode,'fight');
assert.ok(!sim.s.run);
assert.equal(sim.s.hp,base.hp*6);
assert.equal(sim.pilot.speed,base.speed);
assert.ok(!sim.pilot.alternate);
assert.deepEqual(career(),saved);

const capped=career();
capped.frames[0].xp=levels.at(-1)-3;
store.set(CAREER_KEY,JSON.stringify(capped));
const final=beginSortie(base,0,-1,false,2);
assert.equal(final.clear(10,false).xp,3);
assert.equal(final.clear(11,false).xp,0);
assert.equal(final.clear(12,true).credits,150);
assert.equal(final.clear(13,true),null);
assert.equal(final.level,levels.length);
readOnly=true;
const fallback=beginSortie(base,0,0,false,1);
const prior=career().credits;
assert.equal(fallback.clear(1,false).saved,false);
assert.ok(isTemporary());
assert.equal(career().credits,prior+25,'quota failure keeps the session playable');
assert.equal(reopened.career().credits,prior);
console.log('Career storage, purchases, wave and boss rewards, retries, sortie growth and mode isolation passed');
