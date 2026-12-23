// Four independent walking struts support a pitched pressure hull. Origin is
// the ground midway between the axles; local +Z is the direction of travel.
import * as T from './three.module.js';
import {dress} from './leviathan-skin.js';
const V=(...a)=>new T.Vector3(...a),Y=V(0,1,0);
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=t=>clamp(t)**2*(3-2*clamp(t));
function group(parent,name,x=0,y=0,z=0){
 const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g
}
function rod(member,start,end){
 member.position.lerpVectors(start,end,.5);
 const d=end.clone().sub(start);
 member.scale.y=d.length();member.quaternion.setFromUnitVectors(Y,d.normalize())
}
export function buildFortress(soft=false){
 const root=new T.Group();root.name='LEVIATHAN';
 const hull=group(root,'Spine',0,23,-3);
 const core=group(hull,'Reactor',0,-7,16);
 const bridge=group(hull,'Bridge',0,14,-3);
 const shutters=[],legs=[],mounts=[],scrap=[];
 const vents=[[-15,0,8],[15,2,8],[-9,7,-2],[9,9,-4],[0,3,15]].map((p,i)=>group(hull,'Vent '+i,...p));
 for(const s of [-1,1]){
   shutters.push(group(hull,'Pressure lock '+s,s*3.95,-7,17));
   for(const rear of [false,true]){
     const hip=group(hull,'Axle',s*(rear?12:10),-1,rear?-7:8);
     const foot=group(root,'Foot',s*(rear?17:13),0,rear?-11:8);
     const joint=group(root,'Joint');
     const upper=group(root,'Femur'),lower=group(root,'Shin');
     const jack=group(root,'Hydraulic');
     legs.push({s,rear,hip,foot,joint,upper,lower,jack,phase:(s>0?.5:0)+(rear?.5:0)})
   }
 }
 for(let i=0;i<5;i++){
   const s=i%2?-1:1,gun=i<2;
   const node=gun?group(hull,'Lance '+i,s*19.8,-13.5,19):
      i===2?group(hull,'Missile rack',0,-14.65,19.8):
      group(legs[(i-3)*2].joint,'Knee '+i,0,0,1.9);
   const armor=group(node,'Frangible '+i),light=group(node,'Hot seam '+i);
   const muzzle=group(node,'Bore '+i,0,0,gun?3.1:2.44);
   mounts.push({s,node,muzzle,armor,light,kick:0,dead:false});
 }
 const skin=dress({root,hull,bridge,core,shutters,vents,legs,mounts,group,soft});
 for(const m of mounts)m.light.visible=false;
 function destroy(i){
   const m=mounts[i];
   if(!m||m.dead)return;
   m.light.visible=false;m.dead=true;
   root.attach(m.armor);m.armor.updateMatrixWorld(true);
   scrap.push({part:m.armor,v:V(m.s*(i===2?9.5:2.4),1.6,4.6),spin:m.s*1.4,age:0,floor:i<2?2.5:i===2?2.33:2.15})
 }
 function pose(dt,time,travel,fall,all,tilt=1){
   const walk=clamp((25-travel)*.46)*(1-ease(fall/.52));
   const collapse=ease((fall-.18)/1.47),open=ease((fall-1.75)/1.05);
   const bounce=fall>1.65?Math.sin((fall-1.65)*10)*Math.exp(-(fall-1.65)*4):0;
   hull.position.y=23+.24*Math.cos(travel*Math.PI/1.5)*walk-7.74*collapse+.79*bounce;
   hull.position.z=-3+4.6*collapse;
   hull.rotation.x=.012*Math.sin(time*1.22)*walk+.195*collapse-.025*bounce;
   hull.rotation.z=.018*Math.sin(travel*Math.PI/3)*walk-.182*tilt*collapse;
   bridge.rotation.y=.11*Math.sin(Math.min(time,40)*.4)*(1-collapse);
   for(const [i,shutter] of shutters.entries())shutter.position.x=(i?1:-1)*(3.95+5.3*open);
   core.rotation.z+=dt*(.58+2*open)*(1-ease((fall-3)/.64));
   core.position.z=16+1.14*open;
   for(const leg of legs){
     const {s,rear,upper,lower,jack,hip,foot,joint}=leg;
     const k=(travel/6+leg.phase)%1;
     const swing=clamp((k-.59)/.41);
     // Undo the root's advance while planted, then recover the whole stride.
     foot.position.z=(rear?-11:8)+6*(.295+ease(swing)-k);
     foot.position.y=1.2*Math.sin(Math.PI*swing)**2*walk;
     foot.rotation.x=.22*Math.sin(2*Math.PI*swing)*walk;
     foot.position.x=s*((rear?17:13)+collapse*4);
     const h=hip.position.clone().applyQuaternion(hull.quaternion).add(hull.position);
     const a=foot.position.clone().add(V(0,1.6,0));
     const j=joint.position;
     j.lerpVectors(a,h,.304);
     j.x+=s*((rear?2.9:.05)+collapse*3);
     j.z+=(rear?-1:1)*(4+collapse*3);
     j.y+=.17*Math.sin(time*1.2)*walk;
     rod(upper,j,h);rod(lower,a,j);
     rod(jack,j.clone().add(V(-s*1.25,0,0)),h.clone().add(V(-s*2.5,-1.7,2)))
   }
   for(const [i,m] of mounts.entries()){
     const e=all[i];
     m.kick=Math.max(0,m.kick-dt*3.3);
     if(i<2){
       m.node.position.z=19-1.4*m.kick;
       if(!m.dead&&e.tele>0){
         const aim=m.node.parent.worldToLocal(e.aim.clone()).sub(m.node.position);
         m.node.rotation.y=Math.atan2(aim.x,aim.z);
         m.node.rotation.x=-Math.atan2(aim.y,Math.hypot(aim.x,aim.z))
       }
     }
     skin.power(i,e,open,fall)
   }
   for(const piece of scrap){
     if(piece.rest)continue;
     const {part,v,spin,floor}=piece;
     const oldY=v.y;
     v.y-=28*dt;
     part.position.addScaledVector(v,dt);part.position.y+=(oldY-v.y)*dt*.5;
     part.rotation.x+=dt*spin;part.rotation.z+=dt*spin*.52;
     if(part.position.y<=floor){
       part.position.y=floor;v.y*=-.17;v.x*=.52;v.z*=.52;
       if(v.y<1.23)piece.rest=true
     }
   }
 }
 return {root,mounts,vents,core,pose,destroy,dispose:skin.dispose}
}
