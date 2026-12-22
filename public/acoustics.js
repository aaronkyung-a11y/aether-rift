// Zone order matches the eight floor samples in contact-cues.js.
// Brass resonance (Hz), ring time (s), early reflection time (s) and level.
const floors=[
  [3260,.043,.023,.13], // flight deck
  [3980,.025,.042,.08], // ice
  [2460,.015,.054,.05], // lava
  [3080,.027,.038,.16], // city
  [2530,.023,.079,.12], // canyon
  [3550,.049,.031,.15], // naval base
  [2220,.012,.018,.02], // lunar dust
  [2880,.029,.048,.10]  // shrine
];
const floorId=zone=>Number.isInteger(zone)&&zone>=0&&zone<floors.length?zone:0;
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const num=x=>Number.isFinite(x)?x:0;

// Listen at the pilot's position. Project onto the horizontal camera axes
// so aiming up, changing the chase camera or rolling doesn't swap channels.
export function spatialCue(source,listener,right,forward,zone=0,covered=false){
  const x=num(source?.x)-num(listener?.x),y=num(source?.y)-num(listener?.y),z=num(source?.z)-num(listener?.z);
  const distance=Math.hypot(x,y,z),horizontal=Math.max(3,Math.hypot(x,z));
  const bearing=axis=>{
    const ax=num(axis?.x),az=num(axis?.z);
    return clamp((x*ax+z*az)/(horizontal*Math.max(.0001,Math.hypot(ax,az))),-1,1)
  };
  const rear=Math.max(0,-bearing(forward));
  const pan=bearing(right)*(covered?.64:.91);
  const far=Math.max(0,distance-4);
  const gain=(.23+.77/(1+far*.053))*(1-.13*rear)*(covered?.58:1);
  const cutoff=(covered?1650:Math.max(5600,18200/(1+far*.044)))/(1+rear*(covered?.35:2.9));
  return {distance,pan,gain,cutoff,rear,zone:floorId(zone),covered:!!covered}
}

export function reflection(zone){
  const [,,time,level]=floors[floorId(zone)];
  return {time,level}
}

// Offline synthesis into the decoded bank keeps the bolt and the report
// sample-aligned. No extra source nodes, timers, or loop on trigger release.
export function addAction(bank,cues){
  if(!bank?.getChannelData||!bank.sampleRate)return;
  const hz=bank.sampleRate;
  for(const weapon of ['twin','salvo']){
    const heavy=weapon==='salvo';
    for(const [i,[offset]] of (cues[weapon]||[]).entries()){
      const tone=(heavy?970:1510)*(1+.017*(i%5-2));
      for(let c=0;c<bank.numberOfChannels;c++){
        const data=bank.getChannelData(c);
        for(const [at,volume,pitch] of [[.003,.16,1],[heavy?.076:.034,.21,.68],[heavy?.089:.045,.105,1.4]]){
          const start=Math.round((offset+at)*hz);
          for(let j=0;j<hz*.025&&start+j<data.length;j++){
            const t=j/hz,p=t*tone*pitch*Math.PI*2;
            const click=(Math.sin(p)+.52*Math.sin(p*2.31)+.34*Math.sin(p*3.74))*Math.exp(-t*228);
            const dry=data[start+j];
            data[start+j]=dry+volume*click*(1-Math.abs(dry))
          }
        }
      }
    }
  }
}

// A single casing landing with two quieter bounces. The short high ring
// comes from the brass, the lower impact and decay from the surface.
export function makeCasing(ctx,zone){
  if(!ctx.createBuffer||!ctx.sampleRate)return null;
  const [pitch,decay]=floors[floorId(zone)],hz=ctx.sampleRate;
  const buffer=ctx.createBuffer(1,Math.ceil(.31*hz),hz),data=buffer.getChannelData(0);
  for(const [at,amp,shift] of [[0,1,1],[.089,.47,1.08],[.146,.23,.94]]){
    const start=Math.round(at*hz);
    for(let i=start;i<data.length;i++){
      const t=(i-start)/hz,p=t*shift*2*Math.PI;
      const ring=.37*Math.sin(p*pitch)+.2*Math.sin(p*4720)+.13*Math.sin(p*6157);
      const thud=.26*Math.sin(p*pitch*.34)*Math.exp(-t*315);
      data[i]+=amp*(ring*Math.exp(-t/decay)+thud)
    }
  }
  return buffer
}
