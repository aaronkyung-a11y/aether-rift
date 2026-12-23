import {FIELD_RADIUS,SPAWN_RADIUS} from '../public/field.js';
// This harness runs the actual game module. A fake performance clock lets
// pause, slow motion, time-out and restart be tested without real sleeps.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {Vector3} from '../public/three.module.js';
import {TIMED,entryPoint,saveRun} from '../public/sprint.js';
import {setCity} from '../public/cover.js';

process.chdir(fileURLToPath(new URL('../public/',import.meta.url)));
let ms=500;
const memory=new Map();
globalThis.localStorage={setItem:(k,v)=>memory.set(k,v),getItem:k=>memory.get(k)};
globalThis.performance={now:()=>ms};
globalThis.devicePixelRatio=1;
const harness=fs.readFileSync(new URL('./battle.mjs',import.meta.url),'utf8');
const dom=harness.match(/let noop=[\s\S]*?(?=const prog=)/)?.[0];
await import('data:text/javascript,'+encodeURIComponent(dom));
const ui=fs.readFileSync('ui.js','utf8');
const pilots=ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted'));
const game=fs.readFileSync('game.js','utf8').replaceAll("from './","from '"+pathToFileURL(process.cwd()).href+"/");
const temp=fs.mkdtempSync(join(tmpdir(),'rift-sprint-'));
const script=join(temp,'sim.mjs');
let sim;
try{
 fs.writeFileSync(script,[game,pilots,`
   cpu={};
   const cues=[];
   audio.start=audio.mode=audio.sfx=audio.thrust=audio.stop=()=>{};
   audio.contact=(...args)=>cues.push(args);
   export function skipDraw(){draw=()=>{}}
   export {pilots,frame,toggleLock,cameraAnchor,center,mode,s,stage,zone,hostiles,missiles,engage,pause,resume,hurt,hud,take,hero,keys,tap,lock,sprintTime,result,cues,stepProjectiles,playerCenter,target,stepEnemies,fx,here};
   export function tick(dt){
     worldTime+=dt;
     fx.update(dt);sig.update(dt);wrecks.update(dt);shards.update(dt);
     if(mode==='fight')fight(dt);
     else if(mode==='ending'){finishTime-=dt;endCamera();if(finishTime<=0)result()}
   }
 `].join('\n'));
 sim=await import(pathToFileURL(script));await sim.ready;
}finally{fs.rmSync(temp,{recursive:true,force:true})}

const el=id=>document.getElementById(id);
const launch=(id=0,map=TIMED)=>{
 sim.start({...sim.pilots[id],crit:0},id,1,map);
 ms+=7600;sim.engage();sim.cues.length=0;
};
const run=(ticks)=>{for(let n=0;n<ticks;n++){ms+=1000/90;sim.tick(1/90)}};
if(process.argv.includes('--balance')){
 // A repeatable diagnostic for tuning, not an estimate of actual player skill.
 // Give both drivers a perfect target lock. Neither driver steers.
 sim.skipDraw();
 const rows=[];
 for(const skills of [false,true])for(const id of [0,1,2,3]){
   let seed=7193+id;
   Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   const pilot=sim.pilots[id];
   sim.start(pilot,id,1,TIMED);ms+=7600;sim.engage();
   const time=ms;
   let lost=0,tick=0;
   while(ms<time+61000&&sim.mode==='fight'){
     ms+=1000/45;
     const e=sim.hostiles[0];
     if(e){
       if(!sim.target)sim.lock(e);
       sim.keys.add('KeyJ');
       if(skills){
         const range=sim.here().distanceTo(e.mesh.position);
         if(id===0&&range>7)sim.tap('KeyQ');
         if(id===0&&e.rush&&range<9)sim.tap('KeyE');
         if(id===1&&tick%33===1){sim.tap('KeyQ');sim.tap('KeyE')}
         if(id===2&&e.marks>=10)sim.tap('KeyE');
         if(id===2&&sim.s.hot)sim.tap('KeyQ');
         if(id===3&&tick%34===0){sim.tap('KeyE');sim.tap('KeyQ')}
         if(sim.s.od>=100)sim.tap('KeyR');
       }
     }
     const before=sim.s.hp;sim.frame(ms);
     lost+=Math.max(0,before-sim.s.hp);tick++;
   }
   assert.ok(sim.mode!=='fight'&&Number.isFinite(lost)&&sim.s.hp>=0);
   rows.push({pilot:pilot.id,skills,kills:sim.s.kills,breaks:sim.s.breaks,armor:sim.s.hp,lost})
 }
 console.table(rows);
 process.exit(0)
}
for(let k=0;k<4;k++)for(let r=0;r<=FIELD_RADIUS;r+=1)for(let a=0;a<72;a++){
 const at=new Vector3(0,0,r),{point}=entryPoint(at,a*Math.PI/36,k);
 assert.ok(point&&point.length()<=SPAWN_RADIUS+.0001&&at.distanceTo(point)>=11);
}
launch();
assert.equal(sim.mode,'fight');assert.equal(sim.hostiles.length,1);
assert.equal(sim.s.remaining,60);assert.equal(sim.zone,0);
assert.equal(el('time').textContent,'01:00');
run(78);assert.equal(sim.hostiles[0].attack,3);
assert.ok(sim.hostiles[0].tele>0);
const ace=sim.hostiles[0];
const initialPosture=ace.posture.capacity;
sim.hurt(ace,435,true,'blade');
assert.equal(sim.s.breaks,1);assert.equal(ace.tele,0);
assert.equal(ace.hp,1500-435);
run(32);assert.ok(ace.mesh.userData.body.position.y<-.2);
assert.ok(sim.center(ace).y<sim.cameraAnchor(ace).y-.2);
sim.hurt(ace,100,false,'round');assert.equal(ace.hp,1500-435-135);
run(103);assert.equal(ace.posture.remaining,0);
assert.ok(ace.posture.refractory>0);
sim.hurt(ace,500,true,'blade');
assert.equal(ace.posture.load,0);assert.equal(sim.s.breaks,1);
sim.s.hp-=200;sim.s.en=50;sim.s.friction=1;
for(const type of [6,7,8,9,6,7]){
 const [e]=sim.hostiles;
 assert.equal(e.type,type);assert.equal(sim.hostiles.length,1);
 if(type===6&&sim.s.kills===4){
   assert.ok(e.posture.capacity>initialPosture);
   assert.ok(e.cd<.53);
 }
 sim.hurt(e,e.hp*2,true,'blade');run(2);
 if(type===6&&sim.s.kills===1){assert.equal(sim.s.hp,1060-200+95);assert.equal(sim.s.en,76)}
 assert.equal(sim.hostiles.length,0);
 run(76);assert.equal(sim.mode,'fight');sim.hud();
}
assert.equal(sim.s.kills,6);
sim.sprintTime(ms);const remaining=sim.s.remaining;
sim.pause();
assert.equal(el('recOpen').hidden,false);
assert.equal(sim.s.log.at(-1).kills,6);
assert.equal(sim.s.log.at(-1).t,60-remaining);
const recordedAtPause=sim.s.log.length;
ms+=120000;sim.sprintTime(ms);
assert.equal(sim.s.log.length,recordedAtPause);
assert.equal(sim.s.remaining,remaining);sim.resume();
ms+=remaining*1000-1;assert.equal(sim.sprintTime(ms),false);
ms+=1;assert.equal(sim.sprintTime(ms),true);run(70);
assert.equal(sim.mode,'result');assert.match(el('resultTitle').textContent,/6기/);
assert.equal(sim.s.log.at(-1).t,60);
assert.equal(sim.s.log.at(-1).kills,6);
assert.equal(saveRun('lyra',1,99999,4).best.kills,6);
assert.ok(saveRun('kael',1,500,1).improved);
assert.ok(saveRun('lyra',2,500,1).improved);
el('restart').onclick();
assert.equal(sim.mode,'fight');assert.equal(sim.s.remaining,60);
assert.equal(sim.s.kills,0);assert.equal(sim.hostiles.length,1);
assert.equal(sim.s.log.length,1);assert.equal(sim.s.log[0].t,0);
const rear=sim.hostiles[0];
rear.mesh.position.copy(sim.here());rear.mesh.position.z+=20;
assert.equal(sim.target,null);sim.hud();
assert.equal(el('lockText').textContent,'추적');
sim.toggleLock();assert.equal(sim.target,rear);
sim.take(50000);run(650);assert.equal(sim.mode,'result');
assert.match(el('resultTitle').textContent,/대파/);
assert.match(el('resultDesc').textContent,/최고 기록  6기/);

// Timed parries redirect only physical rounds with line of sight. Other
// parries still protect the pilot. A dodging shooter can evade a return.
function parry(window,projectile){
 launch();const e=sim.hostiles[0];
 const point=sim.playerCenter();point.z-=1;
 sim.s.parry=window;
 sim.take(87,point,e,projectile?{}:null);
 assert.equal(sim.s.hp,1060);assert.equal(sim.s.guards,1);
 assert.ok(sim.cues.some(a=>a[0]==='parry'));
 return e
}
parry(.41,true);assert.equal(sim.s.reflect.length,0);
parry(.64,false);assert.equal(sim.s.reflect.length,0);
let foe=parry(.58,true);assert.equal(sim.s.reflect.length,1);assert.equal(foe.hp,foe.max);
for(let i=0;i<54;i++)sim.stepProjectiles(1/90);
assert.equal(foe.hp,foe.max-183);assert.equal(sim.s.breaks,1);
foe=parry(.58,true);foe.mesh.position.x+=6;
for(let i=0;i<140;i++)sim.stepProjectiles(1/90);
assert.equal(foe.hp,foe.max);assert.equal(sim.s.reflect.length,0);
foe=parry(.53,true);setCity(true);
const ray=sim.s.reflect[0];
const {blocks}=await import('../public/city.js');
const b=blocks[0];ray.p.set(b.x-b.w*.5-1,.9,b.z);
ray.v.set(64,0,0);foe.mesh.position.set(b.x+b.w*.5+4,0,b.z);
sim.stepProjectiles(1/30);assert.equal(sim.s.reflect.length,0);assert.equal(foe.hp,foe.max);
setCity(false);
for(const id of [0,1,2,3]){
 launch(id);const enemy=sim.hostiles[0];
 enemy.stun=15;sim.lock(enemy);
 sim.keys.add('KeyA');run(87);sim.keys.clear();run(42);
 assert.ok(sim.cues.some(c=>c[0]==='step'),id+' footsteps');
 assert.ok(sim.cues.some(c=>c[0]==='brake'),id+' braking');
 sim.keys.add('Space');run(46);sim.keys.clear();
 const height=sim.here().y;run(5);
 assert.ok(sim.here().y>height,'coasting at the apex');run(114);
 assert.equal(sim.here().y,0);assert.equal(sim.cues.filter(c=>c[0]==='land').length,1);
 assert.equal(sim.target,enemy);
}

// Sol's preview and shot should agree even with a front-facing armoured
// enemy behind the lock. A second tap during cooldown must do no damage.
function solArena(...positions){
 launch(3,2);
 sim.here().set(0,0,0);
 sim.hostiles.splice(positions.length);
 sim.hostiles.forEach((e,i)=>{
   e.mesh.position.set(...positions[i]);
   e.mesh.rotation.y=0;
 });
 return sim.hostiles
}
{
 const [front,back,side]=solArena([0,0,-12],[0,0,-27],[9,0,-12]);
 sim.lock(front);sim.hud();
 assert.equal(sim.pilots[3].skills[2],'관통포');
 assert.equal(el('bladeStatus').textContent,'2기 관통');
 sim.tap('KeyQ');sim.tap('KeyQ');
 assert.equal(front.max-front.hp,420);
 assert.equal(back.max-back.hp,420);
 assert.equal(side.hp,side.max);
 assert.equal(sim.s.blade,3.5);
}
{
 // Lift the low scout into the firing line through the tall siege unit.
 const [front,middle,back]=solArena([0,0,-9],[0,0,-16],[0,2,-25]);
 front.hp=100;sim.lock(middle);sim.tap('KeyQ');
 assert.equal(front.alive,false);
 assert.equal(middle.max-middle.hp,420);
 assert.equal(back.max-back.hp,420);
 assert.equal(sim.s.blade,3.5);
}
{
 const [front,above,behind]=solArena([0,0,-27],[0,10,-12],[0,0,9]);
 sim.lock(front);sim.tap('KeyQ');
 assert.equal(front.max-front.hp,420);
 assert.equal(above.hp,above.max);
 assert.equal(behind.hp,behind.max);
 assert.equal(sim.s.blade,5.5);
}
{
 solArena();sim.tap('KeyQ');assert.equal(sim.s.blade,0);
 const [covered]=solArena([b.x,0,b.z-9]);
 setCity(true);sim.here().set(b.x,0,b.z+13);
 sim.lock(covered);sim.tap('KeyQ');
 assert.equal(sim.s.blade,0);assert.equal(covered.hp,covered.max);
 const [front,back]=solArena([b.x,0,b.z+8],[b.x,0,b.z-9]);
 setCity(true);sim.here().set(b.x,0,b.z+16);
 sim.lock(front);sim.tap('KeyQ');
 assert.equal(front.max-front.hp,420);
 assert.equal(back.hp,back.max);assert.equal(sim.s.blade,5.5);
 setCity(false);
}

// A live volley includes staggered launches. Both active and waiting
// missiles should find a new target if the only original lock dies.
{
 const [initial,replacement]=solArena([0,0,-15],[0,0,-25]);
 replacement.alive=false;
 sim.lock(initial);sim.tap('KeyE');
 assert.equal(sim.missiles.length,10);
 const volley=sim.missiles.slice();
 assert.ok(sim.missiles.every(m=>m.goal===initial));
 initial.alive=false;replacement.alive=true;
 for(let n=0;n<180;n++)sim.stepProjectiles(1/90);
 assert.ok(volley.every(m=>m.goal===replacement));
 assert.equal(sim.missiles.length,0);
 assert.ok(replacement.hp<replacement.max);
}
function retargetAt(dead,x,z){
 dead.alive=false;
 sim.missiles.push({p:new Vector3(x,4,z),v:new Vector3(0,0,-12),goal:dead,age:.1});
 sim.stepProjectiles(1/90);
 return sim.missiles[0]?.goal
}
{
 const [initial,far,near]=solArena([0,0,19],[0,0,2],[0,0,12]);
 assert.equal(retargetAt(initial,0,20),near);
 near.alive=false;sim.stepProjectiles(1/90);
 assert.equal(sim.missiles[0].goal,far);
 far.alive=false;sim.stepProjectiles(1/90);
 assert.equal(sim.missiles.length,0);
}
{
 const [initial,covered,clear]=solArena([b.x,0,19],[b.x,0,b.z-9],[12,0,21]);
 setCity(true);
 assert.equal(retargetAt(initial,b.x,21),clear);
 clear.alive=false;sim.stepProjectiles(1/90);
 assert.equal(sim.missiles.length,0);assert.equal(covered.hp,covered.max);
 setCity(false);
 const [dead]=solArena([0,0,19],[0,0,-21]);
 retargetAt(dead,0,20);assert.equal(sim.missiles.length,0);
}
// Drive real frames so hit stop, substeps and flight recorder samples all
// run. A broken hunter takes the existing posture bonus on the second cut.
sim.skipDraw();
for(const hz of [30,60,144]){
 launch();
 const [hunter]=sim.hostiles;
 hunter.stun=4;sim.lock(hunter);sim.frame(ms);
 const advance=()=>{ms+=1000/hz;sim.frame(ms)};
 sim.tap('KeyQ');
 const rush=sim.s.cut;
 for(let i=0;i<hz/2&&hunter.hp===hunter.max;i++){
   assert.equal(sim.s.pursuit,0);advance()
 }
 assert.equal(hunter.max-hunter.hp,435,hz+' Hz rush contact');
 assert.equal(sim.s.pursuit,2);
 sim.hud();assert.match(el('bladeStatus').textContent,/추격.*\d/);
 assert.ok(sim.s.blade>0);
 if(hz===30){
   sim.tap('KeyQ');assert.equal(sim.s.cut,rush,'finish the original rush first');
   sim.hud();assert.match(el('bladeStatus').textContent,/추격 대기/);
   for(let i=0;i<hz*.5&&sim.s.pursuitQueued;i++)advance();
 }else{
   for(let i=0;i<hz*.4;i++)advance();
   assert.equal(sim.s.slash,0);sim.tap('KeyQ');
 }
 assert.equal(sim.s.cut?.followUp,true);assert.equal(sim.s.cut.base,310);
 assert.equal(sim.s.pursuit,0);assert.ok(sim.s.blade>0);
 assert.equal(sim.s.pursuitHits,0);
 for(let i=0;i<hz*.65;i++)advance();
 assert.equal(hunter.max-hunter.hp,435+Math.round(310*1.35),hz+' Hz pursuit contact');
 assert.equal(sim.s.pursuitHits,1);assert.equal(sim.s.pursuit,0);
 assert.equal(sim.s.log.filter(r=>r.note.includes('추격베기')).length,1);
 sim.tap('KeyQ');assert.equal(sim.s.slash,0);assert.ok(sim.s.blade>0);
 sim.hud();assert.doesNotMatch(el('bladeStatus').textContent,/추격/);
}
{
 launch();
 const [hunter]=sim.hostiles;
 hunter.stun=4;sim.lock(hunter);sim.tap('KeyQ');
 for(let i=0;i<45&&hunter.hp===hunter.max;i++)run(1);
 assert.equal(sim.s.pursuit,2);
 sim.tap('KeyQ');sim.pause();ms+=3000;sim.resume();
 assert.equal(sim.s.pursuitQueued,false);assert.equal(sim.s.pursuit,2);
 run(179);assert.ok(sim.s.pursuit>0);
 run(2);assert.equal(sim.s.pursuit,0);
 sim.tap('KeyQ');assert.equal(sim.s.slash,0);assert.ok(sim.s.blade>0);
}
// Cycle while the first rush is in flight. The committed blades still
// hit the centre unit, then the queued pursuit takes the new lock.
for(const key of ['KeyZ','KeyX']){
 launch(0,0);
 const [front,left,right]=sim.hostiles;
 front.mesh.position.set(0,0,-9);
 left.mesh.position.set(-15,0,-9);right.mesh.position.set(15,0,-9);
 front.stun=left.stun=right.stun=4;
 const next=key==='KeyZ'?left:right,other=next===left?right:left;
 sim.lock(front);sim.tap('KeyQ');run(6);
 sim.tap(key);
 assert.ok(sim.target===next&&sim.s.slashGoal===front);
 const hp=sim.s.hp;
 sim.take(90,sim.playerCenter(),other);
 assert.equal(sim.s.hp,hp);assert.equal(sim.s.bearings.length,0);
 run(24);
 assert.equal(front.max-front.hp,435);
 assert.equal(next.hp,next.max);
 sim.tap('KeyQ');assert.ok(sim.s.pursuitQueued);
 run(56);
 assert.ok(sim.target===next);
 assert.equal(next.max-next.hp,310);assert.equal(other.hp,other.max);
 assert.equal(sim.s.pursuitHits,1);
 sim.take(90,sim.playerCenter(),other);
 assert.equal(sim.s.hp,hp-90);assert.equal(sim.s.bearings.length,1);
 assert.equal(Math.sign(sim.s.bearings[0].angle),other===left?-1:1)
}
// The first target falls. The other enemy is behind the camera, so a Q
// without a valid lock must leave the extra cut available.
{
 launch(0,2);
 const [front,side]=sim.hostiles;
 sim.hostiles.splice(2);
 front.hp=400;front.mesh.position.set(0,0,-9);side.mesh.position.set(15,0,22);
 front.stun=side.stun=3;
 sim.lock(front);sim.tap('KeyQ');run(46);
 assert.equal(front.alive,false);assert.equal(side.hp,side.max);
 const time=sim.s.pursuit;
 assert.ok(time>0);
 assert.equal(sim.target,null);
 sim.tap('KeyQ');assert.equal(sim.s.pursuit,time);assert.equal(sim.s.slash,0);
 sim.lock(side);sim.tap('KeyQ');run(46);
 assert.equal(side.max-side.hp,310);
 assert.equal(sim.s.pursuitHits,1);assert.equal(sim.s.pursuit,0);
}
{
 // A sightline just past a building corner is too narrow for the chassis.
 launch(0,3);
 const [enemy]=sim.hostiles;
 sim.hostiles.splice(1);
 const x=b.x+b.w/2+.5;
 sim.here().set(x,0,b.z+11);enemy.mesh.position.set(x,0,b.z-11);
 enemy.stun=2;sim.lock(enemy);sim.tap('KeyQ');run(46);
 assert.ok(sim.s.obstructed&&sim.s.blade>0);
 assert.equal(enemy.hp,enemy.max);assert.equal(sim.s.pursuit,0);
}
{
 launch(0,2);
 const [locked,attacker]=sim.hostiles;
 locked.stun=attacker.stun=2;
 attacker.mesh.position.copy(sim.here());attacker.mesh.position.x+=3.8;
 sim.lock(locked);sim.tap('KeyE');sim.take(129,sim.playerCenter(),attacker);
 run(11);assert.equal(sim.target,locked);assert.ok(Math.sin(sim.hero.rotation.y)>.99);
 run(30);assert.equal(attacker.max-attacker.hp,535);
 assert.equal(sim.target,locked);assert.equal(locked.hp,locked.max);
 assert.ok(Math.cos(sim.hero.rotation.y)<-.99,'turn back to the locked target');
 assert.equal(sim.s.pursuit,0);
}
{
 const hits=[];
 sim.start({...sim.pilots[0],crit:0},0,1,0,{
   rival:sim.pilots[1],slot:0,snapshot(){},hit:n=>hits.push(n)
 });
 sim.lock(sim.hostiles[0]);sim.tap('KeyQ');run(46);
 assert.deepEqual(hits,[435]);assert.equal(sim.s.pursuit,0);
 sim.tap('KeyQ');assert.equal(sim.s.slash,0,'no pursuit in duels');
}
console.log('Sprint, parry, Lyra pursuit, motion cues, Sol piercing shots and missile retargeting passed');
