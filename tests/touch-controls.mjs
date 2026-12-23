// Exercise real mobile input listeners, including interrupted and overlapping holds.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {bindTouchControls,stickVector,touchSensitivity} from '../public/touch-controls.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} vs ${b}`);
for(let i=0;i<16;i++){
 const x=Math.cos(i*Math.PI/8),y=Math.sin(i*Math.PI/8);
 let prev=0;
 for(let d=0;d<=140;d++){
  const out=stickVector(x*d,y*d,100),v=Math.hypot(out.x,out.y);
  if(d<=14)near(v,0);
  if(d===50)assert.ok(v>0&&v<.4);
  if(d>=100)near(v,1);
  assert.ok(v>=prev-1e-9);prev=v;
  near(out.x,x*v);near(out.y,y*v)
 }
}

process.chdir(fileURLToPath(new URL('../public/',import.meta.url)));
globalThis.devicePixelRatio=1;
const harness=fs.readFileSync(new URL('./battle.mjs',import.meta.url),'utf8');
await import('data:text/javascript,'+encodeURIComponent(harness.match(/let noop=[\s\S]*?(?=const prog=)/)[0]));
const $=id=>document.getElementById(id),listeners={};
window.addEventListener=(event,fn)=>{listeners[event]=fn};
const html=fs.readFileSync('../game.html','utf8');
const buttons=[...html.matchAll(/data-pref="(\w+)" value="(\w+)"/g)].map(([,pref,value])=>({
 dataset:{pref},value,setAttribute(key,state){this[key]=state}
}));
assert.equal(buttons.length,8);
$('touchSettings').querySelectorAll=()=>buttons;
$('game').classList.toggle=(name,v)=>{$('game')[name]=v};
$('game').style.setProperty=(name,v)=>{$('game').style[name]=v};
const choose=(key,value)=>buttons.find(b=>b.dataset.pref===key&&b.value===value).onclick();
const bind=()=>bindTouchControls($,()=>{});
const saved=new Map();
globalThis.localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
saved.set('rift-touch-controls','{');
bind();assert.equal(touchSensitivity,1);
choose('attack','left');choose('size','large');choose('aim','slow');
bind();
assert.equal($('game').leftFire,true);assert.equal($('stickSide').textContent,'오른쪽 조이스틱');
assert.equal($('game').style['--touchScale'],1.15);assert.equal(touchSensitivity,.72);
assert.equal(buttons.filter(b=>b['aria-pressed']==='true').length,3);
saved.set('rift-touch-controls','{"attack":"right","size":"__proto__","aim":64}');
bind();assert.equal($('game').leftFire,false);assert.equal(touchSensitivity,1);
assert.equal($('game').style['--touchScale'],1);
globalThis.localStorage.setItem=()=>{throw new Error('blocked')};
choose('size','small');assert.equal($('game').style['--touchScale'],.9);
assert.match($('touchSaved').textContent,/이번 실행/);

const ui=fs.readFileSync('ui.js','utf8');
const pilots=ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted'));
const game=fs.readFileSync('game.js','utf8').replaceAll("from './","from '"+pathToFileURL(process.cwd()).href+"/");
const temp=fs.mkdtempSync(join(tmpdir(),'rift-touch-')),script=join(temp,'sim.mjs');
let sim;
try{
 fs.writeFileSync(script,[game,pilots,`
  cpu={};draw=()=>{};
  audio.start=audio.mode=audio.sfx=audio.contact=audio.thrust=audio.stop=()=>{};
  export {pilots,s,engage,mode,keys,touch,yaw,triggerDrag,reverseField,pressEvents,joystickId};
 `].join('\n'));
 sim=await import(pathToFileURL(script));await sim.ready;
}finally{fs.rmSync(temp,{recursive:true,force:true})}

const pointer=(id,type,pointerId,x=54,y=54,pointerType='touch')=>{
 const fn=id?$(id).ev[type]||$(id)['on'+type]:listeners[type];
 fn({type,pointerId,clientX:x,clientY:y,pointerType,button:0,preventDefault(){}})
};
const pad=(...args)=>pointer('joystick',...args),fire=(...args)=>pointer('shootBtn',...args);
const key=(event,code='KeyJ')=>listeners[event]({code,preventDefault(){}});
const launch=id=>{
 sim.start(sim.pilots[id],id,1,0);
 if(sim.mode==='sync')sim.engage();
 assert.equal(sim.mode,'fight')
};
pad('pointerdown',1,100,54);assert.equal(sim.joystickId,null);
launch(1);
pad('pointerdown',1,57,54);near(sim.touch.x,0);
pad('pointerdown',2,0,0);pad('pointerup',2);
pad('pointermove',1,108,54);near(sim.touch.x,1);
pointer('boostBtn','pointerdown',2);fire('pointerdown',3);
assert.ok(sim.keys.has('ShiftLeft')&&sim.keys.has('KeyJ')&&sim.s.charge>0);
fire('pointerdown',4);fire('pointermove',4,250);
fire('pointerup',3);
assert.equal(sim.triggerDrag.id,4);assert.ok(sim.s.charge>0);
const yaw=sim.yaw;
fire('pointermove',4,253);near(sim.yaw,yaw);
fire('pointermove',4,280);assert.ok(sim.yaw>yaw);
pointer('boostBtn','lostpointercapture',2);assert.ok(!sim.keys.has('ShiftLeft'));
fire('pointercancel',4);fire('lostpointercapture',4);
assert.equal(sim.s.charge,0);assert.equal(sim.s.gcd,0);near(sim.touch.x,1);
assert.equal(sim.triggerDrag,null);assert.equal(sim.keys.size,0);
pointer(null,'pointerup',1);near(sim.touch.x,0);
innerWidth=360;innerHeight=900;
for(const flip of [1,-1]){
 if(flip===-1)sim.reverseField();
 pad('pointerdown',5,54,54+flip*48);near(sim.touch.x,1);near(sim.touch.y,0);
 pad('pointermove',5,54+flip*48,54);near(sim.touch.x,0);near(sim.touch.y,-1);
 pad('pointercancel',5);near(sim.touch.y,0)
}
innerWidth=900;innerHeight=360;
const pan=(kind,aim)=>{
 choose('aim',aim);
 const start=sim.yaw;
 pointer('scene','pointerdown',6,40,40,kind);
 pointer('scene','pointermove',6,70,40,kind);
 pointer('scene','pointercancel',6,70,40,kind);
 return sim.yaw-start
};
near(pan('mouse','slow'),pan('mouse','fast'));
near(pan('touch','slow')/.72,pan('touch','fast')/1.32);
key('keydown');fire('pointerdown',7);key('keyup');
assert.ok(sim.keys.has('KeyJ')&&sim.s.charge>0);
key('keydown');fire('pointerup',7);
assert.ok(sim.keys.has('KeyJ')&&sim.s.charge>0);
key('keyup');assert.ok(!sim.keys.has('KeyJ')&&sim.s.gcd>0&&sim.s.charge===0);
launch(0);fire('pointerdown',8);sim.s.buffer=.2;pointer(null,'pointercancel',8);
assert.equal(sim.s.buffer,0);
fire('pointerdown',9);pad('pointerdown',10,0,0);key('keydown','Space');
listeners.blur();
assert.equal(sim.keys.size,0);assert.equal(sim.pressEvents.size,0);assert.equal(sim.triggerDrag,null);
assert.equal(sim.joystickId,null);near(sim.touch.x,0);near(sim.touch.y,0);
console.log('Touch controls: radial response, layout and settings, rotated aim, fire handoff, boost, cancel, keyboard and blur passed');
