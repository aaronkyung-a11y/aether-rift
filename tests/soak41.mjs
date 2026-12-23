// Execute the live game loop under a deterministic clock. Replace only
// the screen, audio and input devices. Pass --long for the release soak.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const long=process.argv.includes('--long');
let now=500,seed=41,frames=0,next;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
const dom=read('battle.mjs').match(/let noop=[\s\S]*?(?=const prog=)/)[0];
globalThis.devicePixelRatio=1;
globalThis.performance={now:()=>now};
await import('data:text/javascript,'+encodeURIComponent(dom));
globalThis.requestAnimationFrame=fn=>{assert.equal(next,undefined,'multiple game loops');next=fn};
const ui=read('../public/ui.js'),pilots=ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted'));
const game=read('../public/game.js').replaceAll("from './","from '"+new URL('../public/',import.meta.url).href);
const folder=fs.mkdtempSync(join(tmpdir(),'rift-soak-'));
const path=join(folder,'sim.mjs');
let sim;
try{
 fs.writeFileSync(path,[game,pilots,`
   cpu={};draw=()=>{};
   audio.start=audio.mode=audio.sfx=audio.contact=audio.thrust=audio.stop=()=>{};
   export {pilots,mode,clock,stage,s,scene,hero,hostiles,keys,engage,pause,resume,hurt,hud,take,tap,lock,target,
     missiles,danger,shocks,vents,labels,casings,wrecks,shards,worldTime,timeLabel};
 `].join('\n'));
 sim=await import(pathToFileURL(path));await sim.ready;
}finally{fs.rmSync(folder,{recursive:true,force:true})}

const click=name=>document.getElementById(name).onclick();
function tick(ms=1000/30){
 assert.ok(next,'lost game loop');
 const fn=next;next=undefined;now+=ms;fn(now);frames++
}
function launch(id,map){
 sim.start(sim.pilots[id],id,1,map);sim.engage();
 assert.equal(sim.mode,'fight');assert.equal(sim.stage,1);
 assert.equal(sim.keys.size,0);assert.equal(sim.s.hp,sim.pilots[id].hp)
}
const peak={};
function inspect(){
 const s=sim.s;
 for(const value of [s.hp,s.en,s.od,s.heat,s.charge,sim.clock,sim.worldTime])assert.ok(Number.isFinite(value));
 assert.ok(s.en>=0&&s.en<=100&&s.od>=0&&s.od<=100);
 for(const a of [sim.hero,...sim.hostiles.map(e=>e.mesh)]){
   assert.ok(Number.isFinite(a.position.lengthSq()+a.quaternion.lengthSq()));
   assert.ok(Math.hypot(a.position.x,a.position.z)<=72.01);
 }
 for(const [name,count,limit] of [['wrecks',sim.wrecks.roots().length,4],['ordnance',sim.missiles.length+sim.danger.length+s.reflect.length,128],
    ['labels',sim.labels.length,7],['log',s.log.length,2048],['scene',sim.scene.children.length,40]]){
   peak[name]=Math.max(peak[name]||0,count);assert.ok(count<=limit,name+' '+count)
 }
 assert.ok(s.log.at(-1).t-s.log[0].t<=120);
 sim.hud(false)
}

function leave(){
 click('home');assert.equal(sim.mode,'menu');
 if(next)tick();
 assert.equal(next,undefined);assert.equal(sim.keys.size,0);
 for(const group of [sim.hostiles,sim.missiles,sim.danger,sim.labels,sim.shocks,sim.casings.roots(),sim.shards.roots(),sim.wrecks.roots()])assert.equal(group.length,0);
 assert.equal(sim.hero,null);assert.equal(sim.s,null);assert.equal(sim.vents.length,0);
 assert.ok(!sim.scene.children.some(o=>o.userData.assemble||o.name==='wreck'))
}

// A suspended tab can retain its scheduled frame until after resume.
// Time passed while paused must not be simulated on that pending callback.
launch(2,0);tick();
sim.pause();const at=sim.clock;now+=60000;sim.resume();tick(1000/60);
assert.ok(Math.abs(sim.clock-at-1/60)<1e-6,'paused time leaked into combat: '+(sim.clock-at));
sim.pause();leave();
assert.equal(sim.timeLabel(5999),'99:59');
assert.equal(sim.timeLabel(6000),'100:00');

// Keep the same combat active past the two-minute flight recorder window.
// Prevent an early knockout, while still exercising movement, enemy AI,
// projectiles and the normal render-independent timing and cleanup paths.
launch(2,0);
const seconds=long?900:127;
sim.s.hp=10000000;
for(let k=0;sim.clock<seconds;k++){
 assert.ok(k<seconds*45,'clock stalled');
 if(k%150===0){sim.keys.clear();sim.keys.add(k%300?'KeyA':'KeyD')}
 if(k%150===50)sim.keys.add('ShiftLeft');
 if(k%150===63)sim.keys.delete('ShiftLeft');
 if(k%150===90)sim.keys.add('Space');
 if(k%150===115)sim.keys.delete('Space');
 if(k%900===360){
   sim.pause();const time=sim.clock;
   tick(60000);assert.equal(sim.clock,time);assert.equal(next,undefined);
   sim.resume()
 }
 tick();
 if(k%30===0)inspect();
}
assert.ok(sim.clock>=seconds);
assert.ok(sim.s.log[0].t>0);
console.log('Continuous combat',sim.clock.toFixed(2),'s',frames,'frames',peak);
sim.pause();leave();

let kills=0;
const runs=long?32:8;
for(let i=0;i<runs;i++){
 const id=i%4;
 launch(id,i%8);
 sim.keys.add('KeyJ');sim.keys.add('ShiftLeft');
 tick();
 sim.pause();click('restart');sim.engage();
 assert.equal(sim.keys.size,0);
 const duration=long?30:2;
 sim.s.hp=100000;
 for(let k=0;k<duration*30&&sim.mode==='fight';k++){
   if(sim.hostiles.length&&!sim.target)sim.lock(sim.hostiles[0]);
   sim.keys.add('KeyJ');
   if(k%65===20)sim.tap('KeyQ');
   if(k%45===10)sim.tap('KeyE');
   if(k%93===12&&sim.s.od>=100)sim.tap('KeyR');
   tick();
   if(k%15===0&&sim.mode==='fight')inspect();
 }
 if(sim.mode==='fight'){
   if(i%2===0){
     sim.s.dmg=sim.s.inv=sim.s.parry=0;sim.take(9999999);
   }else{
     for(const e of sim.hostiles)if(e.alive)sim.hurt(e,e.max*10,false,'environment');
     sim.pause()
   }
 }
 for(let k=0;k<270&&sim.mode==='ending';k++)tick();
 assert.ok(['paused','result'].includes(sim.mode),'sortie '+i+' stuck in '+sim.mode);
 kills+=sim.s.kills;leave();
}
console.log('Sorties',runs,'restarts',runs,'kills',kills,'frames',frames,'high-water marks',peak)
