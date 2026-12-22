// Exercise the production warning bus, not a separate approximation of it.
// Add --levels to check the shipped MP3s when ffmpeg is installed.
import {strict as assert} from 'node:assert';
import {readFile} from 'node:fs/promises';
import {makeAlarm} from '../public/alert-mix.js';
import {spatialCue} from '../public/acoustics.js';
const file=name=>new URL('../public/'+name,import.meta.url);
const info=JSON.parse(await readFile(file('iron.json')));
const region=info.alarm[0];
const near=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' vs '+b);
function buffer(n,size,hz){
  const data=Array.from({length:n},()=>new Float32Array(size));
  return {length:size,sampleRate:hz,numberOfChannels:n,duration:size/hz,getChannelData:c=>data[c]}
}
function rms(data){
  let sum=0;
  for(const v of data)sum+=v*v;
  return Math.sqrt(sum/data.length)
}
function peak(data){return data.reduce((p,x)=>Math.max(p,Math.abs(x)),0)}
for(const hz of [22050,44100,48000]){
  const blank=buffer(2,hz*4,hz);
  const cue=makeAlarm({createBuffer:buffer},blank,region);
  assert.ok(Math.abs(cue.duration-region[1])<=.501/hz);
  assert.equal(peak(blank.getChannelData(0)),0);
  assert.deepEqual(cue.getChannelData(0),cue.getChannelData(1));
  for(const at of [0,.16,.32]){
    const segment=(a,b)=>cue.getChannelData(0).slice(Math.round((at+a)*hz),Math.round((at+b)*hz));
    assert.ok(rms(segment(.01,.09))>.18);
    assert.equal(peak(segment(.14,.16)),0)
  }
  blank.getChannelData(0).fill(1);
  assert.ok(peak(makeAlarm({createBuffer:buffer},blank,region).getChannelData(0))<=.791);
  assert.equal(makeAlarm({},blank,region),null)
}

const starts=[],handlers={};
const param=()=>({
  value:1,events:[],
  setValueAtTime(v,t){this.events.push([v,t]);this.value=v},
  linearRampToValueAtTime(v,t){this.setValueAtTime(v,t)},
  cancelAndHoldAtTime(t){this.events=this.events.filter(([,at])=>at<t)}
});
const node=extra=>({...extra,connect(out){this.out=out},disconnect(){this.out=null}});
let ctx,now=0;
globalThis.performance={now:()=>now};
globalThis.document={hidden:false,addEventListener(k,cb){handlers[k]=cb}};
globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url)),arrayBuffer:async()=>url});
globalThis.AudioContext=class{
  constructor(){ctx=this;this.state='running';this.currentTime=0;this.sampleRate=44100}
  createGain(){return node({gain:param()})}
  createBuffer(...args){return buffer(...args)}
  createBiquadFilter(){return node({frequency:param(),Q:param()})}
  createStereoPanner(){return node({pan:param()})}
  createDynamicsCompressor(){
    return node({threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()})
  }
  createBufferSource(){
    return node({playbackRate:param(),start(t,offset,duration){
      if(this.loop){ctx.music=this;return}
      starts.push({src:this,t,offset,duration,peak:this.out.gain.events[1][0]})
    },stop(){this.stopped=true;this.onended?.()}})
  }
  decodeAudioData(url,cb){cb(url.pathname.endsWith('/iron.mp3')?buffer(2,44100*4,44100):{duration:100})}
};
const {audio}=await import('../public/audio.js');
audio.start();
await new Promise(resolve=>audio.whenReady(resolve));
const reset=()=>{
  audio.mode('range');starts.length=0;ctx.currentTime+=2
};
const play=(...args)=>{audio.sfx(...args);return starts.at(-1)};
const origin={x:0,z:0};
const side=x=>spatialCue({x,z:20},origin,{x:1,z:0},{x:0,z:-1},3,true);
reset();
audio.mode('battle');
await new Promise(resolve=>setImmediate(resolve));
const shot=play('twin',0,.059);
const bed=shot.src.out.out,combat=bed.out,fxBus=combat.out;
const music=ctx.music.out.out,score=music.out;
assert.equal(score.out,fxBus.out);
const t=ctx.currentTime;
const active=play('alarm',side(-24));
const filter=active.src.out.out;
assert.equal(active.offset,0);
assert.equal(active.src.playbackRate.value,1);
assert.equal(active.t,t);
assert.equal(filter.frequency.value,3100);
assert.ok(filter.out.pan.value<0);
assert.equal(filter.out.out,fxBus);
assert.ok(active.peak>.18&&active.peak<.24);
const shape=(bus,gain)=>assert.deepEqual(bus.gain.events.slice(-4),[[1,t],[gain,t+.009],[gain,t+.396],[1,t+.58]]);
shape(combat,.4);shape(score,.52);
const events=starts.length;
ctx.currentTime+=.1;
play('alarm');assert.equal(starts.length,events);
const fracture=play('shatter');
assert.equal(fracture.src.out.out,combat);
play('heavy');audio.volume('musicVolume',.3);audio.volume('fxVolume',.55);
shape(combat,.4);shape(score,.52);
near(fxBus.gain.value,.55*1.32);
near(music.gain.value,.46*.3*1.47);
ctx.currentTime+=.44;
const next=play('alarm',side(24));
assert.ok(active.src.stopped&&next.src.out.out.out.pan.value>0);
assert.equal(next.src.buffer,active.src.buffer);
assert.ok(combat.gain.events.every(([,at],i,all)=>i===0||at>=all[i-1][1]));

reset();
audio.alertMix(false);
const plain=play('alarm',side(-24));
near(plain.offset,region[0]);assert.ok(plain.peak<active.peak);
assert.equal(plain.src.out.out.out.out,bed);
assert.equal(combat.gain.events.at(-1)[0],1);
reset();
audio.alertMix(true);
const burst=Array.from({length:23},(_,i)=>[i*83,'twin',0,.083]);
audio.previewBurst(burst);play('salvo',0,.16);
assert.equal(starts.length,24);
assert.equal(play('alarm').offset,0);
assert.equal(starts.length,25);
assert.equal(starts.filter(s=>!s.src.stopped).length,24);
reset();
const first=play('alarm');
audio.previewBurst(burst);
play('salvo',0,.16);assert.equal(starts.length,25);
assert.ok(!first.src.stopped);
assert.equal(starts.filter(s=>!s.src.stopped).length,24);
reset();
ctx.state='suspended';play('alarm');
for(let i=0;i<20;i++)play('twin',0,.083);
ctx.state='running';ctx.onstatechange();
assert.ok(starts.some(e=>e.src.buffer===first.src.buffer));
reset();
ctx.state='suspended';play('alarm');now+=500;
ctx.state='running';ctx.onstatechange();assert.equal(starts.length,0);

for(const close of [()=>audio.stop('alarm'),()=>audio.mode('paused'),()=>audio.mode('end'),
  ()=>audio.mode('range'),()=>audio.mute(true),()=>audio.volume('fxVolume',0),
  ()=>{document.hidden=true;handlers.visibilitychange()}]){
  reset();const alarm=play('alarm');ctx.currentTime+=.08;
  close();assert.ok(alarm.src.stopped);
  for(const n of [combat,score])assert.deepEqual(n.gain.events.at(-1),[1,ctx.currentTime+.04]);
  audio.mute(false);audio.volume('fxVolume',.85);document.hidden=false;handlers.visibilitychange()
}
console.log('Alert mix: timing, mono compatibility, directional filtering, saturation, unlock and cleanup passed');

if(process.argv.includes('--levels')){
  // Compare a fixed, centred volley and alarm before the main compressor.
  // This is a digital mono check, not a phone speaker measurement.
  const {execFileSync}=await import('node:child_process');
  const {fileURLToPath}=await import('node:url');
  const {addAction}=await import('../public/acoustics.js');
  const hz=44100;
  function decode(name,length){
    const raw=execFileSync('ffmpeg',['-v','error','-i',fileURLToPath(file(name)),'-t',String(length),
      '-ac','2','-ar',String(hz),'-f','f32le','pipe:1'],{maxBuffer:5000000});
    const pcm=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4);
    const samples=buffer(2,pcm.length/2,hz);
    for(let c=0;c<2;c++){
      const channel=samples.getChannelData(c);
      for(let i=0;i<channel.length;i++)channel[i]=pcm[i*2+c]
    }
    return samples
  }
  const bank=decode('iron.mp3',4),guns=decode('ordnance.mp3',10);
  const gunCues=JSON.parse(await readFile(file('ordnance.json')));
  addAction(guns,gunCues);
  const enhanced=makeAlarm(ctx,bank,region);
  const size=Math.round(.4*hz);
  const mono=(src,i)=>(src.getChannelData(0)[i]+src.getChannelData(1)[i])*.5;
  const old=new Float32Array(size),fresh=new Float32Array(size),shots=new Float32Array(size);
  for(let i=0;i<size;i++){
    old[i]=mono(bank,i+Math.round(region[0]*hz))*.239;
    fresh[i]=mono(enhanced,i)*.239
  }
  assert.ok(peak(fresh)<=peak(old));
  // Twelve fixed variants at 59 ms, including 295 ms of preceding fire.
  reset();
  for(let n=0;n<12;n++){
    const [offset]=gunCues.twin[n],start=Math.round((n-5)*.059*hz),base=Math.round(offset*hz);
    const voice=play('twin',0,.059),tail=voice.src.out.gain.events.at(-2)[0];
    for(let i=Math.max(0,start);i<size;i++){
      const t=(i-start)/hz;
      if(t>=.669)break;
      const gain=n?voice.peak+(tail-voice.peak)*Math.min(1,Math.max(0,(t-.051)/.044)):voice.peak;
      shots[i]+=mono(guns,base+i-start)*gain*Math.min(1,t/.002,(.669-t)/.014)
    }
    ctx.currentTime+=.059
  }
  const duck=shots.map((x,i)=>x*(.4+.6*Math.max(0,1-i/(hz*.009))));
  // Sum power in the 500–3500 Hz bins of each 20 ms Hann window.
  function power(data){
    let sum=0;
    const length=hz/50;
    for(let start=0;start<size;start+=length)for(let k=10;k<=70;k++){
      let a=0,b=0;
      for(let j=0;j<length;j++){
        const phase=2*Math.PI*j/length;
        const sample=data[start+j]*(.5-.5*Math.cos(phase));
        a+=sample*Math.cos(phase*k);b+=sample*Math.sin(phase*k)
      }
      sum+=a*a+b*b
    }
    return sum
  }
  const db=(signal,noise)=>10*Math.log10(power(signal)/power(noise));
  const before=db(old,shots),after=db(fresh,duck);
  assert.ok(after-before>8);
  console.log('500–3500 Hz mono alarm-to-burst ratio (dB), before → after:',before.toFixed(2),after.toFixed(2),
    'mono alarm peaks',peak(old).toFixed(3),peak(fresh).toFixed(3))
}
