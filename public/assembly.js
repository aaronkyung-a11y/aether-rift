import {plantGait} from './gait.js';
import {throat,eyeHeight,crownRise,recut} from './anatomy.js';
// All motion is sampled from the playback clock. Long frames and skipping use the same poses.
export const TOUCHDOWN=5.9;
const mounts=new WeakMap();
const {PI,sin,cos}=Math;
const sat=x=>Math.max(0,Math.min(1,x));
const ease=x=>x*x*(3-2*x);
const mix=(a,b,t)=>a+(b-a)*t;
const shot=(t,a,b)=>sat((t-a)/(b-a));
const smooth=(t,a,b)=>ease(shot(t,a,b));
const recoil=(t,at,rate=12)=>t<at?0:sin((t-at)*33)*Math.exp(-rate*(t-at));

// Re-use the mech's docking coordinates. Each plate follows an independent approach
// in the local space of its joint so it can attach while the limb is already moving.
function parts(hero){
 if(mounts.has(hero))return mounts.get(hero);
 hero.userData.assemble(0);
 const list=[];
 function add(id,start,stop,s=0,arc=.4,approach=1){
   const p=hero.getObjectByName(id+'Plates');
   if(p)list.push({p,start,stop,s,arc,approach,thigh:id.startsWith("hip"),x:p.position.x,y:p.position.y,z:p.position.z,rz:p.rotation.z});
 }
 for(const s of [-1,1]){
   const lag=s>0?.045:0;
   add('hip'+s,.65+lag,1.56+lag,s,.42,1.21);
   add('knee'+s,.76+lag,1.605+lag,s,.64,1.17);
   add('arm'+s,1.83+lag,2.93+lag,s,.89,1.37);
   add('elbow'+s,2.05+lag,3.055+lag,s,.79,1.44);
   add('wing'+s,2.53+lag,3.82+lag,s,1.13,1.61);
 }
 add('body',1.424,1.98,0,.55,1.16);
 add('torso',1.51,2.4,0,.59,1.08);
 add('weapon',2.29,3.1,1,.6,1.49);
 add('weaponL',2.25,3.07,-1,.6,1.49);
 add('neck',2.89,3.65,0,.41,1.29);
 mounts.set(hero,list);
 return list;
}
function dock(hero,t,index){
 const plates=parts(hero);
 if(t>=3.89){
   hero.userData.assemble(1);
   for(const {p} of plates){p.rotation.set(0,0,0);p.visible=true}
   return;
 }
 const hand=index===1||index===2?-1:1;
 for(const {p,start,stop,s,arc,approach,thigh,x,y,z,rz} of plates){
   // Seek the socket, square the plate, then drive the last few cm in
   // along the rail. Both the arc and the rotation stop before the latch.
   const f=shot(t,start,stop),align=smooth(f,0,.84);
   const swing=sin(PI*align),seat=1-smooth(f,.84,1);
   const offset=approach*(.961*(1-align)+.039*seat),side=s||hand;
   // The thigh plates approach from underneath the pilot's spreading arms.
   const under=thigh?.97*(1-smooth(t,1.36,stop)):0;
   p.visible=f>0;
   p.position.set(x*offset+side*arc*swing*.42,y*offset+arc*swing-under,z*offset+side*hand*.32*swing);
   const tilt=approach*(1-align);
   p.rotation.set(-.34*tilt+arc*swing*.37,side*(.98*tilt-.36*swing),rz*tilt+side*.22*swing);
 }
}

// The rider is shorter than the powered frame. The greaves catch the boots
// on internal stirrups, then a rail raises the rider as the backplate seals.
// Cull covered sections of the liner in both renderers. Geometry attributes
// remain shared with the original suit and are never stretched or rewritten.
const pilotLiners=new WeakMap();
function seatPilot(T,hero,body,t,index){
 const mesh=body.children[0];
 if(!mesh?.geometry)return;
 const u=hero.userData,neck=u.neck;
 const stirrup=u.legs[0].position.y+u.legs[0].userData.knee.position.y-1.435;
 const seat=u.torso.position.y+neck.position.y-3.425-crownRise;
 const height=stirrup+(seat-stirrup)*smooth(t,1.57,2.35)+.079*smooth(t,2.36,2.98);
 body.position.copy(hero.position);
 body.position.y+=u.body.position.y+height;
 body.rotation.copy(hero.rotation);
 body.scale.setScalar(1);
 // Keep the shoulders and helmet independently articulated until the
 // mechanical counterparts engage. Panel indices refer to the original suit.
 let entry=pilotLiners.get(mesh);
 if(!entry){
   const full=mesh.geometry,panels=full.userData.suitPanels;
   const core=[],lower=[],helmet=[],arms=[[],[]],sleeves=[[],[]];
   for(let j=0;j<panels.length;j++){
     const [region,start]=panels[j],end=panels[j+1]?.[1]??full.attributes.position.count;
     const slot=/^(boot|shin|thigh)/.test(region)?lower:region==='helmet'?helmet:
       /^(arm|sleeve|hand)/.test(region)?(region.startsWith('arm')?arms:sleeves)[region.endsWith('-1')?0:1]:core;
     for(let i=start;i<end;i++)slot.push(i);
   }
   function liner(ids){
     const g=new full.constructor();
     for(const [id,value] of Object.entries(full.attributes))g.setAttribute(id,value);
     g.setIndex(ids);return g
   }
   function hinge(ids,pivot,parent=mesh){
     const piece=new T.Mesh(liner(ids),mesh.material);
     piece.castShadow=mesh.castShadow;piece.receiveShadow=mesh.receiveShadow;
     parent.add(piece);
     const set=(enabled,rx,ry,rz)=>{
       piece.visible=enabled;if(!enabled)return;
       piece.rotation.set(rx,ry,rz,'YXZ');
       piece.position.copy(pivot).applyQuaternion(piece.quaternion).negate().add(pivot);
     };
     return {piece,set}
   }
   const span=(index===0||index===2)?.446:.503;
   entry={full,suit:liner(lower.concat(core)),upper:liner(core),helmet:liner(helmet),
     nod:hinge(helmet,new T.Vector3(0,throat,0)).set,
     reach:arms.map((ids,i)=>{
       const s=i?1:-1;
       const arm=hinge(ids,recut('arm',new T.Vector3(s*span,3.111,0),index));
       const fore=hinge(sleeves[i],recut('sleeve',new T.Vector3(s*(span+.193),2.538,.019),index),arm.piece);
       return {shoulder:arm.set,elbow:fore.set}
     })};
   pilotLiners.set(mesh,entry);
 }
 mesh.geometry=t<1.65?entry.suit:t<3.06?entry.upper:t<3.576?entry.helmet:entry.full;
 const hand=index===0||index===3?1:-1;
 const eyes=smooth(t,.42,.96),brace=smooth(t,1.01,1.54)*(1-smooth(t,1.9,2.48));
 entry.nod(t<3.06,.21-.27*eyes+.06*smooth(t,1.18,1.52)+.107*brace,
   hand*(.28*(1-eyes)-.12*brace),-.04*hand*(1-eyes));
 for(let i=0;i<2;i++){
   const side=i?1:-1,raise=smooth(t,.62+i*.078,1.39)*(1-smooth(t,1.87,2.56));
   // Draw the dominant hand in first. The elbow trails the shoulder
   // during extension and straightens before the vambrace closes.
   const lead=side===hand,fold=smooth(t,lead?.34:.52,1.03)*(1-smooth(t,1.63,2.34));
   const catchUp=smooth(t,1.72,2.19)*(1-smooth(t,2.42,2.94));
   entry.reach[i].shoulder(t<3.06,-(lead?.33:.18)*raise,side*.09*raise,side*(.27*raise+.18*catchUp));
   entry.reach[i].elbow(t<3.06,-(lead?.92:.49)*fold,-side*.23*fold,-side*.26*fold);
 }
 if(t>=3.06&&t<3.576){
   // Match the two helmet hinges during the nod. The inner helmet recesses
   // behind the glass along its own local axis just before the outer lock.
   const hinge=neck.localToWorld(new T.Vector3());
   neck.getWorldQuaternion(body.quaternion);
   const liner=new T.Vector3(0,3.346+crownRise+.101*smooth(t,3.4,3.557),.06*smooth(t,3.33,3.59)).applyQuaternion(body.quaternion);
   body.position.copy(hinge).sub(liner)
 }
}

// Heroic stances. Each channel describes a body-part rotation in radians.
// Arm pairs contain shoulder pitch, yaw, roll, then forearm pitch and yaw.
// Leg pairs contain hip pitch, roll and knee flexion.
const poses=[
 {torso:[-.11,.47,.08],head:[.12,-.61,-.09],wing:.19,
  arms:[[-.74,.46,-.84,.19,.17],[.41,-.14,.59,-.45,-.16]],
  legs:[[-.81,-.34,1.18],[.17,.17,.33]]},
 {torso:[.19,-.54,-.055],head:[-.21,.22,.075],wing:-.05,
  arms:[[-.72,.28,-.39,-.68,.19],[-.52,.18,.21,.49,.13]],
  legs:[[.21,-.22,.54],[-.64,.39,.85]]},
 {torso:[.1,.26,-.14],head:[-.07,-.25,.13],wing:.24,
  arms:[[-.96,.46,-.21,.89,-.31],[-.65,-.31,.55,.69,-.12]],
  legs:[[-.39,-.34,.81],[-.82,.21,1.17]]},
 {torso:[-.22,-.31,-.045],head:[.25,.51,.03],wing:.16,
  arms:[[-.16,-.29,-1.17,-.43,-.21],[.05,.2,.87,.12,.31]],
  legs:[[-.16,-.21,.39],[-.63,.08,.95]]}
];
// Pitch, shoulder roll and elbow flexion in the four neutral grips.
const grips=[[-.23,.14,-.16],[-.23,.161,-.11],[-.25,.18,.21],[-.17,.21,-.18]];
const planted={weight:0,feet:[0,1].map(()=>({goal:{x:0,y:0,z:0},pitch:0,yaw:0}))};
function articulate(hero,index,t){
 const u=hero.userData,pose=poses[index],end=t>=6.2;
 const hold=1-smooth(t,5.27,TOUCHDOWN),open=smooth(t,4.29,4.91)*hold;
 const wind=smooth(t,3.66,4.24)*(1-smooth(t,4.38,4.91));
 const ready=smooth(t,2.94,3.38)*hold;
 const flight=smooth(t,5.21,5.59)*(1-smooth(t,5.66,6.12));
 const gear=smooth(t,5.58,TOUCHDOWN),grip=smooth(t,5.62,6.2);
 // Catch the fall through the suspension. A heavier chassis sinks farther
 // and extends later. Keep each foot on its contact point throughout.
 const mass=[.83,1,.75,.92][index],low=TOUCHDOWN+.11*mass;
 const impact=shot(t,TOUCHDOWN,low);
 const release=smooth(t,low,6.2);
 const load=mass*(1-(1-impact)**2)*(1-release);
 const follow=smooth(t,TOUCHDOWN,6.055)*(1-smooth(t,6.055,6.2));
 const lift=smooth(t,3.68,4.67)*hold,stance=t>=5.54?0:sin(PI*shot(t,4.45,5.54));
 const hit=recoil(t,1.65)+recoil(t,2.4)+recoil(t,3.1)+recoil(t,3.65);
 const kick=end?0:hit;
 const turn=pose.torso[1],nod=pose.head[0];
 u.body.rotation.set(0,0,0);
 u.body.position.y=-.086*kick+.033*sin(t*11)*open-.041*gear-.38*load;
 u.torso.rotation.set(.15*kick+.25*wind+pose.torso[0]*open+.28*flight+.29*load,
                      -turn*wind+turn*open,pose.torso[2]*open);
 u.neck.rotation.set(.13*smooth(t,3.16,3.53)*(1-smooth(t,3.64,3.89))+.19*wind+nod*open-.18*flight-.18*load+.11*follow,
                     pose.head[1]*open+.28*turn*wind,pose.head[2]*open);
 for(let i=0;i<2;i++){
   const s=i?1:-1,a=u.arms[i],el=a.userData.elbow,h=u.legs[i],k=h.userData.knee;
   const [ax,ay,az,ex,ey]=pose.arms[i],[hx,hz,kx]=pose.legs[i];
   const bend=index===0?1.12:index===2?.88:.57;
   const launch=!end&&index===2?(i?recoil(t,4.89):recoil(t,4.77)):0;
   const trail=flight*(i?.43:-.21),rest=ready-open;
   // Fold the hands towards the core, break out in opposite arcs, then trail in flight.
   const [pitch,roll,bendAtRest]=grips[index];
   a.rotation.set(-wind*bend+ax*open+trail-.18*kick+.14*launch+pitch*grip-.34*follow,
       ay*open-s*.34*wind,az*open+s*(.145*rest+.18*flight-.28*wind+roll*grip+.21*load));
   el.rotation.set(ex*open-wind*(index===2?-.28:.64)+.09*flight-.28*launch+bendAtRest*grip-.18*follow,
                   ey*open-s*.35*wind,0);
   h.rotation.set(hx*open-s*.16*wind+flight*(i?.25:-.43),0,hz*open+s*(.11*flight+.08*wind));
   k.rotation.set(kx*open+.31*wind+flight*(i?.32:.81),0,0);
   const wing=u.wings[i],jet=u.thrusters[i];
   wing.rotation.set(.12*wind-.05*open,s*(.32*wind-.11*open),
     s*(-.33*wind+pose.wing*open+.053*stance-.18*flight));
   if(index===0){
     const tuck=smooth(t,5.49,6.2);
     wing.rotation.y+=s*(i?.26:.59)*tuck;
     wing.rotation.z-=s*(i?.15:.18)*tuck;
   }
   if(index===1||index===3)wing.rotation.z+=s*grip*(.12+(index===3?.08*sin(.63*s):0));
   wing.rotation.x+=.19*follow;
   jet.visible=t>3.88&&t<TOUCHDOWN;
   jet.scale.y=(1+.64*lift+.99*flight+.18*sin(53*t)*lift)*(1-smooth(t,5.73,TOUCHDOWN));
 }
 plantGait(u,planted,gear,true);
 u.bladeFx.visible=false;
 if(u.bladeR)u.bladeR.visible=false;
}

// Track in pilot coordinates so that an orbit and a changing center of mass
// can be composed without accumulating camera transforms from earlier frames.
export function choreography(T,camera,hero,body,index,t){
 t=Math.max(0,Math.min(t,6.2));
 const tall=camera.aspect<.92,side=index===0||index===3?1:-1;
 const fly=smooth(t,3.64,4.78),launch=smooth(t,4.43,4.8);
 const cross=smooth(t,5.03,6.06);
 const drop=shot(t,5.27,TOUCHDOWN),fall=drop*drop;
 const rise=[1.07,.63,.91,1.36][index];
 const altitude=(1.53+.18*sin(t*3.2)+fly*rise+.34*launch)*(1-fall);
 const spin=t>=4.84?0:side*(.58*(1-smooth(t,.32,1.34))-.17*sin(PI*shot(t,1.33,3.6))+
                    .51*sin(PI*shot(t,3.64,4.84)));
 hero.position.set(0,Math.max(0,altitude),13);
 hero.rotation.set(0,PI+spin,0);
 dock(hero,t,index);
 articulate(hero,index,t);
 body.visible=t<3.576;
 seatPilot(T,hero,body,t,index);
 const shoulder=tall?Math.min(2.8,5.2*camera.aspect):Math.max(3.84,Math.min(4.84,3*camera.aspect));
 const arm=tall?14.7:13.2;
 const dest=new T.Vector3(shoulder,tall?8.2:8.15,hero.position.z+arm);
 const finalRot=new T.Euler(tall?-.202:-.18,tall?.097:Math.atan2(shoulder,arm+23),0,'YXZ');
 camera.rotation.order='YXZ';
 camera.zoom=1;
 if(t>=6.2){
   camera.position.copy(dest);
   camera.rotation.copy(finalRot);
   camera.fov=tall?59:54;
   camera.updateProjectionMatrix();
   return;
 }
 function lens(x,y,z,bearing,elevation,radius,fov,roll,fit=.84){
   // Portrait keeps the important joint or face clear of both screen edges.
   const distance=radius*Math.max(1,fit/Math.max(.32,camera.aspect));
   const c=cos(elevation)*distance;
   const target=hero.localToWorld(new T.Vector3(x,y,z));
   const point=hero.localToWorld(new T.Vector3(x+c*sin(bearing),y+sin(elevation)*distance,z+c*cos(bearing)));
   camera.position.copy(point);
   camera.position.y=Math.max(.45,camera.position.y);
   camera.fov=fov;
   camera.lookAt(target);
   camera.rotateZ(roll);
 }
 // Measure the current docking rig, so each cut follows the connected part.
 const u=hero.userData,chest=u.torso.position.y,head=chest+u.neck.position.y;
 const knee=u.legs[0].position.y+u.legs[0].userData.knee.position.y;
 if(t<1.42){
   // Hold the pilot's gaze after the cel recedes. Pull directly back to
   // reveal the complete pressure suit between the incoming leg assemblies.
   const orbit=smooth(t,.39,1.4),pull=smooth(t,.94,1.32);
   const base=body.position.y-hero.position.y;
   lens(-.065*(1-pull),base+eyeHeight-.01-2.116*pull,.16*(1-pull),
     side*(.64-.95*orbit),-.08+.15*pull,1.77+6.33*pull,
     32+12*pull,side*(.105-.17*orbit),.82-.27*pull);
 }else if(t<1.94){
   // From the two heels to the knee locks, tracking the last closing plate.
   const f=smooth(t,1.58,1.94),catchUp=smooth(t,1.42,1.68);
   lens(.87-.62*catchUp,.91+(knee-.91)*f,.17,.54-.93*shot(t,1.42,1.94),
     -.14+.26*f,4.86-.61*catchUp-.82*f-.09*recoil(t,1.65),41-5*catchUp,-.17+.2*f,.78);
 }else if(t<2.58){
   // Follow the pilot up the backplate rails as the collar settles.
   const f=shot(t,1.94,2.58),slide=smooth(t,1.94,2.53);
   lens(0,body.position.y-hero.position.y+3.97+.2*f,-.21+.55*slide,-side*(1.12-1.35*f),
     .135-.27*f,4.58-.98*slide-.1*recoil(t,2.4),39-4*slide,side*(.12-.22*f),.77);
 }else if(t<3.12){
   // Slide along the gun arm toward the helmet.
   const f=shot(t,2.58,3.12),close=smooth(t,2.65,3.11);
   const s=index===3?-1:1;
   lens(s*(1.49-.62*close),chest-.44+.27*f,.52,s*(.19+.49*f),
     -.29+.47*f,5.34-1.63*close,41-6*close,s*(-.21+.32*f),.94);
 }else if(t<3.93){
   // Hold the pilot’s face on the optical axis as the outer mask drops in.
   const f=shot(t,3.12,3.93),lock=smooth(t,3.39,3.68);
   lens(0,head+.27+.055*lock,.22,side*(-.45+.7*f),.065-.194*f,
     1.92+.86*lock-.09*recoil(t,3.65),32+2*lock,side*(.09-.13*lock),.83);
 }else if(t<4.52){
   const f=smooth(t,3.93,4.52);
   lens(0,chest+.66-.75*f,0,side*(1.19-.74*f),.28-.56*f,4.4+1.45*f,39+5*f,-side*.14,.84);
 }else{
   // Rail the camera past the deployed silhouette, then land behind the unit.
   const reveal=1-(1-shot(t,4.52,4.99))**3;
   const pan=smooth(t,4.52,5.19);
   const sweep=cross,arrive=smooth(t,5.48,6.06);
   const bearing=[.3,-.47,.30,-.35][index];
   // End the orbit on the actual sightline of the shoulder camera.
   // Blend the focus, not the eye, so that the lens remains outside the rig.
   const yaw=finalRot.y,tilt=-finalRot.x;
   const forward=dest.z-hero.position.z,boom=forward/(cos(yaw)*cos(tilt));
   const aimX=forward*Math.tan(yaw)-dest.x,aimY=dest.y-hero.position.y-boom*sin(tilt);
   const arc=mix(bearing+side*.34*(1-pan),side*PI+yaw,sweep);
   const pitch=mix(-.35+.22*pan,tilt,cross);
   const dist=mix(6.12+[4.13,3.91,3.96,4.35][index]*reveal,boom,cross);
   lens(aimX*arrive,mix(mix(chest-.09,head*.59,reveal),aimY,arrive),.11*(1-arrive),arc,pitch,dist,
         42+4*reveal+(tall?13:8)*cross,side*(-.14+.22*pan-.17*sin(sweep*PI))*(1-arrive),
         mix(.84,.74,cross)*(1-arrive));
 }
 camera.updateProjectionMatrix();
}
