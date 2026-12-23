// Exercise the real deployment rig, including the cut to the playable camera.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Vector3} from '../public/three.module.js';
import {TOUCHDOWN} from '../public/assembly.js';
import {TIMED,LIMIT} from '../public/sprint.js';
import {TRAINING} from '../public/chain.js';
import {COVER} from '../public/cover-drill.js';
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
const mock=read('./battle.mjs').match(/let noop=[\s\S]*?(?=const prog=)/)[0];
globalThis.devicePixelRatio=1;
await import('data:text/javascript,'+encodeURIComponent(mock));
const ui=read('../public/ui.js');
const game=read('../public/game.js').replaceAll("from './","from '"+new URL('../public/',import.meta.url).href);
const sim=await import('data:text/javascript,'+encodeURIComponent([game,ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted')),`
 cpu={};
 audio.start=audio.mode=audio.contact=audio.thrust=audio.stop=()=>{};
 export const cues=[];
 audio.sfx=id=>cues.push(id);
 export {pilots,s,hero,body,camera,mode,progress,engage,sync,keys,hostiles,fight,spawn,clock,stepPlayer};
 export function pose(t){choreography(T,camera,hero,body,index,t)}
`].join('\n')));
await sim.ready;
const feet=u=>u.ankles.map(a=>a.getWorldPosition(new Vector3()));
const enter=(id,map=0,from=1)=>{
 sim.cues.length=0;sim.start(sim.pilots[id],id,1,map,null,from);
 return sim.hero.userData
};
const landings=()=>sim.cues.filter(name=>name==='landing').length;
const near=(a,b,eps,label)=>assert.ok(Math.abs(a-b)<eps,label+' '+a+' vs '+b);
for(let id=0;id<4;id++){
 const u=enter(id);
 for(const aspect of [.58,1.34,2.2]){
   sim.camera.aspect=aspect;
   sim.pose(1.28);
   const shoulders=sim.body.children[0].children.filter(part=>part.children.length);
   assert.equal(shoulders.length,2);
   assert.ok(shoulders.every(a=>a.children[0].rotation.x<-.38));
   sim.pose(3.88);assert.equal(sim.body.visible,false);
   for(const joint of ['neck','torso','knee-1','knee1','arm-1','arm1','weapon']){
     const p=sim.hero.getObjectByName(joint+'Plates');
     assert.ok(p.visible&&p.position.length()<1e-6,joint+' did not latch')
   }
   sim.pose(TOUCHDOWN-.04);assert.ok(sim.hero.position.y>.17);
   sim.pose(TOUCHDOWN);assert.equal(sim.hero.position.y,0);
   assert.ok(u.thrusters.every(n=>!n.visible));
   const initial=feet(u),bend=u.legs[0].userData.knee.rotation.x;
   sim.pose(TOUCHDOWN+.095);
   assert.ok(u.body.position.y<-.29);
   assert.ok(u.legs[0].userData.knee.rotation.x>bend+.3);
   for(let frame=0;frame<=30;frame++){
     sim.pose(TOUCHDOWN+frame/100);
     feet(u).forEach((f,i)=>near(f.distanceTo(initial[i]),0,.005,'boot slid on impact'));
   }
   sim.pose(6.199);
   const position=sim.camera.position.clone(),rotation=sim.camera.quaternion.clone(),fov=sim.camera.fov;
   sim.pose(6.2);
   near(sim.camera.position.distanceTo(position),0,.001,'camera position');
   near(sim.camera.quaternion.angleTo(rotation),0,.001,'camera rotation');
   near(sim.camera.fov,fov,.001,'camera lens')
 }
 for(const hz of [30,60,144]){
   const rig=enter(id);
   for(let i=0;i<=Math.ceil(6.2*hz)&&sim.mode==='sync';i++){
     sim.sync(1/hz);
     if(sim.progress<TOUCHDOWN)assert.equal(landings(),0);
     assert.equal(sim.clock,0)
   }
   assert.equal(sim.mode,'fight');
   assert.equal(landings(),1);
   const initial=feet(rig),arms=rig.arms.map(a=>a.quaternion.clone());
   sim.stepPlayer(1/hz);
   feet(rig).forEach((f,i)=>near(f.distanceTo(initial[i]),0,.005,'boot moved at handoff'));
   rig.arms.forEach((a,i)=>near(a.quaternion.angleTo(arms[i]),0,.03,'arm moved at handoff'))
 }
}
for(const t of [0,1.4,3.38,5.83,5.98,6.19]){
 enter(1);
 sim.sync(t);sim.engage();sim.engage();
 assert.equal(landings(),1);
 assert.equal(sim.mode,'fight');
 assert.equal(sim.body.visible,false);
 assert.equal(sim.hero.position.y,0)
}
for(const from of [1,4,7,10]){
 enter(2,-1,from);sim.engage();
 assert.ok(sim.hostiles.length>0);
 sim.hostiles.forEach((e,i)=>assert.ok(e.cd>=2.35+.49*i&&e.reboost>=1.35+.51*i));
 const start=sim.hero.position.clone(),hp=sim.s.hp;
 sim.keys.add('KeyS');
 for(let tick=1;tick<=135;tick++){
   sim.fight(1/60);
   if(tick===5){
     assert.ok(sim.hero.position.distanceTo(start)>.01,'controls should be live');
     sim.keys.clear()
   }
   assert.ok(sim.hostiles.every(e=>!e.tele&&!e.rush&&(tick>78||!e.hop)));
   assert.equal(sim.s.hp,hp)
 }
}
enter(0,TRAINING);assert.equal(sim.mode,'fight');
enter(2,COVER);assert.equal(sim.mode,'fight');
enter(1,TIMED);sim.sync(5.99);assert.equal(sim.s.remaining,LIMIT);sim.engage();
assert.ok(sim.hostiles[0].hunter&&sim.hostiles[0].cd<1);
console.log('Pilot joints, armor locks, grounded landing, camera handoff, skips and solo opening passed');
