// Follow the live skeleton through the fall. Bursts never inflict splash
// damage, change the kill count or affect a duel's synchronized state.
import {Vector3} from './three.module.js';
const V=(...a)=>new Vector3(...a);
const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
const atBone=(w,bone)=>w.bones.get(bone)?.node.getWorldPosition(V())||w.contact.clone();
export function ignition(w,fx,shards,tint,play){
 const stages=[.22,.54+w.touch,1.13+w.touch];
 let next=0;
 return ()=>{
   if(!w.group.parent)return true;
   while(next<stages.length&&w.age>=stages[next]){
     const step=next++,k=w.scale;
     const point=atBone(w,step===0?'wing'+(-w.struck):step===1?'arm'+(-w.struck):'torso');
     if(step===2)point.add(V(0,.4,-.88).multiplyScalar(k).applyQuaternion(w.rest));
     point.y=Math.max(w.ground+.38,point.y);
     fx.burst(point,'explode',step===0?'#91dfff':'#ff852c',k*[.46,.56,1.04][step]);
     play(['rupture','heavy','explode'][step],point);
     if(step===2){
       const dir=w.impulse.clone().multiplyScalar(-.34).setY(1).normalize();
       shards.strike(point,dir,k,tint,true,'kill');
       fx.burst(point,'smolder','#ed883f',k*.86)
     }
   }
   return next===stages.length
 }
}

export function followWreck(camera,look,w,t){
 const mix=ease((t-.06)/.36)*(1-ease((t-w.touch-.91)/1.04));
 if(mix<=0)return;
 const chest=atBone(w,'torso'),open=ease((t-.35)/1.12);
 const axis=w.impulse.clone().setY(0);
 if(axis.lengthSq()<.01)axis.copy(w.group.position).sub(camera.position).setY(0);
 axis.normalize();
 const side=V(-axis.z,0,axis.x).multiplyScalar(w.side);
 const distance=w.scale*(7.65+4.2*open)*Math.max(1,1.23/camera.aspect);
 const eye=chest.clone().addScaledVector(axis,-.78*distance).addScaledVector(side,(.55+.16*open)*distance);
 eye.y=Math.max(w.ground+1.35,chest.y+w.scale*(-.87+4.13*open));
 const before=camera.quaternion.clone();
 camera.position.lerp(eye,mix);look.lerp(chest,mix);
 camera.lookAt(look);camera.quaternion.slerp(before,1-mix)
}
