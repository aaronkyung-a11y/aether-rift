import {DECK_RADIUS} from './field.js';
import {blocks} from './city.js';

// Bearing from the forward half-panorama, where azimuth zero faces -Z.
// A low sun is spread across the cloud bank. Raise its effective source
// enough to keep a standing mech's shadow within two chassis lengths.
function source(azimuth,elevation,power,fill,rim,ambient,opacity,haze,density,glow){
 const sx=Math.sin(azimuth),sz=-Math.cos(azimuth);
 const direction=(a,h)=>[Math.sin(a)*Math.cos(h),Math.sin(h),-Math.cos(a)*Math.cos(h)];
 return {
   azimuth,elevation,sx,sz,stretch:1/Math.tan(elevation),
   sun:direction(azimuth,elevation),fill:direction(azimuth+Math.PI-.37,.63),
   rim:direction(azimuth-1.45,.26),
   power,fillPower:fill,rimPower:rim,ambient,opacity,haze,get density(){return density*49/DECK_RADIUS},glow
 }
}
// Deck sunset, ice moon, crater, District 9 cloud break, dunes, squall,
// lunar dawn and the rift. The city projection also drives street baking.
export const arenaLights=[
 source(-.50,.475,3.44,1.84,1.54,1.47,.36,0x9c7584,.0058,'#ffd49a'),
 source(-.33,.545,3.08,1.81,1.49,1.59,.29,0x689ec5,.0068,'#91dcff'),
 source(-.36,.487,3.28,1.61,1.56,1.35,.35,0xaf4f3d,.0076,'#ff8549'),
 source(Math.atan2(.61,1.03),Math.atan(1/Math.hypot(.61,1.03)),2.88,1.91,1.55,1.52,.29,0x6584a3,.0086,'#b5daf8'),
 source(1.88,.52,3.73,1.74,1.26,1.51,.39,0xcd896a,.0078,'#ffce89'),
 source(-.61,.61,2.81,1.87,1.45,1.65,.24,0x6994a8,.0089,'#b8eafa'),
 source(2.32,.466,4.11,1.46,1.16,1.22,.48,0x43495e,.0027,'#fff1ce'),
 source(-.53,.54,3.24,1.74,1.48,1.56,.33,0x7c58a3,.0081,'#dca1ff')
];

// Mobile and software rendering do not have a depth shadow map. Project
// the actual moving joints onto the receiver instead. Cross-sections of
// their combined silhouette share one strip so overlaps never stack ink.

const samples=25,capacity=12,stride=4,steps=samples-1;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function makeSunShadows(T){
 const geom=new T.BufferGeometry(),verts=capacity*samples*stride;
 const pos=new T.BufferAttribute(new Float32Array(verts*3),3).setUsage(T.DynamicDrawUsage);
 const rgba=new T.BufferAttribute(new Float32Array(verts*4),4).setUsage(T.DynamicDrawUsage);
 const index=[];
 for(let r=0;r<capacity;r++)for(let j=0;j<steps;j++)for(let k=0;k<stride-1;k++){
   const a=(r*samples+j)*stride+k;
   index.push(a,a+1,a+stride,a+stride,a+1,a+stride+1)
 }
 geom.setAttribute('position',pos);geom.setAttribute('color',rgba);geom.setIndex(index);
 geom.boundingSphere=new T.Sphere(new T.Vector3(0,8,0),DECK_RADIUS+6);
 const mat=new T.MeshBasicMaterial({color:0x071022,vertexColors:true,transparent:true,
   side:T.DoubleSide,depthWrite:false,toneMapped:false,fog:false});
 mat.forceSinglePass=true;mat.userData.shadowEdge=true;
 const mesh=new T.Mesh(geom,mat);
 mesh.name='Directional ground shadows';mesh.renderOrder=-2;mesh.visible=false;
 const left=new Float32Array(samples),right=new Float32Array(samples);
 const point=new T.Vector3();
 let light,origin,scale,base,span;
 // Each lobe represents the convex armour surrounding a pivot. Height
 // advances the projected point along the ray; only the penumbra widens.
 function lobe(node,w,h,offset=0){
   if(!node?.visible)return;
   node.updateWorldMatrix(true,false);
   point.setFromMatrixPosition(node.matrixWorld).sub(origin).divideScalar(scale);
   const along=(point.y+offset)*light.stretch-point.x*light.sx-point.z*light.sz;
   const across=point.x*light.sz-point.z*light.sx;
   const radius=Math.sqrt(w*w+h*h*light.stretch*light.stretch);
   const low=Math.max(0,Math.ceil((along-radius-base)*steps/span));
   const high=Math.min(steps,Math.floor((along+radius-base)*steps/span));
   for(let j=low;j<=high;j++){
     const d=(base+j*span/steps-along)/radius;
     const half=w*Math.sqrt(Math.max(0,1-d*d));
     left[j]=Math.min(left[j],across-half);right[j]=Math.max(right[j],across+half)
   }
 }
 function draw(roots,zone){
   const rimLimit=DECK_RADIUS-.1;
   geom.boundingSphere.radius=DECK_RADIUS+6;
   light=arenaLights[zone]||arenaLights[0];
   let count=0;
   for(const unit of roots||[]){
     if(count===capacity)break;
     const u=unit.userData;
     if(!unit.visible||!u?.neck||!u.legs||!u.arms||!u.ankles)continue;
     scale=unit.scale.x;
     if(!(scale>.01))continue;
     origin=unit.position;
     const ground=zone===3?unit.ground||0:0,lift=Math.max(0,origin.y-ground);
     if(lift>10)continue;
     const roof=ground>0?blocks.find(b=>Math.abs(b.h-ground)<.02&&
       Math.abs(origin.x-b.x)<b.w*.5+1&&Math.abs(origin.z-b.z)<b.d*.5+1):null;
     if(ground>0&&!roof)continue;
     base=-1.18;span=2.85+7.05*light.stretch;
     left.fill(Infinity);right.fill(-Infinity);
     lobe(u.neck,.56,.79,.42);
     lobe(u.torso,1.24,1.45,-.29);
     for(let i=0;i<2;i++){
       const leg=u.legs[i],arm=u.arms[i];
       lobe(leg,.43,.89,-.34);lobe(leg.userData.knee,.38,1.11);
       lobe(u.ankles[i],.42,.71,.12);
       lobe(arm,.65,.91,.12);lobe(arm.userData.elbow,.41,.62);
       lobe(i?u.weapon:u.weaponL,.32,.49);
       lobe(i?u.podR:u.podL,.44,.66);
       lobe(i?u.muzzle:u.muzzleL,.23,.47)
     }
     // Ignore isolated slices from a long muzzle or a deployed pod. Collapse
     // the last transparent row at the tip rather than back at the axis.
     let end=steps;
     for(let j=1;j<steps;j++)if(left[j]>right[j]&&left[j-1]<=right[j-1]){
       end=j;break
     }
     const strength=light.opacity*(1-lift*.1);
     for(let j=0;j<samples;j++){
       const t=j/steps,dist=(base+t*span)*scale+lift*light.stretch;
       const n=Math.min(j,end-1);
       const mid=left[n]<=right[n]?(left[n]+right[n])*.5:0;
       const half=j<end&&left[j]<=right[j]?(right[j]-left[j])*.5:0;
       const blur=Math.min(half,.075+.27*t+.045*lift);
       const alpha=strength*(1-.35*t)*Math.min(1,half*4,j*.6,(steps-j)*.6);
       for(let k=0;k<stride;k++){
         const edge=k===0||k===3;
         const d=(mid+(k<2?-1:1)*(half+(edge?blur:-blur)))*scale;
         let x=origin.x-dist*light.sx+d*light.sz,z=origin.z-dist*light.sz-d*light.sx;
         if(roof){
           x=clamp(x,roof.x-roof.w*.5,roof.x+roof.w*.5);
           z=clamp(z,roof.z-roof.d*.5,roof.z+roof.d*.5)
         }else if(x*x+z*z>rimLimit*rimLimit){
           const f=rimLimit/Math.hypot(x,z);x*=f;z*=f
         }
         const at=(count*samples+j)*stride+k;
         pos.setXYZ(at,x,ground+.021,z);
         rgba.setXYZW(at,1,1,1,edge?0:alpha)
       }
     }
     count++
   }
   mesh.visible=count>0;
   geom.setDrawRange(0,count*steps*(stride-1)*6);
   if(mesh.visible){pos.needsUpdate=true;rgba.needsUpdate=true}
   return mesh.visible?mesh:null
 }
 return {mesh,draw}
}
