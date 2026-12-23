// Mission signals share the projection used by both battle renderers.
// Keep the luminous boundary at the same world radius as the capture test.
import {Matrix4,Vector4} from './three.module.js';

const clip=new Matrix4(),a=new Vector4(),b=new Vector4(),axes=['z','x','y'];
const cyan='#64f2ff',gold='#ffd172',ink='#041427',tau=Math.PI*2;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const arc=Array.from({length:65},(_,i)=>[Math.sin(tau*i/64),-Math.cos(tau*i/64)]);

function point(out,p,x=0,y=0,z=0){
 return out.set(p.x+x,(p.y||0)+y,p.z+z,1).applyMatrix4(clip)
}

// Clip each segment in homogeneous space before dividing by W. A ring
// straddling the camera must not reappear mirrored or close across the sky.
function segment(ctx,w,h,start,end){
 let low=0,high=1;
 for(const axis of axes){
   for(let side=-1;side<=1;side+=2){
     const x=start.w+side*start[axis],y=end.w+side*end[axis];
     if(x<0&&y<0)return;
     if(x<0)low=Math.max(low,x/(x-y));
     if(y<0)high=Math.min(high,x/(x-y))
   }
   if(low>=high)return
 }
 const dx=end.x-start.x,dy=end.y-start.y,dw=end.w-start.w;
 const u=start.w+dw*low,v=start.w+dw*high;
 if(u<=0||v<=0)return;
 ctx.moveTo(w*.5*(1+(start.x+low*dx)/u),h*.5*(1-(start.y+low*dy)/u));
 ctx.lineTo(w*.5*(1+(start.x+high*dx)/v),h*.5*(1-(start.y+high*dy)/v))
}
function rim(ctx,w,h,p,unit,soft){
 const r=p.r;
 if(!(r>0))return;
 const step=soft?2:1;
 ctx.beginPath();point(a,p,0,.08,-r);
 for(let i=step;i<=64;i+=step){
   const [x,z]=arc[i];
   point(b,p,r*x,.08,r*z);segment(ctx,w,h,a,b);a.copy(b);
   if(i%8===0){
     point(b,p,r*x,.08+(i%16?.36:.78),r*z);segment(ctx,w,h,a,b)
   }
 }
 ctx.lineWidth=4*unit;ctx.strokeStyle='#00182bc4';ctx.stroke();
 ctx.lineWidth=2*unit;ctx.strokeStyle=cyan;ctx.stroke();
 if(!(p.fill>0))return;
 const end=clamp(p.fill,0,1)*64;
 ctx.beginPath();point(a,p,0,.12,-r*.9);
 for(let i=1;i<=Math.ceil(end);i++){
   const t=tau*Math.min(i,end)/64;
   point(b,p,r*.9*Math.sin(t),.12,-r*.9*Math.cos(t));
   segment(ctx,w,h,a,b);a.copy(b)
 }
 ctx.strokeStyle='#edffff';ctx.lineWidth=3.2*unit;ctx.stroke()
}

function symbol(ctx,x,y,u,color,arrow){
 ctx.save();ctx.translate(x,y);ctx.scale(u,u);
 ctx.beginPath();
 if(arrow!=null){
   ctx.rotate(arrow);
   ctx.moveTo(0,-11);ctx.lineTo(9,7);ctx.lineTo(0,3);ctx.lineTo(-9,7);
 }else if(color===gold){
   ctx.moveTo(-12,-6);ctx.lineTo(0,1);ctx.lineTo(12,-6);
   ctx.lineTo(12,0);ctx.lineTo(0,8);ctx.lineTo(-12,0)
 }else{
   ctx.moveTo(0,-10);ctx.lineTo(8,0);ctx.lineTo(0,10);ctx.lineTo(-8,0)
 }
 ctx.closePath();ctx.lineWidth=3;ctx.strokeStyle=ink;ctx.stroke();ctx.fillStyle=color;ctx.fill();
 if(arrow==null&&color===cyan){
   ctx.fillStyle=ink;ctx.rotate(Math.PI/4);ctx.fillRect(-3,-3,6,6)
 }
 ctx.restore()
}

// Only the closest objective carries text. The tab sits outside the
// central sights and inside both thumb clusters, even when the point is
// hidden behind the player or the camera is looking down from a roof.
function tag(ctx,w,h,x,y,u,color,text,fill){
 ctx.font='bold '+Math.round(15*u)+'px Pretendard, Arial, sans-serif';
 const half=Math.min(w*.13,(ctx.measureText(text).width/2+10*u));
 const side=x<w*.22||x>=w*.475&&x<w*.78?1:-1;
 let cx=x+side*(half+14*u);
 if(Math.abs(y-h*.43)<h*.115&&Math.abs(cx-w*.5)<half+h*.08){
   cx=w*.5+side*(half+h*.08)
 }
 cx=clamp(cx,w*.15+half,w*.85-half);
 const cy=clamp(y,h*.334,h*.606);
 ctx.fillStyle='#041426ed';ctx.fillRect(cx-half,cy-12*u,2*half,24*u);
 ctx.fillStyle=color;ctx.fillRect(cx-side*half,cy-12*u,side*2*u,24*u);
 if(fill>0)ctx.fillRect(cx-half,cy+10*u,2*half*clamp(fill,0,1),2*u);
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#efffff';
 ctx.fillText(text,cx,cy,2*half-8*u)
}

export function drawBeacons(ctx,camera,here,points,clock,soft=false){
 if(!points?.length)return;
 const {width:w,height:h}=ctx.canvas;
 if(!(w>0&&h>0))return;
 const u=clamp(Math.min(h/525,w/820),.83,1.75);
 const m=camera.matrixWorld.elements;
 clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
 let closest=null,distance=Infinity;
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 for(const p of points){
   const d=Math.hypot(p.x-here.x,(p.y||0)-here.y,p.z-here.z);
   if(d<distance){distance=d;closest=p}
   if(!p.track)rim(ctx,w,h,p,u,soft)
 }
 for(const p of points){
   const first=p===closest,color=p.track?gold:cyan;
   // Anchor a tracked chevron above the head, a capture mast at deck level.
   point(a,p,0,p.track?7.6*(p.size||1):.08);
   let x=w*.5*(1+a.x/a.w),y=h*.5*(1-a.y/a.w);
   // The top of a boss may leave the frame in melee range. Keep its
   // chevron attached to the visible torso rather than pointing skyward.
   if(p.track&&y<h*.18){
     point(b,p,0,4.17*(p.size||1));
     if(b.w>0&&Math.abs(b.y)<b.w){x=w*.5*(1+b.x/b.w);y=h*.18}
   }
   const onScreen=Math.abs(a.z)<=a.w&&x>w*.08&&x<w*.92&&y>h*.14&&y<h*.93;
   let arrow;
   if(!onScreen){
     if(!first)continue;
     // Use world bearing relative to the lens. Projecting through the
     // rear hemisphere would invert left and right during quick turns.
     const dx=p.x-here.x,dz=p.z-here.z;
     const across=dx*m[10]-dz*m[8],ahead=-dx*m[8]-dz*m[10];
     arrow=Math.atan2(across,ahead);
     if(a.w>0&&Math.abs(a.x)<a.w&&Math.abs(a.y)>a.w)arrow=a.y>0?0:Math.PI;
     x=w*(.5+.34*Math.sin(arrow));y=h*(.47-.145*Math.cos(arrow))
   }else{
     const rise=p.track?28*u:clamp(h*1.7/a.w,16*u,57*u);
     let top=clamp(y-rise-(soft?0:1.6*u*Math.sin(clock*3)),.18*h,.7*h);
     if(Math.abs(x-w*.5)<.07*h&&Math.abs(top-h*.43)<.08*h)top=h*.344;
     if(!p.track){
       ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,top);
       ctx.strokeStyle=ink;ctx.lineWidth=3*u;ctx.stroke();
       ctx.strokeStyle=cyan;ctx.lineWidth=1.5*u;ctx.stroke()
     }
     y=top
   }
   symbol(ctx,x,y,u*(first?1:.72),color,arrow);
   if(first){
     const rise=!p.track&&p.y>0&&here.y<p.y?' · 상승':'';
     tag(ctx,w,h,x,y,u,color,(p.label?p.label+'  ':'')+Math.round(distance)+' m'+rise,p.fill)
   }
 }
 ctx.restore()
}
