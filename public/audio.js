import {addAction,makeCasing,reflection} from './acoustics.js';
import {makeAlarm} from './alert-mix.js';
import {contactCues} from './contact-cues.js';

// The ordnance bank layers two Mirelo sound effects with mechanical action,
// outdoor reflections and the original weapon cues. Playback starts on input.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const now=()=>performance.now()*.001;
const read=async (name,json=false)=>{
  try{
    const response=await fetch(new URL(name,import.meta.url),{priority:/^(iron|ordnance)\./.test(name)?'high':'low'});
    if(!response.ok)return null;
    return await (json?response.json():response.arrayBuffer());
  }catch{return null}
};
let ordnanceDownload=Promise.all([read('ordnance.json',true),read('ordnance.mp3')]);
let guns,gunCues,ready;
const casings=new Map();
const backup={launch:'missile',casing:'hit',salvo:'rail',ricochet:'hit'};
let bankDownload=Promise.all([read('iron.json',true),read('iron.mp3')]);
// A short companion bank lets the original weapon files retain their full
// quality. A missed download falls back to the regular critical-hit cue.
const fractures=[[.06,1.68],[1.86,1.68],[3.66,1.68]];
let fractureDownload=read('shatter.mp3'),fractureBank,bed;
// Fracture, ground contact and pilot impact are triggered independently
// by the physics, so slow motion never throws their timing out of sync.
const wreckCues={
  rupture:[[.05,.86],[1.01,.86],[1.97,.86]],
  crash:[[2.93,1.04],[4.07,1.04],[5.21,1.04]],
  fall:[[6.35,.52],[6.97,.52],[7.59,.52]]
};
const wreckBackup={rupture:'cut',crash:'landing',fall:'hit'};
let wreckDownload=read('wreck.mp3'),wreckBank;
let contactDownload=read('contact.mp3'),contactBank;
let ctx,master,fxBus,musicBus,decoded,clips,decoding=false,bankFailed=false;
let alertEnabled=true,alarmBank,combatLevel,scoreGain;
let state='menu',muted=false,hidden=false,queue=[],music=null,requestId=0;
const active=new Set(), scores=new Map(), recent=new Map(), variants=new Map();
const assembly=new Set(['deploy','boots','chest','arms','visor','wings','servo']);
// The pilot's weapon passes through the air before contact. Leave space for
// a much heavier second transient, even while two swipes overlap.
const levels={
  launch:.29,casing:.36,ui:.214,lock:.35,unlock:.25,hit:.32,shot:.49,twin:.422,heavy:.66,rail:.82,charge:.347,
  drone:.473,swarm:.513,blade:.52,blade2:.526,combo:.58,vent:.328,damage:.577,enemy:.317,
  jet:.178,boost:.63,missile:.53,gravity:.48,nova:.71,deflect:.71,alarm:.239,quake:.677,crack:.452,
  rupture:.60,crash:.76,fall:.40,shatter:.86,crit:.688,cut:.623,debris:.115,
  explode:.644,ult:.695,boss:.51,deploy:.578,boots:.641,chest:.727,arms:.609,visor:.442,
  wings:.684,landing:.774,servo:.384,win:.575,lose:.471
};
const gunGain={twin:.78,ricochet:.211,salvo:.66,rail:.84,enemy:.398,heavy:.69,drone:.58};
const spacing={
  casing:.045,step:.105,brake:.23,land:.18,parry:.096,surface:.07,
  salvo:.088,ricochet:.047,
  ui:.06,lock:.08,unlock:.08,hit:.058,shot:.047,twin:.043,rail:.12,charge:.17,
  drone:.09,swarm:.19,blade:.10,blade2:.10,combo:.13,enemy:.068,vent:.26,damage:.09,
  jet:.37,boost:.18,missile:.11,nova:.26,gravity:.33,deflect:.095,alarm:.52,quake:.46,
  explode:.098,ult:.49,boss:.7,crack:.057,servo:.065,heavy:.10,
  rupture:.13,crash:.16,fall:.125,shatter:.41,crit:.135,cut:.11,debris:.34
};
const cap={launch:4,casing:4,step:2,land:2,brake:1,parry:2,surface:2,hit:3,shot:4,twin:7,ricochet:3,salvo:4,enemy:3,explode:4,drone:3,rail:3,swarm:2,alarm:1,charge:1,servo:2,rupture:2,crash:2,fall:2,shatter:2,crit:2,cut:2,boost:2,debris:2};
const priority=new Set(['land','parry','launch','twin','salvo','win','lose','boss','ult','landing','alarm','lock','damage','rail','deflect','crit','cut','shatter','rupture','crash','fall']);
const randomPitch=new Set(['casing','ricochet','shot','heavy','blade','blade2','combo','rail','boost','drone','hit','enemy','explode','damage','crack','swarm','crit','cut','debris']);
let fxAmount=.85,musicAmount=.50;
function volume(key,value){
  if(!Number.isFinite(value))return;
  if(key==='fxVolume'){
    fxAmount=clamp(value,0,1);
    if(ctx&&!fxAmount)clearFX();
    if(ctx)ramp(fxBus.gain,fxAmount*1.32,.035);
  }else{
    musicAmount=clamp(value,0,1);
    if(ctx)updateScore()
  }
}
const punch=new Set(['parry','crit','cut','crash','landing','ult','heavy','explode','nova','rail','deflect','combo']);
const scoreLevel={menu:.49,sync:.225,battle:.46,boss:.50};
const audible=()=>!!ctx&&!hidden&&!muted;
const canPlay=()=>audible()&&fxAmount>0&&state!=='paused'&&ctx.state==='running'&&!!decoded&&!bankFailed;
const scoreKey=()=>state==='sync'?'menu':state;
function ramp(param,value,seconds){
  const t=ctx.currentTime;
  if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(t);
  else{const current=param.value;param.cancelScheduledValues(t);param.setValueAtTime(current,t)}
  param.linearRampToValueAtTime(value,t+seconds);
}
// Separate, multiplicative gains preserve the two volume sliders and
// shatter's own envelope. The alarm still uses the ordinary effects slider.
function restoreMix(){
  if(!combatLevel)return;
  ramp(combatLevel.gain,1,.04);
  ramp(scoreGain.gain,1,.04)
}
function alertMix(enabled){
  alertEnabled=!!enabled;
  if(!alertEnabled)restoreMix()
}
function clearSpace(at){
  const lower=(param,target)=>{
    const value=at>ctx.currentTime?1:param.value;
    if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(at);
    else param.cancelScheduledValues(at);
    param.setValueAtTime(value,at);
    param.linearRampToValueAtTime(target,at+.009);
    param.setValueAtTime(target,at+.396);
    param.linearRampToValueAtTime(1,at+.58)
  };
  lower(combatLevel.gain,.4);
  if(fxAmount>.15)lower(scoreGain.gain,.52)
}
function decode(data){
  if(!data||!ctx)return Promise.resolve(null);
  return new Promise(resolve=>{
    // Support both the callback and Promise versions of decodeAudioData.
    try{const job=ctx.decodeAudioData(data,resolve,()=>resolve(null));job?.then?.(resolve,()=>resolve(null))}
    catch{resolve(null)}
  });
}
function detach(v){
  active.delete(v);
  v.src.onended=null;
  for(const n of [v.src,v.gain,v.pan,v.filter,v.delay,v.echo])n?.disconnect();
}
function fade(v,seconds=.026){
  if(v.stopping)return;
  v.stopping=true;active.delete(v);
  // A future voice has no tail to fade. Cancelling its gain envelope
  // prematurely can otherwise expose the default gain at the attack.
  if(v.start>ctx.currentTime){
    try{v.src.stop(ctx.currentTime)}catch{detach(v)}
    return
  }
  ramp(v.gain.gain,0,seconds);
  try{v.src.stop(ctx.currentTime+seconds+.002)}catch{detach(v)}
}
function stop(name){
  if(name==='alarm')restoreMix();
  queue=queue.filter(x=>x.name!==name);
  recent.delete(name);
  for(const v of active)if(v.name===name)fade(v,.018)
}
// The leading pressure wave belongs to boost. This lower turbine bed
// sustains for the exact duration of held thrust, independent of game fps.
// The first and last 190 ms of this region are loop stitching handles.
let engine=null;
function thrust(on){
  const run=on&&audible()&&(state==='battle'||state==='boss')&&fxAmount>0;
  if(!run){
    if(engine)fade(engine,.129);
    engine=null;return;
  }
  if(engine||!decoded||ctx.state!=='running')return;
  const cue=clips?.drive?.[0];
  if(!cue||cue[1]<=.38||cue[0]+cue[1]>decoded.duration)return;
  const begin=cue[0]+.19,finish=cue[0]+cue[1]-.19;
  const src=ctx.createBufferSource(),gain=ctx.createGain();
  const v={src,gain,name:'thrust'};
  src.buffer=decoded;src.loop=true;src.loopStart=begin;src.loopEnd=finish;
  src.playbackRate.value=.967+Math.random()*.067;
  src.connect(gain);gain.connect(bed);gain.gain.value=0;
  src.onended=()=>{if(engine===v)engine=null;detach(v)};
  try{src.start(ctx.currentTime,begin)}catch{detach(v);return}
  engine=v;ramp(gain.gain,.245,.31);
}
function clearFX(){
  restoreMix();
  thrust(false);
  for(const v of active)fade(v);
  recent.clear();queue.length=0;
  if(bed)ramp(bed.gain,1,.04);
}
const resonant=new Set(['twin','salvo','rail','heavy','enemy','explode','crash','rupture','missile','jet','damage','landing']);
const isPosition=p=>p!=null&&Number.isFinite(p.pan)&&Number.isFinite(p.gain)&&Number.isFinite(p.cutoff);
const positionOf=p=>Number.isFinite(p)?clamp(p,-1,1):isPosition(p)?p:0;
function route(v,position,spatial,foley,sustained){
  const {name,src,gain}=v;
  const featured=name==='shatter';
  src.connect(gain);
  const warning=alertEnabled&&name==='alarm';
  const bus=warning?fxBus:featured?combatLevel:bed;
  let output=gain;
  if(spatial&&ctx.createBiquadFilter&&spatial.cutoff<17000){
    const filter=v.filter=ctx.createBiquadFilter();
    filter.type='lowpass';filter.Q.value=-3;
    filter.frequency.value=clamp(spatial.cutoff,warning?3100:800,(ctx.sampleRate||44100)*.47);
    output.connect(filter);output=filter
  }
  if((position||foley)&&ctx.createStereoPanner){
    const pan=v.pan=ctx.createStereoPanner();
    const x=spatial?.pan??position;
    pan.pan.value=clamp(x*(warning?.8:featured?.57:wreckCues[name]?.75:1),-1,1);
    output.connect(pan);output=pan
  }
  output.connect(bus);
  // A single early reflection after the directional filter, no feedback.
  // Restrict it to loud attacks to bound work on crowded mobile frames.
  if(spatial&&resonant.has(name)&&ctx.createDelay&&!sustained&&active.size<18){
    const {time,level}=reflection(spatial.zone);
    const delay=v.delay=ctx.createDelay(.1),echo=v.echo=ctx.createGain();
    delay.delayTime.value=time;echo.gain.value=level;
    output.connect(delay);delay.connect(echo);echo.connect(bus)
  }
}
function play(name,position,stale=0,period=0,scheduled=null,foley=null){
  const spatial=isPosition(position)?position:null;
  const automatic=name==='twin'||name==='salvo',preview=scheduled!==null;
  let brass;
  if(name==='casing'){
    const zone=Number.isInteger(spatial?.zone)?clamp(spatial.zone,0,7):0;
    if(!casings.has(zone))casings.set(zone,makeCasing(ctx,zone));
    brass=casings.get(zone)
  }
  const featured=name==='shatter',useFracture=featured&&fractureBank;
  const wreck=wreckCues[name],useWreck=wreck&&wreckBank;
  const custom=guns&&gunCues?.[name];
  const alarm=name==='alarm',warning=alarm&&alertEnabled;
  const single=(warning&&alarmBank)||brass;
  const bank=single||(foley?contactBank:custom?guns:useWreck?wreckBank:useFracture?fractureBank:decoded);
  const key=featured?'crit':backup[name]||wreckBackup[name]||name;
  const list=single?[[0,single.duration]]:foley?.list||custom|| (useWreck?wreck:useFracture?fractures:clips?.[key]??(name==='jet'?clips?.boost:null));
  if(!bank||!Array.isArray(list)||!list.length||!audible())return;
  const current=ctx.currentTime,previous=recent.get(name),lastTime=previous?.time??-10;
  // Play actual rounds only. If two simulation ticks arrive in one frame,
  // separate their attacks on the audio clock; never generate a looping burst.
  let t=scheduled??current;
  const liveRound=!preview&&((automatic&&period>0)||name==='launch');
  if(name==='launch')period=.06;
  if(liveRound&&current-lastTime<period+.042){
    // Smooth frame jitter, but never build a queue longer than one short
    // frame. A late batch of two or three shots keeps distinct attacks.
    const shift=lastTime+period-current;
    const delay=shift>.035?clamp(lastTime-current+.019,.019,.048):Math.max(0,shift);
    t=current+delay;
  }
  if(name==='ricochet')t=Math.max(t,(recent.get('twin')?.time??current)+.037);
  const gap=t-lastTime;
  if(!liveRound&&gap<(spacing[name]??.035))return;
  const variantKey=foley?.list||name;
  const last=variants.get(variantKey);
  let i=Math.floor(Math.random()*list.length);
  if(i===last&&list.length>1)i=(i+1+Math.floor(Math.random()*(list.length-1)))%list.length;
  const entry=list[i];if(!Array.isArray(entry))return;
  const [offset,length]=entry;
  if(!Number.isFinite(offset)||!Number.isFinite(length)||offset<0||length<=0)return;
  const duration=Math.min(length,bank.duration-offset,name==='launch'?.31:Infinity)-stale;
  if(duration<.009)return;
  let count=0,oldest,expendable,replaceable;
  for(const v of active){
    if(v.name===name){oldest??=v;count++}
    if(!priority.has(v.name))expendable??=v;
    if(v.name!=='alarm')replaceable??=v;
  }
  if(!preview&&count>=(cap[name]??3))fade(oldest,.012);
  if(active.size>=24){
    // The hangar schedules 23 future reports at once. Never steal one
    // of those to make room for a secondary contact or UI click.
    if(!priority.has(name))return;
    // An alarm may interrupt even a full bank of priority voices, and a
    // rapid-fire volley may steal an old shot but never the active warning.
    const victim=expendable||(liveRound||alarm?replaceable:null);
    if(!victim)return;
    fade(victim,.013);
  }
  // Repeated bursts retain the first attack while the following shots sit
  // under it. Detuning is confined to weapons, never the score or warnings.
  const threshold=automatic?Math.max(.17,period*1.46):.17;
  const repeat=gap<threshold?Math.min((previous?.repeat??0)+1,automatic?6:4):0;
  const reduction=automatic?.027:name==='hit'?.117:.091;
  const level=custom?gunGain[name]:(levels[name]??levels[key]??.59);
  // Keep warning cues legible even for a very distant or occluded source.
  const floor=warning?.78:alarm||name==='damage'?.63:0;
  const peak=(foley?foley.level:level/(1+reduction*repeat))*
    clamp(spatial?.gain??1,floor,1);
  const rate=foley?foley.rate:name==='jet'?.841+Math.random()*.21:
    name==='launch'?1.06+Math.random()*.19:automatic?.97+Math.random()*.05+repeat*.006:randomPitch.has(name)?.956+Math.random()*.08:1;
  const src=ctx.createBufferSource(),gain=ctx.createGain();
  src.buffer=bank;src.playbackRate.value=rate;
  const end=t+duration/rate;
  gain.gain.setValueAtTime(0,t);
  gain.gain.linearRampToValueAtTime(peak,t+Math.min(.002,duration*.18));
  // Leave the opening report full. Tighten the tails as rounds overlap,
  // exposing the bolt return without adding another voice to every shot.
  let tail=peak;
  if(automatic&&repeat&&duration>.2){
    gain.gain.setValueAtTime(peak,t+(name==='salvo'?.095:.051));
    tail*=1-.087*repeat;
    gain.gain.linearRampToValueAtTime(tail,t+(name==='salvo'?.15:.095))
  }
  gain.gain.setValueAtTime(tail,end-Math.min(name==='launch'?.081:.014,duration*.25));
  gain.gain.linearRampToValueAtTime(0,end);
  const v={name,src,gain,start:t};
  route(v,position,spatial,foley,automatic&&repeat);
  src.onended=()=>detach(v);
  try{src.start(t,offset+stale,duration)}catch{detach(v);return}
  // Web Audio time aligns the snap and the delayed chamber rupture even
  // when hit-stop freezes the simulation or a mobile frame runs late.
  if(warning)clearSpace(t);
  if(featured&&fxAmount>.03){
    ramp(bed.gain,.30,.003);
    bed.gain.setValueAtTime(.30,t+.185);
    bed.gain.linearRampToValueAtTime(1,t+.409);
    if(scoreLevel[state]&&fxAmount>.15){
      const level=scoreLevel[state]*musicAmount*1.47;
      const dip=Math.min(musicBus.gain.value,level*.39);
      ramp(musicBus.gain,dip,.009);
      musicBus.gain.setValueAtTime(dip,t+.176);
      musicBus.gain.linearRampToValueAtTime(level,t+.482);
    }
  }else if(fxAmount>.15&&punch.has(name)&&scoreLevel[state]&&gap>.19&&t-(recent.get('shatter')?.time??-10)>.4){
    const level=scoreLevel[state]*musicAmount*1.47;
    ramp(musicBus.gain,Math.min(musicBus.gain.value,level*.64),.018);
    musicBus.gain.linearRampToValueAtTime(level,t+.34);
  }
  active.add(v);recent.set(name,{time:t,repeat});variants.set(variantKey,i);
  // The first fragment lands 50 ms into the clip. A single debris field
  // covers nearby chain reactions without displacing combat voices.
  if(name==='explode'&&active.size<20)play('debris',position,stale);
  return true
}

// The heel and ground are separate, independently varied samples. Keep them
// on the same audio clock and never queue a footfall across unlock or pause.
// All are mono. Use a centred stereo panner even at zero so crossing centre
// doesn't raise the contact level by 3 dB.
const contactGain={step:.216,brake:.43,land:.84,parry:.93};
const weight=[.96,1.12,.91,1.03];
function contact(kind,power,index,zone,pan=0){
  if(!canPlay()||(state!=='battle'&&state!=='boss'&&state!=='menu'&&state!=='range'))return;
  if(!Object.hasOwn(contactGain,kind)||!Number.isFinite(power)||power<=0)return;
  if(!contactBank){
    if(kind==='parry')sfx('deflect',pan);
    // The optional contact download must not block the weapons preview.
    // A very early listening trial still needs a directional landing.
    else if(kind==='land'&&state==='range')sfx('landing',pan);
    return
  }
  const step=kind==='step',guard=kind==='parry';
  const t=ctx.currentTime,since=k=>t-(recent.get(k)?.time??-10);
  if(step&&(active.size>=18||since('land')<.135||since('brake')<.088))return;
  if(kind==='brake'&&since('land')<.094)return;
  const frame=Number.isInteger(index)&&index>=0&&index<4?index:0;
  const floor=Number.isInteger(zone)&&zone>=0&&zone<8?zone:0;
  const position=positionOf(pan);
  const power01=Math.min(1,power);
  const gain=contactGain[kind]*Math.pow(power01,.63)*(guard?1:weight[frame]);
  const firing=since('twin')<.12||since('salvo')<.18||since('rail')<.2;
  const level=step&&firing?gain*.54:gain;
  const rate=1.06-.072*power01+.088*(Math.random()-.5);
  const list=contactCues[kind][guard?0:frame];
  if(!play(kind,position,0,0,null,{list,level,rate})||guard||active.size>=19)return;
  // Skip secondary material noise under heavy load so a pair of moving
  // feet cannot displace priority voices.
  const amount=step?.48:kind==='land'?.42:.61;
  play('surface',position,0,0,null,{list:contactCues.surface[floor],
    level:level*amount,rate:.935+Math.random()*.125})
}
function drain(){
  if(!decoded||ctx.state!=='running'||!audible())return;
  const pending=queue;queue=[];
  for(const e of pending){
    const age=now()-e.time;
    // Never replay old weapon fire in a rush after an audio unlock.
    if(age>2.4||(age>.105&&(e.period>0||e.name==='launch'||e.name==='casing')))continue;
    if(e.state!==state&&e.name!=='ui')continue;
    if(e.name==='alarm'&&age>.36)continue;
    // Catch up lengthy assembly cues, preserving short transients on unlock.
    if(age>.36&&pending.length>1&&!assembly.has(e.name))continue;
    play(e.name,e.pan,assembly.has(e.name)&&age>.12?age:0,e.period);
  }
}
function sfx(name,pan=0,period=0){
  if(!audible()||!fxAmount||(state==='paused'&&name!=='ui')||bankFailed)return;
  const p=positionOf(pan);
  if(!decoded||ctx.state!=='running'){
    if(queue.length>=12){
      const index=queue.findIndex(e=>e.name!=='alarm');
      if(index<0&&name!=='alarm')return;
      queue.splice(Math.max(0,index),1)
    }
    queue.push({name,pan:p,time:now(),state,period});return;
  }
  play(name,p,0,period)
}
// Audition the same samples on a single clock even when painting a detailed
// hangar model stalls a mobile frame. stop('twin') cancels future starts too.
function previewBurst(cues){
  if(!canPlay())return false;
  const start=ctx.currentTime;
  for(const [ms,name,pan,period=0] of cues)play(name,positionOf(pan),0,period,start+ms*.001);
  return true
}
function whenReady(callback){
  Promise.resolve(ready).then(callback)
}

// One gapless buffer loop per track. Keep the current cue playing until the
// new one is ready. Pausing fades the bus but keeps the track running.
function loadScore(key){
  if(!['menu','battle','boss'].includes(key))return Promise.resolve(null);
  if(!scores.has(key)){
    const load=read(key+'-score.mp3').then(decode).then(buffer=>{
      if(!buffer)scores.delete(key);
      return buffer
    });
    scores.set(key,load);
  }
  return scores.get(key)
}
function haltScore(seconds){
  if(!music)return;
  fade(music,seconds);music=null
}
function updateScore(){
  if(!ctx)return;
  const id=++requestId,key=scoreKey(),level=(scoreLevel[state]??0)*musicAmount*1.47;
  if(!audible()||!level){
    ramp(musicBus.gain,0,.055);
    if(state==='end')haltScore(.12);
    return;
  }
  ramp(musicBus.gain,level,.15);
  if(decoding)return;
  const next=loadScore(key);
  if(state==='sync')loadScore('battle');
  if(state==='battle')loadScore('boss');
  if(music?.name===key)return;
  next.then(buffer=>{
    if(!buffer||id!==requestId||!audible()||!buffer.duration)return;
    const src=ctx.createBufferSource(),gain=ctx.createGain(),v={src,gain,name:key};
    src.buffer=buffer;src.loop=true;
    gain.gain.value=0;src.connect(gain);gain.connect(musicBus);
    src.onended=()=>{detach(v);if(music===v)music=null};
    try{src.start(ctx.currentTime)}catch{detach(v);return}
    haltScore(.33);music=v;ramp(gain.gain,1,.33);
    // Free the menu after launch and release full combat tracks back home.
    if(key==='battle')scores.delete('menu');
    if(key==='menu'&&state==='menu'){scores.delete('battle');scores.delete('boss')}
  }).catch(()=>{})
}
async function prepare(){
  decoding=true;
  const weaponTask=ordnanceDownload.then(async ([info,data])=>{
    const buffer=await decode(data);
    if(buffer&&info){guns=buffer;gunCues=info;addAction(buffer,info)}
  }).catch(()=>{});
  ordnanceDownload=null;
  fractureDownload.then(decode).then(buffer=>{fractureBank=buffer}).catch(()=>{});
  fractureDownload=null;
  wreckDownload.then(decode).then(buffer=>{wreckBank=buffer}).catch(()=>{});
  wreckDownload=null;
  contactDownload.then(decode).then(buffer=>{contactBank=buffer}).catch(()=>{});
  contactDownload=null;
  const [info,data]=await bankDownload;bankDownload=null;
  decoded=await decode(data);clips=info;
  bankFailed=!decoded||!clips;decoding=false;
  if(bankFailed)queue=[];
  else try{alarmBank=makeAlarm(ctx,decoded,clips.alarm?.[0])}catch{alarmBank=null}
  drain();updateScore();await weaponTask
}
function mode(value){
  if(value===state&&value!=='range')return;
  if(value==='sync'||value==='menu'||value==='paused'||value==='range'||state==='range')clearFX();
  if(state==='sync'&&value!=='sync'){
    for(const name of assembly)stop(name);
    for(const v of active)if(v.name!=='landing')fade(v);
    queue=queue.filter(e=>e.name==='landing');
    for(const e of queue)e.state=value;
  }
  if(value==='end'){
    restoreMix();thrust(false);
    for(const v of active)if(!['explode','damage','crack','debris','crit','cut','shatter','rupture','crash','fall'].includes(v.name))fade(v,.085);
    queue=[];
  }
  state=value;updateScore();
}
function mute(value){
  muted=!!value;
  if(!ctx)return;
  if(muted)clearFX();
  ramp(master.gain,audible()?.9:0,.02);updateScore()
}
function initialize(){
  const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!Audio)return;
  try{
    ctx=new Audio({latencyHint:'interactive'});
    master=ctx.createGain();master.gain.value=muted?0:.9;master.connect(ctx.destination);
    fxBus=ctx.createGain();fxBus.gain.value=fxAmount*1.32;musicBus=ctx.createGain();musicBus.gain.value=0;
    combatLevel=ctx.createGain();combatLevel.connect(fxBus);
    bed=ctx.createGain();bed.connect(combatLevel);
    scoreGain=ctx.createGain();musicBus.connect(scoreGain);
    const glue=ctx.createDynamicsCompressor();
    // Leave headroom for the opening crack before the compressor catches
    // the longer bass waves. The final peak guard follows both buses.
    glue.threshold.value=-8.7;glue.knee.value=6;glue.ratio.value=2.62;
    glue.attack.value=.008;glue.release.value=.143;
    fxBus.connect(glue);scoreGain.connect(glue);
    // Transparent below -3 dB. Compress transient peaks into a bounded curve.
    if(ctx.createWaveShaper){
      const limiter=ctx.createWaveShaper(),curve=new Float32Array(4097);
      for(let i=0;i<curve.length;i++){
        const x=(i-2048)/2048,a=Math.abs(x);
        curve[i]=a<=.71?x:Math.sign(x)*(.71+.255*Math.tanh((a-.71)/.255));
      }
      limiter.curve=curve;glue.connect(limiter);limiter.connect(master)
    }else glue.connect(master);
  }catch{ctx=null;return}
  if(typeof document!=='undefined'){
    hidden=document.hidden;
    document.addEventListener('visibilitychange',()=>{
      hidden=document.hidden;
      if(hidden)clearFX();
      ramp(master.gain,audible()?.9:0,.022);updateScore()
    });
  }
  ctx.onstatechange=drain;
  ready=prepare().catch(()=>{bankFailed=true;decoding=false;queue=[];updateScore()});
}
function start(){
  if(!ctx)initialize();
  if(!ctx)return;
  if(ctx.state!=='running'){
    try{ctx.resume()?.then?.(drain,()=>{})}catch{}
  }else drain();
}
export const audio={start,canPlay,alertMix,sfx,contact,mode,mute,stop,volume,thrust,whenReady,previewBurst};
