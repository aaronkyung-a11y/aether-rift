// Boss signatures lock a world-space footprint once, at the start of the
// wind-up. The warning, evade check and impact all read this same snapshot.
import {Vector3} from './three.module.js';
import {FIELD_RADIUS} from './field.js';
export const SIGNATURE=5;
export const patternNames=['지열 단층','포위 포격','극광 절단','일식 고리'];
const prompts=['상승','이탈','옆으로','고리 이탈'];
const tau=Math.PI*2;
const v=(x,z)=>new Vector3(x,.16,z);
const offset=(p,d,n)=>p.clone().addScaledVector(d,n);
const color=['#ff7a3b','#ffb34d','#80dfff','#d59aff'];
function band(at,axis,length,half){
 const right=v(-axis.z,axis.x).setY(0);
 const edges=[[],[]],n=Math.ceil(length/2);
 for(let i=0;i<=n;i++){
  const x=offset(at,axis,length*i/n);
  edges[0].push(offset(x,right,-half));edges[1].push(offset(x,right,half))
 }
 return {at,axis,right,length,half,edges}
}
function circle(at,inner,outer,n){
 const edges=[[],[]];
 for(let i=0;i<=n;i++){
  const x=Math.cos(tau*i/n),z=Math.sin(tau*i/n);
  edges[0].push(inner?v(at.x+x*inner,at.z+z*inner):at);
  edges[1].push(v(at.x+x*outer,at.z+z*outer))
 }
 return {at,inner,outer,edges}
}
export function bossPattern(style,phase,origin,aim,difficulty){
 const at=v(aim.x,aim.z),axis=at.clone().sub(origin).setY(0).normalize();
 if(!axis.lengthSq())axis.z=1;
 const right=v(-axis.z,axis.x).setY(0),parts=[];
 if(style===0){
  // Titan splits the street lengthwise, then adds a transverse fault.
  parts.push(band(offset(at,axis,-16),axis,32,3.8));
  if(phase)parts.push(band(offset(at,right,-16),right,32,3.8))
 }else if(style===1){
  // Bastion leaves lanes between the outlying craters. Avoid wasting
  // entire rounds outside the field when the player hugs the rim.
  parts.push(circle(at,0,4.8,32));
  const count=phase?5:3;
  for(let i=0;i<count;i++){
   const a=tau*i/count;
   const point=offset(at,axis,11*Math.cos(a)).addScaledVector(right,11*Math.sin(a));
   if(Math.hypot(point.x,point.z)<FIELD_RADIUS+3.5)parts.push(circle(point,0,4,24))
  }
 }else if(style===2){
  // Polaris sweeps from sky to ground. Altitude alone is never safe.
  const start=offset(at,axis,-20);
  for(const d of phase?[-10,0,10]:[0])parts.push(band(offset(start,right,d),axis,40,2.65))
 }else{
  // Eclipse's central eye and the gap between both annuli are safe.
  const eye=offset(at,axis,-10);
  parts.push(circle(eye,7,13,60));
  if(phase)parts.push(circle(eye,17,22,72))
 }
 return {style,phase,at,parts,color:color[style],name:patternNames[style],action:prompts[style],
  height:[3.2,4,Infinity,3.1][style],damage:[182,175,162,178][style],
  wait:([1.36,1.52,1.17,1.44][style]+(phase?.14:0))*[1.18,1,.9][difficulty]}
}

// A crossing or two overlapping blasts deal one hit. A District 9 wall
// blocks the same attack in the countdown and on the frame of impact.
export function patternContact(pattern,feet,chest,source,blocked){
 if(!pattern||feet.y>=pattern.height||blocked(source,chest))return null;
 for(const part of pattern.parts){
  const dx=feet.x-part.at.x,dz=feet.z-part.at.z;
  if(part.axis){
   const t=dx*part.axis.x+dz*part.axis.z;
   if(t>=0&&t<=part.length&&Math.abs(dx*part.right.x+dz*part.right.z)<part.half)return part
  }else{
   const d=Math.hypot(dx,dz);
   if(d>=part.inner&&d<part.outer&&(part.inner||(!blocked(source,part.at)&&!blocked(part.at,chest))))return part
  }
 }
 return null
}

// Tessellated strips allow the camera to pass through a footprint without
// closing a polygon across its near plane. Only the end caps cross a lane.
export function drawPattern(ctx,pattern,project,w,h,scale,progress,soft,release=0){
 const tint=pattern.color;
 const valid=p=>p&&Number.isFinite(p.x+p.y)&&Math.abs(p.x)<w*3&&Math.abs(p.y)<h*3;
 const fade=release>0?Math.min(1,release/.21):1;
 ctx.save();
 ctx.fillStyle=tint;
 for(const part of pattern.parts){
  const [a,b]=part.edges.map(edge=>edge.map(p=>project(p)));
  const n=a.length-1;
  ctx.beginPath();
  for(let i=0;i<n;i++){
   if(!valid(a[i])||!valid(a[i+1])||!valid(b[i])||!valid(b[i+1]))continue;
   ctx.moveTo(a[i].x,a[i].y);ctx.lineTo(b[i].x,b[i].y);
   ctx.lineTo(b[i+1].x,b[i+1].y);ctx.lineTo(a[i+1].x,a[i+1].y);ctx.closePath()
  }
  ctx.globalAlpha=fade*(soft?.08:release?.22:.073+.078*progress);ctx.fill();
  function stroke(edge,until){
   let pen=false;
   for(let i=0;i<=until;i++){
    const p=edge[i];
    if(!valid(p)){pen=false;continue}
    if(pen)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);
    pen=true
   }
  }
  ctx.beginPath();
  if(part.axis||part.inner)stroke(a,n);
  stroke(b,n);
  if(part.axis){stroke([a[0],b[0]],1);stroke([a[n],b[n]],1)}
  ctx.globalAlpha=.83*fade;
  ctx.lineWidth=3.6*scale;ctx.strokeStyle='#200f1b';ctx.stroke();
  ctx.lineWidth=2*scale;ctx.strokeStyle=tint;ctx.stroke();
  // Light runs along the outline to show remaining time with audio off.
  ctx.beginPath();
  const last=Math.floor(n*progress);
  if(part.axis||part.inner)stroke(a,last);
  stroke(b,last);ctx.lineWidth=1.15*scale;ctx.strokeStyle='#fff7ed';ctx.stroke()
 }
 ctx.restore()
}

export function burstPattern(pattern,from,fx,sig,blocked,soft){
 const {style,color,parts}=pattern;
 for(const part of parts){
  if(part.axis){
   const end=offset(part.at,part.axis,part.length);
   if(style===2){
    const low=part.at.clone(),high=end.clone();
    // A set of parallel cuts makes the full vertical hazard visible.
    for(const y of soft?[.7,8.8]:[.5,4.25,8.8,12]){
     sig.emit('laser',low.setY(y),high.setY(y),color,.68)
    }
   }else{
    if(!blocked(part.at,end))fx.beam(part.at,end,color,3,.27);
    for(let i=-3;i<=3;i+=soft?3:1){
     const p=offset(part.at,part.axis,16+4.7*i);
     if(!blocked(from,p))fx.burst(p,'explode',color,i===0?.94:.62)
    }
   }
  }else if(!part.inner){
   if(blocked(from,part.at))continue;
   sig.tracer(from,part.at,'drone',true);
   fx.burst(part.at,'explode',color,.92)
  }else{
   const n=soft?6:12,r=(part.inner+part.outer)*.5;
   for(let i=0;i<n;i++){
    const p=v(part.at.x+r*Math.cos(tau*i/n),part.at.z+r*Math.sin(tau*i/n));
    fx.beam(p,p.clone().setY(3.1),color,1.9,.31)
   }
  }
 }
}
