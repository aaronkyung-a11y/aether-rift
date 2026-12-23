// The GPU and software renderer share a single finned, faceted airframe.
// Local +Z points downrange. The rear of the bell also anchors the plume.
import {BufferGeometry,Float32BufferAttribute,Color,DoubleSide,Group,Mesh,MeshStandardMaterial,Vector3} from './three.module.js';
import {blocked} from './cover.js';

const bell=-5.8;
function airframe(){
 const positions=[],colors=[],alloy=0xb1bcc2,steel=0x536274,carbon=0x222e3f;
 const vertex=(angle,r,z)=>[r*Math.cos(angle),r*Math.sin(angle),z];
 const tint=new Color();
 function face(a,b,c,color){
   positions.push(...a,...b,...c);
   tint.setHex(color);
   for(let n=0;n<3;n++)colors.push(tint.r,tint.g,tint.b);
 }
 // Radius, position and material of each lofted section.
 const rings=[[0,bell,carbon],[.72,bell,carbon],[.82,-5.35,steel],[.84,-4.92,carbon],
   [.93,-4.8,alloy],[.93,-2.65,steel],[.93,-2.45,carbon],[.93,1.7,alloy],
   [.93,1.98,0xda821f],[.93,2.18,carbon],[.91,3.43,alloy],[.68,4.56,alloy],
   [.42,5.12,steel],[0,5.48,carbon]];
 for(let i=0;i<10;i++){
   const a=i*Math.PI/5,b=(i+1)*Math.PI/5;
   for(let j=1;j<rings.length;j++){
     const [r,z]=rings[j-1],[s,w,col]=rings[j];
     const p=vertex(a,r,z),q=vertex(b,r,z),u=vertex(a,s,w),v=vertex(b,s,w);
     if(r)face(p,q,u,col);
     if(s)face(u,q,v,col);
   }
 }
 for(let j=0;j<4;j++){
   const a=j*Math.PI*.5+Math.PI*.25;
   // Swept control fins with a ridge along the leading edge.
   for(const [z,len,r] of [[-5.14,3.12,2.56],[.18,1.23,1.5]]){
     const tip=vertex(a,.83,z+len),out=vertex(a,r,z+.17*len),end=vertex(a,r,z-.10*len);
     const ridge=vertex(a,r*.88,z+len*.29);
     face(tip,ridge,out,alloy);
     for(const d of [-.14,.14]){
       const base=vertex(a+d,.85,z);
       face(tip,ridge,base,steel);face(ridge,out,base,steel);face(base,out,end,carbon);
     }
   }
 }
 const geo=new BufferGeometry();
 geo.setAttribute('position',new Float32BufferAttribute(positions,3));
 geo.setAttribute('color',new Float32BufferAttribute(colors,3));
 geo.computeVertexNormals();
 return geo;
}

export function rocketRack(){
 const group=new Group(),axis=new Vector3(0,0,1),direction=new Vector3();
 let geometry,material;
 function place(scene,camera,player,missiles,remote){
   let n=0;
   const m=camera.matrixWorld.elements,focus=camera.projectionMatrix.elements[5]*.5;
   for(const list of [missiles,remote])for(const shot of list){
     // Never reuse a hot nozzle coordinate from a previous camera angle.
     shot.lit=false;
     if(shot.age<=0||blocked(shot.p,player))continue;
     const p=shot.p,d=(m[12]-p.x)*m[8]+(m[13]-p.y)*m[9]+(m[14]-p.z)*m[10];
     if(d<2.8)continue;
     const scale=Math.max(.0046*d/focus,Math.min(.117,.0065*d/focus));
     if(n===group.children.length){
       geometry??=airframe();
       material??=new MeshStandardMaterial({vertexColors:true,metalness:.47,roughness:.38,side:DoubleSide});
       group.add(new Mesh(geometry,material));
     }
     const body=group.children[n++];
     body.visible=true;body.position.copy(p);body.scale.setScalar(scale);
     direction.copy(shot.v).normalize();
     body.quaternion.setFromUnitVectors(axis,direction);
     body.rotateZ(shot.age*1.7);
     (shot.nozzle??=new Vector3()).copy(p).addScaledVector(direction,bell*scale);
     shot.radius=scale;shot.lit=true;
   }
   for(let i=n;i<group.children.length;i++)group.children[i].visible=false;
   group.visible=n>0;
   if(group.visible&&!group.parent)scene.add(group);
   return group;
 }
 return {place,hide(){group.visible=false}};
}
