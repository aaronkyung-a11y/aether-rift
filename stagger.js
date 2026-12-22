import {Vector3} from './three.module.js';
import {plantGait} from './gait.js';
import {wallImpact} from './cover.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const ease=(t,a,b)=>{const x=clamp((t-a)/(b-a));return x*x*(3-2*x)};
const pulse=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d));
const mix=(a,b,w)=>a+(b-a)*w;
const stance={weight:1,feet:[-1,1].map(()=>({goal:new Vector3(),yaw:0,pitch:0}))};

// Read the actual contact, not the last weapon hit. Local +Z is forward.
// The simulation holds facing fixed while staggered, even on glancing hits.
const contacts=new WeakMap();
export function staggerWall(unit,normal,speed,age,radius){
 const c=Math.cos(unit.rotation.y),s=Math.sin(unit.rotation.y);
 contacts.set(unit,{x:c*normal.x-s*normal.z,z:s*normal.x+c*normal.z,
   force:clamp(speed/11),age,last:age,room:radius/unit.scale.x});
}

// Limit the planted goal, not the solved ankle. Project the boot's width
// and asymmetric toe/heel onto the wall normal after its outward turn.
function clearWall(boot,h,wall,weight){
 const c=Math.cos(boot.yaw),s=Math.sin(boot.yaw),{goal}=boot;
 const across=c*wall.x-s*wall.z,ahead=s*wall.x+c*wall.z;
 const sole=.32*Math.max(1,h.scale.x)*Math.abs(across)+Math.max(1,h.scale.z)*Math.max(.5*ahead,-.9*ahead);
 const shift=Math.max(0,sole+.035-wall.room-goal.x*wall.x-goal.z*wall.z)*weight;
 goal.x+=shift*wall.x;
 goal.z+=shift*wall.z
}

// A spread boot can meet the facade before the chassis. Constrain it on
// approach so a mid-kneel collision does not teleport the foot sideways.
const origin=new Vector3(),probe=new Vector3();
const normals=[[-1,0],[1,0],[0,-1],[0,1]];
function approach(unit,weight){
 const p=origin.copy(unit.position),size=unit.scale.x;
 p.y+=.025;
 for(const [x,z] of normals){
   const hit=wallImpact(p,probe.set(-x,0,-z).multiplyScalar(2.6*size).add(p));
   if(!hit)continue;
   const c=Math.cos(unit.rotation.y),s=Math.sin(unit.rotation.y);
   const plane={x:c*x-s*z,z:s*x+c*z,room:p.distanceTo(hit)/size};
   for(let i=0;i<2;i++)clearWall(stance.feet[i],unit.userData.legs[i],plane,weight)
 }
}

function turn(part,x,y,z,w){
 const r=part.rotation;
 r.set(mix(r.x,x,w),mix(r.y,y,w),mix(r.z,z,w))
}

// Run after the ordinary pose and hit response. Never translate the simulation
// root or change joint lengths. The gun and shield remain on the forearms.
export function staggerPose(unit,age,duration){
 let wall=contacts.get(unit);
 // A new break can begin without sampling the last frame of the old one.
 if(wall&&(age<wall.last||age>=duration)){contacts.delete(unit);wall=null}
 if(!(age>0&&age<duration))return;
 if(wall)wall.last=age;
 const t=age/duration,u=unit.userData,b=u.body;
 const giant=unit.scale.x>1.85,heavy=u.type===8,agile=u.type===6||u.type===9;
 const mass=giant?.59:heavy?.79:agile?1.08:1;
 // Recoil throws the shoulders open. The catching foot lands before the
 // pistons bottom out. A second shorter compression preloads the recovery.
 const shock=pulse(t,0,.067,.082,.236);
 const brace=pulse(t,.018,.175,.777,.99);
 const load=pulse(t,.047,.305,.639,.969);
 const rebound=pulse(t,.305,.393,.415,.56);
 const preload=pulse(t,.536,.646,.658,.763);
 const drive=pulse(t,.642,.78,.805,.969);
 const fold=pulse(t,.116,.349,.669,.958);
 const trail=pulse(t,.170,.412,.735,1);
 const takeOver=pulse(t,0,.12,.83,1);
 const step=pulse(t,.024,.088,.098,.168)+pulse(t,.784,.878,.913,.988);
 // A wall on the right loads the left leg and vice versa. Once the
 // boots are planted, transfer weight across them without swapping feet.
 const x=wall?.x||0,z=wall?.z||0,elapsed=wall?age-wall.age:0;
 const side=1-2*ease(-x,.06,.32)*ease(elapsed,0,.109);
 const swap=x<-.18&&wall.age/duration<.09?ease(t,wall.age/duration,.168):0;
 const push=wall?(.34+.66*wall.force)*mass*(
   pulse(elapsed,0,.069,.088,.234)-.24*pulse(elapsed,.18,.282,.301,.431)):0;
 const away=ease(elapsed,0,.091)*brace;
 const sag=(1.415*load-.191*rebound+.087*preload)*mass;
 const pelvisRoll=(-.094*load+.033*drive)*mass*side-.048*x*push;
 const catchSide=(.285*load-.227*drive)*side;
 const settle=pulse(t,0,.09,.906,1);
 const plant=ease(t,0,.09);

 b.rotation.set(b.rotation.x*(1-settle),b.rotation.y*(1-settle),mix(b.rotation.z,pelvisRoll,settle));
 b.position.x=mix(b.position.x,catchSide*mass+x*(.14*push+.086*away)+Math.sin(pelvisRoll)*u.legs[0].position.y,settle);
 b.position.y=mix(b.position.y,-sag-.071*brace,settle);
 b.position.z=mix(b.position.z,(-.525*load-.14*shock+.31*drive)*mass+z*(.24*push+.27*away),settle);

 // The sternum dives a beat after the hip stops. Let part of the underlying
 // hit motion through so continued fire can still jolt the exposed chassis.
 const bow=(.819*fold-.34*shock-.096*rebound+.102*preload-.128*drive)*mass+z*(.35*push+.12*away);
 const twist=(.224*fold-.263*shock-.172*drive)*mass*side+.21*x*push;
 turn(u.torso,bow,twist,(-.298*fold+.135*shock+.079*drive)*side-.285*x*push,.89*takeOver);
 turn(u.neck,(.31*trail-.149*shock-.35*drive)*mass-.112*z*push,-twist*.52,.086*fold*side+.105*x*push,.89*takeOver);
 for(let i=0;i<2;i++){
   const d=i?1:-1,a=u.arms[i],boot=stance.feet[i];
   const spread=heavy?1.34:giant?1.10:agile?1.185:1.095;
   // One foot steps to catch the load while the other braces. The heel
   // stays planted through the entire recoil and hydraulic return stroke.
   const stepping=i?swap:1-swap;
   const reach=mix(-.345,.837,stepping)*mass;
   const h=u.legs[i],k=h.userData.knee;
   const base=Math.abs(h.position.x+k.position.x+u.ankles[i].position.x)+.275;
   boot.goal.set(d*mix(base,spread,brace),step*mix(.012,.148,stepping)*mass,mix(.06,reach,brace));
   boot.yaw=d*.284*brace;
   if(wall)clearWall(boot,h,wall,settle);
   // Shield arm reaches out as a counterweight. The gun arm and wing
   // follow late, then lift after the pelvis has begun to rise.
   const swing=agile?.98:.8;
   if(i){
     turn(a,.007-.049*fold+.283*trail+.234*shock-.27*drive,.233*trail,
       .21+.67*shock+.23*fold+.24*drive,takeOver);
     turn(a.userData.elbow,-.13+.096*trail-.21*shock-.24*drive,.11*fold,.03*trail,takeOver)
   }else{
     turn(a,-.205-1.17*fold+.32*trail-.37*drive,.17*fold,
       -.174-.49*fold-swing*shock+.16*drive,takeOver);
     turn(a.userData.elbow,-.14-.52*fold-.12*trail-.26*drive,.088*trail,.085*fold,takeOver)
   }
   const out=(agile?.753:.525)*trail+.317*shock+.16*drive;
   turn(u.wings[i],-.25*fold+.09*trail-.126*drive,d*(.22*shock-.171*trail),-d*out,takeOver);
 }
 if(!wall)approach(unit,settle);
 plantGait(u,stance,plant);
}
