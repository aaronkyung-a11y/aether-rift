// A scorch is tangent to the *moving* rigid panel intersected by the round.
// Sharing the two small meshes keeps the budget independent of sortie length.
import {Vector3,Raycaster,Mesh,MeshBasicMaterial,BufferGeometry,Float32BufferAttribute,Color,DoubleSide} from './three.module.js';
const V=(...a)=>new Vector3(...a),normal=V(0,0,1);
function imprint(){
 const vertices=[],colors=[];
 const tri=(a,b,c,ink)=>{vertices.push(...a,...b,...c);const col=new Color(ink);for(let i=0;i<3;i++)colors.push(col.r,col.g,col.b)};
 const polar=(i,r,z=0)=>[Math.cos(i)*r,Math.sin(i)*r,z];
 for(let i=0;i<13;i++){
   const a=i*Math.PI*2/13,b=(i+1)*Math.PI*2/13;
   const p=polar(a,.46+.07*Math.sin(7*i)),q=polar(b,.46+.07*Math.sin(7*(i+1)));
   tri(p,q,[0,0,.012],i%3===1?0x19171a:0x080b11);
   const v=polar(a,.59,.004);
   tri(p,v,q,i%3===1?0xce7640:0x564035);
   if(i%2)continue;
   const r=polar(a-.17,.78),s=polar(a-.12,.78);
   tri(p,polar(a+.13,.48),r,0x171317);tri(r,s,p,0x2b1d1b);
   tri(r,s,polar(a+.09,1.14+.3*Math.cos(i)),0x181a21)
 }
 const geo=new BufferGeometry();
 geo.setAttribute('position',new Float32BufferAttribute(vertices,3));
 geo.setAttribute('color',new Float32BufferAttribute(colors,3));geo.computeVertexNormals();return geo
}
const wear=new WeakMap();
const material=new MeshBasicMaterial({side:DoubleSide,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1});
const geometry=imprint(),ray=new Raycaster();ray.layers.enableAll();
export function scar(root,point,dir,scale,large,clock){
 if(!root?.userData?.torso||!point||!dir?.lengthSq())return;
 let list=wear.get(root);
 if(!list){list=[];wear.set(root,list)}
 if(clock<list.next)return;
 list.next=clock+(large?.09:.23);
 const flight=dir.clone().normalize();
 root.updateWorldMatrix(true,true);
 const parts=[];
 root.traverseVisible(n=>{if(n.isMesh&&n.name.endsWith('Plates')&&!/weapon|muzzle|blade|jet/i.test(n.name))parts.push(n)});
 ray.far=scale*6.5;ray.set(point.clone().addScaledVector(flight,-3.45*scale),flight);
 const hit=ray.intersectObjects(parts,false)[0];
 if(!hit)return;
 const mark=list.length>=9?list.shift():new Mesh(geometry,material);
 const n=hit.face.normal.clone();
 if(n.clone().transformDirection(hit.object.matrixWorld).dot(flight)>0)n.negate();
 mark.position.copy(hit.object.worldToLocal(hit.point)).addScaledVector(n,.008);
 mark.quaternion.setFromUnitVectors(normal,n);mark.rotateZ(11.3*clock);
 mark.scale.setScalar(large?.355:.215);
 hit.object.add(mark);list.push(mark);
 return mark
}
// Batch refraction into a few strips per jet. Composite before the reticle.
export function heatHaze(c,source,hero,project,time){
 if(!source.width||!c.drawImage||!hero?.userData?.thrusters)return;
 const h=c.canvas.height,w=c.canvas.width;
 c.save();c.globalAlpha=.44;
 for(const jet of hero.userData.thrusters){
   if(!jet.visible)continue;
   const p=project(jet.getWorldPosition(V()));if(!p)continue;
   const r=h*.035;
   for(let i=0;i<7;i++){
     const sx=p.x-r,sy=p.y+r*(.48+.32*i);
     if(sy<0||sy+r*.34>h||sx<0||sx+2*r>w)continue;
     const dx=Math.sin(time*39+i*1.64)*r*.09;
     c.drawImage(source,sx*source.width/w,sy*source.height/h,2*r*source.width/w,.34*r*source.height/h,sx+dx,sy,2*r,r*.34)
   }
 }
 c.restore()
}
