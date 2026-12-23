// Both render paths already composite the final optical effects onto the
// HUD canvas. Project rain from a repeating cell of world-space particles,
// so the direction swings with the camera and streams past during a boost.
import {metropolis} from './field.js';
import {groundAt} from './cover.js';
const clamp=x=>Math.min(1,Math.max(0,x));
const wrap=(x,w)=>x-w*Math.floor(x/w);
const drops=new Float32Array(3*288);
let key=4811;
for(let i=0;i<drops.length;i++){
  key=(Math.imul(key,1664525)+1013904223)>>>0;
  drops[i]=key/4294967296
}
export function metroWeather(ctx,t,camera,soft=false){
 if(!metropolis||!ctx?.canvas||!camera?.matrixWorld)return;
 const {width:w,height:h}=ctx.canvas;
 const phase=wrap(t,51),rain=.04+.96*clamp((phase-2)/9)*clamp((41-phase)/13);
 const flash=soft?0:Math.exp(-Math.abs(phase-15.2)*6)+.64*Math.exp(-Math.abs(phase-32)*6);
 const c=camera.position,m=camera.matrixWorld.elements;
 if(groundAt(c.x,c.z)>c.y+.6)return;
 ctx.save();
 const tint=ctx.createLinearGradient(0,0,0,h);
 tint.addColorStop(0,'#142649');tint.addColorStop(.76,'#7193b3');tint.addColorStop(1,'#223448');
 ctx.globalAlpha=.024+rain*(soft?.044:.096);ctx.fillStyle=tint;ctx.fillRect(0,0,w,h);
 if(flash>.02){
   // Broad, low-luminance light from the cloud bank, no flashing HUD.
   const azimuth=phase<22?.4:-.75;
   const gap=Math.atan2(Math.sin(azimuth-Math.atan2(-m[8],m[10])),Math.cos(azimuth-Math.atan2(-m[8],m[10])));
   const x=w*(.5+gap*.56),y=h*.045;
   if(x>-w*.43&&x<w*1.43){
     const pulse=ctx.createRadialGradient(x,y,1,x,y,w*.61);
     pulse.addColorStop(0,'#ceeaff');pulse.addColorStop(1,'#8ab6ee00');
     ctx.globalAlpha=flash*.33;ctx.fillStyle=pulse;ctx.fillRect(0,0,w,h);
     ctx.globalAlpha=flash*.54;ctx.strokeStyle='#d7f5ff';ctx.lineWidth=Math.max(.8,w/1200);
     ctx.beginPath();ctx.moveTo(x,0);
     for(let j=0;j<9;j++)ctx.lineTo(x+h*.013*(Math.sin(j*j)*1.6+j*.47),h*(j+1)*.022);
     ctx.stroke()
   }
 }
 if(rain>.05){
   const wind=4+3*Math.sin(t*.21),drift=t*4-3*Math.cos(t*.21)/.21;
   const n=soft?96:288;
   const fx=w*.5*camera.projectionMatrix.elements[0],fy=h*.5*camera.projectionMatrix.elements[5];
   const dx=(wind*m[0]-29*m[1])* .015;
   const dy=(wind*m[4]-29*m[5])* .015;
   const dd=-(wind*m[8]-29*m[9])* .015;
   ctx.strokeStyle='#bfe2ff';ctx.lineWidth=Math.max(.8,h/860);
   ctx.globalAlpha=rain*(soft?.21:.32);ctx.beginPath();
   for(let j=0;j<n*3;j+=3){
     const x=wrap(drops[j]*32+drift-c.x+16,32)-16;
     const y=wrap(drops[j+1]*20-29*t-c.y+10,20)-10;
     const z=wrap(drops[j+2]*32-c.z+16,32)-16;
     const d=-(x*m[8]+y*m[9]+z*m[10]);
     if(d<3||d>15||y+c.y<.52)continue;
     const u=x*m[0]+y*m[1]+z*m[2],v=x*m[4]+y*m[5]+z*m[6];
     const a=w*.5+fx*u/d,b=h*.5-fy*v/d;
     if(a<0||b<0||a>w||b>h)continue;
     ctx.moveTo(a,b);ctx.lineTo(w*.5+fx*(u+dx)/(d+dd),h*.5-fy*(v+dy)/(d+dd))
   }
   ctx.stroke()
 }
 ctx.restore()
}
