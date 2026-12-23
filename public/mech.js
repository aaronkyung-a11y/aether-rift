import {armorLight,armorLightGLSL} from './armor-light.js';
import {longsword} from './longsword.js';
import {livery} from './court10.js';
import {salet10} from './salet10.js';
import {cuirass10} from './cuirass10.js';
import {jointHardware} from './joint-hardware.js';
import {greaves10} from './greaves10.js';
import {regalia10,drape10} from './regalia10.js';
import {customArms} from './custom-arms.js';
import {drive} from './drive.js';
import {contour,chamfer,finishPlates} from './surfacing.js';
import {shapeChassis} from './proportions.js';
import {precision} from './precision.js';
import {enemyFrames} from './enemy-frames.js';
import {bossFrame,bossLivery,bossWeapon} from './boss-frames.js';
import {detailFrame} from './detailing.js';
const scene=new T.Scene();export {createMech,scene};
import * as T from './three.module.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), clamp=T.MathUtils.clamp;
const mat=(c,m=.6,r=.46)=>new T.MeshStandardMaterial({color:c,metalness:m,roughness:r});
const glow=(c,i=3)=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:i,metalness:.1,roughness:.4});
const boxGeo=new T.BoxGeometry(1,1,1),cylGeo=new T.CylinderGeometry(.5,.5,1,14),largeBearing=new T.CylinderGeometry(.5,.5,1,24);
function shape(parent,geo,material,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0,shadow=true){let o=new T.Mesh(geo,material);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(rx,ry,rz);if(shadow){o.castShadow=true;o.receiveShadow=true;}parent.add(o);return o}
function group(g,x=0,y=0,z=0){const a=new T.Group();a.position.set(x,y,z);g.add(a);return a}
// Ceramic panels, blued steel underframes and warm, rubbed alloy edges.
const palette=[
 {primary:mat(0xd2d5d3,.34,.32),secondary:mat(0x354456,.56,.36),trim:mat(0xbd722c,.48,.31),light:glow(0xff9c39,1.6)},
 {primary:mat(0x526474,.55,.34),secondary:mat(0x162330,.59,.42),trim:mat(0x477ca9,.48,.33),light:glow(0x58bcff,1.76)},
 {primary:mat(0xae3530,.39,.37),secondary:mat(0x48232a,.51,.41),trim:mat(0xba5838,.42,.33),light:glow(0xff3020,2.7)},
 {primary:mat(0x5b252a,.47,.37),secondary:mat(0x293341,.55,.35),trim:mat(0xbd5236,.42,.34),light:glow(0xff4613,2.95)},
 {primary:mat(0xa83145,.42,.33),secondary:mat(0x241f2d,.52,.39),trim:mat(0xdf817c,.48,.35),light:glow(0xff4268,1.86)},
 {primary:mat(0x318774,.42,.36),secondary:mat(0x153d3b,.51,.37),trim:mat(0xbb9056,.54,.32),light:glow(0x4affc2,1.47)},
 {primary:mat(0x3f2633,.52,.37),secondary:mat(0x882441,.46,.38),trim:mat(0xce494b,.42,.34),light:glow(0xff1646,2.34)},
 {primary:mat(0x468c9e,.52,.33),secondary:mat(0x142636,.54,.35),trim:mat(0xa9cdd4,.61,.31),light:glow(0x46e6ff,1.95)},
 {primary:mat(0xb57d2d,.46,.36),secondary:mat(0x352d29,.48,.41),trim:mat(0xe9bc6d,.43,.36),light:glow(0xff541f,2.08)},
 {primary:mat(0x7147a2,.47,.35),secondary:mat(0x211e3d,.54,.33),trim:mat(0x52c4ad,.48,.34),light:glow(0x6bffcf,1.72)}
];
// The grain follows the articulated part in object space. Fade the fine tooling
// below one screen pixel to avoid the crawling highlights of distant units.
const frameSkin=new T.MeshStandardMaterial({vertexColors:true});
frameSkin.userData.frameMetal=true;
frameSkin.onBeforeCompile=function(shader){
 shader.uniforms.armorLight=armorLight;
 shader.uniforms.armorCharge=this?.userData?.armorCharge||{value:1};
 const vary='varying vec3 vFabFinish; varying vec3 vToolPos;\n';
 shader.vertexShader='attribute vec3 fabFinish; '+vary+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vFabFinish=fabFinish; vToolPos=position;');
 shader.uniforms.armorReflection={value:this?.bayReflection||scene.userData.armorReflection||null};
 shader.fragmentShader='uniform float armorLight; uniform float armorCharge; uniform sampler2D armorReflection;\n'+vary+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    float grainAxis=dot(vToolPos,vec3(27.16,213.9,30.7));
    // Fine brushed steel resolves only on nearby armour. Keep the object
    // coordinates stable as pilots accelerate and rotate through a strike.
    float grain=sin(grainAxis)*max(0.,1.-fwidth(grainAxis)*.36);
    float stamp=fract(dot(floor(vToolPos*46.),vec3(.35375,.62917,.13771)))-.5;
    float footprint=length(fwidth(vToolPos));
    float brushed=grain*.066+stamp*.076*(1.-smoothstep(.007,.025,footprint));
    float tool=dot(vToolPos,vec3(4.3,27.1,1.57));
    brushed+=.023*sin(tool+sin(1.73*tool))*(1.-smoothstep(.021,.073,footprint));
    float enamel=1.-step(.01,vFabFinish.z);
    // A second, oblique machining pass breaks up the bright strip
    // reflected in the rolled metal. Attenuate beyond pixel resolution.
    float mill=dot(vToolPos,vec3(84.,-63.,17.));
    float swarf=sin(mill+1.3*sin(mill*.17))*enamel*(1.-smoothstep(.24,1.8,fwidth(mill)));
    brushed+=swarf*.047;
    metalnessFactor=vFabFinish.x;
    roughnessFactor=clamp(vFabFinish.y+brushed,.275,.64);
    diffuseColor.rgb*=1.+brushed*enamel;
    diffuseColor.rgb*=mix(.12+armorCharge*.88,1.,enamel);
    totalEmissiveRadiance+=diffuseColor.rgb*vFabFinish.z*armorCharge;
  `).replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    vec3 spec=reflectedLight.directSpecular;
    float peak=max(max(spec.r,spec.b),spec.g);
    reflectedLight.directSpecular=spec/(1.+.69*peak);
  `).replace('#include <opaque_fragment>',`
    // Muted blue sky reflection along die-cut edges. Keep the actual paint color.
    float facing=clamp(dot(normalize(vViewPosition),normal),0.,1.);
    float rim=1.-facing;
    // Reflect the local horizon on rough metal. Diffuse paint and luminous
    // panels stay readable as the camera travels across the sun.
    vec3 dir=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
    float azi=dot(dir.xz,dir.xz)>.000001?atan(dir.x,-dir.z):0.;
    vec2 probeUV=vec2(.5+azi*.159154943,.43460648+.377256*asin(clamp(dir.y,-1.,1.)));
    vec3 probe=textureLod(armorReflection,probeUV,clamp(roughnessFactor*8.-1.,0.,4.)).rgb;
    float fresnel=rim*rim*rim;
    vec3 reflectTint=mix(vec3(.08),sqrt(diffuseColor.rgb),metalnessFactor);
    vec3 coat=probe*probe*mix(reflectTint,vec3(.96),fresnel);
    // A broad sky band and a narrow horizon pick out opposing facets
    // without adding lights. Both are limited to unlit casing material.
    float line=abs(dir.y-.076);
    float glint=1.-smoothstep(.018,.073+roughnessFactor*.14+min(.18,fwidth(dir.y)),line);
    vec3 glintColor=mix(vec3(.31,.55,.87),vec3(.96,.64,.31),smoothstep(-.35,.83,dir.z));
    outgoingLight+=enamel*(coat*(.58-.42*roughnessFactor)+vec3(.045,.071,.105)*fresnel);
    outgoingLight+=enamel*vec3(.15,.24,.29)*fresnel*metalnessFactor*pow(1.-roughnessFactor,2.)*(.55+.45*swarf);
    outgoingLight+=enamel*glint*glintColor*metalnessFactor*(1.-roughnessFactor)*(.108+.19*fresnel);

    ${armorLightGLSL}
    #include <opaque_fragment>
  `);
};
const frameModels=[];
function assembleFrame(type,bossStyle){
 const {primary:P,secondary:S,trim:A,light:L}=bossStyle?bossLivery(bossStyle,mat,glow):palette[type],B=mat(0x10151d,.51,.43),D=mat(0x293443,.57,.39),M=mat(0x8597a8,.64,.31),W=type===0?mat(0xc28a4f,.53,.32):mat(0xb7ad99,.53,.36);
 const ace=type===6,specialist=type>=7,hostile=type===2||type===3||ace||specialist,titan=type===3,heavy=titan||type===1||type===8,root=new T.Group(),halfPi=Math.PI/2;
 const joint=(base,name,x=0,y=0,z=0)=>{const g=group(base,x,y,z);g.name=name;return g};
 const body=joint(root,'body'),torso=joint(body,'torso',0,2.85),neck=joint(torso,'neck',0,.68,.06);
 // Give the long weapons, barrel clusters and drone cradles their own
 // mechanical pivots. Their parent plates still carry them during docking.
 const hardpoints=new Map();
 function hardpoint(base,s,x,y,z){
   const pivot=joint(base,'hardware'+s,x,y,z);
   movingParts.push([base,pivot]);
   hardpoints.set(pivot,pivot.position);
   return pivot;
 }
 const movingParts=[],anklePivots=new Set();
 const buffers=new Map(),matrix=new T.Matrix4(),spin=new T.Quaternion(),vec=V();
 const high=!hostile||titan;
 function bake(parent,material,vertices,indices){
   // Cast the boot and greave in the same coordinate system so all chassis
   // shaping, normals and contact shading still use the intact leg.
   const foot=anklePivots.has(parent)?parent:null;
   if(foot)parent=foot.parent;
   if(!buffers.has(parent))buffers.set(parent,{pos:[],col:[],finish:[],idx:[]});
   const d=buffers.get(parent),base=d.pos.length/3,{r,g,b}=material.color;
   for(const v of vertices){d.pos.push(...v);d.col.push(r,g,b);d.finish.push(material.metalness,material.roughness,material.emissiveIntensity*(material.emissive.getHex()!==0));}
   if(foot&&!d.foot)d.foot={pivot:foot,idx:[]};
   const target=foot?d.foot.idx:d.idx;
   for(const k of indices)target.push(base+k);
 }
 function shell(parent,material,...levels){contour(bake,parent,material,levels,high)}
 function stamp(geo,g,m,x,y,z,w,h,d,rx=0,ry=0,rz=0){
   if(geo===boxGeo&&Math.min(w,h,d)>.064&&Math.max(w,h,d)>(high?.194:.345)){
     matrix.compose(V(x,y,z),spin.setFromEuler(new T.Euler(rx,ry,rz)),V(1,1,1));
     return chamfer(bake,g,m,matrix,w,h,d)
   }
   if(geo===slimCyl&&Math.max(w,d)>.21)geo=high?largeBearing:cylGeo;
   if(geo===cylGeo&&Math.max(w,d)>.26&&high)geo=largeBearing;
   matrix.compose(V(x,y,z),spin.setFromEuler(new T.Euler(rx,ry,rz)),V(w,h,d));
   const pos=geo.getAttribute('position'),verts=[];
   for(let i=0;i<pos.count;i++)verts.push(vec.fromBufferAttribute(pos,i).applyMatrix4(matrix).toArray());
   bake(g,m,verts,geo.index.array);
 }
 const rib=(...a)=>stamp(boxGeo,...a), hub=(...a)=>stamp(cylGeo,...a);
 const slimCyl=new T.CylinderGeometry(.5,.5,1,8),pin=(...a)=>stamp(slimCyl,...a);
 const metal=mat(0x596875,.64,.3),voidMetal=mat(0x090d12,.48,.49);
 const halo=(g,m,x,y,z,r,weight,rx=0,ry=0,start=0,sweep=2*Math.PI)=>{
   const ring=new T.TorusGeometry(r,weight,high?7:5,Math.ceil((high?32:20)*sweep/(2*Math.PI)),sweep);
   stamp(ring,g,m,x,y,z,1,1,1,rx,ry,start);ring.dispose();
 };
 // Offset diamond cross sections preserve a highlight along each folding vane.
 function fin(g,m,x,y,z,X,Y,Z,width,depth,k=.31,slant=0){
   const a=X-x,b=Y-y,c=Z-z,d=Math.hypot(a,b)||1,px=b/d,py=-a/d,vertices=[],indices=[];
   function row(t,w,h,u){
    const q=x+t*a+px*u,v=y+t*b+py*u,o=z+c*t,n=vertices.length;
    vertices.push([q+px*w,v+py*w,o],[q,v,o+h],[q-px*w,v-py*w,o],[q,v,o-h]);
    if(n)for(let j=0;j<4;j++){const i=n+j,l=n+(j+1)%4;indices.push(i-4,i,l,i-4,l,l-4)}
   }
   row(0,.18*width,.33*depth,0);row(k,.5*width,.5*depth,slant);row(1,.009,.014,0);
   indices.push(0,1,2,0,2,3,8,10,9,8,11,10);
   bake(g,m,vertices,indices);
 }
 const nickel=mat(0xadb5ba,.68,.28),brass=mat(0xaa7548,.61,.34),rubber=mat(0x101218,.21,.63);
 const graphite=mat(0x242933,.61,.35),steel=mat(0x424952,.57,.4);
 // Low-poly hardware. Blind fasteners only need their visible face and bevel.
 function bolt(g,x,y,z,r=.032,material=nickel,front=-1){
   const v=[[x,y,z+front*.004]],idx=[];
   for(let i=0;i<6;i++){
     const a=i*Math.PI/3,dx=Math.cos(a)*r,dy=Math.sin(a)*r;
     v.push([x+dx*.63,y+dy*.63,z+front*.012],[x+dx,y+dy,z-front*.003]);
     const n=1+2*i,m=1+2*((i+1)%6);
     if(front>0)idx.push(0,n,m,n,n+1,m,m,n+1,m+1);
     else idx.push(0,m,n,n,m,n+1,m,m+1,n+1);
   }
   bake(g,material,v,idx);
 }
 // Hydraulic strut with a polished ram, wider barrel, dust seal and retaining collar.
 function ram(g,x,y,z,X,Y,Z,r=.06){
   const axis=V(X-x,Y-y,Z-z),len=axis.length();
   const euler=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),axis.normalize()));
   for(const [color,t,di,h] of [[nickel,.337,.7,.67],[graphite,.762,1.37,.53],[brass,.531,1.59,.084],[metal,.914,1.57,.082]]){
     pin(g,color,x+(X-x)*t,y+(Y-y)*t,z+(Z-z)*t,r*di,h*len,r*di,euler.x,euler.y,euler.z);
   }
 }
 // Recessed outlet with a hollow throat, five beveled stages and a castellated lip.
 function duct(g,x,y,z,r,lip,interior){
   const rows=[[1,.63],[1,.19],[.91,.02],[.75,-.015],[.64,.128],[.60,.29]],n=14;
   for(let k=0;k<rows.length-1;k++){
     const vertices=[],indices=[];
     for(let j=0;j<n;j++){
       const a=j*2*Math.PI/n;
       for(let i=k;i<k+2;i++){
         const [q,d]=rows[i];vertices.push([x+r*q*Math.cos(a),y+r*q*Math.sin(a),z+r*d]);
       }
       const u=2*j,v=2*((j+1)%n);
       indices.push(u,u+1,v,v,u+1,v+1);
     }
     bake(g,[graphite,lip,nickel,steel,interior][k],vertices,indices);
   }
 }
 function coreBands(){
   // Structural yoke with a recessed pressure gauge and paired hydraulic linkages.
   shell(torso,graphite,[-.54,.25,.24,0,-.586],[-.115,.63,.265,0,-.735],[.371,.74,.33,0,-.662],[.644,.52,.314,0,-.455]);
   for(let i=0;i<3;i++){
     const y=-.422+.093*i;
     rib(torso,i===1?steel:metal,0,y,-.759-i*.044,.295+.066*i,.055,.131,-.354);
     rib(torso,voidMetal,0,y+.012,-.829-i*.044,.21+.017*i,.025,.031,-.354);
   }
   duct(torso,0,.14,-1.002,.304,steel,brass);
   pin(torso,rubber,0,.14,-.907,.388,.023,.388,halfPi);
   pin(torso,brass,0,.14,-.939,.316,.036,.316,halfPi);
   pin(torso,voidMetal,0,.14,-.959,.263,.027,.263,halfPi);
   pin(torso,L,0,.14,-.971,.169,.036,.169,halfPi);
   pin(torso,graphite,0,.14,-.992,.096,.03,.096,halfPi);
   for(let i=0;i<10;i++){
     const a=i*Math.PI/5;
     rib(torso,i===3||i===7?A:D,.28*Math.cos(a),.14+.28*Math.sin(a),-.991,.086,.054,.084,0,0,a);
     if(i%2===0)bolt(torso,.278*Math.cos(a),.14+.278*Math.sin(a),-1.034,.024);
   }
   for(const s of [-1,1]){
     ram(torso,s*.157,-.512,-.714,s*.341,-.04,-.851,.084);
     ram(torso,s*.129,.42,-.769,s*.315,.737,-.426,.069);
     fin(torso,steel,s*.068,.344,-.613,s*.802,.912,-.137,.282,.327,.57);
     fin(torso,P,s*.113,.397,-.624,s*.765,.885,-.196,.147,.28,.71);
     fin(torso,brass,s*.19,.51,-.681,s*.69,.828,-.363,.043,.147,.48);
     shell(torso,rubber,[-.407,.243,.402,s*.319,-.021],[.078,.47,.746,s*.651,-.041]);
     for(let j=0;j<3;j++){
       const y=-.39+j*.122;
       fin(torso,j===2?P:steel,s*.275,y,-.248,s*(.703+j*.067),y+.146,-.287,.173,.342,.68);
     }
   }
 }
 neck.scale.set(.925,.956,.93);
 if(hostile){
 // Pelvis, segmented abdomen, raised breastplate and rear reactor stack.
 shell(body,B,[1.90,.67,.58],[2.17,1.18,.77],[2.34,.99,.64]);
 shell(body,S,[1.89,.32,.28,0,.31],[2.21,.58,.35,0,.37],[2.27,.45,.28,0,.35]);
 for(let k=0;k<3;k++)shell(body,k===1?M:D,[2.23+k*.106,.8,.62],[2.31+k*.106,.91,.71]);
 shell(torso,B,[-.42,.79,.67],[-.15,1.28,.91],[.32,1.65,1.01],[.54,1.32,.78]);
 shell(torso,P,[-.29,.18,.24,0,.52],[.28,.78,.48,0,.55],[.49,.67,.27,0,.49]);
 shell(torso,S,[-.38,.11,.12,0,.6],[.19,.47,.16,0,.77],[.36,.31,.1,0,.72]);
 shell(torso,steel,[-.21,.02,.05,0,.7],[.19,.27,.065,0,.858],[.25,.16,.03,0,.832]);
 shell(torso,L,[-.147,.011,.056,0,.738],[.158,.147,.047,0,.892],[.191,.09,.041,0,.887]);
 shell(torso,D,[-.44,.44,.38,0,-.47],[.45,.77,.47,0,-.51],[.67,.59,.36,0,-.47]);
 hub(torso,M,0,.14,-.77,.52,.15,.52,halfPi);hub(torso,B,0,.14,-.86,.432,.06,.432,halfPi);
 if(hostile&&!titan){
   hub(torso,L,0,.14,-.90,.33,.04,.33,halfPi);hub(torso,D,0,.14,-.928,.224,.05,.224,halfPi);hub(torso,L,0,.14,-.96,.12,.03,.12,halfPi);
 }
 for(let i=0;i<3;i++)rib(torso,M,0,-.19-i*.09,-.71,.3-i*.04,.032,.1);
 if(!hostile||titan)coreBands();
 // Sensor mask, lenses, razor crest and temple guards.
 hub(neck,B,0,.015,0,.36,.26,.36);
 shell(neck,S,[.03,.35,.33,0,.04],[.24,.63,.63],[.46,.53,.53],[.55,.29,.36,0,-.05]);
 shell(neck,B,[.09,.26,.21,0,.26],[.33,.64,.2,0,.26],[.39,.49,.17,0,.24]);
 shell(neck,type===5?W:P,[.32,.71,.56,0,.016],[.47,.56,.53,0,-.037],[.56,.28,.35,0,-.09]);
 shell(neck,P,[.01,.08,.09,0,.36],[.16,.24,.2,0,.346],[.24,.098,.11,0,.35]);
 shell(neck,A,[.31,.12,.48,0,.02],[.6,.105,.42,0,-.07],[.76,.025,.19,0,-.21]);
 rib(neck,graphite,0,.32,-.303,.297,.116,.064);rib(neck,L,0,.32,-.343,.189,.037,.023);
 }
 for(const s of [-1,1]){
   if(hostile){
   rib(neck,L,s*.153,.285,.37,.25,.063,.038,0,0,s*.19);
   shell(neck,P,[.035,.14,.38,s*.29,-.02],[.32,.22,.51,s*.31,.012],[.44,.13,.39,s*.32,-.047]);
   if(!specialist&&!bossStyle)shell(neck,hostile?A:P,[.28,.145,.21,s*.324,.085],[.48,.111,.22,s*.399,.019],[hostile?.74:.92,.014,.025,s*(hostile?.77:.575),-.22]);
   rib(neck,A,s*.24,.366,.33,.23,.036,.036,0,0,s*.22);
   if(type!==2){
     // Segmented helmet and cowl glint even on the over-the-shoulder camera.
     fin(neck,B,s*.224,.11,-.215,s*.163,.551,-.229,.154,.179);
     fin(neck,P,s*.201,.152,-.267,s*.202,.508,-.258,.102,.121);
     rib(neck,L,s*.224,.251,-.319,.033,.116,.027,0,0,-s*.21);
     rib(neck,metal,s*.047,.452,-.29,.048,.137,.043,-.34);
     fin(neck,ace?A:S,s*.299,.226,.101,s*.557,.432,-.534,.181,.11);
     if(!heavy)fin(neck,L,s*.317,.24,.218,s*.557,.41,-.466,.041,.055);
     for(let j=0;j<3;j++)rib(neck,B,s*.188,.22-.044*j,.367,.114,.022,.036,0,0,s*.24);
   }
   if(type===0){
     fin(neck,A,s*.036,.352,.34,s*.574,.614,.188,.114,.121,.571);
     fin(neck,P,s*.029,.406,.369,s*.637,.707,.079,.089,.124,.488);
     fin(neck,L,s*.037,.382,.378,s*.461,.557,.273,.033,.054,.577);
   }else if(type===1){
     rib(neck,S,s*.129,.302,.354,.291,.174,.105,0,0,s*.094);
     rib(neck,L,s*.155,.309,.414,.214,.047,.026,0,0,s*.084);
     rib(neck,M,s*.305,.311,.353,.048,.159,.11,0,0,s*.115);
   }else if(type===4){
     fin(neck,P,s*.319,.25,.324,s*.758,.68,-.362,.201,.233,.486);
     fin(neck,L,s*.339,.238,.387,s*.633,.492,.024,.093,.092,.432);
   }else if(type===5){
     fin(neck,W,s*.006,.206,.427,s*.369,.498,.242,.089,.157,.473);
     fin(neck,S,s*.071,.166,.368,s*.393,.338,.238,.135,.182,.45);
     fin(neck,L,s*.069,.171,.409,s*.396,.361,.255,.054,.101,.473);
   }
   // Sweeping chest shells, high collar, vents and plate skirts.
   shell(torso,type===5?W:P,[-.2,.205,.34,s*.46,.383],[.25,.69,.7,s*.535,.32],[.51,.568,.53,s*.536,.236],[.562,.388,.37,s*.47,.18]);
   rib(torso,S,s*.53,.245,.681,.424,.171,.074,0,0,s*.244);
   rib(torso,L,s*.527,.267,.723,.331,.046,.036,0,0,s*.244);
   rib(torso,A,s*.607,.418,.569,.39,.062,.115,-.13,0,s*.245);
   for(let k=0;k<3;k++)rib(torso,B,s*(.518-k*.016),.093-k*.075,.614-k*.033,.239-k*.024,.031,.054,.13,0,s*.235);
   shell(torso,S,[.28,.16,.48,s*.661,-.181],[.728,.133,.537,s*.538,-.12],[.856,.081,.321,s*.482,-.237]);
   shell(body,P,[1.74,.27,.38,s*.797,-.056],[1.815,.37,.61,s*.767,-.07],[2.186,.25,.654,s*.631,-.07],[2.274,.136,.537,s*.597,-.064]);
   shell(body,S,[1.705,.24,.19,s*.54,-.52],[2.19,.594,.207,s*.426,-.372]);
   rib(body,A,s*.49,1.977,-.529,.298,.082,.062,.286,0,s*.229);
   shell(body,P,[1.822,.24,.161,s*.395,.52],[2.164,.43,.13,s*.368,.392]);
   if(type!==2){
    const ink=type===0?A:L;
    // Front gorget, raised chevrons and layered waist guards
    fin(torso,S,s*.168,-.19,.71,s*.832,.477,.556,.201,.162,.63);
    fin(torso,M,s*.209,-.094,.761,s*.786,.442,.609,.067,.106,.66);
    fin(torso,ink,s*.192,-.03,.794,s*.684,.377,.667,.046,.076);
    fin(body,B,s*.162,2.166,-.495,s*.625,1.504,-.716,.423,.178,.48);
    fin(body,P,s*.205,2.134,-.565,s*.603,1.548,-.771,.355,.173,.49);
    fin(body,S,s*.233,2.067,-.656,s*.542,1.664,-.809,.155,.092,.41);
    fin(body,L,s*.242,2.032,-.701,s*.509,1.73,-.839,.049,.038,.51);
    for(let j=0;j<3;j++)rib(body,j===1?A:D,s*(.407+j*.072),2.198-j*.019,-.511,.053,.123,.111,0,0,s*.349);
    fin(body,S,s*.652,2.253,-.175,s*1.022,1.598,-.539,.361,.203,.59);
    fin(body,A,s*.671,2.212,-.263,s*.985,1.734,-.615,.097,.104,.63);
   }
   }
   // The hip, knee and ankle have independent, exposed mechanical structures.
   const h=joint(body,'hip'+s,s*.414,2.144,0),k=joint(h,'knee'+s,s*.054,-.914,.017);
   // Centre the hinge on the exposed axle. Its parent plate carries both
   // pieces through the launch sequence and is neutral during locomotion.
   const foot=hostile?joint(k,'ankle'+s,s*.074,-1.838,0):joint(k,'ankle'+s,s*.073,-1.785,-.029);
   anklePivots.add(foot);movingParts.push([k,foot]);
   const arm=joint(torso,'arm'+s,s*(heavy?1.07:1.006),.39,0),el=joint(arm,'elbow'+s,s*.177,-.752,.037);
   if(hostile){
   hub(h,D,0,-.076,0,.38,.39,.38,0,0,halfPi);
   shell(h,D,[-.851,.367,.42,s*.044,.019],[-.238,.45,.43]);
   shell(h,P,[-.701,.396,.479,s*.045,.061],[-.349,.551,.621,s*.042,.045],[-.191,.471,.527,s*.023,.017]);
   rib(h,S,s*.068,-.59,-.25,.334,.291,.101,-.156,0,s*.179);
   rib(h,M,0,-.501,-.31,.103,.198,.045,-.207,0,s*.178);
   hub(k,B,0,-.025,0,.415,.525,.415,0,0,halfPi);
   hub(k,M,s*.257,0,0,.281,.105,.281,0,0,halfPi);hub(k,A,s*.321,0,0,.147,.03,.147,0,0,halfPi);
   shell(k,D,[-1.025,.31,.319,s*.071,-.016],[-.349,.489,.546,s*.065,.001],[-.075,.426,.37]);
   shell(k,P,[-.893,.402,.411,s*.066,.018],[-.604,.545,.693,s*.089,-.03],[-.34,.601,.842,s*.066,-.059],[-.135,.401,.541,s*.043,.008]);
   shell(k,S,[-.907,.082,.13,s*.073,.321],[-.255,.271,.14,s*.051,.343],[.05,.349,.123,s*.037,.279]);
   shell(k,type===5?W:P,[-.394,.108,.167,s*.055,.395],[.003,.441,.364,s*.017,.281],[.199,.232,.206,s*.01,.246]);
   rib(k,A,s*.029,.01,.474,.21,.049,.042);
   shell(k,S,[-.733,.148,.158,s*.113,-.323],[-.443,.353,.213,s*.134,-.435],[-.271,.342,.21,s*.101,-.39]);
   for(let i=0;i<3;i++)rib(k,i===0?L:B,s*.115,-.371-i*.085,-.542+i*.025,.253-i*.038,.033,.043,-.24);
   shell(k,A,[-.623,.08,.145,s*.336,-.114],[-.376,.125,.272,s*.337,-.035],[-.187,.071,.087,s*.278,.032]);
   hub(k,B,s*.074,-.948,0,.263,.49,.263,0,0,halfPi);
   shell(foot,B,[-1.23,.547,.915,s*.08,.164],[-1.136,.59,1.04,s*.08,.168],[-1.079,.521,.96,s*.08,.166]);
   shell(foot,P,[-1.127,.581,.958,s*.08,.185],[-1.003,.498,.782,s*.08,.128],[-.919,.353,.413,s*.067,-.013]);
   rib(foot,A,s*.082,-1.1,.625,.36,.07,.088,.27);
   if(type!==2){
    // Exposed heel pistons, achilles shields, shin grooves and heat louvers.
    pin(k,M,s*.199,-.728,-.282,.073,.564,.073,-.21);
    pin(k,B,s*.199,-.841,-.263,.128,.282,.128,-.21);
    pin(foot,D,s*.154,-.99,-.336,.295,.136,.295,halfPi);
    pin(foot,B,s*.154,-.99,-.416,.228,.063,.228,halfPi);
    pin(foot,brass,s*.154,-.99,-.454,.136,.026,.136,halfPi);
    fin(k,S,s*.324,-.656,-.263,s*.259,-.034,-.316,.258,.156,.47);
    fin(k,P,s*.339,-.61,-.291,s*.286,.007,-.367,.157,.13,.45);
    fin(k,A,s*.328,-.421,-.381,s*.29,-.045,-.411,.067,.067,.61);
    fin(k,P,s*.042,-.065,-.265,s*.136,-.296,-.524,.316,.188,.79);
    rib(k,S,s*.058,-.729,.287,.157,.44,.068,-.064);
    for(let j=0;j<3;j++){
      rib(k,j===2?A:B,s*.082,-.201-j*.088,.469-j*.018,.226,.034,.071,.18,0,-s*.143);
      rib(foot,D,s*(.239-.013*j),-1.123,-.297+j*.041,.122,.04,.049,0,s*.21,.08);
    }
   }
   hub(arm,D,s*.05,-.088,0,.465,.616,.465,0,0,halfPi);
   shell(arm,S,[-.3,.43,.588,s*.263,-.017],[.099,.965,.946,s*.264,-.01],[.329,.543,.701,s*.188,-.047]);
   const ext=titan?1.101:heavy?.933:.795;
   shell(arm,type===5?W:P,[-.199,.229,.457,s*(ext-.095),-.069],[.025,.812,.918,s*(ext-.352),.008],[.232,.863,.821,s*.316,-.05],[.414,.342,.543,s*.134,-.077]);
   for(const f of [-1,1]){
     rib(arm,S,s*.414,.107,f*.451-.013,.451,.11,.08,0,0,-s*.285);
     rib(arm,L,s*.441,.115,f*.495-.012,.291,.041,.04,0,0,-s*.285);
     rib(arm,A,s*.608,.187,f*.394-.026,.186,.055,.08,0,0,s*.214);
   }
   shell(arm,D,[-.674,.298,.316,s*.173,0],[-.191,.382,.379,s*.141,0]);
   shell(arm,P,[-.589,.346,.399,s*.193,.01],[-.363,.427,.453,s*.174,.011],[-.264,.361,.341,s*.164,.011]);
   hub(el,B,0,0,0,.329,.417,.329,0,0,halfPi);hub(el,M,s*.216,0,0,.18,.053,.18,0,0,halfPi);
   shell(el,D,[-.625,.302,.312],[-.144,.377,.45]);
   shell(el,P,[-.512,.325,.394,s*.04,.04],[-.232,.479,.545,s*.066,.011],[-.098,.33,.445,s*.019,-.043]);
   shell(el,S,[-.48,.079,.103,s*.053,-.214],[-.172,.295,.177,s*.071,-.278],[.051,.097,.073,s*.056,-.357]);
   rib(el,L,s*.076,-.245,-.362,.131,.044,.04);
   hub(el,M,0,-.548,0,.341,.068,.341);
   rib(el,B,0,-.696,.017,.341,.215,.338);
   for(let j=0;j<3;j++)rib(el,D,(j-1)*.097,-.734,.151,.078,.13,.131);
   if(type!==2){
    for(const f of [-1,1]){
      fin(arm,S,s*.053,.366,f*.185,s*.765,-.061,f*.432,.227,.248,.63);
      fin(arm,P,s*.07,.402,f*.221,s*.756,.036,f*.463,.156,.193,.52);
      for(let j=0;j<3;j++)rib(arm,j===0?A:D,s*(.41+j*.067),.284-j*.011,f*.363-.039,.041,.113,.064,-f*.54,0,-s*.23);
    }
    fin(el,S,s*.196,-.497,-.201,s*.39,.133,-.557,.213,.185,.42);
    fin(el,A,s*.241,-.404,-.309,s*.382,.079,-.606,.089,.093,.44);
   }
   if(!hostile||titan){
     // Layered pectoral plates float over a narrow hexagonal waist. Leave the
     // black subframe in view along the border of every independently sprung cap.
     fin(torso,graphite,s*.071,.278,.772,s*.815,.543,.376,.311,.318,.53);
     fin(torso,type===5?W:P,s*.108,.331,.8,s*.804,.552,.423,.248,.285,.61);
     fin(torso,nickel,s*.159,.383,.838,s*.759,.546,.527,.049,.131,.528);
     bolt(torso,s*.33,.401,.839,.027,nickel,1);
     for(let j=0;j<3;j++){
       const y=-.292-j*.098;
       fin(torso,steel,s*.014,y,.492,s*(.466-j*.026),y+.087,.284,.149,.221,.52);
       fin(torso,j===1?A:M,s*.047,y-.018,.541,s*(.449-j*.023),y+.046,.344,.037,.103,.385);
     }
     fin(body,S,s*.079,2.121,.427,s*.522,1.711,.593,.292,.194,.652);
     fin(body,P,s*.1,2.166,.456,s*.535,1.783,.641,.238,.167,.69);
     rib(body,M,s*.318,1.96,.579,.167,.041,.072,.031,0,-s*.476);
     // Shoulder hinge, upper arm ram and overlapping forearm shells.
     shell(arm,graphite,[-.41,.117,.362,s*.681,-.026],[-.024,.372,.877,s*.752,-.049],[.187,.254,.612,s*.659,-.041]);
     fin(arm,P,s*.238,.27,.261,s*.978,-.287,.296,.283,.428,.626);
     fin(arm,M,s*.347,.277,.359,s*.924,-.196,.409,.077,.174,.652);
     for(let j=0;j<3;j++){
       rib(arm,j===0?D:metal,s*.742,-.018-.062*j,.37-.017*j,.192,.031,.088,.25,0,-s*.321);
     }
     ram(arm,s*.38,-.624,.098,s*.453,-.096,.186,.085);
     fin(arm,S,s*.03,-.624,.168,s*.278,-.242,.289,.237,.116,.612);
     fin(arm,M,s*.068,-.608,.186,s*.274,-.282,.295,.067,.102,.598);
     fin(el,graphite,s*.098,-.615,.078,s*.429,-.083,.098,.376,.391,.677);
     fin(el,P,s*.084,-.594,.153,s*.466,.068,.126,.24,.316,.562);
     fin(el,metal,s*.145,-.56,.253,s*.447,-.003,.188,.065,.163,.551);
     rib(el,graphite,s*.057,-.391,.256,.218,.068,.063,0,0,-s*.13);
     for(let j=0;j<3;j++)rib(el,j?metal:A,s*.061,-.438+.081*j,.292,.167,.022,.055,.08,0,-s*.13);
     bolt(el,s*.167,-.176,.277,.027,M,1);
     // Exposed hamstring cylinder, patella saddle, split greaves and heel guards.
     ram(h,s*.159,-.779,-.258,s*.206,-.208,-.315,.089);
     fin(h,S,s*.026,-.769,.196,s*.274,-.197,.226,.314,.253,.539);
     fin(h,P,s*.056,-.713,.228,s*.288,-.183,.261,.247,.245,.572);
     fin(h,metal,s*.123,-.589,.316,s*.331,-.26,.267,.076,.158,.578);
     rib(h,D,s*.09,-.52,.297,.168,.046,.086,0,0,-s*.249);
     shell(k,graphite,[-.229,.078,.106,s*.093,.424],[.048,.411,.173,s*.069,.426],[.231,.293,.127,s*.011,.362]);
     fin(k,P,s*.066,-.187,.431,s*.045,.231,.409,.363,.264,.594);
     fin(k,M,s*.08,-.127,.5,s*.104,.181,.487,.063,.112,.713);
     bolt(k,s*.18,.056,.511,.026,nickel,1);
     fin(k,graphite,s*.197,-.085,-.251,s*.334,-.936,-.211,.383,.41,.34);
     fin(k,P,s*.243,-.058,-.319,s*.345,-.858,-.248,.287,.298,.353);
     fin(k,steel,s*.254,-.119,-.431,s*.365,-.818,-.271,.103,.207,.401);
     fin(k,P,s*.308,-.213,.211,s*.264,-.914,.217,.265,.231,.278);
     for(let j=0;j<3;j++){
       rib(k,j===1?A:steel,s*.206,-.721+j*.068,.316,.148,.047,.071,-.054,0,s*.258);
       rib(foot,j===0?metal:graphite,s*.051,-.99-j*.052,.482+j*.068,.443,.049,.109,-.36);
     }
     rib(foot,rubber,s*.073,-1.098,.672,.056,.094,.064);
     bolt(foot,s*.242,-1.114,.696,.029,M,1);
   }
   }
   const wing=joint(torso,'wing'+s,s*.551,.056,-.741);
   shell(wing,D,[-.62,.322,.417,0,-.102],[-.366,.52,.648,s*.04,-.068],[.482,.64,.732,s*.019,-.038],[.686,.36,.473]);
   shell(wing,P,[-.45,.254,.261,s*.052,-.306],[.368,.566,.406,s*.051,-.279],[.727,.208,.367,s*.132,-.123]);
   shell(wing,S,[-.425,.094,.083,s*.063,-.488],[.357,.356,.118,s*.057,-.47],[.539,.166,.129,s*.09,-.399]);
   for(let i=0;i<4;i++)rib(wing,i===0?L:B,s*.065,.29-i*.113,-.535+i*.009,.239-i*.021,.067,.066);
   for(let i=0;i<3;i++)rib(wing,W,s*.26,.129-i*.066,-.45,.057,.028,.06,0,0,-s*.26);
   if(!hostile||titan){
     // The thrust collar rides under layered, independently fabricated heat shields.
     shell(wing,graphite,[-.57,.452,.573,s*.051,-.264],[-.382,.657,.847,s*.054,-.279],[.384,.674,.639,s*.074,-.177],[.72,.304,.42,s*.16,-.161]);
     shell(wing,metal,[-.492,.462,.232,s*.066,-.551],[.17,.575,.238,s*.062,-.461],[.59,.431,.193,s*.096,-.413]);
     shell(wing,voidMetal,[-.356,.312,.218,s*.074,-.643],[.121,.462,.199,s*.062,-.569],[.522,.313,.179,s*.096,-.464]);
     for(let i=0;i<7;i++){
       rib(wing,i===4?brass:steel,s*(.077-i*.003),.482-i*.088,-.561-i*.021,.261+.01*i,.045,.11,-.46,0,s*.077);
       rib(wing,i===5?A:metal,s*.079,.50-i*.088,-.607-i*.021,.261+.01*i,.014,.045,-.19,0,s*.077);
     }
     for(const q of [-1,1]){
       const d=s*q;
       const x=s*.063+d*.225;
       fin(wing,graphite,x,-.349,-.677,x+s*.104,.696,-.436,.231,.211,.712);
       fin(wing,q<0?S:P,x,-.344,-.741,x+s*.113,.738,-.459,.141,.166,.637);
       fin(wing,q<0?brass:M,x,-.279,-.795,x+s*.079,.628,-.522,.042,.117,.662);
       bolt(wing,x+s*.053,.215,-.693,.029);
       rib(wing,graphite,x,.441,-.551,.173,.079,.135,.22,0,s*.081);
       bolt(wing,x,.437,-.617,.034);
     }
     rib(wing,steel,s*.081,.526,-.533,.369,.105,.139,.382);
     rib(wing,voidMetal,s*.081,.549,-.618,.258,.101,.025,.382);
     rib(wing,L,s*.081,.546,-.631,.136,.032,.021,.382);
     // Deep vectoring outlet. A rotating intake impeller sits behind the lip.
     const nozzle=joint(wing,'compressor'+s,s*.06,-.37,-.771);
     movingParts.push([wing,nozzle]);nozzle.rotation.x=-.55;
     duct(nozzle,0,0,-.163,.345,metal,brass);
     pin(nozzle,rubber,0,0,-.071,.427,.046,.427,halfPi);
     for(let i=0;i<12;i++){
       const a=i*Math.PI/6,dx=Math.cos(a),dy=Math.sin(a);
       rib(nozzle,i%3?steel:brass,.34*dx,.34*dy,-.043,.036,.107,.276,0,0,a);
       rib(nozzle,i%3?metal:M,.166*dx,.166*dy,-.119,.106,.037,.061,0,0,a+s*.47);
     }
     pin(nozzle,voidMetal,0,0,-.126,.246,.112,.246,halfPi);
     pin(nozzle,L,0,0,-.171,.193,.036,.193,halfPi);
     pin(nozzle,B,0,0,-.19,.094,.042,.094,halfPi);
     fin(wing,graphite,s*.44,.311,-.19,s*.464,-.814,-.79,.351,.312,.61);
     fin(wing,S,s*.437,.182,-.328,s*.463,-.786,-.841,.264,.247,.67);
     fin(wing,P,s*.445,.043,-.413,s*.455,-.726,-.849,.198,.163,.57);
     rib(wing,brass,s*.411,-.287,-.694,.108,.055,.157,-.45);
   }
   if(type===0){
    regalia10({wing,s,joint,movingParts,buffers,bake,fin,rib,pin,bolt,mat,glow,P,A,B,S,L,M,nickel,graphite,metal});
   }else if(type===1){
    // Bastion: paired long-range railguns. Separated conductive rails and heat exchangers.
    const x=.468*s,y=s===1?.925:.804,far=s===1?3.357:2.848;
    fin(wing,S,s*.162,.072,.006,x,y,-.379,.655,.764,.742);
    const slide=hardpoint(wing,s,x,y,0);
    shell(slide,D,[y-.36,.495,1.795,x,-.133],[y-.189,.736,2.04,x,-.043],[y+.189,.736,2.04,x,-.043],[y+.323,.422,1.772,x,-.041]);
    rib(slide,metal,x,y+.319,-.086,.38,.056,1.339);
    for(const side of [-1,1]){
      const r=x+side*.179;
      rib(slide,B,r,y,far*.57,.236,.322,far*.85);
      rib(slide,P,r,y+.183,far*.57,.266,.104,far*.83);
      rib(slide,metal,r+side*.119,y,.537*far,.068,.164,far*.733);
      rib(slide,L,r+side*.156,y,.566*far,.023,.061,far*.679);
      rib(slide,A,r,y+.249,1.096,.199,.03,.347);
      for(let j=0;j<5;j++)rib(slide,S,r+side*.111,y,-.789+j*.267,.221,.566,.139,-.23);
    }
    rib(slide,M,x,y,far-.099,.674,.479,.433);
    rib(slide,B,x,y,far+.116,.602,.38,.118);
    rib(slide,L,x,y,far+.182,.144,.253,.023);
    joint(slide,s===1?'railR':'railL',0,0,far+.234);
    rib(slide,voidMetal,x,y,-1.094,.51,.472,.187);
    pin(slide,P,x,y,-1.216,.52,.186,.52,halfPi);pin(slide,B,x,y,-1.322,.43,.083,.43,halfPi);
    pin(slide,metal,x,y,-1.37,.337,.041,.337,halfPi);pin(slide,S,x,y,-1.406,.246,.049,.246,halfPi);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      rib(slide,i%2?D:M,x+.228*Math.cos(a),y+.228*Math.sin(a),-1.33,.143,.086,.19,0,0,a);
    }
    rib(slide,L,x,y,-1.438,.161,.046,.038);
    rib(slide,voidMetal,x,y+.269,-1.312,.441,.104,.245,-.16);
    for(let j=0;j<4;j++)rib(slide,metal,x-.14+j*.093,y+.286,-1.409,.048,.087,.069,-.16);
    for(let j=0;j<5;j++)rib(slide,j%2===0?M:P,x,y+.347,.436-j*.214,.33,.065,.068);
    fin(wing,S,s*.293,-.315,.048,s*1.151,-.52,-1.349,.566,.367,.628);
    fin(wing,P,s*.305,-.184,-.067,s*1.106,-.394,-1.298,.39,.323,.573);
    fin(wing,L,s*.419,-.247,-.345,s*1.05,-.462,-1.426,.081,.106,.42);
   }else if(type===4){
    // Vesper: split-delta stabilizers and two counter-rotating red thrust fans.
    const x=s*.513,y=.23;
    pin(wing,D,x,y,-.481,.805,.422,.805,halfPi);
    pin(wing,P,x,y,-.636,.869,.196,.869,halfPi);
    pin(wing,voidMetal,x,y,-.744,.724,.069,.724,halfPi);
    halo(wing,brass,x,y,-.796,.319,.022);
    for(let j=0;j<9;j++){
      const a=j*.69813;
      rib(wing,M,x+.21*Math.cos(a),y+.21*Math.sin(a),-.81,.136,.047,.062,0,0,a+s*.39);
    }
    pin(wing,S,x,y,-.815,.282,.147,.282,halfPi);
    pin(wing,steel,x,y,-.896,.164,.053,.164,halfPi);pin(wing,L,x,y,-.931,.073,.032,.073,halfPi);
    for(const [u,v,w] of [[1.55,1.429,.36],[2.131,.613,.371],[2.283,-.252,.31],[1.769,-1.089,.249]]){
      fin(wing,S,s*.493,.29,-.406,s*u,v,-1.029,w*1.416,.31,.454);
      fin(wing,P,s*.492,.329,-.455,s*u,v+.031,-1.081,w,.253,.49);
      fin(wing,graphite,s*.665,.271,-.6,s*u*.969,v*.953,-1.098,w*.487,.147,.537);
      fin(wing,A,s*.715,.271,-.674,s*u*.897,v*.881,-1.13,w*.177,.113,.513);
      fin(wing,P,s*.544,.254,-.274,s*u*.981,v*.97,-.931,w*.895,.218,.488);
    }
   }else if(type===5){
    // Atlas: octagonal launch cradles with an illuminated floating seeker pod.
    const x=s*1.036,y=.556,z=-.658;
    fin(wing,S,s*.101,-.353,-.155,x,y,z,.614,.521,.49);
    fin(wing,A,s*.103,-.117,-.261,x,y,z-.233,.163,.173,.468);
    const pod=hardpoint(wing,s,x,y,z);
    halo(pod,S,x,y,z,.625,.119);halo(pod,A,x,y,z-.102,.602,.045);
    halo(pod,metal,x,y,z-.119,.514,.024);
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3,ax=Math.sin(a),ay=Math.cos(a);
      rib(pod,j%2===0?W:S,x+.662*ax,y+.662*ay,z-.043,.312,.205,.371,0,0,-a);
      rib(pod,A,x+.694*ax,y+.694*ay,z-.241,.166,.048,.044,0,0,-a);
      rib(pod,voidMetal,x+.62*ax,y+.62*ay,z-.241,.187,.073,.054,0,0,-a);
      rib(pod,j%2===0?L:nickel,x+.62*ax,y+.62*ay,z-.273,.125,.032,.029,0,0,-a);
      bolt(pod,x+.71*ax,y+.71*ay,z-.274,.033);
    }
    shell(pod,S,[y-.54,.149,.177,x,z],[y-.035,.586,.73,x,z],[y+.315,.442,.575,x,z],[y+.735,.042,.139,x,z+.017]);
    for(const f of [-1,1]){
      fin(pod,A,x,y-.419,z+f*.178,x,y+.626,z+f*.224,.435,.337,.526);
      fin(pod,L,x,y-.311,z+f*.26,x,y+.484,z+f*.28,.207,.216,.412);
    }
    fin(pod,S,x*.69,y+.435,z,x*1.377,y+1.295,z-.427,.257,.351,.482);
    fin(pod,A,x*.766,y+.466,z-.145,x*1.33,y+1.25,z-.481,.104,.244,.45);
    fin(pod,S,x*.65,y-.321,z,x*1.487,y-1.462,z-.416,.355,.345,.282);
    fin(pod,P,x*.689,y-.318,z-.116,x*1.46,y-1.438,z-.452,.207,.319,.339);
    fin(pod,L,x*.747,y-.432,z-.307,x*1.414,y-1.389,z-.517,.091,.136,.31);
    const sy=.706;
    for(let j=0;j<3;j++){
      const dx=(.037+(j-1)*.145)*s;
      pin(wing,B,dx,sy,.072,.142,.885,.142,-.272);
      pin(wing,A,dx,sy+.332,-.029,.164,.147,.164,-.272);
      pin(wing,L,dx,sy+.412,-.046,.104,.044,.104,-.272);
    }
    joint(pod,s>0?'podR':'podL',0,0,.431);
   }else if(ace){
    // Enemy interceptor: crossed scythes and forward-leaning spearhead.
    fin(neck,A,s*.156,.279,.321,s*.735,.908,-.711,.229,.223);
    fin(neck,L,s*.059,.293,.401,s*.549,.69,-.149,.054,.112);
    fin(arm,S,s*.049,.258,-.18,s*1.337,.787,-.693,.513,.555,.467);
    fin(arm,L,s*.141,.278,.053,s*1.21,.706,-.663,.109,.131,.419);
    fin(wing,A,s*.138,.046,-.026,s*1.137,1.913,-.922,.461,.58,.601);
    fin(wing,S,s*.515,.738,-.415,s*1.847,1.723,-1.304,.453,.359,.403);
    fin(wing,L,s*.251,.067,.058,s*1.054,1.862,-.673,.139,.183);
    fin(wing,S,s*.215,.099,-.012,s*1.518,-1.244,-.977,.388,.331,.41);
    fin(el,A,s*.172,-.193,-.092,s*.694,-1.214,1.159,.382,.357,.428);
    fin(el,L,s*.272,-.544,.317,s*.937,-1.561,1.937,.215,.249,.386);
    fin(el,L,s*.39,-.503,.141,s*1.42,-.622,1.244,.155,.21,.427);
   }else if(!specialist&&!bossStyle){
   // Long ascending airfoils and offset outboard fins. Rear silhouette differs by frame.
   const reach=titan?1.87:.995;
   const rise=titan?1.349:1.666;
   const fx=n=>s*reach*n,fy=n=>rise*n;
   shell(wing,S,[-.026,.36,.371,s*.244,-.047],[fy(.52),.54,.378,fx(.517),-.278],[fy(.978),.072,.117,fx(.99),-.664]);
   shell(wing,P,[fy(.191),.33,.433,fx(.207),-.17],[fy(.583),heavy?.68:.441,.401,fx(.553),-.375],[fy(.762),heavy?.46:.334,.306,fx(.734),-.498],[fy(1),.018,.054,fx(1),-.775]);
   shell(wing,A,[fy(.298),.042,.072,fx(.27),-.425],[fy(.568),.16,.063,fx(.52),-.593],[fy(.975),.014,.038,fx(.954),-.775]);
   shell(wing,L,[fy(.231),.019,.055,fx(.45),-.422],[fy(.459),.062,.061,fx(.639),-.494],[fy(.921),.01,.036,fx(.979),-.728]);
   if(heavy){
    const x=s*(titan?.717:.389),y=titan?.793:.969;
    rib(wing,S,x,y,-.117,.538,.548,1.351);rib(wing,P,x,y+.254,-.145,.648,.162,1.231);
    for(const i of [-1,1])for(const j of [-1,1]){
      hub(wing,B,x+i*.124,y+j*.115,.571,.219,.061,.219,halfPi);hub(wing,A,x+i*.124,y+j*.115,.605,.123,.037,.123,halfPi);
    }
    if(titan){
      hub(wing,D,x,y,.925,.707,1.298,.707,halfPi);hub(wing,A,x,y,1.471,.786,.205,.786,halfPi);
      hub(wing,B,x,y,1.598,.605,.08,.605,halfPi);hub(wing,L,x,y,1.651,.426,.053,.426,halfPi);
      shell(arm,A,[.143,.344,.535,s*.537,-.032],[.52,.338,.432,s*.773,-.061],[1.022,.015,.036,s*1.075,-.196]);
    }
   }
   }
   if(bossStyle){
     bossFrame({style:bossStyle,s,joint,arm,el,wing,neck,torso,rib,pin,fin,shell,bolt,bake,P,A,B,S,L,metal,nickel,voidMetal});
   }else if(titan){
     const x=s*.717,y=.793;
     halo(wing,voidMetal,x,y,1.667,.392,.077);
     halo(wing,A,x,y,1.721,.378,.035);
     halo(wing,L,x,y,1.602,.304,.024);
     pin(wing,B,x,y,1.685,.341,.069,.341,halfPi);
     pin(wing,L,x,y,1.738,.214,.044,.214,halfPi);
     for(let i=0;i<8;i++){
       const a=i*Math.PI/4;
       rib(wing,metal,x+Math.sin(a)*.421,y+Math.cos(a)*.421,1.417,.119,.127,.621,0,0,-a);
     }
     fin(neck,A,s*.086,.404,.218,s*.683,1.127,-.296,.177,.254,.446);
     fin(arm,B,s*.252,.025,.198,s*1.507,.184,.132,.677,.61,.631);
     fin(arm,P,s*.272,.015,.326,s*1.448,.188,.122,.457,.637,.614);
     fin(arm,L,s*.348,.082,.483,s*1.387,.198,.225,.092,.286,.436);
     shell(arm,S,[-.411,.357,.486,s*.89,.089],[-.055,.626,.924,s*.966,.091],[.187,.422,.752,s*.879,.069]);
     for(let k=0;k<4;k++)rib(arm,k===0?L:B,s*.94,.012-k*.088,.525-k*.055,.381,.044,.068,.159);
     fin(el,B,s*.081,-.871,.073,s*.419,.223,.136,.598,.688,.615);
     fin(el,P,s*.177,-.84,.171,s*.493,.219,.218,.432,.699,.604);
     for(let j=0;j<3;j++)rib(el,L,s*.342,-.437+j*.126,.523,.188,.046,.091,-.285);
   }
   // The plume is a translucent hot core. Avoid additive stacking in the chase camera.
   const upgraded=!hostile||titan;
   const jet=upgraded?joint(wing,'jet'+s,s*.06,-.448,-.91):joint(wing,'jet'+s,0,-.736,-.353);
   const phi=upgraded?halfPi-.55:.64;
   if(!upgraded)for(const [di,len,offset,m] of [[.474,.321,.206,M],[.431,.193,.09,B],[.357,.061,.011,L],[.223,.058,-.014,W]]){
     hub(wing,m,0,-.736+Math.cos(phi)*offset,-.353+Math.sin(phi)*offset,di,len,di,phi);
   }
   jet.rotation.x=phi;jet.visible=false;
   const plume=new T.ConeGeometry(.225,1.14,7,4,1,true),attr=plume.getAttribute('position'),rgba=[];
   for(let i=0;i<attr.count;i++){
     const u=attr.getY(i)/1.14+.5;
     const tint=L.color.clone().lerp(new T.Color(0xffffff),Math.max(0,.55-u*2.29));
     rgba.push(tint.r,tint.g,tint.b,(1-u)*.51);
   }
   plume.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
   shape(jet,plume,new T.MeshBasicMaterial({vertexColors:true,blending:T.NormalBlending,depthWrite:false,transparent:true,side:T.FrontSide,toneMapped:true}),0,-.564,0,1,1,1,Math.PI,0,0,false);
 }
 const weapon=joint(root.getObjectByName('elbow1'),'weapon',.071,-.69,.21);
 const el=root.getObjectByName('elbow-1');
 if(specialist){
   // The spine-mounted ordnance supplies the muzzle anchors. Keep both wrists free.
   rib(weapon,D,0,-.068,.075,.26,.247,.354);
   for(let i=-1;i<=1;i++)rib(weapon,steel,i*.095,-.071,.256,.073,.151,.093,-.089);
 }else if(type===0||type===4||ace){
   for(const s of [-1,1]){
     const hand=s===1?weapon:joint(el,'weaponL',-.071,-.69,.21);
     const outlet=s===1?'muzzle':'muzzleL';
     if(type===4){
       // Rotary cannon with five separately bored barrels, a fan and a floating heat shroud.
       const x=s*.19,y=-.063;
       pin(hand,B,x,y,.052,.63,1.29,.63,halfPi);
       pin(hand,P,x,y,-.164,.722,.854,.722,halfPi);
       pin(hand,voidMetal,x,y,-.592,.54,.152,.54,halfPi);
       pin(hand,metal,x,y,-.686,.434,.047,.434,halfPi);
       pin(hand,S,x,y,-.725,.297,.073,.297,halfPi);pin(hand,L,x,y,-.763,.139,.022,.139,halfPi);
       pin(hand,M,x,y,.381,.688,.12,.688,halfPi);
       pin(hand,L,x,y,.468,.59,.058,.59,halfPi);
       pin(hand,D,x,y,.608,.692,.212,.692,halfPi);
       const rotors=hardpoint(hand,s,x,y,0);
       for(let i=0;i<5;i++){
         const a=i*2*Math.PI/5,dx=x+Math.cos(a)*.201,dy=y+Math.sin(a)*.201;
         pin(rotors,metal,dx,dy,1.306,.179,1.277,.179,halfPi);
         pin(rotors,B,dx,dy,1.934,.142,.05,.142,halfPi);
         pin(rotors,L,dx,dy,1.963,.086,.021,.086,halfPi);
         rib(hand,B,x+Math.cos(a)*.342,y+Math.sin(a)*.342,-.202,.061,.126,.599,0,0,a);
         rib(hand,L,x+Math.cos(a)*.376,y+Math.sin(a)*.376,-.237,.027,.041,.438,0,0,a);
       }
       for(const z of [.884,1.646]){
         pin(rotors,S,x,y,z,.671,.236,.671,halfPi);
         pin(rotors,P,x,y,z-.044,.69,.101,.69,halfPi);
       }
       fin(hand,P,x+s*.331,y-.177,-.524,x+s*.291,y+.233,1.203,.361,.318,.562);
       fin(hand,A,x+s*.408,y-.127,-.467,x+s*.33,y+.204,1.096,.11,.192,.572);
       joint(rotors,outlet,0,0,1.998);
     }else if(type===0){
       hand.quaternion.setFromUnitVectors(V(0,0,-1),V(s*.679,-.383,-.665).normalize());
       joint(hand,outlet,0,-.023,.427);
     }else{
       // Back-swept, permanently lit energy edges leave the grip free to extend a strike.
       pin(hand,B,0,-.023,.01,.165,.708,.165,halfPi);
       pin(hand,A,0,-.023,.31,.232,.129,.232,halfPi);
       pin(hand,L,0,-.023,.389,.128,.039,.128,halfPi);
       pin(hand,P,0,-.023,-.276,.382,.319,.382,halfPi);
       pin(hand,S,0,-.023,-.437,.293,.055,.293,halfPi);
       pin(hand,L,0,-.023,-.492,.222,.063,.222,halfPi);
       for(const d of [-1,1]){
         fin(hand,P,0,-.05,-.21,s*d*.32,d*.384,-.47,.206,.27,.49);
         fin(hand,A,0,-.06,-.281,s*d*.281,d*.373,-.531,.106,.18,.49);
       }
       joint(hand,outlet,0,-.023,.427);
     }
   }
 }else if(!hostile){
   // These frames fire at the shoulder rails and the two drone pods.
   // The right gauntlet carries a field controller, with no false barrel.
   joint(weapon,'muzzle',0,-.016,type===5?.77:.612);
   joint(el,'muzzleL',-.071,-1.01,.21);
 }else{
   rib(weapon,D,0,-.04,.303,.344,.365,1.391);rib(weapon,P,0,.133,.271,.381,.097,.867);
   rib(weapon,S,0,-.237,.154,.248,.201,.411,-.151);
   rib(weapon,A,0,.167,.537,.221,.059,.325);
   for(const s of [-1,1]){
     rib(weapon,M,s*.101,.03,1.034,.113,.127,.917);
     rib(weapon,B,s*.203,-.025,.285,.089,.263,.831);
     rib(weapon,L,s*.249,-.011,.421,.04,.04,.524);
     for(let j=0;j<3;j++)rib(weapon,P,s*.247,-.023,.053-j*.093,.066,.191,.042,.276);
   }
   rib(weapon,S,0,-.03,1.343,.326,.299,.299);rib(weapon,B,0,-.031,1.499,.223,.192,.024);rib(weapon,L,0,-.025,1.516,.106,.109,.039);
   if(bossStyle)bossWeapon({style:bossStyle,weapon,pin,fin,rib,P,S,A,B,L,metal});
   joint(weapon,'muzzle',0,-.025,1.574);
   if(hostile){
     hub(el,B,0,-.741,.216,.108,.445,.108);rib(el,A,0,-.903,.216,.542,.095,.178)
   }
   joint(el,'muzzleL',0,-.743,.428);
 }
 function newBlade(parent,name){
   if(type===0){
     const grip=root.getObjectByName(name==='bladeR'?'weapon':'weaponL');
     const fx=joint(grip,name,0,-.023,-.48);fx.rotation.x=halfPi;fx.visible=false;
     shell(fx,L,[-3.97,.001,.001],[-2.82,.195,.1],[-.36,.424,.15],[0,.246,.155]);
     shell(fx,glow(0xfff7da,2.2),[-4.03,.001,.001],[-2.81,.085,.13],[-.28,.201,.196],[0,.12,.18]);
     return fx;
   }
   const fx=joint(parent,name,0,-.945,.216);fx.visible=false;
   shell(fx,L,[-2.22,.001,.004,.035,-.237],[-1.742,.091,.2,0,-.054],[-.093,.101,.32],[0,.07,.158]);
   shell(fx,glow(type===0?0xffebaa:0xd9fdff,2),[-2.199,.006,.013,.033,-.226],[-1.733,.099,.082,0,-.033],[-.042,.133,.17]);
   return fx;
 }
 const bladeFx=newBlade(el,'bladeFx');
 const bladeR=type===0?newBlade(root.getObjectByName('elbow1'),'bladeR'):null;
 if(hostile&&!titan)enemyFrames({type,root,rib,pin,fin,shell,bolt,joint,P,A,B,D,M,S,W,L,metal,nickel,steel,graphite,voidMetal,glow,mat});
 if(hostile){
   detailFrame({type,root,rib,pin,fin,shell,hub,P,A,B,D,M,S,W,metal,voidMetal,mat,bake});
   precision({type,bossStyle,root,bake,mat,glow,P,S,A,L,metal,nickel,graphite,voidMetal,brass});
   shapeChassis({type,root,buffers,shell,fin,rib,pin,bake,bolt,P,S,A,L,M,metal,steel,brass,graphite,voidMetal});
 }else{
   // The new harness is built at its actual joint locations. There are no
   // legacy humanoid meshes underneath, only the shared weapons and drive.
   torso.position.y=4.77;
   for(const sign of [-1,1]){
     root.getObjectByName('hip'+sign).position.y=3.814;
     root.getObjectByName('knee'+sign).position.y=-1.694;
   }
   const colors=livery(type,mat,glow);
   const f={type,root,neck,buffers,bake,mat,glow,shell,rib,fin,pin,bolt,halo,P,S,A,L,M,B,metal,nickel,graphite,voidMetal,joint,movingParts,colors};
   for(const sign of [-1,1]){
     const el=root.getObjectByName('elbow'+sign);
     el.position.y=-1.156;
     const hand=root.getObjectByName(sign===1?'weapon':'weaponL');
     if(!hand){
       root.getObjectByName('muzzleL').position.y=-1.053;
       continue
     }
     hand.position.set(.071*sign,-1.010,.21);
     if(type===4){
       // A longitudinal grip with two lateral stays fastens to the drum.
       hand.position.x+=sign*.498;
       hand.position.z+=.167;
       pin(hand,graphite,-sign*.498,-.012,-.167,.157,.705,.157,halfPi);
       for(const z of [-.468,.134]){
         pin(hand,brass,-sign*.498,-.012,z,.205,.096,.205,halfPi);
         rib(hand,metal,-.286*sign,-.012,z,.437,.129,.102);
         rib(hand,A,-.158*sign,-.012,z,.239,.202,.131);
       }
     }
   }
   drive(f);if(type===0)longsword(f);else customArms(f);
   cuirass10(f);salet10(f);greaves10(f);jointHardware(f);
 }
 for(const [parent,data] of buffers){
   const origin=hardpoints.get(parent);
   if(origin)for(let i=0;i<data.pos.length;i+=3){
     data.pos[i]-=origin.x;data.pos[i+1]-=origin.y;data.pos[i+2]-=origin.z;
   }
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(data.pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(data.col,3));geo.setAttribute('fabFinish',new T.Float32BufferAttribute(data.finish,3));geo.setIndex(data.foot?data.idx.concat(data.foot.idx):data.idx);
   const facets=finishPlates(T,geo);
   if(data.foot){
     // finishPlates expands the indexed triangles in order. Share the
     // underlying arrays, with one rigid draw for the entire shoe.
     const boot=new T.BufferGeometry(),ankle=data.foot.pivot;
     for(const [name,attr] of Object.entries(facets.attributes)){
       const split=data.idx.length*attr.itemSize;
       boot.setAttribute(name,new T.BufferAttribute(attr.array.subarray(split),attr.itemSize));
       facets.setAttribute(name,new T.BufferAttribute(attr.array.subarray(0,split),attr.itemSize));
     }
     boot.computeBoundingSphere();facets.computeBoundingSphere();
     const shoe=new T.Mesh(boot,frameSkin);
     shoe.name=ankle.name+'Plates';shoe.castShadow=shoe.receiveShadow=true;
     shoe.position.copy(ankle.position).negate();ankle.add(shoe);
   }
   const piece=new T.Mesh(facets,frameSkin);piece.castShadow=parent!==bladeFx&&parent!==bladeR;piece.receiveShadow=true;piece.name=parent.name+'Plates';parent.add(piece);
 }
 for(const [parent,part] of movingParts)parent.getObjectByName(parent.name+'Plates').add(part);
 return root;
}
function createMech(type=0,scale=1,bossStyle=0){
 if(type!==3||!Number.isInteger(bossStyle)||bossStyle<1||bossStyle>3)bossStyle=0;
 // Keep type 3's rig while caching one set of baked plates per silhouette.
 const key=bossStyle?palette.length+bossStyle-1:type;
 const root=(frameModels[key]??=assembleFrame(type,bossStyle)).clone(true);root.scale.setScalar(scale);
 const get=name=>root.getObjectByName(name),both=prefix=>[-1,1].map(s=>get(prefix+s));
 const body=get('body'),torso=get('torso'),neck=get('neck'),legs=both('hip'),arms=both('arm'),thrusters=both('jet'),wings=both('wing'),weapon=get('weapon'),bladeFx=get('bladeFx'),muzzle=get('muzzle');
 const ankles=both('ankle');
 [-1,1].forEach((s,i)=>{
   const knee=get('knee'+s);
   legs[i].userData.knee=knee;knee.userData.ankle=ankles[i];
   arms[i].userData.elbow=get('elbow'+s)
 });
 // Move shell meshes, leaving their pivot hierarchy intact for the lock-in sequence.
 const mounts=[];
 function mount(part,x,y,z,rz,delay){
   const node=get(part+'Plates');
   mounts.push({node,offset:V(x,y,z),rz,delay});
 }
 mount('body',0,-.24,-2.2,0,.08);mount('torso',0,.36,-3.2,.18,.205);
 mount('neck',0,1.45,.9,-.165,.49);mount('weapon',3.175,.462,1.536,.559,.404);
 if(get('weaponLPlates'))mount('weaponL',-3.175,.462,1.536,-.559,.404);
 for(const s of [-1,1]){
   mount('hip'+s,s*1.7,-.489,.56,s*.34,.036);mount('knee'+s,s*2.254,.531,.894,s*.296,0);
   mount('arm'+s,s*2.53,.789,.32,-s*.428,.284);mount('elbow'+s,s*3.01,.212,.916,s*.331,.35);
   mount('wing'+s,s*1.568,1.034,-1.71,-s*.454,.434);
 }
 function assemble(progress){
   for(const {node,offset,rz,delay} of mounts){
     const t=clamp((progress-delay)/.497,0,1);
     const f=t===1?0:(1-t)*(1-t)*(1+2*t)-.074*Math.sin(Math.PI*t)**2;
     node.position.copy(offset).multiplyScalar(f);node.rotation.z=rz*f;
   }
 }
 const wrists=both('wrist'),grips=[get('weaponL'),weapon],armorCaps=both('armCap'),identity=new T.Quaternion(),skirts=both('fauld'),banks=both('featherBank'),mantles=both('mantle'),turbines=both('compressor'),brakes=both('brake');
 let previous=-1,angle=0;
 function actuate(t,boost=0,fire=0,air=false){
   if(!turbines[0])return;
   const thrust=clamp(+boost,0,1),kick=clamp(+fire,0,1);
   const dt=previous<0?0:clamp(t-previous,0,.08);
   angle=(angle+dt*(1.34+thrust*12+(air?3.4:0)+kick*3))%(2*Math.PI);
   previous=t;
   const pitch=-.55+(air?-.155:0)+.19*thrust-.047*kick;
   for(let i=0;i<2;i++){
     const s=i===0?-1:1;
     if(wrists[i])wrists[i].quaternion.copy(grips[i].quaternion);
     // Floating pauldrons stay on the collar as the arm sweeps forward.
     if(armorCaps[i])armorCaps[i].quaternion.copy(identity).slerp(arms[i].quaternion,.56).invert();
     if(skirts[i]){
       const force=.3*thrust+.118*(air?1:0)+.038*Math.sin(3*t+i);
       skirts[i].rotation.set(force+.18*Math.max(0,legs[i].rotation.x),-s*force*.22,s*(force*.492+.106*kick))
     }
     if(mantles[i])drape10(wings[i],banks[i],mantles[i],s,t,thrust,kick,air);
     if(brakes[i]){
       const heat=thrust*.66+(air?.128:0)+.16*kick;
       brakes[i].rotation.set(-heat*(type===1?.269:.545),s*heat*.122,-s*heat*(type===4?.37:.144))
     }
     turbines[i].rotation.set(pitch,s*(.035+.06*thrust),s*angle);
     thrusters[i].rotation.x=Math.PI/2+pitch;
     thrusters[i].rotation.y=s*(.035+.06*thrust);
   }
 }
 root.userData={body,torso,legs,ankles,arms,neck,weapon,bladeFx,thrusters,wings,scale,type,bossStyle,assemble,actuate,hardware:both('hardware'),
    muzzle:get('railR')||muzzle,muzzleL:get('railL')||get('muzzleL'),bladeR:get('bladeR')||null,
    podR:get('podR')||null,podL:get('podL')||null,weaponL:get('weaponL')||null};
 if(bossStyle===1)root.userData.mortars=both('mortar');
 scene.add(root);return root;
}
