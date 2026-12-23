import * as T from './three.module.js';
// One baked panel batch per moving part. Coordinates are in metres; the
// armour profiles have cut corners and a separately lit rim on the front.
const iron=0x263345,oil=0x111b29,dark=0x090f1b,blue=0x46596e,
      silver=0x9dabb4,ivory=0xddd6c2,ochre=0xdb7c27,red=0x9d362b,
      hot=0xff4823,amber=0xffaa38,cold=0x99e6ff,white=0xfff5bc;
const V=(...a)=>new T.Vector3(...a),pi=Math.PI;
function batch(parent,material,build){
 const positions=[],colors=[];
 const paint=new T.Color();
 function tri(a,b,c,f){
   positions.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
   for(let i=0;i<3;i++)colors.push(paint.r*f,paint.g*f,paint.b*f)
 }
 function solid(x,y,z,w,h,d,col,cut=0,rx=0,ry=0,rz=0,taper=1,circle=0){
   paint.setHex(col);
   const rotation=new T.Euler(rx,ry,rz),center=V(x,y,z),f=[],r=[];
   const shape=circle?Array.from({length:circle},(_,i)=>[Math.cos(2*pi*i/circle),Math.sin(2*pi*i/circle)]):
     cut?[[1,1-cut],[1-cut,1],[cut-1,1],[-1,1-cut],[-1,cut-1],[cut-1,-1],[1-cut,-1],[1,cut-1]]:
     [[1,1],[-1,1],[-1,-1],[1,-1]];
   for(const [a,b] of shape){
     f.push(V(a*w*.5*taper,b*h*.5*taper,d*.5).applyEuler(rotation).add(center));
     r.push(V(a*w*.5,b*h*.5,-d*.5).applyEuler(rotation).add(center))
   }
   for(let i=0;i<f.length;i++){
     const j=(i+1)%f.length;
     tri(r[i],r[j],f[j],.78);tri(r[i],f[j],f[i],.78);
     if(i>0&&j){tri(f[0],f[i],f[j],1);tri(r[0],r[j],r[i],.7)}
   }
 }
 const drum=(x,y,z,w,d,col,rx=0,ry=0,n=10,taper=1)=>solid(x,y,z,w,w,d,col,0,rx,ry,0,taper,n);
 build(solid,drum);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.computeVertexNormals();geometry.computeBoundingSphere();
 const mesh=new T.Mesh(geometry,material);
 mesh.name=parent.name+' / '+(material.isMeshBasicMaterial?'lights':'panels');
 mesh.castShadow=false;mesh.receiveShadow=true;
 parent.add(mesh);return mesh
}
export function dress({root,hull,bridge,core,shutters,vents,legs,mounts,soft}){
 const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.36,roughness:.47});
 const lit=new T.MeshBasicMaterial({vertexColors:true});
 const eye=new T.MeshBasicMaterial({vertexColors:true});
 const active=mounts.map(()=>lit.clone());
 const plate=(p,fn)=>batch(p,metal,fn);
 const strip=(p,fn)=>batch(p,lit,fn);
 const both=fn=>{fn(-1);fn(1)};
 plate(hull,(b,r)=>{
   b(0,.5,-2,31,14,25,iron,.36,0,0,0,.92);
   b(0,2.8,6,26,10,11,blue,.42,0,0,0,.79);
   b(0,3.7,11,19,7,7,oil,.39,.08,0,0,.69);
   b(0,6,11.2,14,2.3,10,ivory,.36,-.095,0,0,.56);
   b(0,1,12,5.5,4.1,9.2,blue,.33,.19,0,0,.68);
   for(let j=0;j<5;j++)b(0,2.38-j*.56,16.54-j*.101,2.8-j*.23,.32,.84,oil,.2,.18);
   for(let j=0;j<3;j++)b(0,5.34+j*.51,16.13-j*.12,4.22-j*.45,.28,.61,iron,.2);
   both(s=>{
     // Ribbed prow and service ladders at the base of the hangar.
     b(10.23*s,-5.2,13.7,3.87,12.9,5.3,iron,.33,.18,-.19*s,-s*.22,.64);
     b(10.5*s,-5.2,15.3,2.84,12.3,3.44,red,.22,.18,-.19*s,-s*.22,.43);
     for(let j=0;j<5;j++)b((11.3-j*.25)*s,-1-j*1.21,16.94+j*.19,1.64,.38,.62,ivory,.16,.18,0,-.24*s);
     for(let j=0;j<4;j++)b((7+j*.69)*s,5.86,10.9,.5,3,3.2,iron,.32,.42,0,-.33*s);
     b(-s*24.5,4,-1,.36,10,1.7,oil,.2,-.25,0,.19*s);
     r(s*23.4,11,-3,.29,7,ivory,-pi/2)
   });
   b(0,-5.2,10,17,10.8,11,iron,.3,.04);
   b(0,9.2,-2,20,6.4,17,silver,.48,0,0,0,.74);
   b(0,11,-3,13,5,12,oil,.34);
   // Command island. Narrow observation slits read as rows of decks.
   for(let k=0;k<4;k++)b(0,7.6+k*1.27,5.5,13-k*.94,.72,4.4-k*.45,iron,.31);
   both(s=>{
     b(s*12.2,2.3,6.8,8.6,12,12,silver,.3,.16,-s*.13,-s*.31,.75);
     b(s*12.6,3.1,11,7.6,6.8,5,iron,.28,.23,-s*.24,-s*.31,.85);
     b(s*11.8,4.3,12.7,4.6,5.2,2.1,red,.32,.3,-s*.23,-s*.31);
     // A fore-and-aft armoured outrigger with a recessed heat exchanger.
     b(s*19.2,2.1,-2,10.3,9.5,27,iron,.25,.08,s*.12,s*.13,.76);
     b(s*19.5,5.35,-2.3,11.8,4,26,red,.24,.16,s*.12,s*.17,.65);
     b(s*19.6,6.4,1.8,11.8,1.8,20,ivory,.26,.18,s*.12,s*.18,.58);
     b(s*20,1.8,9.4,8.2,6.6,7,blue,.43,.01,s*.13,0,.9);
     b(s*20,1.8,12.81,6.6,4.4,1.4,dark,.27);
     for(let n=0;n<6;n++)b(s*(17.7+n*.92),1.76,13.64,.42,4,.72,silver,.15,0,0,-s*.21);
     // Heat vanes sweep into the silhouette behind the conning tower.
     for(let k=0;k<3;k++){
       const x=s*(10.2+k*5.1),h=18-k*3.4;
       b(x,7+h*.31,-9+k*.45,4.3,h,7.4,iron,.2,-.34,0,-s*.22,.72);
       b(x,7+h*.32,-7+k*.45,4.6,h*.93,4.8,k===0?red:blue,.23,-.34,0,-s*.22,.72);
       b(x+s*h*.09,7+h*.61,-8.7+k*.45,4.75,.91,5,ochre,.1,-.34,0,-s*.22)
     }
     // Pendulum-mounted cannon housing.
     b(s*19.8,-6.1,13.5,5.6,16,6.2,oil,.29,-.34,0,-s*.14);
     b(s*19.8,-7.6,14.9,4.9,13,6.2,silver,.34,-.34,0,s*.09,.77);
     b(s*19.85,-6.5,17,3.55,10,3.9,blue,.23,-.34,0,s*.09,.67);
     for(let k=0;k<3;k++)b(s*19.9,-3.5-k,18.97+k*.33,2.8,.39,.5,ochre,.1,-.24,0,s*.09);
     r(s*19.8,-13.5,16.8,6.1,3,oil);r(s*19.8,-13.5,18.31,5.15,.21,red);
     for(let n=0;n<3;n++){
       const z=-14-n*1.24;
       r(s*9.3,2,z,9.7-n*1.4,2.3,n===1?ochre:blue,0,0,12)
     }
     r(s*9.3,2,-17.7,5.2,.4,dark)
   });
   b(0,-13,14.7,12,6,6.3,oil,.4,-.38);
   r(0,-7,15,10,1.87,oil,0,0,16);
   r(0,-7,15.4,9.2,1.75,silver,0,0,16)
 });
 strip(hull,(b,r)=>{
   both(s=>{
     b(3.9*s,3.9,14.65,5.4,.51,.57,hot,0,.08,0,s*.16);
     b(2.2*s,3.61,14.91,1.72,.28,.46,white,0,.08,0,s*.16);
     b(s*20,1.94,13.55,5.75,3.56,.16,hot,.23);
     r(s*9.3,2,-18,4.1,.3,hot);
     for(let k=0;k<4;k++)b(s*(12.75+k*1.6),.4,12.2,.92,.32,.21,amber)
   });
   both(s=>{
     for(let k=0;k<7;k++){
       b(s*(16+k*1.08),7.67,k*.12+5,.68,.33,1.1,k%4?cold:hot);
       b(s*(17.5+k*.74),-1.23,13.5,.49,.29,.24,k%2?amber:white)
     }
     r(s*23.4,14.6,-3,.44,.51,hot,-pi/2);
     b(s*13.4,3.47,14.51,2.85,.54,.92,hot,0,.29,-.23*s,-.31*s)
   });
   for(let k=0;k<4;k++)for(let j=-5;j<=5;j++)b(j*(1-k*.08),8.22+k*1.27,7.64-k*.226,.7,.33,.54,k===2?cold:amber)
 });
 plate(bridge,(b,r)=>{
   b(0,1,0,12,6,8,blue,.32,-.19);
   b(0,1.2,4.3,10.4,4.6,1.3,oil,.29);
   for(let j=0;j<5;j++)b(0,j*.69,5.1,10.4,.21,.61,silver,.14);
   b(0,4.3,-.7,15.2,3.5,9,ivory,.32,-.08,0,0,.86);
   b(0,4,-.6,15.4,1.6,9.32,oil,.25,-.08,0,0,.83);
   b(0,6.4,-2,6.6,3,6,red,.29);
   b(0,9,-2,1.33,9,1.6,iron,.27);
   r(0,12,-2,.46,9,silver,-pi/2);
   b(0,10,-1.1,9.8,.5,1.6,blue,.21);
   both(s=>{
     b(s*4.5,9.2,-1,.4,5,.6,oil);
     b(s*5.4,6,-2,1.4,5.9,2.3,iron,.31,0,0,-s*.26)
   })
 });
 strip(bridge,(b,r)=>{
   for(let i=-6;i<=6;i++)b(.88*i,4.29,4.1,.74,.61,.35,cold);
   r(0,16.6,-2,.62,.61,hot,-pi/2)
 });
 for(const [i,g] of shutters.entries()){
   const s=i?1:-1;
   plate(g,(b,r)=>{
     b(0,0,0,7.72,10,2.9,blue,.25,0,s*.045,0,.97);
     b(s*.62,0,1.2,5.9,8.8,1.14,silver,.33,0,s*.05);
     b(s*.62,0,1.85,4.8,6.4,.56,iron,.28);
     r(s*.62,0,2.21,3.71,.4,oil);r(s*.62,0,2.52,2.7,.31,ochre);
     r(s*.62,0,2.76,2.15,.37,iron);
     for(let j=-1;j<2;j++)b(s*.62,j*.5,2.94,1.62,.19,.27,silver,.2);
     for(const h of [-1,1]){
       b(s*1.19,h*2.59,2.21,3.08,.74,.34,oil,.12);
       for(let k=0;k<4;k++)b(s*(.25+k*.63),h*2.59,2.41,.16,.64,.25,silver,0,0,0,.48*s)
     }
     b(-s*2.21,.02,1.94,.54,6.2,.58,oil,.18);
     for(let k=0;k<4;k++)r(-s*2.24,.86*k-1.27,2.26,.29,.28,ivory,0,0,6);
     for(let j=0;j<4;j++)b(s*(j-.97),-3.86,2.1,.53,.84,.1,j%2?oil:ochre,0,0,0,.46*s)
   });
   strip(g,b=>b(-s*3.56,.04,1.52,.22,6,.3,hot))
 }
 plate(core,(b,r)=>{
   r(0,0,0,8.58,.8,iron,0,0,16);
   for(let k=0;k<10;k++){
     const a=k*pi*.2;
     b(Math.sin(a)*3.1,Math.cos(a)*3.1,.61,1,1.94,.75,silver,.34,0,0,-a)
   }
   r(0,0,.64,4.84,.65,dark,0,0,16)
 });
 batch(core,eye,(b,r)=>r(0,0,1.02,3.89,.76,cold,0,0,14,.68));
 for(const {s,foot,joint,upper,lower,jack,rear} of legs){
   plate(foot,(b,r)=>{
     b(0,.56,.3,6.7,1.09,9,oil,.23);
     b(0,1.39,.61,6.5,1.72,8,blue,.38,0,0,0,.75);
     b(0,1.64,2.6,5.3,1.58,5,silver,.37,.33,0,0,.77);
     for(let i=-1;i<=1;i++){
       b(1.89*i,.983,4.7,1.72,1.4,2.55,iron,.28,.24);
       b(1.89*i,.786,5.95,1.54,.6,.35,ochre)
     }
     r(0,2,0,3.45,6.69,iron,0,pi*.5)
   });
   plate(upper,(b,r)=>{
     b(0,0,0,5.7,1,5.5,iron,.24);
     b(0,.071,1.68,5.92,.72,3.3,rear?blue:red,.22);
     b(0,.09,2.35,4.4,.62,2.65,silver,.18);
     b(0,.09,3.68,2.6,.28,.16,oil);
     for(let k=-1;k<=1;k++)b(0,.09+k*.08,3.81,1.97,.037,.21,ochre);
     for(const j of [-1,1])r(2.74*j,.05,0,1.8,.95,blue,pi*.5)
   });
   plate(jack,(b,r)=>{
     r(0,0,0,1.05,1,silver,pi*.5);
     r(0,.23,0,1.65,.49,oil,pi*.5);
     r(0,.04,0,1.78,.084,ochre,pi*.5)
   });
   plate(lower,(b,r)=>{
     b(0,0,0,3.9,1,3.72,iron,.22);
     b(0,0,1.54,4.28,.71,1.67,red,.32);
     b(0,-.3,1.94,4.44,.11,1.06,silver,.32)
   });
   plate(joint,(b,r)=>{
     r(0,0,0,5.65,6.16,blue,0,pi*.5);
     r(3.22*s,0,0,4.8,.59,oil,0,pi*.5);
     r(3.58*s,0,0,3.46,.53,ochre,0,pi*.5);
     r(3.81*s,0,0,2.43,.48,iron,0,pi*.5)
   })
 }
 for(const [i,m] of mounts.entries()){
   const gun=i<2,launcher=i===2;
   plate(m.armor,(b,r)=>{
     if(gun){
       r(0,0,0,5.08,4.22,blue);
       r(0,0,.1,5.74,.87,red);
       r(0,0,2.2,4.79,.67,ivory);
       r(0,0,2.64,4.05,.4,oil);
       r(0,0,2.87,3.08,.26,dark);
       for(let k=0;k<8;k++){
         const a=k*pi/4;
         b(Math.sin(a)*2.61,Math.cos(a)*2.61,.4,.76,.65,3.52,iron,.2,0,0,-a)
       }
     }else if(launcher){
       b(0,0,0,9.4,5.1,4.52,red,.22);
       b(0,0,1.39,8.79,4.6,2.14,blue,.23);
       for(let j=-2;j<=2;j++)for(const h of [-1,1])r(1.65*j,.89*h,2.48,1.34,.62,oil,0,0,8)
     }else{
       b(0,0,0,6.67,5.41,2.8,silver,.31);
       r(0,0,1.42,4.91,.64,oil);r(0,0,1.84,3.7,.53,red)
     }
   });
   batch(m.light,active[i],(b,r)=>{
     if(gun){
       for(let side of [-1,1])b(2.39*side,0,2.96,.19,1.81,.29,amber);
       r(0,0,3,2.58,.11,hot);
       r(0,0,3.1,1.48,.15,white)
     }else if(launcher){
       for(let j=-2;j<=2;j++)for(const h of [-1,1])r(1.65*j,.89*h,2.83,.79,.38,amber,0,0,8,.61)
     }else r(0,0,2.18,2.73,.5,cold)
   })
 }
 return {power(i,e,opening,fall){
   const m=active[i],k=e.tele?1-e.tele/e.wait:0;
   m.color.setRGB(1+k*2+e.hit*.5,1+k*.68+e.hit,1-k*.45);
   if(!i)eye.color.setScalar(.59+opening*1.35-easeAfter(fall)*1.92)
 },dispose(){
   root.traverse(node=>{if(node.isMesh)node.geometry.dispose()});
   for(const m of [metal,lit,eye,...active])m.dispose()
 }}
}
const easeAfter=t=>Math.max(0,Math.min(1,(t-3.26)/.32));

// The pilot frame retains the citadel's orange armour shoulders, four
// shoulder vanes, central iris and paired white flight lights after ejection.
let escapeArmor;
export function escapeFrame(mesh){
 if(!escapeArmor){
   escapeArmor=new T.Group();escapeArmor.name='Citadel mantle';
   batch(escapeArmor,new T.MeshStandardMaterial({metalness:.48,roughness:.4,vertexColors:true}),(b,r)=>{
     for(const s of [-1,1]){
       b(.8*s,.39,-.48,.87,.57,.93,iron,.24,-.22,0,.18*s);
       for(let j=0;j<2;j++){
         const x=s*(1.02+.47*j),y=1.18-j*.27;
         b(x,y,-.55,.36,1.91-.3*j,.5,red,.21,-.33,0,-.4*s);
         b(x+.12*s,y+.26,-.37,.29,1.27-.3*j,.11,ochre,.22,-.33,0,-.4*s);
         b(x+.32*s,y+.74-.15*j,-.68,.21,.28,.37,ivory,.13,-.33,0,-.4*s)
       }
     }
     r(0,.09,.68,.71,.28,iron,0,0,12);
     r(0,.09,.829,.58,.07,ochre,0,0,12);
     r(0,.09,.88,.47,.06,oil)
   });
   batch(escapeArmor,new T.MeshBasicMaterial({vertexColors:true}),(b,r)=>{
     r(0,.09,.94,.32,.08,hot);r(0,.09,.989,.205,.02,white);
     for(const s of [-1,1])for(let j=0;j<3;j++)b((.39+.11*j)*s,.08+.08*j,.766,.061,.19,.1,amber,.15,0,0,-.56*s)
   })
 }
 mesh.userData.torso.add(escapeArmor.clone(true))
}
