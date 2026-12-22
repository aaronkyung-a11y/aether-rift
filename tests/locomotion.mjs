// Drive the actual input and lock-on code, then measure sole movement in world
// space. Root velocity alone would also pass with the old forward-only walk.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {Vector3} from '../public/three.module.js';
import {createMech} from '../public/mech.js';
import {combatMotion,groundEvents} from '../public/combat-motion.js';

process.chdir(fileURLToPath(new URL('../public/',import.meta.url)));
const harness=fs.readFileSync(new URL('./battle.mjs',import.meta.url),'utf8');
const dom=harness.match(/let noop=[\s\S]*?(?=const prog=)/)?.[0];
assert.ok(dom?.includes('globalThis.document'));
globalThis.devicePixelRatio=1;
await import('data:text/javascript,'+encodeURIComponent(dom));
const ui=fs.readFileSync('ui.js','utf8');
const pilots=ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted'));
const game=fs.readFileSync('game.js','utf8').replaceAll("from './","from '"+pathToFileURL(process.cwd()).href+"/");
const temp=fs.mkdtempSync(join(tmpdir(),'rift-walk-'));
const script=join(temp,'sim.mjs');
let sim;
try{
 fs.writeFileSync(script,[game,pilots,`
   cpu={};
   audio.start=audio.mode=audio.sfx=audio.thrust=audio.stop=()=>{};
   export {pilots,hero,keys,touch,target,s,camera};
   export function roof(){
     start({...pilots[2],crit:0},2,1,3);engage();
     const foe=hostiles[0];hostiles=[foe];
     foe.hp=foe.max=1e6;foe.stun=10;
     here().set(-14.55,6,27.8);
     foe.mesh.position.set(-3,0,12);
     yaw=Math.atan2(11.55,15.8);lock(foe);track(1,true)
   }
   export function opponent(online){
     if(online){
       start(pilots[0],0,1,0,{slot:0,rival:pilots[1],snapshot:()=>{}});
       return duel.unit.mesh;
     }
     start(pilots[1],1,1,0);engage();
     const unit=hostiles[0];hostiles=[unit];
     here().set(0,0,0);unit.mesh.position.set(0,0,-15);
     unit.cd=unit.reboost=100; // orbit without attacking or boosting
     return unit.mesh;
   }
   export function setup(id,angle){
     start(pilots[id],id,1,0);engage();
     yaw=angle;here().set(0,0,0);
     const foe=hostiles[0];
     for(const e of hostiles)e.stun=10;
     foe.mesh.position.copy(camForward()).multiplyScalar(34);
     foe.hp=foe.max=1e6;
     lock(foe);track(1,true)
   }
   export function tick(dt){worldTime+=dt;fight(dt)}
 `].join('\n'));
 sim=await import(pathToFileURL(script));await sim.ready;
}finally{fs.rmSync(temp,{recursive:true,force:true})}

const span=values=>Math.max(...values)-Math.min(...values);
const dt=1/90;
function sampleFeet(unit,trace,delta,depth=.335){
 const heading=delta.clone().normalize();
 for(const [k,ankle] of unit.userData.ankles.entries()){
   const sole=ankle.localToWorld(new Vector3(0,-depth,0)).sub(unit.position);
   trace[k].push({sole,heading});
 }
}
function checkSteps(trace,context){
 for(const steps of trace){
   const heights=steps.map(a=>a.sole.y);
   const stride=span(steps.map(a=>a.sole.dot(a.heading)));
   const drift=span(steps.map(a=>a.sole.x*a.heading.z-a.sole.z*a.heading.x));
   // The signed area of the sole path, projected onto actual travel, must
   // be positive. The foot overtakes the chassis during its raised phase
   // and travels back relative to it during ground contact, even in reverse.
   const avg=steps.reduce((s,t)=>s+t.sole.y,0)/steps.length;
   let phase=0;
   for(let i=1;i<steps.length;i++){
     const curr=steps[i],prev=steps[i-1];
     const movement=curr.sole.clone().sub(prev.sole);
     phase+=((curr.sole.y+prev.sole.y)*.5-avg)*movement.dot(curr.heading);
   }
   assert.ok(span(heights)>.12,context+' each foot must lift');
   assert.ok(Math.abs(Math.min(...heights))<.06,context+' each foot must contact the floor');
   assert.ok(stride>.45&&stride>drift,context+' step must follow the travel direction');
   assert.ok(phase>.08,context+' lift on advance, settle on return');
 }
}
function walk(id,command,angle=0,stick=false){
 const context=sim.pilots[id].name+' / '+command;
 sim.setup(id,angle);
 const x=Number(command.includes('D'))-Number(command.includes('A'));
 const z=Number(command.includes('W'))-Number(command.includes('S'));
 if(stick){
   sim.touch.x=x/Math.hypot(x,z);
   sim.touch.y=-z/Math.hypot(x,z);
 }else for(const code of command)sim.keys.add('Key'+code);
 const root=sim.hero,dir=new Vector3(x,0,-z).normalize().applyAxisAngle(new Vector3(0,1,0),-angle);
 const trace=[[],[]];
 const facing=new Vector3(),to=new Vector3();
 for(let n=0;n<120;n++){
   const from=root.position.clone();
   // Enemies apply recoil later in the same simulation tick.
   to.copy(sim.target.mesh.position);
   sim.tick(dt);
   root.updateMatrixWorld(true);
   const delta=root.position.clone().sub(from);
   assert.ok(delta.dot(dir)>0,context+' input');
   root.getWorldDirection(facing);
   to.sub(root.position).setY(0).normalize();
   assert.ok(facing.dot(to)>.99999,context+' lock-on heading');
   if(n>=24)sampleFeet(root,trace,delta);
 }
 checkSteps(trace,context);
}
for(const id of [0,1,2,3]){
 for(const command of ['A','D','W','S'])walk(id,command);
 walk(id,'DW',.43);
 walk(id,'AS',-.55,true);
 if(id===2)walk(id,'DJ',.16);
}
// Reconstruct an opponent's side-step from the sampled trajectory alone.
// The remote packet deliberately contains no strafe input.
for(const online of [false,true]){
 const unit=sim.opponent(online),trace=[[],[]];
 for(let n=0;n<189;n++){
   if(online&&n%6===0){
     sim.receiveDuel({n:1+n/6,x:n/10,y:0,z:-13,yaw:0,f:0,a:0,d:0,h:0});
   }
   const from=unit.position.clone();sim.tick(dt);unit.updateMatrixWorld(true);
   if(n>=25)sampleFeet(unit,trace,unit.position.clone().sub(from),online?.335:.282);
 }
 checkSteps(trace,online?'duel':'AI');
}
console.log('Directional locomotion and lock-on checks passed');

// Start with only the inside foot on the roof, then reverse under fire.
for(const hz of [60,90,144]){
 sim.roof();
 for(let i=0;i<hz/2;i++)sim.tick(1/hz);
 assert.equal(sim.s.vy,0);assert.equal(sim.hero.position.y,6);
 const foe=sim.target;
 sim.keys.add('KeyJ');sim.keys.add('ShiftLeft');sim.keys.add('KeyW');sim.keys.add('KeyD');
 let maxDist=0;
 for(let n=0;n<hz*.83;n++){
   if(n===Math.ceil(.15*hz)){
     sim.keys.delete('ShiftLeft');sim.keys.delete('KeyW');sim.keys.delete('KeyD');sim.keys.add('KeyS')
   }
   const pos=sim.camera.position.clone();
   sim.tick(1/hz);
   maxDist=Math.max(maxDist,pos.distanceTo(sim.camera.position)*hz);
   assert.ok(sim.target===foe&&sim.s.firing,'keep lock and fire during reversal');
   assert.ok(sim.s.aimPoint.toArray().every(Number.isFinite))
 }
 assert.ok(foe.hp<foe.max&&maxDist<86,'continuous shots and camera '+maxDist);
 assert.ok(sim.hero.position.y<1,'return to street')
}
console.log('District 9 diagonal boost, reversal, aim and fire passed at 60/90/144 Hz');

// Check the same articulated feet as the hangar on both sides. X must
// change order, with one boot passing in front and one behind the hips.
function crossover(id,hz,dir){
 const dt=1/hz,frame=createMech([0,1,4,5][id]),u=frame.userData;
 u.assemble(1);
 const v=new Vector3(),aimPoint=new Vector3(0,4,30),goal=new Vector3();
 const speed=sim.pilots[id].speed;
 const state={v,aimPoint,strafe:0,thrust:0,slash:0,chain:0,ult:0,side:0,boostKick:0,dmg:0};
 let last=0,pass=0,strikes=0;
 for(let i=0;i<3.2*hz;i++){
   const t=i*dt;
   if(t<1.3)goal.set(dir*.66,0,0);
   else if(t<1.9)goal.set(-dir,0,0);
   else if(t<2.6)goal.set(-dir*Math.sqrt(.75),0,-.5);
   else goal.set(0,0,0);
   v.lerp(goal.multiplyScalar(speed),1-Math.exp(-10*dt));
   state.strafe=-v.x/speed;
   const old=frame.position.clone();frame.position.addScaledVector(v,dt);
   combatMotion(frame,id,state,dt,old);frame.updateMatrixWorld(true);
   const [a,b]=u.ankles.map(ankle=>ankle.getWorldPosition(new Vector3()));
   const [k,l]=u.legs.map(leg=>leg.userData.knee.getWorldPosition(new Vector3()));
   assert.ok(a.distanceTo(b)>.75&&k.distanceTo(l)>.72,'boots and knees clear on reversal');
   assert.ok(Math.min(a.y,b.y)>.30,'feet above ground');
   if(t<.09)assert.ok(a.x<b.x,'no crossover on a tap');
   if(t>.45&&t<1.3){
     assert.ok(dir*(a.z-b.z)>1.15,'trailing foot passes in front');
     assert.ok(u.torso.getWorldDirection(new Vector3()).z>.99,'keep chest on target');
     assert.ok(dir*u.body.rotation.y>.65,'hips turn toward travel');
     const order=Math.sign(b.x-a.x);
     if(last&&order!==last)pass++;
     last=order;
     if(groundEvents(frame).step)strikes++;
   }
 }
 assert.ok(pass>=2&&strikes>=2,'sustained steps must alternate');
 assert.ok(Math.abs(u.body.rotation.y)<.01,'neutral pelvis after stopping');
}
for(const id of [0,1,2,3])for(const hz of [30,90,144])for(const dir of [-1,1])crossover(id,hz,dir);
console.log('Crossover, clearance, aiming, reversal and stop passed for all four frames at 30/90/144 Hz');
