// Pilot-specific, camera-aware energy effects. A shot lives in the world even
// after its weapon, target, or camera changes direction.
import {makeTracers} from './tracers.js';
export function makeSignatures(T) {
 const shots=makeTracers(falloff);
 const fx=[], glows=new Map();
 const pi=Math.PI, tau=pi*2, {sin,cos,min,max}=Math;
 const sat=x=>max(0,min(1,x)), ease=t=>1-(1-sat(t))**3;
 const life={crescent:.19,cross:.33,rail:.33,laser:.39,vortex:1.25,inferno:.65,nova:.98,shock:1.3};
 const base={crescent:'#ff9228',cross:'#ff9228',rail:'#278bff',laser:'#45ffd1',vortex:'#4787ff',inferno:'#ff2255',nova:'#19ffb6',shock:'#ff3020'};
 let ctx,M,P,W,H,S,U,gain;
 const hot='#f8e8ce',cold='#ceeafa';
 function emit(kind,origin,destination,color=base[kind],scale=1){
  if(!Object.hasOwn(life,kind)||!origin||!destination)return;
  const a=origin.clone(),b=destination.clone(),axis=b.clone().sub(a);
  if(axis.lengthSq()<.00001)axis.set(0,0,-1);
  axis.normalize();
  const right=new T.Vector3(-axis.z,0,axis.x);
  if(right.lengthSq()<.0001)right.set(1,0,0);
  right.normalize();
  const up=right.clone().cross(axis).normalize();
  if(fx.length>=32)fx.shift();
  const seed=Math.random()*tau;
  fx.push({kind,a,b,axis,right,up,col:color||base[kind],s:max(.05,min(1.8,scale)),duration:life[kind],age:0,seed});
 }
 function clear(){fx.length=0;shots.clear()}
 function update(dt){
  shots.update(dt);
  let live=0;
  for(let i=0;i<fx.length;i++){const e=fx[i];e.age+=dt;if(e.age<e.duration)fx[live++]=e}
  fx.length=live;
 }
 // Keep perspective for positions, but bound the footprint of light and
 // debris by the short screen edge, including when rotating a phone.
 const near=2;
 function view(x,y,z){
  x-=M[12];y-=M[13];z-=M[14];
  return {x:P*(x*M[0]+y*M[1]+z*M[2]),y:-P*(x*M[4]+y*M[5]+z*M[6]),d:-x*M[8]-y*M[9]-z*M[10]};
 }
 function project(p){
  if(!(p.d>=near))return null;
  const x=W*.5+p.x/p.d,y=H*.5+p.y/p.d,m=S*.21;
  if(!(x>=-m&&x<=W+m&&y>=-m&&y<=H+m))return null;
  return {x,y,k:min(P/p.d,S*.069),visibility:sat((p.d-near)/3)};
 }
 const screen=(x,y,z)=>project(view(x,y,z)),point=v=>screen(v.x,v.y,v.z);
 function local(e,t,u=0,v=0){
  const {a,b,right:r,up:h}=e;
  return screen(a.x+(b.x-a.x)*t+r.x*u+h.x*v,a.y+(b.y-a.y)*t+r.y*u+h.y*v,a.z+(b.z-a.z)*t+r.z*u+h.z*v);
 }
 // Clip long rail and orbital traces to the frustum before dividing by Z.
 // A missing sky endpoint must never create a full-height screen stripe.
 function segment(a,b,maxLength=S*.169){
  const w=W*.5+S*.045,h=H*.5+S*.045;
  let lo=0,hi=1;
  function clip(x,y){
   if(x<0&&y<0)return false;
   if(x<0)lo=max(lo,x/(x-y));else if(y<0)hi=min(hi,x/(x-y));
   return lo<=hi;
  }
  if(!clip(a.d-near,b.d-near)||!clip(w*a.d+a.x,w*b.d+b.x)||!clip(w*a.d-a.x,w*b.d-b.x)
    ||!clip(h*a.d+a.y,h*b.d+b.y)||!clip(h*a.d-a.y,h*b.d-b.y))return null;
  const at=t=>project({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,d:max(near,a.d+(b.d-a.d)*t)});
  const p=at(lo),q=at(hi);
  if(!p||!q)return null;
  const dx=p.x-q.x,dy=p.y-q.y,d=Math.hypot(dx,dy);
  if(d<.5)return null;
  // A moving pulse leaves just a short wake, even along the near plane.
  const k=min(1,maxLength/d);
  p.x=q.x+dx*k;p.y=q.y+dy*k;
  ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);
  return [p,q];
 }
 function falloff(col){
  if(glows.has(col))return glows.get(col);
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d'),f=g.createRadialGradient(64,64,0,64,64,64);
  f.addColorStop(0,col);f.addColorStop(.09,col+'ed');f.addColorStop(.24,col+'8c');
  f.addColorStop(.5,col+'30');f.addColorStop(.76,col+'0b');f.addColorStop(1,col+'00');
  g.fillStyle=f;g.fillRect(0,0,128,128);
  if(glows.size>24)glows.clear();
  glows.set(col,c);return c;
 }
 function halo(p,col,r,f,h=r){
  if(!p)return;
  r=min(S*.072,r);h=min(S*.072,h);
  if(p.x< -r||p.x>W+r||p.y< -h||p.y>H+h||r<.25||h<.12)return;
  const alpha=min(.44,f)*(p.visibility??1)*gain;
  if(alpha<.006)return;
  ctx.globalAlpha=alpha;ctx.drawImage(falloff(col),p.x-r,p.y-h,r*2,h*2);
 }
 function flare(p,col,r,f){
  if(!p||f<.015)return;
  r=min(S*.064,r);
  halo(p,col,r*1.06,f*.32);halo(p,hot,r*.22,f*.4);
 }
 function fill(col,f){ctx.globalAlpha=min(.88,sat(f))*gain;ctx.fillStyle=col;ctx.fill()}
 function stroke(col,f,w,limit=S*.009){
  if(f<.008||w<.1)return;
  ctx.globalAlpha=min(.86,f)*gain;ctx.lineWidth=max(.45,min(limit,w));ctx.strokeStyle=col;ctx.stroke()
 }
 function filament(col,f,w,core=cold){
  w=min(S*.0047,w);
  stroke(col,f*.22,w*2.3);stroke(col,f*.77,w);stroke(core,f*.53,w*.39);
 }
 function path(n,at){
  ctx.beginPath();let prev=null;
  for(let i=0;i<=n;i++){const p=at(i/n,i);if(p){
    if(prev&&Math.hypot(prev.x-p.x,prev.y-p.y)<S*.13)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y)
  }prev=p}
 }
 function splinter(x,y,X,Y,w,col,f){
  const dx=X-x,dy=Y-y,d=Math.hypot(dx,dy);if(!(d>=.2&&d<=S*.057&&f>=.01))return;
  const a=w*dy/d,b=-w*dx/d;
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx*.75+a,y+dy*.75+b);
  ctx.lineTo(X,Y);ctx.lineTo(x+dx*.65-a,y+dy*.65-b);ctx.closePath();fill(col,f);
 }
 // Independent velocities and drag give the ejecta a short incandescent
 // leading tip and a longer cooling tail. Keep the seed fixed per impact.
 function sparks(e,p,u,r,amount,metal=false){
  if(!p||u<0||u>=1)return;
  r=min(r,S*.139);
  for(let i=0;i<amount;i++){
   const a=e.seed+i*2.39996,k=(u-.082*(1+sin(i*33)))*(1.3+.34*cos(i*27));
   if(k<=0||k>=1)continue;
   const speed=r*(.68+.31*sin(i*51)),vx=cos(a)*speed,vy=(sin(a)-.24)*speed*.79;
   const t=1-(1-k)**2,tail=max(0,t-(.064+.092*(1-k))*(1+.46*cos(i*61)));
   const x=p.x+vx*t,y=p.y+vy*t+r*.37*k*k;
   const X=p.x+vx*tail,Y=p.y+vy*tail+r*.37*max(0,k-.058)**2;
   const w=U*(metal&&i%5===0?1.69:.95+.33*sin(i*34)),f=(1-k)**.72*(p.visibility??1);
   const c=metal&&i%5===0?'#665960':i%3?'#f0823b':e.col;
   splinter(X,Y,x,y,w,c,f*.88);
   if(i%4&&k<.56)splinter(X*.27+x*.73,Y*.27+y*.73,x,y,w*.83,hot,f*.73);
  }
 }
 function radial(e,r,angle,y){
  return screen(e.b.x+r*cos(angle),y,e.b.z+r*sin(angle));
 }
 // A narrow glint travels along the arc. Stroke samples directly so that a
 // clipped or folded trajectory can never close into a large filled polygon.
 function brush(at,col,width,alpha=1,segments=16){
  if(alpha<.02)return;
  const pts=[];
  let length=0;
  for(let i=segments;i>=0;i--){
   const p=at(i/segments);
   if(!p)break;
   if(pts.length){
    const prev=pts[pts.length-1],d=Math.hypot(p.x-prev.x,p.y-prev.y);
    if(d>S*.045||length+d>S*.202)break;
    length+=d;
   }
   pts.push(p);
  }
  if(length<.7)return;
  const w=min(width*1.35,S*.0036);
  ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);
  for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i].x,pts[i].y);
  stroke(col,.19*alpha,w*2.3);stroke(col,.79*alpha,w);
  ctx.beginPath();
  const from=Math.floor(pts.length*.12),to=Math.floor(pts.length*.66);
  ctx.moveTo(pts[from].x,pts[from].y);
  for(let i=from+1;i<=to;i++)ctx.lineTo(pts[i].x,pts[i].y);
  stroke(hot,.54*alpha,w*.46)
 }
 // Legacy crescent cues mark actual contact only. Sword trails use the
 // articulated blade transforms in makeFX and cannot fly downrange.
 function crescent(e,u){
  if(e.a.distanceToSquared(e.b)>81)return;
  const p=point(e.b);if(!p)return;
  const q=min(S*.046,p.k*e.s);
  flare(p,e.col,q*.74,(1-u)**2);
  sparks(e,p,u,q*1.86,10);
 }
 function cross(e,u){
  const p=point(e.b);if(!p)return;
  const q=min(S*.05,p.k*e.s),r=q*(1.45+.51*ease(u)),f=(1-u)**1.29*p.visibility;
  for(const sign of [-1,1]){
   const k=u-(sign===1?.114:0);if(k<0)continue;
   const a=.76*sign-.1+u*.09,dx=cos(a),dy=sin(a),sweep=ease(k*5+.12),tail=ease((k-.25)*1.22);
   const at=t=>{
    const l=(-1+2*(tail+(sweep-tail)*t))*r,d=.035*r*cos(l/r*pi*.5);
    return {x:p.x+dx*l+dy*d,y:p.y+dy*l-dx*d}
   };
   brush(at,e.col,q*.072*f+U*.62,f);
   flare(at(1),e.col,q*.63,(1-sweep)*f);
  }
  flare(p,e.col,q*1.27,sat(1-u*2.71));sparks(e,p,u,r*1.21,19,true);
 }
 function rail(e,u){
  const a=point(e.a),b=point(e.b),f=(1-u)**1.64,s=e.s;
  const head=Math.min(1,.055+u*1.72),tail=max(0,head-.5*(1-u));
  const v=t=>view(e.a.x+(e.b.x-e.a.x)*t,e.a.y+(e.b.y-e.a.y)*t,e.a.z+(e.b.z-e.a.z)*t);
  const span=segment(v(tail),v(head),S*.34);
  if(span){
   const [p,q]=span,w=max(U*1.16,p.k*.086*s)*(1.05-u*.65),opacity=f*min(p.visibility,q.visibility);
   stroke(e.col,opacity*.33,w*5,S*.022);
   stroke(e.col,opacity,w*2.4,S*.013);stroke('#f5fdff',opacity,w);
   const ion={x:p.x*.66+q.x*.34,y:p.y*.66+q.y*.34};
   halo(ion,e.col,w*5.3,opacity*.16);
   // Fractured ionisation paths trail the hot center conductor.
   for(let j=0;j<5;j++){
    const t=(j+.12*sin(j*29+e.seed))/5,d=.041+.04*sin(j+1.6);
    const dx=q.x-p.x,dy=q.y-p.y,z=max(1,Math.hypot(dx,dy));
    const l=(1.92+u*5)*w*sin(e.seed+j*4)*(1-t);
    const x=p.x+dx*t-l*dy/z,y=p.y+dy*t+l*dx/z;
    splinter(x,y,x+dx*d,y+dy*d,U*1.12,j%3?e.col:cold,opacity*.74)
   }
  }
  if(a){flare(a,e.col,a.k*.78*s,sat(1-u*3.8));sparks(e,a,u*1.8,a.k*1.26*s,9)}
  if(b){flare(b,e.col,b.k*.91*s,f);sparks(e,b,u,b.k*1.65*s,14)}
 }
 function laser(e,u){
  const a=view(e.a.x,e.a.y,e.a.z),b=view(e.b.x,e.b.y,e.b.z);
  // The shot hits instantly. Keep the entire clipped beam lit as it cools.
  const span=segment(a,b,Infinity),main=e.s>=.7,f=(1-u**3)**2;
  if(span){
   const [p,q]=span,alpha=f*(p.visibility+q.visibility)*.5*(main?1:.76);
   const w=min(S*.009,max(U*4.4,max(p.k,q.k)*.15))*e.s*(1-.41*u);
   stroke(e.col,alpha*.18,w*3.7,S*.029);
   stroke(e.col,alpha*.46,w*1.8,S*.016);
   stroke(e.col,alpha*.86,w);
   stroke('#f4fffd',alpha,w*.44);
  }
  const muzzle=project(a);
  if(muzzle)flare(muzzle,e.col,muzzle.k*1.22*e.s,f);
  if(!main)return;
  // Ripples travel in planes perpendicular to the shot. Bound their projected
  // radius even if the camera flies through one during the flash.
  for(let i=0;i<3;i++){
   const t=(u+.03-i*.18)*1.55;
   if(t<=0||t>=1)continue;
   const p=local(e,t);if(!p)continue;
   const depth=a.d+(b.d-a.d)*t,r=min((.46+.65*ease(t*3))*e.s,S*.027*depth/P);
   const alpha=f*p.visibility*sat(t*12)*sat((1-t)*5);
   path(24,k=>local(e,t,r*cos(k*tau),r*sin(k*tau)));
   stroke(e.col,alpha*.26,U*3.1);stroke(cold,alpha*.72,U*1.2);
  }
 }
 function vortex(e,u){
  const p=point(e.b);if(!p)return;
  const f=min(sat(u*7+.08),sat((1-u)*4.5))*p.visibility,q=min(S*.039,p.k*e.s),r=q*(.16+ease(u*6));
  if(r<.25||f<.01)return;
  halo(p,e.col,r*1.47,.14*f);
  // Accelerating fragments trace the field without obscuring its target.
  for(let i=0;i<19;i++){
   const k=(u*1.41+.4127*i+.13*sin(i*45)+.13)%1,a=e.seed+i*2.39996+u*2.46+k*k*2.73;
   const m=r*(.28+(1-k)**1.21*(3.35+.67*sin(i*4)));
   const at=t=>{
    const theta=a+t*t*.42+t*.27,l=m*(1-.25*t);
    const x=cos(theta)*l,y=sin(theta)*l*(i%3?.43:.84);
    return {x:p.x+x*.911+y*.412,y:p.y+y*.911-x*.412}
   };
   const alpha=f*sin(k*pi),spot=at(1);
   if(i%3===0)brush(at,e.col,r*.046+U*.37,alpha*.82,9);
   else {path(5,at);stroke(i%3===1?cold:e.col,.58*alpha,U*(.86+.35*sin(a)))}
   const v=at(.74);
   splinter(v.x,v.y,spot.x,spot.y,U*1.76,i%2?'#7691af':cold,alpha*.83);
   if(i%3===0)halo(spot,e.col,q*.36,alpha*.39)
  }
  if(u>.74){const k=(u-.74)/.26;flare(p,e.col,q*1.52,sin(k*pi));sparks(e,p,k,q*2.01,11,true)}
 }
 function inferno(e,u){
  const p=point(e.b),s=e.s;
  for(let i=0;i<5;i++){
   const k=(u-.075*i)/.63;if(k<0||k>=1)continue;
   const a=e.seed+i*2.39996,r=s*(1.73+.6*sin(i*41)),tail=sat(k-.127);
   const at=t=>{
    const v=tail+(k-tail)*t,angle=a+v*1.27,curve=sin(pi*v)*r;
    return local(e,v,cos(angle)*curve,sin(angle)*curve+.68*curve)
   };
   const spot=at(1);if(!spot)continue;
   const q=min(S*.055,spot.k*s),alpha=spot.visibility*sat(k*12)*sat((1-k)*9);
   brush(at,e.col,max(.68*U,q*.054),alpha,11);
   halo(spot,e.col,q*.47,.44*alpha);halo(spot,hot,q*.126,.41*alpha)
  }
  if(p&&u>.49){
   const t=(u-.49)/.51,r=min(S*.065,p.k*s);
   sparks(e,p,t,r*2.41,18,true);flare(p,'#ff5e3f',r*1.16,sin(t*pi)*.86)
  }
 }
 function nova(e,u){
  const s=e.s;
  for(let i=0;i<5;i++){
   const a=2.39996*i+e.seed,r=i?s*(3.66+.83*sin(i*25)):0,k=(u-.077*i)/.69;
   if(k<0||k>=1)continue;
   const x=e.b.x+r*cos(a),z=e.b.z+r*sin(a),bottom=34*(1-ease(k*3.74))+.12;
   const y=34*(1-ease((k-.21)*3.74))+.12;
   const span=segment(view(x,y,z),view(x,bottom,z));
   if(span){
    const end=span[1],width=max(1.21*U,end.k*s*(i?.069:.105))*(1-.89*k);
    filament(e.col,end.visibility*(i?.68:.88),width)
   }
   if(k>.18){
    const end=screen(x,bottom,z);if(!end)continue;
    const t=(k-.18)/.82,q=min(S*.073,end.k*s);
    flare(end,e.col,q*(i?.82:1.27),.86*(1-t));
    sparks(e,end,t,q*(i?1.28:2.28),i?8:17,true)
   }
  }
 }
 function shock(e,u){
  // Preserve the exact expanding gameplay hazard boundary. Scorched
  // fragments trail its leading edge in place of decorative concentric rings.
  const r=18*u*e.s,f=sat((1-u)*8),col=e.col;
  if(r>.08){
   path(104,t=>radial(e,r,t*tau,.16));stroke(col,f*.18,U*3.8);stroke(col,f*.84,U*2.12);
  }
  for(let j=0;j<57;j++){
   const a=tau*(j+.59*sin(j*37))/57,p=radial(e,r,a,.11);
   if(!p||p.x< -S*.06||p.x>W+S*.06||p.y< -S*.06||p.y>H+S*.06)continue;
   const phase=(u*4.4+.618*j+.14*sin(j*51)+.14)%1;
   const q=radial(e,r-.24-.58*phase,a,.14+.68*sin(phase*pi)*(.6+.4*sin(j*19)));
   if(!q)continue;
   const d=min(1,S*.031/max(1,Math.hypot(p.x-q.x,p.y-q.y))),alpha=f*p.visibility;
   splinter(p.x,p.y,p.x+(q.x-p.x)*d,p.y+(q.y-p.y)*d,min(U*1.8,p.k*.059)*(.72+.31*sin(j*28)),j%3?col:'#db8639',alpha*.86*sin(phase*pi));
   if(j%4===0)halo(p,col,p.k*.72,alpha*.32,p.k*.226)
  }
  if(u<.29)flare(point(e.b),col,S*.082,1-u/.29)
 }
 const painters={crescent,cross,vortex,inferno,nova,shock};
 function draw(c,camera,t,laserLayer=c,soft=false){
  if(!fx.length)return;
  ctx=c;W=c.canvas.width;H=c.canvas.height;S=min(W,H);
  if(!S)return;
  M=camera.matrixWorld.elements;P=H*camera.projectionMatrix.elements[5]*.5;
  U=max(.68,min(2,S/660));
  // Draw directly onto the existing transparent overlay. Source-over keeps
  // overlapping sparks chromatic without adding RGB values to saturation.
  // Share exposure across simultaneous hits, preserving the danger telegraph.
  const load=fx.reduce((n,e)=>n+(e.kind==='shock'||e.kind==='laser'&&e.s<.7?0:1-e.age/e.duration),0);
  const exposure=1/Math.sqrt(max(1,load*.84));
  ctx.save();ctx.globalCompositeOperation='source-over';ctx.lineCap='round';ctx.lineJoin='round';
  for(const e of fx){
   // The beam indicates the path of damage. Paint it below the reticle,
   // separately from the translucent smoke layer, with reduced light on soft.
   if(e.kind==='laser'||e.kind==='rail'){
    ctx=laserLayer;ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    gain=exposure*(soft?.68:1);
    (e.kind==='laser'?laser:rail)(e,e.age/e.duration);
    ctx.restore();ctx=c;
   }else{
    gain=e.kind==='shock'?1:exposure;
    painters[e.kind](e,e.age/e.duration)
   }
  }
  ctx.restore()
 }
 return {emit,update,draw,clear,armor:shots.armor,tracer:shots.tracer,salvo:shots.salvo,drawShots:shots.draw,placeRockets:shots.place}
}
