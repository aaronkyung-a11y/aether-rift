import {Vector3,Quaternion} from './three.module.js';

const {sin,cos,atan2,hypot,sqrt,PI,exp,abs,min,max}=Math;
const mix=(a,b,t)=>a+(b-a)*t;
const sat=x=>max(0,min(1,x));
const ease=x=>{x=sat(x);return x*x*(3-2*x)};
const localGoal=new Vector3(),base=new Quaternion(),target=new Quaternion(),axle=new Quaternion();
const right=new Vector3(1,0,0),up=new Vector3(0,1,0),front=new Vector3(0,0,1);
const desiredNormal=new Vector3(),socketNormal=new Vector3();
const foot=()=>({goal:new Vector3(),lift:0,yaw:0,pitch:0});

// Measure the swept displacement after collision resolution. Forward is +Z in
// the frame, irrespective of the camera or the current lock-on direction.
export function sampleGait(unit,q,dt,previous,grounded,velocity){
 const g=q.gait??={phase:0,feet:[foot(),foot()],lead:1,vx:0,vz:0,load:0};
 const scale=unit.scale.x,p=unit.position,a=unit.rotation.y,c=cos(a),s=sin(a);
 const dx=previous&&dt>0?(p.x-previous.x)/dt:velocity?.x||0;
 const dz=previous&&dt>0?(p.z-previous.z)/dt:velocity?.z||0;
 g.worldX=dx;g.worldZ=dz;g.step=0;
 const x=(c*dx-s*dz)/scale,z=(s*dx+c*dz)/scale;
 // Do not stride through a warp, boost, dodge or leap.
 if(!grounded||hypot(x,z)>26){
   if(g.grounded)g.takeoff=g.weight;
   g.grounded=false;
   for(const leg of g.feet)leg.raised=false;
   g.vx=g.vz=g.phase=g.load=g.weight=g.pump=g.sway=g.lean=g.drop=0;
   return g
 }
 g.grounded=true;
 const response=1-exp(-dt*32);
 g.vx=mix(g.vx,x,response);g.vz=mix(g.vz,z,response);
 const speed=hypot(g.vx,g.vz),across=g.vx/(speed||1),ahead=g.vz/(speed||1);
 if(g.load===0)g.lead=abs(across)>.24?Math.sign(across):1;
 g.load=min(1,g.load+dt*8.4);
 g.weight=ease(g.load)*ease((speed-.1)/1.9);
 if(speed<.1){g.phase=0;g.load=0}

 // One cycle has two footfalls. At speed, shorten contact rather than let
 // the boot intersect its partner. In stance the leg tracks back at exactly
 // road speed, then a cubic swing overtakes the hip in the travel direction.
 const rate=.66+.492*sqrt(speed),distance=speed/rate;
 const half=min(.26*distance,.555+.593*ahead*ahead);
 const stance=distance>0?2*half/distance:.56,flight=1-stance;
 g.phase=(g.phase+dt*rate*ease(speed/.94))%1;
 const cycle=2*PI*g.phase,effort=min(1,speed/11);
 const wave=sin(cycle)*g.lead;
 g.pump=wave*ahead*g.weight;
 g.sway=-wave*(.064+.047*abs(across))*g.weight;
 g.lean=across*(.017+.031*effort)*g.weight;
 const width=max(.71,.447+(half+.124)*abs(across));
 // Give the support knee a little travel even at the widest point.
 let drop=.105+.112*effort+.046*cos(2*cycle);
 for(let i=0;i<2;i++){
   const leg=g.feet[i],sign=i?1:-1;
   const phase=(g.phase+(sign===g.lead?0:.5))%1;
   const t=min(phase/flight,1),rise=sin(t*PI)**2;
   // Match road speed both at lift-off and touchdown. Localising the
   // easing near those ends limits follow-through on very fast shuffles.
   const travel=phase>=flight?half-distance*(phase-flight):
     half*(2*ease(t)-1)-distance*flight*t*(1-t)*(1-2*t)**5;
   const swing=(.243+.216*effort)*min(1,.45+speed*.15);
   // The outside leg opens the stance and the inside leg gathers. No
   // forward-only kick on a sidestep, no knee inversion in reverse.
   const tx=sign*width+travel*across,tz=travel*ahead;
   leg.lift=rise*swing;
   if(g.weight<.52)leg.raised=false;
   else if(leg.lift>.13)leg.raised=true;
   else if(leg.raised&&phase>=flight){g.step=sign;leg.raised=false}
   leg.yaw=sign*.11+across*(.155+.1*rise);
   leg.pitch=rise*(ahead*(.14-.29*t)-.038);
   leg.goal.set(tx,leg.lift,tz);
   const lateral=tx-unit.userData.legs[i].position.x-g.sway;
   drop=max(drop,.079+(lateral*lateral+tz*tz)*.154-.84*leg.lift);
 }
 g.drop=g.weight*g.weight*drop;
 return g
}

// Roll about the pelvis, not the root on the ground. The arm/weapon layers
// solve their aims after this translation, so a shuffle cannot steer a gun.
export function carryGait(u,g){
 const b=u.body;
 b.position.y-=g.drop;
 b.position.x+=g.sway+sin(b.rotation.z)*u.legs[0].position.y*g.weight;
}

// Inverse kinematics in the thigh's yaw plane. Both links have non-zero
// lateral/fore offsets at their bearings; use the actual rig dimensions.
function place(h,b,step,w,settle,spread,stagger){
 const k=h.userData.knee,ankle=k.userData.ankle;
 if(!ankle)return;
 const d=k.position,f=ankle.position;
 const y0=h.position.y+d.y+f.y;
 const foot=localGoal.copy(step.goal);
 // Blending two rotations would push the sole below the ground between
 // steps. Return the target itself to the neutral stance when slowing.
 const side=Math.sign(h.position.x);
 foot.x=mix(h.position.x+d.x+f.x+side*(.275+spread),foot.x,settle);
 foot.y*=settle;
 foot.z=mix(.06+side*stagger,foot.z,settle);
 foot.y+=y0;
 foot.sub(b.position).applyQuaternion(base.copy(b.quaternion).invert()).sub(h.position);
 const yaw=mix(side*.52*spread,step.yaw,settle),cy=cos(yaw),sy=sin(yaw);
 const x=foot.x*cy-foot.z*sy,z=foot.z*cy+foot.x*sy;
 const x0=(d.x+f.x)*h.scale.x,y=sqrt(max(.001,x*x+foot.y*foot.y-x0*x0));
 const roll=atan2(x,-foot.y)-atan2(x0,y);
 const thigh=hypot(d.y,d.z),shin=hypot(f.y,f.z);
 const bend=Math.acos(max(-1,min(1,(y*y+z*z-thigh*thigh-shin*shin)/(2*thigh*shin))));
 const rest=atan2(-d.z,-d.y);
 let knee=max(.04,bend+rest-atan2(-f.z,-f.y));
 let pitch=atan2(-z,y)-atan2(shin*sin(bend),thigh+shin*cos(bend))-rest;
 // The three specialist frames use different thigh aspect ratios. The
 // ankle therefore follows an ellipse, so the circular solution above
 // is only the starting estimate. Refine in the hip's local plane.
 const sz=h.scale.z;
 if(sz!==1){
   for(let j=0;j<4;j++){
     const fy=f.y*cos(knee)-f.z*sin(knee),fz=f.y*sin(knee)+f.z*cos(knee);
     const by=d.y+fy,bz=sz*(d.z+fz);
     const correction=(by*by+bz*bz-y*y-z*z)/max(.12,2*(by*fz-bz*sz*fy));
     knee=max(.04,min(PI-.04,knee+correction));
     if(abs(correction)<.00001)break
   }
   pitch=atan2(-z,y)-atan2(-sz*(d.z+f.y*sin(knee)+f.z*cos(knee)), -d.y-f.y*cos(knee)+f.z*sin(knee));
 }
 target.setFromAxisAngle(up,yaw).multiply(axle.setFromAxisAngle(front,roll)).multiply(axle.setFromAxisAngle(right,pitch));
 h.quaternion.slerp(target,w);
 k.rotation.x=mix(k.rotation.x,knee,w);
 // The sole stays level through stance. During recovery the toe rolls up,
 // with the heel arriving first in forward travel and last in reverse.
 target.setFromAxisAngle(up,yaw).multiply(axle.setFromAxisAngle(right,step.pitch*settle));
 base.copy(b.quaternion).multiply(h.quaternion).invert();
 if(sz!==1||h.scale.x!==1){
   // Bring the required sole normal back through the transpose of the
   // scaled link. Preserve twist while flattening the foot in world space.
   desiredNormal.copy(up).applyQuaternion(target).applyQuaternion(base);
   socketNormal.copy(desiredNormal).multiply(h.scale);
   // Keep boot thickness constant as the shin rotates through the
   // thigh's non-uniform scale.
   ankle.scale.y=mix(1,1/socketNormal.length(),w);
   socketNormal.normalize();
   target.premultiply(base).premultiply(axle.setFromUnitVectors(desiredNormal,socketNormal));
 }else target.premultiply(base);
 target.premultiply(base.copy(k.quaternion).invert());
 ankle.quaternion.slerp(target,w)
}
export function plantGait(u,g,control=1,free=false,spread=0,stagger=0,stance=g.weight){
 const w=free?control:g.weight*control;
 for(let i=0;i<2;i++){
   const h=u.legs[i],a=h.userData.knee.userData.ankle;
   if(a){a.quaternion.identity();a.scale.y=1}
   if(w>.00001)place(h,u.body,g.feet[i],w,free?stance:1,spread,stagger);
 }
}
