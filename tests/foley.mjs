// Real contact cue selection and voice routing on a deterministic audio clock.
// Decoder output levels are checked in tools/bake-contact.py on each export.
import {strict as assert} from 'node:assert';
import {readFile} from 'node:fs/promises';
import {contactCues} from '../public/contact-cues.js';

const starts=[], listeners={};
const param=()=>({
  value:1,max:0,cancelAndHoldAtTime(){},
  setValueAtTime(v){this.value=v;this.max=Math.max(this.max,v)},
  linearRampToValueAtTime(v){this.setValueAtTime(v)}
});
const node=props=>({...props,connect(out){this.out=out},disconnect(){this.out=null}});
let clock;
globalThis.AudioContext=class {
  constructor(){clock=this;this.state='running';this.currentTime=0}
  createGain(){return node({gain:param()})}
  createStereoPanner(){return node({pan:param()})}
  createDynamicsCompressor(){
    return node({threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()})
  }
  createBufferSource(){
    return node({
      playbackRate:param(),
      start(time,start,duration){
        starts.push({src:this,time,start,duration,gain:this.out.gain.max,pan:this.out.out.pan?.value});
      },
      stop(){this.stopped=true;this.onended?.()}
    })
  }
  decodeAudioData(data,ready){ready({duration:100})}
};
globalThis.document={hidden:false,addEventListener(k,cb){listeners[k]=cb}};
const raw=await readFile(new URL('../public/contact.mp3',import.meta.url));
assert.ok(raw.length>240000&&raw.length<750000);
globalThis.fetch=async url=>({
  ok:true, json:async()=>JSON.parse(await readFile(url)),
  arrayBuffer:async()=>url.pathname.endsWith('/contact.mp3')?raw:readFile(url)
});
const {audio}=await import('../public/audio.js');
audio.start();
await new Promise(resolve=>audio.whenReady(resolve));
// The optional contact bank must never block the main gun audition.
await new Promise(resolve=>setImmediate(resolve));
audio.mode('battle');
audio.volume('musicVolume',0);

const fire=(...args)=>{
  const offset=starts.length;
  audio.contact(...args);
  return starts.slice(offset)
};
const wait=()=>{
  clock.currentTime+=2;
  starts.splice(0).forEach(e=>e.src.onended?.())
};
let previous=0,checked=0;
for(const groups of Object.values(contactCues))for(const entries of groups)for(const [t,d] of entries){
  assert.ok(t>=previous&&d>.2);previous=t+d;checked++
}
assert.equal(checked,68);
for(let id=0;id<4;id++)for(let zone=0;zone<8;zone++)for(const kind of ['step','land','brake','parry']){
  const seen=new Set();
  let last,lastSurface;
  for(let n=0;n<5;n++){
    wait();
    const power=.1+n*.225;
    const [event,floor]=fire(kind,power,id,zone,.32);
    assert.ok(event&&contactCues[kind][kind==='parry'?0:id].some(([t])=>t===event.start));
    assert.equal(event.time,clock.currentTime);
    assert.equal(event.pan,.32);
    assert.ok(event.src.playbackRate.value>.9&&event.src.playbackRate.value<1.12);
    assert.ok(event.gain<=1&&event.gain>(last?.gain??0));
    assert.notEqual(event.start,last?.start);
    seen.add(event.start);last=event;
    if(kind==='parry')assert.equal(floor,undefined);
    else {
      assert.ok(contactCues.surface[zone].some(([t])=>t===floor.start));
      assert.notEqual(floor.start,lastSurface);
      lastSurface=floor.start;
      assert.ok(floor.gain<event.gain);
    }
    assert.equal(fire(kind,power,id,zone).length,0);
  }
  assert.ok(seen.size>=2)
}
wait();
const run=()=>fire('step',1,1,3);
const level=run()[0].gain;
wait();
audio.sfx('twin');
assert.ok(run()[0].gain<level);
wait();
const [impact]=fire('land',1,1,3);
assert.equal(run().length,0);
assert.equal(fire('brake',1,1,3).length,0);
audio.mode('paused');assert.equal(impact.src.stopped,true);assert.equal(run().length,0);
audio.mode('boss');assert.equal(run().length,2);
wait();
audio.mute(true);assert.equal(run().length,0);
audio.mute(false);audio.volume('fxVolume',0);assert.equal(run().length,0);
audio.volume('fxVolume',.5);
document.hidden=true;listeners.visibilitychange();assert.equal(run().length,0);
document.hidden=false;listeners.visibilitychange();
clock.state='suspended';assert.equal(run().length,0);
clock.state='running';assert.equal(fire('step',0,0,0).length,0);
assert.equal(fire('step',NaN,1,1).length,0);
assert.equal(fire('bad',1,0,0).length,0);
assert.equal(run().length,2);
console.log('Foley: 68 cues, all frames, floors, pressure, variation and audio lifecycle passed');
