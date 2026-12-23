// Chosen hardpoints stay attached to the live skeleton, including in hit stun.
import {Vector3} from './three.module.js';
const V=(...a)=>new Vector3(...a);
export const points=[
 ['head',0,'센서','neck',.23],['arm',1,'오른팔','elbow1',-.19],['arm',-1,'왼팔','elbow-1',-.19],
 ['leg',1,'다리','knee1',-.26],['booster',-1,'부스터','wing-1',.06],['core',0,'코어','torso',.12]
];
export function partIndex(e,i){
 const p=e.parts?.broken||0;
 if(i===3&&p&8)return 2;
 if(i===4&&p&64)return 7;
 return [8,1,0,3,6,9][i]
}
export function intact(e,i){return i===5||!(e.parts?.broken&(1<<partIndex(e,i)))}
export function chosen(e,i){
 if(!e||!Number.isInteger(i)||!points[i]||!intact(e,i))return null;
 const [part,sign,label,bone,y]=points[i],swap=i===3&&partIndex(e,i)===2||i===4&&partIndex(e,i)===7;
 const side=swap?-sign:sign;
 const node=e.mesh.getObjectByName(swap?(i===3?'knee-1':'wing1'):bone);
 if(!node)return null;
 const point=node.localToWorld(V(0,y,part==='core'?.47:part==='booster'?.05:.15));
 return {part,side,label,point,force:1.32}
}
export function pierceCore(e,selection,damage){
 if(selection?.part!=='core')return damage;
 if(e.exposedCore)return damage*1.65;
 e.coreWear=(e.coreWear||0)+damage;
 if(e.coreWear>=e.max*(e.big?.25:.32)||e.parts?.broken&48){
   e.exposedCore=true
 }
 return damage
}
export function markPart(c,p,time,col){
 if(!p)return;
 const k=Math.max(.7,c.canvas.height/590);
 c.save();c.translate(p.x,p.y);c.scale(k,k);c.rotate(Math.PI*.25);
 const r=6+.8*Math.sin(time*7);
 c.strokeStyle='#061120';c.lineWidth=4;c.strokeRect(-r,-r,2*r,2*r);
 c.lineWidth=1.7;c.strokeStyle=col;c.strokeRect(-r,-r,2*r,2*r);
 c.fillStyle=col;c.fillRect(-1.5,-1.5,3,3);c.restore()
}
