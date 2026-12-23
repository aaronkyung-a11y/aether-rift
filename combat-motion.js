import {driveBreech} from './receiver.js';
import {sampleGait,carryGait,plantGait} from './gait.js';
import {sampleLoad,clearance,suspension,motionEvents} from './suspension.js';
import {Quaternion,Euler,Vector3} from './three.module.js';
import {hullOffset} from './posture.js';

// Action envelopes use the simulation clock, including its pause during hit stop.
// All destinations are expressed relative to a neutral hardpoint, never last frame.
const clips=new WeakMap();
// Read immediately after posing a unit. Reused on the next simulation step.
export function groundEvents(unit){return motionEvents(clips.get(unit))}
const {PI,sin,cos,exp}=Math;
const sat=x=>Math.min(1,Math.max(0,x));
const ramp=(t,a,b)=>{const x=sat((t-a)/(b-a));return x*x*(3-2*x)};
const pulse=(t,up,hold,end)=>ramp(t,0,up)*(1-ramp(t,hold,end));
const mix=(a,b,w)=>a+(b-a)*w;
const follow=(a,b,dt,k)=>mix(a,b,1-exp(-dt*k));
const clamp=(x,r)=>Math.max(-r,Math.min(r,x));
// Each mount has a quick hydraulic slide and a slower shock transmitted
// to the shoulder. Solve a damped spring analytically in quadrature so
// overlapping rounds add without restarting a clip or depending on FPS.
function spring(decay,frequency,limit,lead=0){
 const peak=Math.atan(frequency/decay)/frequency;
 const gain=exp(decay*(peak-lead))/sin(frequency*peak);
 return {decay,frequency,limit,x:0,y:0,dx:gain*sin(frequency*lead),dy:gain*cos(frequency*lead)};
}
function carriage(type){
 // The first 4 ms of travel are already visible on the discharge frame.
 if(type===1)return {slide:spring(15,18,.89,.004),shock:spring(10,11,.95)};
 if(type===4)return {slide:spring(28,32,.324,.004),shock:spring(21,21,.36)};
 return {slide:spring(19,22,.59,.004),shock:spring(13,15,.62)};
}
function settle(a,dt){
 if(!a.x&&!a.y)return;
 const x=a.x,y=a.y,t=dt*a.frequency,e=exp(-a.decay*dt);
 const c=e*cos(t),s=e*sin(t);
 a.x=clamp(x*c+y*s,a.limit);
 a.y=y*c-x*s;
 if(Math.abs(a.x)+Math.abs(a.y)<.00005)a.x=a.y=0;
}
function discharge(u,q,i,force){
 const {slide,shock}=q.mounts[i],before=slide.x;
 slide.x=clamp(before+force*slide.dx,slide.limit);
 slide.y=clamp(slide.y+force*slide.dy,slide.limit*slide.dy);
 shock.y=clamp(shock.y+force*shock.dy,shock.limit*shock.dy);
 // Fire can occur after the pose pass. Move the actual bore and attached
 // muzzle together now, then reconstruct from rest on the next pass.
 u.hardware[i].translateZ(before-slide.x);
 q.mounts[i].openAge=0;driveBreech(u,q.mounts[i],i);
}
export function podLaunch(unit,side){
 const u=unit.userData;
 if(u.type===5)discharge(u,rig(unit),side<0?0:1,.222);
}
function rig(unit){
 let q=clips.get(unit);
 if(q)return q;
 const u=unit.userData;
 q={t:0,primary:9,skill:9,volley:9,counter:9,sign:1,
    mounts:[1,4,5].includes(u.type)?[carriage(u.type),carriage(u.type)]:null,
    palms:u.type===0?[-1,1].map(d=>unit.getObjectByName('palm'+d)):null,
    swivelL:0,swivelR:0,unwind:0,lookYaw:0,lookPitch:0,reachYaw:0,reachPitch:0,
    offset:new Vector3(),aimVec:new Vector3(),
    grip:[u.weaponL,u.weapon].map(h=>h?.position.clone()),
    hand:[u.weaponL,u.weapon].map(h=>h?.quaternion.clone()),home:u.hardware?.map(h=>h?.position.clone()),
    bank:0,thrust:0,hold:0,aim:0,rotor:0,release:9,armed:false,
    boost:0,contact:0,forward:1,slide:0,hitTime:1,hitEnd:0,hitForce:0,hitSide:1,
    inv:new Quaternion(),swing:new Quaternion(),axis:new Euler(0,0,0,'YXZ')};
 clips.set(unit,q);
 return q;
}
export function strike(unit,kind,side=1,weight=1){
 const q=rig(unit);
 if(kind==='primary'||kind==='skill'||kind==='counter'){q.linked=false;q.incline=0}
 if(kind==='primary'){
   q.sign=side<0?-1:1;
   const u=unit.userData,i=side<0?0:1;
   if(u.type===1)discharge(u,q,i,q.barrage?.426:.238+.566*sat(weight)**2);
   if(u.type===4)discharge(u,q,i,.294);
 }
 if(unit.userData.type===5&&(kind==='primary'||kind==='skill')){
   const force=kind==='skill'?.506:.343;
   for(let i=0;i<2;i++)discharge(unit.userData,q,i,force);
 }
 if(kind==='primary'||kind==='skill'||kind==='volley'||kind==='counter')q[kind]=0;
}
// The direction points from attacker to victim in world space. Capture it at
// the hit, before steering turns the frame to face a different target. Keep
// simulation roots untouched: camera tracking and collision stay authoritative.
export function impactMotion(unit,direction,strength=1,critical=false){
 if(!unit||!(strength>0))return;
 const q=rig(unit),yaw=unit.rotation.y,C=cos(yaw),S=sin(yaw);
 const x=direction?.x||0,y=direction?.y||0,z=direction?.z||0;
 const inv=1/(Math.hypot(x,y,z)||1),active=q.hitTime<q.hitEnd;
 const remaining=active?(1-q.hitTime/q.hitEnd)*q.hitForce:0;
 const direct=sat(strength),hard=critical?1:0;
 // Consecutive hits add weight with a strict ceiling; weaker ticks cannot
 // cancel the recoil of a shell or special that landed on the same frame.
 if(active&&q.hitTime<.025&&direct+.2*hard<q.hitForce*.68)return;
 q.hitX=(C*x-S*z)*inv;q.hitY=clamp(y*inv,.9);
 q.hitZ=(x||z||y)?(S*x+C*z)*inv:-1;
 if(Math.abs(q.hitX)+Math.abs(q.hitZ)<.12)q.hitZ=-.35;
 q.hitSide=Math.abs(q.hitX)>.13?Math.sign(q.hitX):-q.hitSide;
 q.critical=Math.max(hard,active?q.critical*remaining:0);
 q.hitForce=sat(.135+.68*direct+.205*hard+.38*remaining);
 q.hitTime=0;q.hitEnd=.247+.13*direct+.157*q.critical;
}

// Three clocks stagger the torso shock, foot catch and lagging armour. The
// spring overshoots once and settles exactly into the live pose underneath.
function recoil(u,q,damping=1){
 if(q.hitTime>=q.hitEnd)return;
 const t=q.hitTime/q.hitEnd,hard=q.critical;
 const shock=(.24+.34*hard+(.76-.34*hard)*ramp(t,0,.128))*(1-ramp(t,.148,.49));
 const returnStroke=pulse(t-.295,.25,.27,.705);
 const heavy=pulse(t-.047,.147,.28,.76);
 const settle=sin(t*PI*4.8)*(1-t)*(1-t);
 const f=q.hitForce*damping,x=q.hitX,y=q.hitY,z=q.hitZ,side=q.hitSide;
 const push=(shock-(.22+.13*hard)*returnStroke)*f;
 const followThrough=(heavy-.16*returnStroke)*f;
 const torque=x*.62+side*(.23+.31*hard);
 const catchStep=returnStroke*f;
 u.body.position.x+=x*(.14*push+.25*followThrough);
 u.body.position.z+=z*(.13*push+.26*followThrough);
 u.body.position.y+=(.075+.25*hard+.26*y)*shock*f-.22*catchStep;
 u.body.rotation.x+=.054*z*push;
 u.body.rotation.z-=.065*x*push;
 u.torso.rotation.x+=((.49+.18*hard)*z-.24*y)*push+.11*f*settle+.15*catchStep;
 u.torso.rotation.y+=.55*torque*push+.115*side*f*settle;
 u.torso.rotation.z-=(.53*x+.075*side)*push;
 u.neck.rotation.x+=z*(.35*followThrough-.215*push)-.175*catchStep;
 u.neck.rotation.y-=.33*torque*followThrough;
 u.neck.rotation.z+=x*(.23*push-.31*followThrough);
 for(let i=0;i<2;i++){
   const d=i?1:-1,near=d===side,h=u.legs[i],k=h.userData.knee;
   const a=u.arms[i],el=a.userData.elbow,w=u.wings[i];
   const shift=near?.89:1.18;
   a.rotation.x+=z*(.51*push-.83*followThrough)*shift;
   a.rotation.y+=x*.31*followThrough;
   a.rotation.z+=d*(.25*push+.37*followThrough)*shift;
   el.rotation.x-=.58*followThrough-.21*catchStep;
   w.rotation.z+=d*(.46*followThrough-.34*push)+x*.17*push;
   w.rotation.x-=.42*z*followThrough;
   w.rotation.y+=d*.33*push;
   h.rotation.x+=z*(near?.39:-.21)*followThrough-.31*catchStep;
   h.rotation.z+=d*.147*followThrough-.21*x*push;
   k.rotation.x+=(near?.45:.12)*followThrough+.54*catchStep;
 }
}

function advance(q,dt){
 q.hitTime+=dt;q.t+=dt;q.primary+=dt;q.skill+=dt;q.volley+=dt;q.counter+=dt;
 q.release+=dt;
 if(q.mounts)for(const m of q.mounts){settle(m.slide,dt);settle(m.shock,dt)}
}
function arm(a,x,y,z,ex,ey=0,ez=0){
 a.rotation.set(x,y,z);
 a.userData.elbow.rotation.set(ex,ey,ez);
}
function foot(h,x,y,z,kx){
 h.rotation.set(x,y,z);h.userData.knee.rotation.set(kx,0,0);
}
// A common flight pose, with banking from lateral acceleration. Individual
// actions layer on top of this absolute gait without displacing the collider.
function locomotion(unit,u,q,s,id,dt,previous){
 const speed=s.v?.length?.()||0,rate=[13.8,9.8,15.6,11.7][id];
 const height=clearance(unit,true),side=s.strafe||0,air=height>.001,burst=s.dashing||s.side>0||s.slash>0||speed>rate*1.25;
 const firing=s.ult>0,jet=burst||firing,hover=air||burst;
 const gait=sampleGait(unit,q,dt,previous,!hover,s.v,true);
 sampleLoad(unit,q,dt,previous,height,rate,id,s.dashing,s.side>0||s.slash>0||id===0&&s.ult>0);
 q.bank=follow(q.bank,hover?side*(burst?.34:.135):-gait.lean,dt,14);
 q.thrust=follow(q.thrust,jet?1:air?.46:0,dt,15);
 const power=q.thrust,bob=air?.078*sin(q.t*6):-.041*(1-gait.weight);
 const hit=q.hitTime<q.hitEnd?0:sat((s.dmg||0)*3);
 u.body.position.set(0,bob+.017*sin(q.t*3.2),0);
 u.body.rotation.set(0,0,q.bank);
 carryGait(u,gait);
 u.torso.rotation.set(.24*power+.065*gait.weight-.19*hit,.081*gait.pump,-.08*hit);
 u.neck.rotation.set(-.16*power,0,-q.bank*.47);
 for(let i=0;i<2;i++){
   const d=i?1:-1,h=u.legs[i],stride=d*gait.pump;
   foot(h,hover?-.16+.38*d:-.06,0,d*(hover?.156:.087),hover?.59+d*.18:.076);
   arm(u.arms[i],.20*power-.23-.21*stride,0,d*(.14+.21*power),-.11+.10*stride);
   u.wings[i].rotation.set(.095*power,d*.18*power,d*(.031*sin(q.t*2.4)-.24*power));
 }
}
// Coil at ignition, extend the trailing leg through the jet impulse, then
// glide into a narrower, sustained flight pose. Do this after the pilot clips
// so their charge, guard and aim remain readable during a direction change.
function boostPose(unit,u,q,s,index,dt){
 const kick=sat(s.boostKick||0);
 q.boost=follow(q.boost,s.dashing?1:0,dt,s.dashing?18:12);
 if(kick<.001&&q.boost<.001)return;
 const yaw=unit.rotation.y,x=s.v?.x||0,z=s.v?.z||0;
 const speed=Math.hypot(x,z);
 const ahead=speed>.5?(sin(yaw)*x+cos(yaw)*z)/speed:1;
 const across=speed>.5?(cos(yaw)*x-sin(yaw)*z)/speed:-(s.strafe||0);
 q.forward=follow(q.forward,ahead,dt,24);
 q.slide=follow(q.slide,across,dt,24);
 const launch=1-kick,compress=(1-ramp(launch,.095,.38))*kick;
 const drive=pulse(launch,.275,.44,1);
 const thrust=Math.max(q.boost,kick),bank=q.slide,front=q.forward;
 const busy=index===0?Math.max(q.contact,s.parry>0?1:0):index===2?q.aim:q.hold;
 const free=1-.92*busy;
 const pitch=(.29*thrust+.23*drive+.16*compress)*front*free;
 u.body.position.y+=-.29*compress+.117*drive+.043*thrust;
 u.body.position.z+=front*(.185*drive-.118*compress);
 u.body.rotation.x+=pitch*.18;
 u.body.rotation.z-=bank*(.11*thrust+.088*drive)*free;
 u.torso.rotation.x+=pitch;
 u.torso.rotation.y+=bank*.26*thrust*free;
 u.neck.rotation.x-=pitch*.72;
 u.neck.rotation.y-=bank*.17*thrust*free;
 const lead=bank>.16?1:-1;
 for(let i=0;i<2;i++){
   const d=i?1:-1,h=u.legs[i],k=h.userData.knee,a=u.arms[i],w=u.wings[i];
   const bent=d===lead,weight=thrust*(1-.39*busy);
   const stride=bent?-.52+.09*drive:.19+.39*drive;
   const bend=bent?1.04+.25*drive:.34-.157*drive;
   h.rotation.x=mix(h.rotation.x,stride*front-.079-.32*compress,weight);
   h.rotation.y+=d*(.13*thrust+.108*drive);
   h.rotation.z+=d*.106*drive-.34*bank*thrust;
   k.rotation.x=mix(k.rotation.x,bend+.68*compress,weight);
   a.rotation.x+=free*(.27*thrust+.43*drive-.11*compress);
   a.rotation.z+=d*.145*drive*free;
   a.userData.elbow.rotation.x-=.31*free*thrust;
   w.rotation.z-=d*free*(.19*thrust+.27*drive-.23*compress);
   w.rotation.x+=free*(.18*thrust+.15*drive);
   w.rotation.y+=d*.23*free*drive;
   const jet=u.thrusters[i];
   if(kick>.06){jet.visible=true;jet.scale.y=Math.max(jet.scale.y,1.36+1.12*kick+1.27*drive)}
 }
}

function brace(u,w,bend,spread,lead=1){
 for(let i=0;i<2;i++){
   const h=u.legs[i],d=i?1:-1,front=d===lead,k=h.userData.knee;
   foot(h,mix(h.rotation.x,-bend+(front?-.26:.21),w),-d*.13*w,
     mix(h.rotation.z,d*spread,w),mix(k.rotation.x,bend*1.73+(front?.18:.08),w));
 }
 u.body.position.y-=w*bend*.24;
}
// Solve in pilot space: shoulder & elbow determine the grip position, while
// the wrist guides the unbroken long axis of the actual blade through the cut.
function wrist(q,u,i,yaw,pitch,roll,weight){
 const hand=i?u.weapon:u.weaponL,a=u.arms[i];
 hand.quaternion.copy(q.hand[i]);
 if(weight<.001)return;
 q.inv.copy(u.torso.quaternion).multiply(a.quaternion).multiply(a.userData.elbow.quaternion).invert();
 q.swing.setFromEuler(q.axis.set(pitch,yaw,roll,'YXZ')).premultiply(q.inv);
 hand.quaternion.slerp(q.swing,sat(weight));
}
// Rotate the bent arm around the shoulder-to-hilt line. The elbow opens
// away from the breastplate, but neither end of the arm moves. Undo that
// rotation in the elbow frame to keep the cutting edge on its original arc.
function swordArm(u,q,i,angle,dt){
 const arm=u.arms[i],el=arm.userData.elbow,hand=i?u.weapon:u.weaponL;
 if(angle){
   const axis=q.aimVec.copy(q.grip[i]).applyQuaternion(el.quaternion).add(el.position).normalize();
   arm.quaternion.multiply(q.swing.setFromAxisAngle(axis,angle));
   axis.applyQuaternion(q.inv.copy(el.quaternion).invert());
   hand.quaternion.premultiply(q.swing.setFromAxisAngle(axis,-angle));
 }
 // Once the hit window closes the two hands pass on separate planes.
 // Pivot around the shoulder-to-tip line so the lit tips stay in place.
 if(q.unwind){
   const axis=q.aimVec.set(0,-.023,-4.49).applyQuaternion(hand.quaternion).add(hand.position)
     .applyQuaternion(el.quaternion).add(el.position).normalize();
   arm.quaternion.multiply(q.swing.setFromAxisAngle(axis,q.unwind));
 }
 // Roll the curled fingers about the hilt's actual centreline. Project
 // the direction back to the cuff into the grip plane. Ease through the
 // small region where hilt and forearm become parallel during a crosscut.
 const palm=q.palms[i];
 if(!palm)return;
 const up=q.aimVec.set(0,1,0).applyQuaternion(q.inv.copy(hand.quaternion).invert());
 const goal=Math.atan2(-up.x,up.y),error=goal-palm.rotation.z;
 const delta=Math.atan2(sin(error),cos(error));
 // Permit some lag through the turn but never fold the cuff inside out.
 palm.rotation.z=goal-clamp(delta-clamp(delta,dt*38),1.34);
}
// Tip the cutting plane about the shoulder bearing. The grip, guard and tip
// turn together, so even the short part near the hilt follows a low target.
function cutPitch(unit,q,s,dt){
 const cut=s.cut,e=s.bladeTarget;
 // Carry the last angle through a kill or loss of lock during the stroke.
 if(!cut||!e?.alive||cut.hit.size)return q.incline||0;
 const p=e.mesh.position,h=unit.position,dy=p.y-h.y;
 const range=Math.hypot(p.x-h.x,p.z-h.z);
 // Leave the level cut alone when it already crosses the torso. The chest
 // folds with stagger but the hips stay closer to the ground.
 const drop=hullOffset(e),low=dy+2.32*e.size+.36*drop,high=dy+4.17*e.size+drop;
 const level=4.45,y=Math.min(high,Math.max(low,level));
 const angle=clamp(Math.atan2(level-y,Math.max(2.8,range-.35)),.85);
 q.incline=follow(q.incline||0,angle,dt,36);
 return q.incline
}
function lyra(unit,u,q,s,dt){
 const dash=s.slash>0,reply=q.counter<.4,rapid=s.ult>0;
 // A lethal hit can clear the gameplay chain before the wrists separate.
 if(s.cut?.finisher)q.linked=true;
 const double=dash||reply||s.chain===3||q.linked;
 const sign=dash?1:reply?-1:q.sign;
 const duration=dash?.46:reply?.4:rapid?.241:double?.438:.334;
 const f=sat((dash?.46-s.slash:reply?q.counter:q.primary)/duration);
 const windup=dash?.44:.22,impact=dash?.63:.49;
 // Bring the cutting edges down to torso height on the actual simulation
 // contact tick. Keep a small forward dwell so a low frame rate still samples
 // the arcs. The two wrists cross in opposite vertical planes on finishers.
 const clock=f*duration,at=dash ? .27 : reply ? .155 : rapid ? .09 : double ? .18 : .132;
 const dwell=dash ? .04 : rapid ? .03 : .022;
 const contact=ramp(clock,at-(dash?.068:rapid?.042:.055),at)*(1-ramp(clock,at+dwell,at+dwell+(rapid?.049:.075)));
 q.contact=Math.max(contact,pulse(f,windup,.66,.97));
 // Unbank at contact so a sideways dash cannot carry the strike past its target.
 u.body.rotation.z*=1-.84*contact;
 const pass=ramp(clock,at-.006,at+dwell+.004);
 const incline=cutPitch(unit,q,s,dt)*ramp(clock,at-.094,at-.015)*(1-ramp(clock,at+dwell,at+dwell+.098));
 // The linked third cut raises both blades, then drives them past the
 // crossing. Leave the contact beat and the ordinary double untouched.
 const chop=q.linked?pulse(clock,.085,.12,.17)-pulse(clock-.209,.056,.075,.14):0;
 const ready=pulse(f,windup*.75,.71,1);
 const cut=mix(ramp(f,windup,impact+.087),double?.60+.078*pass:.621+.066*pass,contact);
 const reach=mix(pulse(f,windup+.14,.56,.86),1,contact);
 const drag=pulse(f,windup*.72,.64,.94),carry=sin(PI*cut);
 const guard=s.parry>0&&!reply?ramp(q.volley,0,.1)*ramp(s.parry,0,.135):0;
 const action=Math.max(ready,guard);
 // Preserve both endpoint samples of the final swept collision interval.
 const close=s.cut?.close??(rapid?.186:.288);
 q.unwind=double&&!dash&&clock-dt>=close
   ?(sign<0?-.32:.46)*(1-guard)*ramp(clock,close,close+.025)*(1-ramp(f,.79,.91)):0;
 // The drive starts in the hips. Load the rear leg, pivot before the
 // shoulder sweep and decelerate the pelvis ahead of the wrists. The
 // planted leg solve cancels this extra bearing at the chest so the blade
 // tips still agree with the collision sweep, even on the linked cut.
 const coil=ramp(clock,0,at*.42);
 const unwind=ramp(clock,at*.42,at*1.04);
 const release=1-ramp(f,.54,1);
 q.waist=sign*(double?.34:.441)*(coil-1.94*unwind)*release*(1-guard);
 const turn=sign*(double?.64:.85)*(1-2.23*cut)*ready*(double?1-.87*contact:1);
 u.torso.rotation.set(mix(u.torso.rotation.x,-.13+.38*cut,ready)+.13*guard,turn,-sign*(.22-.42*cut)*ready);
 u.neck.rotation.set(-.13*ready,-turn*.69,sign*(.15-.23*cut)*ready);
 u.body.position.z=.49*reach-.118*ready;
 u.body.position.x=mix(u.body.position.x,sign*(.21-.51*cut),ready);
 brace(u,action,dash?.49:.32,double?.38:.27,-sign);
 for(let i=0;i<2;i++){
   const d=i?1:-1,active=d===sign||double,a=u.arms[i];
   const weight=active?ready:ready*.41;
   const wind=-.53-.58*(1-cut),forward=-1.66-.13*carry;
   const shoulder=mix(mix(wind,forward,reach),-1.37,contact)-.33*chop;
   const yaw=d*(.51-1.38*cut),roll=d*(1.02-1.47*cut);
   arm(a,mix(mix(a.rotation.x,active?shoulder:.63,weight),-1.31,guard),
       mix(active?yaw*weight:d*.22*weight,-d*.55,guard),
       mix(mix(a.rotation.z,active?roll:d*.88,weight),-d*.165,guard),
       mix(mix(-.16,-.94+.81*reach,weight),-.43,guard),
       d*(.25-.78*cut)*weight,d*.23*weight);
   const angle=-d*mix(.752+3.64*cut,PI+(double?.26:.034)+.19*pass,contact);
   const height=mix(double&&i===0?-.26+1.04*cut:.82-1.07*cut,double&&i===0?-.19+.115*pass:-.087-.13*pass,contact);
   const lift=active?drag:0;
   // From rest, ease directly into guard. Blending the completed swing's
   // yaw through the -PI/+PI seam would turn the wrist a full revolution.
   if(guard&&!ready&&!s.cut)wrist(q,u,i,d*2.08,.71,d*.46,guard*guard);
   else wrist(q,u,i,mix(angle,d*2.08,guard),mix(height+.51*chop,.71,guard),d*(cut-.54),Math.max(lift,guard));
   const swivel=mix(lift*(.23+.39*cut),.39,guard);
   if(i)q.swivelR=swivel;else q.swivelL=-swivel;
   if(active&&incline){
     q.inv.copy(u.body.quaternion).multiply(u.torso.quaternion).invert();
     const axis=q.aimVec.set(1,0,0).applyQuaternion(q.inv);
     a.quaternion.premultiply(q.swing.setFromAxisAngle(axis,incline*(1-guard)));
   }
   // The chase camera looks over the pilot's left shoulder. Sweep that
   // bank farther back on extension to open the sight line to the blade.
   const sweep=i?.26:.59+.26*reach;
   const rake=i?.15:.18+.18*reach;
   u.wings[i].rotation.set(.19*ready,d*(sweep+.36*ready-.51*reach),
     d*(-rake-.34*ready+.76*reach+.28*guard)-turn*.16);
 }
 u.bladeFx.visible=guard>.02||(double||sign===-1)&&ready>.07;
 if(u.bladeR)u.bladeR.visible=guard>.02||(double||sign===1)&&ready>.07;
}
// Work in the parent frame of the barrel. The sights do not inherit the
// animation of the shoulders or the opposite gun. Local +Z is down the bore.
function relative(q,v,node){
 return v.sub(node.position).applyQuaternion(q.inv.copy(node.quaternion).invert())
}
// Follow the target in pilot space. The visor moves first, then the
// shoulders follow with the weight of the weapons. Transform the gaze
// through the live pelvis and chest so a stride or cut cannot drag it off.
function track(u,q,s,index,dt){
 const target=s.aimPoint;
 if(!target)return;
 const eye=q.aimVec.copy(u.neck.position).applyQuaternion(u.torso.quaternion).add(u.torso.position)
   .applyQuaternion(u.body.quaternion).add(u.body.position);
 const x=target.x-eye.x,z=Math.max(1,target.z-eye.z),yaw=clamp(Math.atan2(x,z),.78);
 const pitch=clamp(Math.atan2(eye.y+.2-target.y,Math.hypot(x,z)),.79);
 q.lookYaw=follow(q.lookYaw,yaw,dt,22);
 q.lookPitch=follow(q.lookPitch,pitch,dt,22);
 q.reachYaw=follow(q.reachYaw,yaw,dt,index===2?11:8);
 q.reachPitch=follow(q.reachPitch,pitch,dt,index===2?11:8);
 q.swing.setFromEuler(q.axis.set(q.lookPitch,q.lookYaw,0,'YXZ'));
 q.inv.copy(u.body.quaternion).multiply(u.torso.quaternion).invert();
 const line=q.aimVec.set(0,0,1).applyQuaternion(q.swing).applyQuaternion(q.inv);
 const pan=clamp(Math.atan2(line.x,Math.max(.15,line.z)),index===1?.52:.67);
 const tilt=clamp(-Math.atan2(line.y,Math.hypot(line.x,line.z)),index===1?.34:.43);
 q.swing.setFromEuler(q.axis.set(tilt,pan,u.neck.rotation.z,'YXZ'));
 u.neck.quaternion.slerp(q.swing,index===0?.64:.81);
 if(index===0)return;
 const weight=index===2?q.sight*(.46+.54*q.aim):q.hold;
 for(let i=0;i<2;i++){
   const arm=u.arms[i],el=arm.userData.elbow,d=i?1:-1;
   const turn=q.reachYaw*weight,lift=q.reachPitch*weight;
   // Keep the inside elbow clear of the chest during a reverse traverse.
   const out=d*turn>0;
   if(index===2){
     q.swing.setFromEuler(q.axis.set(.46*lift,(out?.45:.18)*turn,0,'YXZ'));
     arm.quaternion.premultiply(q.swing);
     el.rotation.x+=.34*lift;
     el.rotation.y+=.42*turn;
   }else{
     // Kael braces the rails. Sol's command hand leads the deployed pods.
     const load=index===1?.54:i?1:.66;
     arm.rotation.x+=lift*.29*load;
     arm.rotation.z+=turn*(out?.22:.09)*load;
     el.rotation.x+=lift*.24*load;
     el.rotation.y+=turn*.29*load;
   }
 }
}
function sights(u,q,s,i,weight,handheld){
 const target=s.aimPoint;
 if(!target||weight<.001)return;
 const d=i?1:-1,rail=u.hardware[i];
 const to=q.aimVec.copy(target);
 relative(q,to,u.body);relative(q,to,u.torso);
 const mount=handheld?(i?u.weapon:u.weaponL):rail;
 if(handheld){
   const arm=u.arms[i];
   relative(q,to,arm);relative(q,to,arm.userData.elbow);
   // The grip sits inboard of the receiver. Swing about the palm, keeping
   // the real hand in contact even as both bores converge on a close unit.
   to.sub(q.grip[i]).sub(q.offset.set(-d*.498,0,-.167));
 }else{
   relative(q,to,u.wings[i]);to.sub(rail.position);
 }
 // Inverse yaw then pitch must place the target at the offset of the
 // bore from the palm. Solve each component before limiting wrist travel.
 const z=Math.max(.55,to.z),range=Math.hypot(to.x,z);
 const yaw=clamp(Math.atan2(to.x,z)-(handheld?Math.asin(clamp(d*.688/range,1)):0),handheld?.87:.61);
 const ahead=handheld?Math.max(.55,sin(yaw)*to.x+cos(yaw)*z):range;
 const pitch=clamp(-Math.atan2(to.y,ahead)-(handheld?Math.asin(.063/Math.hypot(to.y,ahead)):0),handheld?.94:.72);
 mount.quaternion.slerp(q.swing.setFromEuler(q.axis.set(pitch,yaw,0,'YXZ')),sat(weight));
 if(handheld){
   const grip=q.offset.set(-d*.498,0,-.167);
   mount.position.copy(q.grip[i]).add(grip).sub(grip.applyQuaternion(mount.quaternion));
 }
}
function kael(u,q,s,dt){
 const ultim=s.ult>0,fort=s.fort>0;
 const charge=sat(s.charge||0);
 q.barrage=ultim;
 const lock=pulse(q.volley,.12,.4,.87);
 // The barrage locks the shoulders but keeps each rail free to slide.
 const left=q.mounts[0].shock.x,right=q.mounts[1].shock.x;
 const kick=(left+right)*(ultim?.19:.81),twist=(right-left)*(ultim?.04:.102);
 const braced=ultim||fort||s.firing||q.primary<.29;
 q.hold=follow(q.hold,Math.max(braced?1:0,Math.sqrt(charge),lock),dt,braced?16:7);
 const w=q.hold,impact=kick+.33*lock;
 brace(u,w,.43,.35,1);
 u.body.position.z=-.34*impact;
 u.body.position.y-=.069*impact;
 u.torso.rotation.set(.198*w-.32*impact+.065*lock,twist,-.43*twist);
 u.neck.rotation.set(-.16*w+.19*impact,-.78*twist,.26*twist);
 for(let i=0;i<2;i++){
   const d=i?1:-1,a=u.arms[i];
   const slide=q.mounts[i].slide.x;
   arm(a,mix(a.rotation.x,i?-.94:-.66,w)+.26*impact,-d*.31*w,
     d*(.161+.35*w+.04*slide),-.11-.78*w+.29*impact,d*.23*w);
   u.wings[i].rotation.set(-.198*w+.14*impact,-d*.044*w,d*(.12-.31*w+.08*impact));
   const rail=u.hardware[i];
   rail.position.copy(q.home[i]);
   rail.position.y+=.19*w;
   rail.rotation.set(0,-d*.031*w,0);
 }
 q.sight=1-lock;
}
function rhea(u,q,s,dt){
 const hot=s.hot>0,ult=s.ult>0;
 // Hold through taps, ordinary frame jitter and the short gap between
 // hands. Keep the pitch stable while each shoulder absorbs its own burst.
 const braced=!hot&&(s.firing||q.primary<.24||ult);
 q.aim=follow(q.aim,braced?1:0,dt,braced?22:7.7);
 const aim=q.aim,spread=pulse(q.volley,.09,.26,.58),dodge=pulse(q.skill,.072,.174,.39);
 const vent=hot?ramp(s.hot,0,.29)*(1-aim):0;
 const dir=s.strafe<0?-1:1;
 q.rotor=(q.rotor+dt*(ult?23:17)*aim)%(2*PI);
 u.body.position.x=mix(u.body.position.x,-dir*.32,dodge);
 u.body.rotation.z=q.bank+dir*.37*dodge;
 const twist=.142*(q.mounts[1].shock.x-q.mounts[0].shock.x)*(1-dodge);
 u.torso.rotation.set(.106*aim-.19*spread+.215*dodge,-.4*dir*dodge+twist,-.43*twist);
 u.neck.rotation.set(-.082*aim,.34*dir*dodge-.84*twist,-.18*dir*dodge+.34*twist);
 brace(u,Math.max(aim*.56,spread),.25,.29);
 for(let i=0;i<2;i++){
   const d=i?1:-1,a=u.arms[i],flex=q.mounts[i].shock.x*5.7;
   const raised=-.25-.84*aim+.12*dodge+.037*flex-.23*spread;
   arm(a,raised,-d*(.13*aim+.24*spread),d*(.18+.153*aim+.43*vent+.39*spread),
       .21+.77*aim-.047*flex,-d*.17*aim,d*.22*vent);
   u.wings[i].rotation.set(.32*vent,d*(.22*aim-.34*vent),
     d*(-.18*aim+.55*vent+.38*spread)-.37*dir*dodge);
   u.hardware[i].rotation.z=d*q.rotor;
   u.hardware[i].position.copy(q.home[i]);
   const gun=i?u.weapon:u.weaponL;
   gun.quaternion.copy(q.hand[i]);gun.position.copy(q.grip[i]);
 }
 q.sight=(1-vent)*(1-.77*dodge)*(1-.6*spread);
}
function sol(u,q,s,dt){
 const salvo=pulse(q.volley,.19,.75,1.14),laser=pulse(q.skill,.055,.21,.56);
 const beam=pulse(q.primary,.068,.113,.316),ult=s.ult>0;
 q.hold=follow(q.hold,Math.max(salvo,laser,ult?1:q.primary<.396?.74:0),dt,11);
 const deploy=q.hold;
 u.body.position.y+=.12*deploy-.09*laser;
 const left=q.mounts[0].shock.x,right=q.mounts[1].shock.x;
 const kick=.5*(left+right),twist=.18*(right-left);
 u.body.position.z-=.16*kick+.18*laser;
 u.torso.rotation.set(-.125*deploy-.174*kick,-.042*deploy*sin(q.t*4)+twist,-.53*twist);
 u.neck.rotation.set(.10*deploy+.12*kick,.037*deploy*sin(q.t*4)-.79*twist,.31*twist);
 brace(u,laser,.34,.32);
 for(let i=0;i<2;i++){
   const d=i?1:-1,w=u.wings[i],pod=u.hardware[i],lag=sin(q.t*4+d*.63);
   arm(u.arms[i],-.17-.44*deploy-.057*beam,-d*.32*deploy,
      d*(.21+.98*deploy+.43*laser-.044*beam),-.18-.41*deploy,d*.15*deploy);
   w.rotation.set(-.07*deploy,-d*(.15*deploy+.07*salvo),d*(.12+.08*lag+.13*deploy));
   pod.position.copy(q.home[i]);
   pod.position.x+=d*(.83*deploy+.49*salvo+.066*beam-.37*laser);
   pod.position.y+=deploy*(.53+.28*lag)+.49*salvo-.056*beam;
   pod.position.z+=deploy*(1.16+.24*cos(q.t*3+d))-.19*laser;
   pod.rotation.set(-.22*deploy+.035*beam,-d*(.33*deploy+.19*laser),d*(.42*deploy+.23*lag*deploy-.18*laser));
 }
 q.sight=Math.max(deploy,laser);
}
export function combatMotion(unit,index,s,dt,previous){
 const u=unit.userData,q=rig(unit);
 advance(q,dt);
 locomotion(unit,u,q,s,index,dt,previous);
 if(index===0)lyra(unit,u,q,s,dt);
 else if(index===1)kael(u,q,s,dt);
 else if(index===2)rhea(u,q,s,dt);
 else sol(u,q,s,dt);
 const control=index===0?1-.91*q.contact:index===2?1-pulse(q.skill,.072,.174,.39):1;
 const r=q.suspension,g=q.gait;
 // Leave the actual attack clips in charge during the sword stroke,
 // orbital lift and evasive roll. Aiming still uses the working suspension.
 const blade=index===0&&(s.parry>0||s.ult>0||q.primary<.45||q.counter<.4||s.slash>0);
 const lift=index===3&&q.hold>.08;
 const braceWeight=index===1?q.hold:index===2?q.aim*.64:0;
 const support=g.grounded&&!lift&&(blade||control===1);
 const strength=blade||lift?0:control*(1-.37*braceWeight);
 boostPose(unit,u,q,s,index,dt);
 if(support||r.prepare||r.launch){
   const load=Math.max(r.load,r.prepare*.85);
   // Take out the last of the hover bob while lowering the landing gear.
   if(r.prepare)u.body.position.y=mix(u.body.position.y,-.05,r.prepare);
   suspension(u,r,strength);
   const spread=.223*braceWeight+.137*load;
   const stagger=.17*braceWeight+.158*load;
   const pose=support?1:Math.max(r.launch,r.prepare);
   const stance=r.launch>r.prepare?(g.takeoff||0):g.weight;
   const waist=index===0?q.waist*(1-.7*stance):0;
   plantGait(u,g,pose,true,spread,stagger,stance,waist)
 }else plantGait(u,g,control,false,0,0,g.weight,index===0?q.waist:0);
 track(u,q,s,index,dt);
 // Resolve both rails after suspension and arm travel, so the barrel
 // axes still converge even while the heavy frame is compressing.
 if(index!==0)for(let i=0;i<2;i++){
   sights(u,q,s,i,q.sight,index===2);
   // Slide along the solved bore, including when elevated or traversing.
   const travel=q.mounts[i].slide.x;
   if(travel)u.hardware[i].translateZ(-travel);
   const mount=q.mounts[i];
   if(mount.openAge<.15)mount.openAge+=dt;
   driveBreech(u,mount,i);
 }
 recoil(u,q,s.fort>0?.42:s.ult>0?.64:1);
 if(index===0){
   swordArm(u,q,0,q.swivelL,dt);
   swordArm(u,q,1,q.swivelR,dt);
 }
 return index===2?q.aim:index===0?s.thrust:q.hold;
}

// The telegraph itself winds the frame up. Release is inferred from the falling
// edge of tele so every difficulty level stays aligned to its own warning time.
export function enemyMotion(e,dt,previous){
 const unit=e.mesh,u=unit.userData,q=rig(unit);
 advance(q,dt);
 const tele=e.tele>0&&!(e.stun>0);
 if(tele)q.attackSide=e.side||1;
 if(q.armed&&!tele)q.release=0;
 q.armed=tele;
 const jet=sat(e.jet||0),bank=clamp(e.bank||0,1),side=q.attackSide||e.side||1;
 const t=tele?sat(1-e.tele/(e.wait||1)):0;
 const start=tele?ramp(t,0,.44):1-ramp(q.release,.028,.38);
 const kick=pulse(q.release,.053,.091,e.big?.47:.31);
 const hit=q.hitTime<q.hitEnd?0:sat(e.hit||0),big=e.big,ace=e.ace,slam=e.attack===4,rocket=e.attack===2;
 const rush=e.rush>0?1-sat(e.rush/.39):0;
 q.bank=follow(q.bank,bank*(jet?.31:.107),dt,10);
 q.thrust=follow(q.thrust,Math.max(jet,e.rush>0?1:0),dt,18);
 const surge=q.thrust,height=clearance(unit),air=height>.001||e.rush>0;
 const disabled=e.stun>0||e.breakTime>0;
 const gait=sampleGait(unit,q,dt,previous,!(air||e.hop||disabled));
 const r=sampleLoad(unit,q,dt,previous,height,9*unit.scale.x,-1,!!e.hop,disabled||e.rush>0);
 u.body.position.set(0,air?.054*sin(q.t*7):0,-.26*kick);
 u.body.rotation.set(0,0,q.bank+.105*hit-gait.lean);
 carryGait(u,gait);
 const load=(ace||e.style===2||e.style===3)&&e.attack===3;
 const drag=load&&tele?start:0;
 const impact=slam&&!tele?1-ramp(q.release,.115,.42):0;
 const cut=e.rush>0?ramp(rush,.19,.74):0;
 const swoop=e.rush>0?1:0;
 const turn=load?.78*side*(drag+swoop*(1-2*cut)):-.26*start+.14*kick;
 const pitch=.195*surge-.22*hit+.125*start-.3*kick+.61*drag-.26*(slam?start:0)+.62*(slam?kick:0);
 u.torso.rotation.set(pitch,turn,.07*side*hit+side*.21*drag);
 u.neck.rotation.set(-pitch*.63,-turn*.74,-q.bank*.5);
 u.bladeFx.visible=load&&(drag>.53||e.rush>0);
 for(let i=0;i<2;i++){
   const d=i?1:-1,a=u.arms[i],stride=d*gait.pump;
   foot(u.legs[i],air?-.18+d*.38:-.06,0,d*(.11+.046*surge),air?.59+.18*d:.076);
   if(load){
     arm(a,.23+drag*.72-swoop*(.45+(d===side?.88:.48)*cut),
       d*(.49*drag-.65*swoop*cut),d*(.34+.81*drag+.61*swoop*(1-cut)), -.35-.51*swoop,d*.16*drag);
   }else if(slam){
     const raise=tele?start:1-ramp(q.release,0,.083);
     arm(a,-.18-2.37*raise+.53*impact,d*.13*raise,d*(.19+.54*raise),-.21-.53*raise);
   }else{
     const target=i||big?start:start*.67;
     arm(a,-.19-.19*stride-.91*target+.28*kick,-d*.19*target,
        d*(.142+.22*target+.16*kick),.165+.71*target-.35*kick,d*.11*target);
   }
   u.wings[i].rotation.set(-(rocket?.52:.13)*start-.16*kick,d*(.23*surge-.085*start),
       d*(-.29*surge+(slam?-.33:rocket?-.29:big?-.17:.19)*start+(big?-.14:.26)*kick));
   const jetFx=u.thrusters[i];
   if(surge>.09){jetFx.visible=true;jetFx.scale.y=.62+1.25*surge}
 }
 brace(u,Math.max(start,drag),slam?.54:drag?.58:big?.31:.24,big?.36:.28,side);
 const type=u.type;
 if(gait.grounded)suspension(u,r,.69*(1-start));
 if(e.stun>0){
   // Keep translating impact reactions while the electronics are disabled.
   q.armed=false;q.release=9;
   u.body.rotation.set(0,0,0);u.body.position.set(0,-.12,0);
   u.torso.rotation.set(.43,-.097,.12);
   u.neck.rotation.set(.31,.12,.07);
   u.bladeFx.visible=false;
   for(let i=0;i<2;i++){
     const d=i?1:-1;
     foot(u.legs[i],-.31+d*.18,0,d*.27,.73);
     arm(u.arms[i],-.32,.12*d,d*.155,-.2);
     u.wings[i].rotation.set(.26,-d*.29,-d*.52);
     u.thrusters[i].visible=false;
   }
 }else if(type===7||type===8||type===9){
   specialist(e,q,u,type,start,kick,surge,air);
 }
 const support=gait.grounded&&!disabled;
 const settle=Math.max(r.prepare*.85,r.load);
 const stance=r.launch>r.prepare?(gait.takeoff||0):gait.weight;
 // During recovery, or under light gunfire, the legs take the shock
 // while the thorax remains free to recoil. Strong hits can lift both feet.
 const braceHit=support&&q.hitTime<q.hitEnd&&(e.posture?.refractory>0||q.hitForce<.43);
 const damping=big?.48:type===8?.68:ace?.85:1;
 if(braceHit){
   recoil(u,q,damping);
   u.body.position.y=Math.min(u.body.position.y,-.059);
 }
 plantGait(u,gait,(support?1:Math.max(r.launch,r.prepare))*(1-start),true,.126*settle,.135*settle,stance);
 if(!braceHit)recoil(u,q,damping);
}

// Keep each firing axis pointed toward the committed shot while the
// torso counter-rotates inside the shoulder joint.
function sight(e,u,q,i,w,height,offset){
 const p=e.mesh.position,to=e.aim;
 if(!to||w<.001)return;
 const distance=Math.max(2,Math.hypot(to.x-p.x,to.z-p.z)),scale=e.mesh.scale.x;
 const pitch=Math.atan2(p.y+(height+1.92)*scale-to.y,distance);
 const yaw=-Math.atan2(offset*scale,distance);
 q.inv.copy(u.body.quaternion).multiply(u.torso.quaternion).invert();
 q.swing.setFromEuler(q.axis.set(pitch,yaw,0,'YXZ')).premultiply(q.inv);
 u.wings[i].quaternion.slerp(q.swing,sat(w));
}

function specialist(e,q,u,type,focus,kick,surge,air){
 const drift=sin(q.t*3.8),lock=focus*(q.armed?1:1-ramp(q.release,0,.124));
 if(type===7){
   // The rangefinder stays up while the right shoulder rails back. The
   // left arm counterbalances the rifle instead of copying its recoil.
   const lean=.197+.24*focus-.39*kick;
   u.torso.rotation.set(lean,.28+.177*focus-.15*kick,-.113-.16*focus);
   u.neck.rotation.set(-.64*lean,-.29-.12*focus,.174);
   u.body.position.x-=.147*focus;
   u.body.position.z-=.19*kick;
   arm(u.arms[0],-.52-.48*focus,.33,-.37+.18*focus,-.43-.56*focus,.44);
   arm(u.arms[1],-.33-.86*focus+.39*kick,-.41,.23,-.74-.38*focus+.19*kick,-.18);
   u.wings[0].rotation.set(-.16+.26*focus,-.26,-.23-.29*focus);
   u.wings[1].rotation.set(-.49-.19*kick,-.29,.18+.22*kick);
   sight(e,u,q,1,lock,4.06,1.11);
   brace(u,focus,.414,.281,-1);
 }else if(type===8){
   // The shield belongs to the left forearm. Keeping elbow and shoulder
   // pitches opposed preserves its upright face as the launcher rises.
   const raise=.69+.28*focus-.24*kick;
   u.torso.rotation.set(.104+.13*focus-.313*kick,.178+.135*focus,-.061);
   u.neck.rotation.set(-.09+.22*kick,-.215,0);
   u.body.position.z-=.145*kick;
   arm(u.arms[0],-raise,-.14,-.17+.46*focus,raise-.12,.165,-.109);
   arm(u.arms[1],-.58-.72*focus+.35*kick,-.198,.31,-.28+.65*focus-.29*kick);
   if(!air)brace(u,.58+.42*focus,.419,.421,-1);
   for(let i=0;i<2;i++){
     const d=i?1:-1;
     u.wings[i].rotation.set(-.22-.17*kick,d*.096,d*(.12+.235*kick));
     sight(e,u,q,i,lock,3.91,1.19*d);
   }
 }else{
   // Canted split wings, trailing feet and asymmetric thrust keep the
   // interceptor's profile distinct even while its rockets are tracking.
   const lean=.238+.26*surge-.182*focus-.18*kick;
   u.body.rotation.z+=.109*drift*(1-focus);
   u.torso.rotation.set(lean,.106*drift,.21*q.bank);
   u.neck.rotation.set(-.73*lean,-.106*drift,-q.bank*.81);
   for(let i=0;i<2;i++){
     const d=i?1:-1;
     if(air)foot(u.legs[i],-.22+.385*d+.12*drift,d*.16,d*.187,.762-.257*d);
     arm(u.arms[i],.318+.42*surge-.46*focus,d*.17,d*(.53+.145*drift),-.33-.24*focus);
     u.wings[i].rotation.set(-.29-.18*surge,d*(.229+.157*surge),d*(.21+.103*drift-.48*surge+.23*kick));
     sight(e,u,q,i,lock,3.18,1.46*d);
     if(air){
       const jet=u.thrusters[i];
       jet.visible=true;jet.scale.y=.81+1.43*surge+d*.17*drift;
     }
   }
 }
}
