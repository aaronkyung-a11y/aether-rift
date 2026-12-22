// The original alarm has three low impacts, 160 ms apart. Render its
// mobile version once so one spatial voice still owns the whole cue.
export function makeAlarm(ctx,bank,region){
  if(!ctx.createBuffer||!bank?.getChannelData||!region)return null;
  const [at,length]=region,hz=bank.sampleRate,start=Math.round(at*hz);
  const size=Math.round(length*hz);
  if(!(hz>=8000&&size>0&&start>=0&&start+size<=bank.length))return null;
  const buffer=ctx.createBuffer(bank.numberOfChannels,size,hz);
  const lowPass=1-Math.exp(-2*Math.PI*310/hz);
  let peak=0;
  for(let channel=0;channel<bank.numberOfChannels;channel++){
    const data=bank.getChannelData(channel),out=buffer.getChannelData(channel);
    let low=0;
    for(let i=0;i<size;i++){
      const raw=data[start+i];
      low+=(raw-low)*lowPass;
      // Retain the original mechanical attack, easing the low end to
      // make headroom for an in-phase tone that survives mono fold-down.
      out[i]=.74*(raw-.51*low)
    }
    for(const onset of [0,.16,.32]){
      const begin=Math.round(onset*hz),end=Math.min(size,begin+Math.round(.136*hz));
      for(let i=begin;i<end;i++){
        const t=(i-begin)/hz;
        const phase=2*Math.PI*(1090*t+8.5*(1-Math.exp(-42*t)));
        const env=Math.min(1,t/.005,(.136-t)/.042)*Math.exp(-5*t);
        const tone=(Math.sin(phase)+.22*Math.sin(phase*2.016))*env;
        out[i]+=.375*tone*(1-Math.abs(out[i]))
      }
    }
    for(const sample of out)peak=Math.max(peak,Math.abs(sample))
  }
  // Preserve stereo balance. Never bring quiet material up to the ceiling.
  if(peak>.79)for(let c=0;c<buffer.numberOfChannels;c++){
    const data=buffer.getChannelData(c);
    for(let i=0;i<size;i++)data[i]*=.79/peak
  }
  return buffer
}
