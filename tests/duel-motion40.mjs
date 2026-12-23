// Drive the real rival rig with a 15 Hz source and independent display clock.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Vector3} from '../public/three.module.js';
import {audio} from '../public/audio.js';
import {createMech} from '../public/mech.js';
import {setCity,blocked} from '../public/cover.js';
import {makeDuel,acceptPose,stepRival,resetRival,armorFactor} from '../public/duel-motion.js';

globalThis.devicePixelRatio=1;
const harness=fs.readFileSync(new URL('./battle.mjs',import.meta.url),'utf8');
const dom=harness.match(/let noop=[\s\S]*?(?=const prog=)/)[0];
await import('data:text/javascript,'+encodeURIComponent(dom));
const noop=()=>{},player=new Vector3(0,4,20);
audio.start=audio.mode=audio.sfx=audio.thrust=audio.stop=noop;
function rig(x=0,z=0){
 const d=makeDuel({rival:{type:1,tint:'#7bedff'}});
 const mesh=createMech(1),pos=mesh.position,events=[];
 mesh.userData.assemble(1);pos.set(x,0,z);
 d.unit={mesh,size:1,radius:1.28,hp:100,max:100,hit:0,stun:0,alive:true};
 const fx={burst:noop,exhaust:noop},sig={emit:kind=>events.push(kind),tracer:noop};
 let time=0;
 function send(n,data={}){acceptPose(d,{n,x,y:0,z,yaw:0,...data})}
 function tick(dt=1/60){
  time+=dt;
  stepRival(d,dt,time,player,fx,sig,0,()=>events.push('block'))
 }
 return {d,pos,mesh,events,send,tick}
}

for(const hz of [30,60,144])for(const relay of [false,true]){
 const {mesh,send,tick,pos}=rig();
 mesh.rotation.y=Math.PI-.01;
 const frames=[];
 for(let i=0;i<60;i++){
  // Lost poses and delayed duplicates on the peer channel. A slower
  // relay sometimes only offers the latest of every three snapshots.
  if(relay?i%3:i%8===3)continue;
  const lag=relay?[.12,.18,.15,.09][i/3%4]:[.02,.115,.02,.03,.04,.03,.05][i%7];
  frames.push({i,at:i/15+lag},{i,at:i/15+lag+.17})
 }
 frames.sort((a,b)=>a.at-b.at);
 let maxError=0,rms=0,count=0;
 for(let frame=0;frame<4*hz;frame++){
  const time=frame/hz;
  while(frames[0]?.at<=time){
   const {i}=frames.shift();
   send(i+1,{x:i*.8,yaw:i%2?Math.PI-.02:-Math.PI+.02})
  }
  const prev=pos.x;
  tick(1/hz);
  const speed=(pos.x-prev)*hz;
  assert.ok(speed>=-1e-6&&speed<=78.001,'continuous forward motion');
  assert.ok(Math.abs(mesh.rotation.y-Math.PI)<.03,'short turn at the yaw seam');
  if(time>1){
   maxError=Math.max(maxError,Math.abs(pos.x-12*time));
   rms+=(speed-12)**2;count++
  }
 }
 rms=Math.sqrt(rms/count);
 const label=(relay?'Relay':'Peer')+' at '+hz+' Hz';
 assert.ok(maxError<(relay?3.8:1.8),label+' should stay near the true pose');
 assert.ok(rms<(relay?3.5:1.3),label+' should preserve a steady gait');
 console.log(label+' speed RMS error '+rms.toFixed(2)+' m/s, peak lag '+maxError.toFixed(2)+' m')
}

{
 const {d,pos,send,tick,events}=rig();
 send(1);for(let i=0;i<4;i++)tick();
 send(2,{x:4,f:7,b:1,e:1,j:1});
 tick();
 assert.deepEqual(events,['block','vortex','rail']);
 assert.equal(armorFactor(d),0);
 const age=d.age;
 send(2,{x:44,b:2});send(1,{x:-40,b:3});send(3,{x:NaN});send(2.5);
 assert.equal(d.age,age);
 assert.equal(d.input.n,2);
 for(let i=0;i<60;i++){tick();assert.ok(pos.x<9.71,'bounded boost prediction')}
 assert.ok(Math.abs(pos.x-4)<.01);
 assert.equal(armorFactor(d),1);
 assert.ok(!d.remote.dashing&&!d.remote.firing);
 assert.ok(d.drag>0);
 resetRival(d);
 send(2,{b:20});
 assert.ok(d.recovering&&!d.drag&&!d.anchor);
 for(let i=0;i<150;i++)tick();
 const resumed={x:44,b:7,e:2,g:1,j:3,k:1};
 send(53,resumed);tick();
 assert.ok(!d.recovering&&pos.x>4&&pos.x<5.31);
 assert.equal(events.length,3,'actions during outage must not replay');
 send(54,{...resumed,b:8});tick();
 send(55,{x:44});tick();send(56,{...resumed,b:8});tick();
 for(let i=0;i<60;i++)tick();
 assert.deepEqual(events,['block','vortex','rail','rail']);
 assert.ok(Math.abs(pos.x-44)<.01);
 send(57,{x:52,j:10,b:15});tick();
 assert.equal(events.length,4,'implicit recovery baseline')
}

{
 const {send,tick,pos,events}=rig(68);
 send(1,{y:6});for(let i=0;i<10;i++)tick();
 send(2,{x:71.95,y:8.5});
 for(let i=0;i<20;i++){
  tick();
  assert.ok(Math.hypot(pos.x,pos.z)<=72.001&&pos.y<=8.5,'prediction stays in bounds')
 }
 send(3,{x:-25,b:1,j:2});const before=pos.clone();
 tick(2.5);
 assert.ok(pos.distanceTo(before)<=3.121,'large frame gap cannot warp a pilot');
 assert.deepEqual(events,[],'discard actions from a suspended frame')
}

{
 setCity(true);
 const {pos,send,tick}=rig(-25,11);
 send(1);tick();send(55,{x:-4});
 for(let i=0;i<120;i++){
  const prev=pos.clone();tick();
  assert.ok(!blocked(prev,pos,1.19),'recovery through a street, clear of buildings');
  assert.ok(pos.distanceTo(prev)<=1.301,'no teleport across the block')
 }
 assert.ok(pos.distanceTo(new Vector3(-4,0,11))<.15,'reached opposite side');
 setCity(false)
}
console.log('Rival interpolation, lost packets and reconnect action baseline passed');
