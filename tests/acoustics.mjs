// Test the real mixer on a controllable Web Audio clock. No game timers.
import {strict as assert} from 'node:assert';
import {readFile} from 'node:fs/promises';
import {spatialCue,makeCasing,addAction} from '../public/acoustics.js';
const pos=(x=0,z=0,y=0)=>({x,y,z});
const cue=(s,zone=0,wall=false)=>spatialCue(s,pos(),pos(2),pos(0,-.4,1),zone,wall);
const right=cue(pos(10)),left=cue(pos(-10)),front=cue(pos(0,-10)),back=cue(pos(0,10));
const far=cue(pos(0,-36)),covered=cue(pos(10),3,true);
assert.equal(right.pan,-left.pan);
assert.ok(right.pan>.8&&cue(pos(.4)).pan<.2);
assert.ok(back.rear===1&&front.rear===0&&back.cutoff<front.cutoff*.5);
assert.ok(far.gain<front.gain&&far.cutoff<front.cutoff);
assert.ok(covered.gain<right.gain&&covered.cutoff<2000&&covered.pan<right.pan);
assert.equal(cue(pos(0,0,12)).distance,12);
assert.equal(cue(pos(),-1).zone,0);
assert.equal(cue(pos()).gain,1);
assert.equal(spatialCue(pos(3),pos(),pos(-1),pos(0,1)).pan,left.pan);
assert.equal(spatialCue(pos(0,3),pos(),pos(0,1),pos(1)).pan,right.pan);

const starts=[],listeners={};
const param=()=>({
  events:[],value:1,cancelAndHoldAtTime(){},
  setValueAtTime(v,t){this.value=v;this.events.push([v,t])},
  linearRampToValueAtTime(v,t){this.setValueAtTime(v,t)}
});
const node=(props={})=>({...props,outputs:[],connect(out){this.outputs.push(out)},disconnect(){this.outputs=[]}});
const clocks=[];
globalThis.AudioContext=class {
  constructor(){clocks.push(this);this.state='running';this.currentTime=0;this.sampleRate=44100}
  createGain(){return node({gain:param()})}
  createStereoPanner(){return node({pan:param()})}
  createDelay(){return node({delayTime:param()})}
  createBiquadFilter(){return node({frequency:param(),Q:param()})}
  createDynamicsCompressor(){return node({threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()})}
  createBuffer(n,size,hz){
    const channels=Array.from({length:n},()=>new Float32Array(size));
    return {numberOfChannels:n,duration:size/hz,sampleRate:hz,getChannelData:i=>channels[i]}
  }
  createBufferSource(){
    return node({
      playbackRate:param(),
      start(t,offset,duration){
        if(this.loop)return;
        const [gain]=this.outputs,[out]=gain.outputs;
        const filter=out.type==='lowpass'?out:null;
        const pan=filter?filter.outputs[0]:out;
        starts.push({src:this,t,offset,duration,gain,filter,pan,delay:pan.outputs[1],peak:gain.gain.events[1][0]});
      },
      stop(){this.stopped=true;this.onended?.()}
    })
  }
  decodeAudioData(data,ready){ready({duration:100})}
};
globalThis.document={hidden:false,addEventListener(k,cb){listeners[k]=cb}};
globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url)),arrayBuffer:async()=>new ArrayBuffer(1)});
const {audio}=await import('../public/audio.js');
assert.equal(audio.canPlay(),false);
audio.start();
const [clock]=clocks;
await new Promise(resolve=>audio.whenReady(resolve));
assert.ok(audio.canPlay());
const reset=()=>{audio.mode('range');starts.length=0;clock.currentTime+=2};
const play=(...args)=>{audio.sfx(...args);return starts.at(-1)};

// Check the generated PCM and every type of surface, independently of Web
// Audio routing. Neither the percussion nor the field recording can clip.
const amplitude=data=>data.reduce((peak,v)=>Math.max(peak,Math.abs(v)),0);
const action=clock.createBuffer(2,44100,44100);
addAction(action,{twin:[[.1,.6]],salvo:[[.7,.3]]});
for(let i=0;i<2;i++){
  const samples=action.getChannelData(i);
  assert.equal(amplitude(samples.slice(0,4410)),0);
  assert.ok(amplitude(samples.slice(4410,8000))>.12);
  assert.ok(amplitude(samples.slice(32000))>.12);
  assert.ok(amplitude(samples)<1)
}
const timbres=new Set();
for(let z=0;z<8;z++){
  const samples=makeCasing(clock,z).getChannelData(0);
  timbres.add(samples[4]);
  assert.ok(amplitude(samples)<1&&amplitude(samples)>.4);
  assert.ok(amplitude(samples.slice(6500))>.02&&amplitude(samples.slice(-100))<.01)
}
assert.equal(timbres.size,8);

reset();
const enemy=play('enemy',right);
assert.equal(enemy.pan.pan.value,right.pan);
assert.equal(enemy.filter.frequency.value,right.cutoff);
assert.equal(enemy.delay.delayTime.value,.023);
reset();
for(const n of [enemy.src,enemy.gain,enemy.filter,enemy.pan,enemy.delay])assert.equal(n.outputs.length,0);
const distant=play('enemy',covered);
assert.ok(distant.peak<enemy.peak);
assert.equal(distant.filter.frequency.value,covered.cutoff);
assert.equal(distant.delay.delayTime.value,.038);
reset();
audio.contact('land',1,2,3,covered);
assert.equal(starts.length,2);
for(const e of starts){
  assert.equal(e.pan.pan.value,covered.pan);
  assert.equal(e.filter.frequency.value,covered.cutoff)
}
reset();
const a=play('casing',left);
clock.currentTime+=.1;
assert.equal(play('casing',right).src.buffer,a.src.buffer);
clock.currentTime+=.1;
assert.notEqual(play('casing',covered).src.buffer,a.src.buffer);
assert.ok(a.duration<.32);

// The game may deliver a batch of shots in a late frame. Exactly one source
// per real launch, bounded latency, and no new shot from a held audio loop.
for(const fps of [7,15,30,60,144])for(const [name,period] of [['twin',.083],['twin',.059],['salvo',.16],['launch',.06]]){
  reset();
  const at=clock.currentTime;
  let n=0;
  for(let frame=0;frame<=fps*2;frame++){
    clock.currentTime=at+frame/fps;
    while(n*period<=frame/fps){
      const event=play(name,n%2?left:right,name==='launch'?0:period);
      assert.equal(starts.length,++n);
      assert.ok(!event.src.loop&&event.t>=clock.currentTime&&event.t<=clock.currentTime+.049);
      if(n>1)assert.ok(event.t>starts[n-2].t);
      assert.ok(starts.filter(e=>!e.src.stopped).length<=(name==='twin'?7:4))
    }
  }
  assert.ok(starts[0].peak>starts[6].peak);
  clock.currentTime+=.55;
  assert.equal(play(name,right,period).peak,starts[0].peak)
}
reset();
const shots=Array.from({length:23},(_,i)=>[220+i*83+(i>=15?367:0),'twin',i%2?-.15:.15,.083]);
assert.equal(audio.previewBurst(shots),true);
assert.deepEqual(starts.map(s=>s.t),shots.map(([ms])=>clock.currentTime+ms*.001));
assert.equal(starts[0].peak,starts[15].peak);
audio.stop('twin');
assert.ok(starts.every(e=>e.src.stopped));
reset();
audio.previewBurst(shots);
audio.mode('menu');
assert.ok(starts.every(e=>e.src.stopped));
for(const stop of [()=>audio.mute(true),()=>audio.mode('paused'),()=>audio.volume('fxVolume',0),
  ()=>{document.hidden=true;listeners.visibilitychange()}]){
  reset();
  play('twin',left,.083);play('casing',right);
  stop();
  assert.ok(!audio.canPlay()&&!audio.previewBurst(shots)&&starts.every(s=>s.src.stopped));
  play('launch',left);assert.equal(starts.length,2);
  audio.mute(false);audio.volume('fxVolume',.85);document.hidden=false;listeners.visibilitychange();
}
console.log('Acoustics: directional mix, 8 surfaces, voice limits, 7–144 Hz cadence, preview and cleanup passed');
