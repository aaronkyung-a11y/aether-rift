// Rest-space landmarks shared by the bind pose, the launch rig and the
// release solver. The mapping lengthens the long bones between bearings,
// and leaves the helmet, boot sole and individual knuckles rigid.
export const crownRise=1.02, eyeHeight=3.65+crownRise, throat=3.353+crownRise;
const clamp=x=>Math.max(0,Math.min(1,x));
const blend=(v,a,b)=>{let u=clamp((v-a)/(b-a));return u*u*(3-2*u)};
export function recut(name,v,index){
 if(index===4)return v;
 const x=v.x,y=v.y,z=v.z;
 if(name==='helmet'){v.y=y+crownRise;return v}
 const slim=index===0||index===2;
 const lift=.76;
 const span=slim?.446:.503;
 const shoulder=1.014;
 if(name.startsWith('arm')||name.startsWith('sleeve')||name.startsWith('hand')){
   const s=x<0?-1:1;
   const upper=clamp((2.99-y)/.41),fore=clamp((2.46-y)/.39);
   const reach=.12*upper+.107*fore;
   v.y=y+shoulder-.262*upper-.206*fore;
   v.x=s*(Math.abs(x)-reach+span*.035);
   v.z=z+.035*fore;
 }else if(name.startsWith('thigh')||name.startsWith('shin')||name.startsWith('boot')){
   v.y=y+.38*clamp((y-.32)/.665)+.38*clamp((y-1.20)/.70);
   const s=x<0?-1:1;
   const center=.193+.107*clamp((2.03-y)/.955)+.071*clamp((1.075-y)/.797);
   const r=1-.035*blend(y,.29,.58)+.066*blend(y,1.10,1.82);
   v.x=s*(center+(Math.abs(x)-center)*r);v.z=z*r;
 }else{
   const u=clamp((y-2.17)/.938);
   v.y=y+lift+(shoulder-lift)*u+.006*blend(y,3.111,3.293);
   const waist=Math.exp(-(((y-2.38)/.26)**2));
   v.x=x*(1.016+.019*u-(slim?.096:.048)*waist);
   v.z=z*(1-.046*waist);
 }
 return v
}
export function tailor(T,geo,index){
 const p=geo.attributes.position,cuts=geo.userData.suitPanels,v=new T.Vector3();
 for(let c=0;c<cuts.length;c++){
   const [name,start]=cuts[c],end=cuts[c+1]?.[1]??p.count;
   for(let i=start;i<end;i++){
     recut(name,v.fromBufferAttribute(p,i),index);
     p.setXYZ(i,v.x,v.y,v.z)
   }
 }
 // Preserve the blended seams of the face and cloth. Reorient curved
 // armour normals by the local inverse transpose of the stretch.
 const normal=geo.attributes.normal;
 for(let c=0;c<cuts.length;c++){
   const [name,start]=cuts[c],end=cuts[c+1]?.[1]??p.count;
   if(name==='helmet')continue;
   for(let i=start;i<end;i++){
     const y=p.getY(i);
     let sy=1,dx=0;
     if(name.startsWith('arm')||name.startsWith('sleeve')){
       if(y>3.332&&y<4.004){sy=1.639;dx=.293}
       if(y>2.616&&y<3.212){sy=1.528;dx=.274}
     }else if((name.startsWith('thigh')||name.startsWith('shin'))&&
           ((y>.32&&y<1.365)||(y>1.58&&y<2.66)))sy=1.56;
     else if(name==='chest'&&y>2.93&&y<4.125)sy=1.271;
     v.fromBufferAttribute(normal,i);
     v.y=(v.y-Math.sign(p.getX(i))*dx*v.x)/sy;v.normalize();
     normal.setXYZ(i,v.x,v.y,v.z)
   }
 }
 geo.computeBoundingSphere();
}
