import {SHOT_REACH} from './field.js';
// Ordnance is drawn after the dimmed particle layer, before the reticle.
// One live round maps to one silhouette, independent of the physics tick rate.
import {Vector3} from './three.module.js';
import {makeArmorSparks} from './armor-sparks.js';
import {rocketRack} from './rockets.js';
import {blocked} from './cover.js';

export const ROUND_SPEED=.76, ROCKET_SPEED=46;
export const ROCKET_LIFE=.14+SHOT_REACH/ROCKET_SPEED;
const {min,max,hypot}=Math;
const clamp=(v,lo,hi)=>max(lo,min(hi,v));
const ally={rim:'#053551',edge:'#00cdff',hot:'#9affff',core:'#f0ffff'};
const enemy={rim:'#651125',edge:'#ff3217',hot:'#ff983e',core:'#fff6ca'};
const exhaust={rim:'#62280d',edge:'#ff8215',hot:'#ffd65a',core:'#fffde6'};

// Sample the turn, not the camera. Recycle the oldest point after 0.25 s.
export function rememberFlight(m,dt){
 if(!m.trail){m.trail=[];m.sampleAt=0}
 const t=max(0,m.age-dt);
 if(t<m.sampleAt)return;
 const p=m.trail.length<12?new Vector3():m.trail.shift();
 p.copy(m.p);p.t=t;m.trail.push(p);m.sampleAt=t+.021;
}

export function makeTracers(falloff){
 const pulses=[],remote=[],vec=new Vector3(),rack=rocketRack(),sparks=makeArmorSparks();
 // Twin cannon and drone hits register immediately. The tracer lingers
 // independently, without changing fire cadence, heat or the damage frame.
 function tracer(from,to,kind,hostile=false){
   const drone=kind==='drone';
   if(pulses.length>=32)pulses.shift();
   pulses.push({a:from.clone(),b:to.clone(),age:0,life:drone?.24:.19,drone,hostile});
 }
 // Remote volley packets contain an action and pose, not missile positions.
 // Reconstruct the spread visually. Only the firing peer can award a hit.
 function salvo(left,right,target){
   const axis=target.clone().sub(left).normalize();
   const lateral=new Vector3(-axis.z,0,axis.x).normalize();
   for(let i=0;i<10;i++){
     const start=i%2?right:left;
     const control=start.clone().lerp(target,.23).addScaledVector(lateral,(i%2?1:-1)*(4+i%3));
     control.y+=4+i*.36;
     if(remote.length>=20)remote.shift();
     remote.push({p:start.clone(),a:start.clone(),b:target.clone(),control,
       age:-i*.06,life:.22+start.distanceTo(target)/ROCKET_SPEED,v:new Vector3()});
   }
 }
 function update(dt){
   sparks.update(dt);
   for(const list of [pulses,remote]){
     let live=0;
     for(const m of list){
       m.age+=dt;
       if(m.age>=m.life)continue;
       if(m.control&&m.age>0&&dt>0){
         rememberFlight(m,dt);
         const t=m.age/m.life,u=1-t;
         vec.copy(m.a).multiplyScalar(u*u).addScaledVector(m.control,2*u*t).addScaledVector(m.b,t*t);
         if(blocked(m.p,vec))continue;
         m.v.subVectors(vec,m.p).normalize().multiplyScalar(ROCKET_SPEED);m.p.copy(vec);
       }
       list[live++]=m;
     }
     list.length=live;
   }
 }
 let c,w,h,span,matrix,focal,soft;
 function project(p){
   const m=matrix,x=p.x-m[12],y=p.y-m[13],z=p.z-m[14];
   const d=-(m[8]*x+m[9]*y+m[10]*z);
   if(!(d>2.8))return null;
   const k=focal/d;
   return {x:w*.5+k*(x*m[0]+y*m[1]+z*m[2]),y:h*.5-k*(x*m[4]+y*m[5]+z*m[6]),d};
 }
 function inView(p){
   const pad=.15*span;
   return p&&p.x>=-pad&&p.x<=w+pad&&p.y>=-pad&&p.y<=h+pad;
 }
 function facet(col,alpha,...points){
   c.globalAlpha=alpha;c.fillStyle=col;c.beginPath();c.moveTo(points[0],points[1]);
   for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
   c.closePath();c.fill();
 }
 // Taper both ends. The leading point coincides with the actual round.
 function lance(length,r,palette,alpha){
   const n=min(r*.92,length*.12),{rim,edge,hot,core}=palette;
   if(!soft){
     // A cached, anisotropic bloom keeps the hot edge legible on metal and sky.
     const glow=falloff(edge);
     c.globalAlpha=.68*alpha;
     c.drawImage(glow,-length*1.15,-r*3.6,length*1.48,r*7.2);
     c.drawImage(glow,-n-r*4.6,-r*4.6,r*9.2,r*9.2);
   }
   const shell=(tint,opacity,a,b)=>{
     const width=r*a;
     facet(tint,opacity,0,0,-n,-width*.81,-length*.23,-width,-length*.49,-width*.48,
       -length*b,0,-length*.49,width*.48,-length*.23,width,-n,width*.81);
   };
   shell(rim,alpha*.46,1.02,1);
   shell(edge,alpha,.85,.98);
   shell(hot,alpha,.56,.83);
   shell(core,alpha,.32,.72);
 }
 function bolt(p,q,palette,scale,alpha=1){
   if(!inView(p))return;
   const dx=q?p.x-q.x:0,dy=q?p.y-q.y:0,d=hypot(dx,dy);
   const r=clamp(.19*focal/p.d,span*.0058,span*.008)*scale;
   const length=min(span*.22,max(r*12,d));
   c.save();c.translate(p.x,p.y);
   // Foreshortened rounds retain a hot, asymmetric diffraction streak.
   // Blend the long axis into the projected trajectory as it becomes visible.
   const headOn=clamp(1-d/(r*4),0,1);
   if(headOn>0){
     facet(palette.edge,.93*alpha*headOn,-r*6,0,-r*.5,-r*.54,r*7,0,0,r*.32);
     if(!soft){
       c.globalAlpha=.65*alpha*headOn;
       c.drawImage(falloff(palette.hot),-r*9,-r*1.8,r*18,r*3.6);
     }
   }
   c.rotate(d>.5?Math.atan2(dy,dx):-.22);
   c.translate(headOn*r*1.45,0);
   lance(length,r,palette,alpha);
   c.restore();
 }
 function pulse(m){
   const a=project(m.a),b=project(m.b);
   if(!a||!b)return;
   // Progress along the projected segment prevents a near muzzle from
   // crossing most of a phone screen in the first frame.
   const u=m.age/m.life,t=min(1,.08+u*1.13),tail=max(0,t-.49*(1-u*u));
   const at=k=>({x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k,d:1/((1-k)/a.d+k/b.d)});
   bolt(at(t),at(tail),m.hostile?enemy:ally,m.drone?1.14:1,1-u**4);
 }
 function round(m,hostile){
   const head=project(m.p);
   if(!inView(head))return;
   const tail=project(vec.copy(m.p).addScaledVector(m.v,-min(m.age,.21)));
   bolt(head,tail,hostile?enemy:ally,m.big?1.55:1.19);
 }
 function vapor(m,p,palette,r){
   if(!m.trail)return;
   let next=p;
   const skip=m.nozzle.distanceToSquared(m.p);
   for(let i=m.trail.length-1;i>=0;i--){
     const v=m.trail[i],u=clamp((m.age-v.t)/(soft?.16:.30),0,1);
     if(u>=1)break;
     if(v.distanceToSquared(m.p)<skip)continue;
     const prev=project(v);
     if(!inView(prev)||hypot(next.x-prev.x,next.y-prev.y)>span*.28)break;
     // The wake broadens and rises as it cools. Each sample retains its
     // own phase, so slowing the game never causes the smoke to flicker.
     const phase=v.t*45+v.x*.41+v.z*.17;
     const drift=u*u*r,eddy=drift*Math.sin(phase);
     prev.x+=eddy*1.25;prev.y-=drift*(2.85+.8*Math.cos(phase));
     c.beginPath();c.moveTo(prev.x,prev.y);c.lineTo(next.x,next.y);
     if(!soft){
       c.strokeStyle='#283344';c.globalAlpha=(1-u)*.28;
       c.lineWidth=r*(1.35+u*1.8);c.stroke();
     }
     c.strokeStyle=u<.24?palette.hot:'#e4ecf0';c.globalAlpha=(soft?.50:.60)*(1-u);
     c.lineWidth=r*(.65+u);c.stroke();
     if(!soft){
       const radius=r*(1.14+u*3.3);
       c.globalAlpha=.31*(1-u);
       c.drawImage(falloff('#e5ebf0'),prev.x-radius+eddy,prev.y-radius,2*radius,2*radius);
     }
     next=prev;
   }
 }
 function rocket(m,hostile){
   if(m.age<=0||!m.lit||!m.nozzle)return;
   const p=project(m.nozzle),tip=project(m.p);
   if(!inView(p)||!tip)return;
   const dx=tip.x-p.x,dy=tip.y-p.y;
   const r=clamp(focal*m.radius/p.d,.004*span,.007*span);
   const side=clamp(hypot(dx,dy)/(5.8*r),0,1),plume=hostile?enemy:exhaust;
   vapor(m,p,plume,r);
   // Exhaust points away from the lens when the seeker faces us.
   if(side<.24&&p.d>tip.d)return;
   // Motor ignition follows the pod's 140 ms launch arc. The longer
   // booster plume contracts into a narrower train of shock diamonds.
   const boost=clamp((.26-m.age)/.12,0,1);
   const length=r*(2+side*(11+5*boost))*(1+.06*Math.sin(76*m.age));
   const spread=r*(.81+.24*boost),intensity=soft?.79:1;
   c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(dy,dx));
   if(!soft){
     c.globalAlpha=.66;
     c.drawImage(falloff(plume.edge),-length*1.2,-r*2.8,length*1.4,r*5.6);
   }
   facet(plume.edge,.82*intensity,0,-r*.72,-length*.23,-spread,-length,0,
     -length*.23,spread,0,r*.72);
   facet(plume.hot,.94*intensity,0,-r*.57,-length*.25,-spread*.76,-length*.91,0,
     -length*.25,spread*.76,0,r*.57);
   facet(plume.core,intensity,0,-r*.51,-length*.19,-r*.38,-length*.32,0,
     -length*.19,r*.38,0,r*.51);
   if(side>.26){
     const cell=hostile?'#ffe6ab':'#fff8c4';
     facet(cell,.93*intensity,-length*.31,0,-length*.45,-r*.43,-length*.61,0,-length*.45,r*.43);
     if(!soft)facet(cell,.77,-length*.60,0,-length*.69,-r*.25,-length*.82,0,-length*.69,r*.25);
   }
   c.restore();
 }
 function place(scene,camera,player,missiles){
   if(!missiles){rack.hide();return}
   return rack.place(scene,camera,player,missiles,remote);
 }
 function draw(ctx,camera,player,danger,missiles,reflections,reduced=false){
   if(!danger.length&&!missiles.length&&!reflections.length&&!pulses.length&&!remote.length&&!sparks.active)return;
   c=ctx;w=c.canvas.width;h=c.canvas.height;span=min(w,h);soft=reduced;
   if(!(span>0))return;
   matrix=camera.matrixWorld.elements;focal=camera.projectionMatrix.elements[5]*h*.5;
   c.save();c.lineCap='round';c.globalCompositeOperation='source-over';
   sparks.draw(c,player,project,inView,span,soft,facet);
   for(const m of pulses)pulse(m);
   for(const m of missiles)if(!blocked(m.p,player))rocket(m,false);
   for(const m of reflections)if(!blocked(m.p,player))round(m,false);
   for(const m of remote)if(!blocked(m.p,player))rocket(m,true);
   for(const m of danger)if(!blocked(m.p,player))round(m,true);
   c.restore();
 }
 return {tracer,salvo,armor:sparks.emit,update,place,draw,clear(){pulses.length=remote.length=0;rack.hide();sparks.clear()}};
}
