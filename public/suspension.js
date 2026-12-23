// The visual suspension reads terrain and post-collision motion only. The
// root, velocity, lock direction and online simulation remain authoritative.
import {groundAt,suitFloor} from './cover.js';

const {abs,min,max,hypot,exp,sin,cos,atan2,sqrt}=Math;
const unit=x=>max(0,min(1,x));
const ramp=t=>{t=unit(t);return t*t*(3-2*t)};
const bound=(x,limit)=>max(-limit,min(x,limit));
const idle=Object.freeze({landing:0,brake:0,step:0,vx:0,vz:0});
const damped=t=>t>7?0:t*exp(1-t)*(1-ramp((t-2.35)/4.65));

// Chassis in order: Seraph, Bastion, Vesper and Atlas. A heavier frame
// rides farther into its buffers and recovers more slowly.
const mass=[.89,1.21,.8,1.04];
export function clearance(mesh,suit=false){
 const {x,y,z}=mesh.position;
 return y>.001?max(0,y-(suit?suitFloor(mesh.position):groundAt(x,z,y+.001))):0
}

function initial(y,yaw){
 return {events:{...idle},yaw,turn:0,peak:y,down:0,grounded:true,airTime:0,
   boost:0,thrust:0,fastX:0,fastZ:0,slowX:0,slowZ:0,lastX:0,lastZ:0,
   spin:0,phase:0,catchX:0,catchZ:0,grip:0,peakX:0,peakZ:0,age:1,delay:0,strike:0,settle:1,braking:0,skid:1}
}
export function motionEvents(q){return q?.suspension?.events||idle}

// A short and long velocity average separate load transfer from uniform
// travel. Keep momentum in world axes while aiming turns the chassis.
export function sampleLoad(mesh,q,dt,previous,height,rate,index,boost,ignore){
 const g=q.gait,p=mesh.position,a=mesh.rotation.y,scale=mesh.scale.x;
 const y=previous?.y??p.y;
 const fallSpeed=dt>0?(y-p.y)/dt:0;
 const r=q.suspension??=initial(y,a),ev=r.events;
 const m=r.mass=mass[index]??min(1.29,.8+scale*.23);
 const vx=g.worldX,vz=g.worldZ,speed=hypot(vx,vz);
 const grounded=g.grounded;
 ev.step=ev.landing=ev.brake=0;
 ev.vx=r.lastX;ev.vz=r.lastZ;
 r.lastX=vx;r.lastZ=vz;
 r.skid+=dt;r.settle+=dt;r.delay=max(0,r.delay-dt);
 if(ignore){
   r.boost=r.thrust=r.down=r.airTime=r.grip=r.strike=r.braking=0;
   r.peak=p.y;r.delay=.13;
 }else if(!grounded){
   r.peak=max(r.peak,y,p.y);
   r.airTime+=dt;
   if(p.y<y)r.down=max(r.down*exp(-dt*1.8),fallSpeed);
   if(boost){r.boost+=dt;r.thrust=max(r.thrust,speed)}
   r.grip=r.strike=r.braking=0;
 }else if(!r.grounded){
   const drop=max(0,r.peak-p.y),down=max(r.down,fallSpeed);
   // Distinguish a real landing from a rush skill, a tiny ledge or an
   // unusually fast network sample. Low gravity has its own softer onset.
   const fall=drop>.135&&down>1?unit(.45*sqrt(drop/6)+.55*down/15):0;
   const glide=r.boost>.041&&r.thrust>.9*rate?unit(.29+.36*r.thrust/(rate*3.35)):0;
   if(fall||glide){
     ev.landing=unit((max(fall,glide)+min(fall,glide)*.16)*(.63+.37*m));
     r.strike=ev.landing;r.settle=0;
     r.delay=.17;
   }
   r.boost=r.thrust=r.down=r.airTime=0;r.peak=p.y;
 }else r.peak=p.y;
 r.grounded=grounded;

 const signed=atan2(sin(a-r.yaw),cos(a-r.yaw));
 r.yaw=a;
 r.turn=bound((r.turn-(abs(signed)<.62?signed:0))*exp(-dt*13/m),.181);
 const active=grounded&&!ignore;
 const fast=active?1-exp(-dt*34):1,slow=active?1-exp(-dt*7.5/m):1;
 const limit=ignore?0:min(1/rate,1/(speed||1));
 const dx=vx*limit,dz=vz*limit;
 r.fastX+=(dx-r.fastX)*fast;r.fastZ+=(dz-r.fastZ)*fast;
 r.slowX+=(dx-r.slowX)*slow;r.slowZ+=(dz-r.slowZ)*slow;
 // Record a single contact when a frame brakes sharply, including a
 // reversal. The direction is that of the incoming momentum.
 if(active&&r.delay===0){
   r.age+=dt;
   const projection=(vx*r.peakX+vz*r.peakZ)/(r.grip||1);
   if(r.grip>rate*.6&&projection<.51*r.grip&&r.age<.175){
     ev.vx=r.peakX;ev.vz=r.peakZ;
     r.catchX=r.peakX/r.grip;r.catchZ=r.peakZ/r.grip;
     r.braking=ev.brake=unit((r.grip-.16*rate)/rate*(.61+.35*m));
     r.skid=0;r.delay=.21;r.grip=0;
   }else if(r.age>=.175||speed>=r.grip*.975){
     r.grip=speed;r.peakX=vx;r.peakZ=vz;r.age=0
   }
   if(!ev.brake)ev.step=g.step
 }
 const fx=r.slowX-r.fastX,fz=r.slowZ-r.fastZ;
 r.x=bound((cos(a)*fx-sin(a)*fz)*2.5,1);
 r.z=bound((sin(a)*fx+cos(a)*fz)*2.5,1);
 r.turnLoad=active?r.turn:0;
 // Only step a pivot when the feet are no longer striding. Integrate the
 // wrapped angle rather than absolute yaw so crossing ±π is continuous.
 // Discard a hard lock snap or a teleport as a source of angular velocity.
 const turning=active&&index>=0&&dt>0&&abs(signed)<.62;
 r.spin+=((turning?bound(signed/dt,9):0)-r.spin)*(1-exp(-dt*17/m));
 const pivot=turning?ramp((abs(r.spin)-.7)/3.4)*(1-g.weight)**2:0;
 if(pivot>0)r.phase=(r.phase+dt*min(3.15,.95+.39*abs(r.spin)))%1;
 else r.phase=0;
 const cycle=r.phase*2*Math.PI;
 r.transfer=-sin(cycle)*pivot;r.pivot=pivot;
 for(let i=0;i<2;i++){
   const leg=g.feet[i],d=i?1:-1;
   // Counter-rotate through the stance half-cycle and come forward
   // again while unloaded. The outside foot leads on the next half-turn.
   leg.pivot=pivot*d*cos(cycle)*bound(-.088*r.spin,.41);
   leg.clear=max(0,d*sin(cycle))**2*pivot*.235;
 }
 r.stopX=cos(a)*r.catchX-sin(a)*r.catchZ;
 r.stopZ=sin(a)*r.catchX+cos(a)*r.catchZ;
 r.pilot=index>=0;
 r.catch=r.strike*damped(r.settle/(.094*m));
 r.brake=r.braking*damped(r.skid/(.102*m));
 // Extend the legs just before touchdown. During a ground skim, speed
 // relative to walking speed is a better release clock than altitude.
 r.launch=!grounded&&!ignore?1-ramp(r.airTime/.114):0;
 r.prepare=0;
 if(!grounded&&!ignore&&(!boost||index<0)){
   if(height>.001&&p.y<y)r.prepare=ramp(1-height/(.145*min(19,max(3,r.down))));
   else if(height<=.001&&r.boost&&!boost)r.prepare=ramp((3.03-speed/rate)/1.78)
 }
 // Hold the feet apart through compression. Close the stance gradually
 // once the load is off the axles.
 r.load=r.strike*(1-ramp((r.settle/m-.19)/.34));
 return r
}

// Roll about the hip bearing. Actual muzzle transforms are solved after
// this stage, so target alignment also survives a hard landing.
export function suspension(u,r,attenuation=1){
 const b=u.body,h=u.legs[0].position.y;
 const strength=attenuation*r.mass;
 // After the legs reach peak compression the springs push the hull
 // back up, then the secondary dampers arrest the return. Never pull
 // the stance boots above ground just to sell a stronger impact.
 const t=r.settle/r.mass;
 const rebound=r.strike*(ramp((t-.118)/.141)-ramp((t-.259)/.166));
 const second=r.strike*(ramp((t-.291)/.096)-ramp((t-.387)/.203));
 const press=strength*(max(0,.445*r.catch-.11*rebound+.043*second)+.169*r.brake+
   .048*(r.x*r.x+r.z*r.z)+.082*r.pivot);
 const pitch=strength*(.089*r.catch-.051*r.z);
 const roll=strength*.044*r.x;
 b.position.y-=press;
 b.position.z+=.165*strength*r.z-h*sin(pitch);
 b.position.x+=.152*strength*r.x+h*(sin(b.rotation.z+roll)-sin(b.rotation.z));
 b.rotation.x+=pitch;b.rotation.z+=roll;b.rotation.y+=.47*r.turnLoad*attenuation;
 u.torso.rotation.x+=strength*(.145*r.catch+.070*r.brake*(r.pilot?r.stopZ:1)-.061*r.z);
 u.torso.rotation.z+=strength*.061*r.x;
 u.torso.rotation.y+=.39*r.turnLoad*attenuation;
 u.neck.rotation.x-=strength*(.156*r.catch+.04*r.brake*(r.pilot?r.stopZ:1)-.07*r.z);
 u.neck.rotation.z-=strength*.068*r.x;
 u.neck.rotation.y-=.74*r.turnLoad*attenuation;
 if(!r.pilot||!strength)return;

 // A stop loads the leading leg, then the shoulder and finally the
 // backpack. The head counter-steers and the bores are solved afterwards.
 const drag=r.braking*damped(max(0,r.skid/r.mass-.044)/.118);
 const pitchLoad=r.stopZ*drag,sideLoad=r.stopX*drag;
 const trail=r.strike*damped(max(0,t-.036)/.131)-.67*rebound;
 const transfer=r.transfer*attenuation;
 b.position.x+=.115*transfer+.108*strength*r.brake*r.stopX;
 b.position.z+=.125*strength*r.brake*r.stopZ;
 u.torso.rotation.z-=strength*(.148*sideLoad+.07*transfer);
 u.torso.rotation.x+=strength*(.173*pitchLoad+.091*trail-.102*rebound);
 u.neck.rotation.x-=strength*(.13*pitchLoad+.067*trail-.082*rebound);
 u.neck.rotation.z+=strength*(.095*sideLoad+.058*transfer);
 for(let i=0;i<2;i++){
   const d=i?1:-1,arm=u.arms[i],wing=u.wings[i];
   arm.rotation.x+=strength*(-.23*pitchLoad+.19*trail-.084*rebound);
   arm.rotation.z+=strength*(.153*sideLoad+d*.19*trail);
   arm.userData.elbow.rotation.x-=strength*(.135*trail+.08*drag);
   wing.rotation.x+=strength*(-.194*trail+.135*pitchLoad);
   wing.rotation.z+=strength*(d*(.28*trail-.123*rebound)+.12*sideLoad);
   wing.rotation.y+=attenuation*(.87*r.turnLoad+d*.122*drag);
 }
}
