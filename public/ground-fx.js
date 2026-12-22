// Contact particles stay in the arena as the pilot moves away. The two
// renderers share trajectories, surface colours and the same alpha masks.
import {groundAt} from './cover.js';
const {abs,sin,cos,sqrt,exp,atan2,PI,min,max}=Math;
const sat=n=>max(0,min(1,n)),tau=PI*2;
const SMOKE=0,RING=1,PRINT=2,SKID=3,SPARK=4,CHIP=5,HOT=6,SPLASH=7;
const tile=64,columns=4;
// Airborne material, hard flecks, pressure rim, disturbed ground, gravity,
// volume of displaced material. Ice shaves, wet deck spray and lunar grit
// behave differently even with identical landing speeds.
const surface=[
 ['#b4ad9e','#ff984b','#ffe1a8','#181723',24,.72],
 ['#dbf5ff','#d4fbff','#c3f4ff','#315574',18,1.08],
 ['#ab7562','#ff7632','#ffb058','#1f1318',23,.91],
 ['#a09891','#ffa95c','#e1dace','#140f18',23,.95],
 ['#e79f69','#ffcf8a','#ffd49a','#663524',22,1.29],
 ['#89bbce','#c6f4ff','#bcecff','#447a94',27,.81],
 ['#aaaac1','#d5dded','#e4ddff','#29263b',7,1.11],
 ['#967bcc','#dca4ff','#c9aeff','#2d1957',14,.98]
];
function fillTile(data,k){
 const bell=x=>exp(-x*x);
 for(let j=0;j<tile;j++)for(let i=0;i<tile;i++){
   const u=(i+.5)/tile,v=(j+.5)/tile,x=u*2-1,y=v*2-1;
   const angle=(k===SMOKE||k===RING||k===CHIP||k===SPLASH)?atan2(y,x):0,r=sqrt(x*x+y*y);
   const grit=(Math.imul(5349*i+7919*j,7237927)>>>0)/4294967296;
   let a;
   if(k===SMOKE||k===SPLASH){
     const noise=sin(13*x+4*y)+.84*sin(16*y+3*cos(6*x))+.68*sin(27*x-19*y);
     const rim=r+.044*noise+.067*sin(angle*4)+.056*cos(7*angle+1.5);
     a=sat(1.32-1.67*rim)*(.77+.078*noise+.17*grit);
     if(k===SPLASH)a*=sat(.2+.94*grit+.35*sin(53*x+21*y));
   }else if(k===RING){
     const rim=r-.79-.013*sin(angle*8)-.007*sin(angle*15+2);
     const seams=sat(.59+.26*cos(13*angle)+.33*sin(5*angle-1.2)+.12*grit);
     a=(.91*bell(rim/.033)+.36*bell((rim+.067)/.082))*seams;
   }else if(k===PRINT){
     const sole=max(abs(x)+max(0,abs(y)-.47)*.38,abs(y));
     a=sat((.91-sole)*12)*(.68+.24*grit+.17*cos(y*27+abs(x)*2.2));
   }else if(k===SKID){
     const s=y+.029*sin(7*x);
     a=sat((1-x*x)*3)*(.73+.25*grit)*(.47*bell(s/.57)+.63*bell((abs(s)-.51)/.092)+.36*bell((s+.13)/.07));
   }else if(k===SPARK){
     a=sat(1-abs(y)/(.04+.68*u))*sat(1.95*u)*sat((1-u)*12);
   }else if(k===CHIP){
     a=sat((.62+.085*sin(3*angle)-.09*cos(4*angle+1.1)-r)*15)*(y<.1+x*.4?1:.63);
   }else a=.88*bell(r/.21)+.39*bell(r/.53);
   const index=(j+(k>>2)*tile)*columns*tile+i+(k%columns)*tile;
   data[index*4+3]=255*sat(a)*sat(14*(1-max(abs(x),abs(y))));
 }
}
const masks=new Uint8Array(tile*tile*8*4).fill(255);
let ready=0;
function prepare(limit=8){
 while(ready<limit)fillTile(masks,ready++);
 return masks
}
// Prepare one tile per idle slot while selecting a pilot. A quick launch or
// a browser without idle callbacks can finish the missing tiles on demand.
if(typeof window!=='undefined'){
 const idle=window.requestIdleCallback?.bind(window)??(fn=>setTimeout(fn,75));
 function warm(){
   if(ready<8)prepare(ready+1);
   if(ready<8)idle(warm)
 }
 idle(warm)
}

export function makeContacts(T,scene){
 const count=144;
 const pool=Array.from({length:count},()=>({life:0,age:0}));
 let next=0,alive=0,seed=73,mesh,pos,uv,color,quads=0;
 // A local generator keeps bursts independent of combat and critical rolls.
 function rand(low,high){
   seed=(Math.imul(1664525,seed)+1013904223)>>>0;
   return low+(high-low)*(seed/4294967296)
 }
 const tints=new Map(),sprites=new Map();
 function add(k,x,y,z,w,h,angle,tint,alpha,life,vx=0,vy=0,vz=0,gravity=0){
   const p=pool[next++%count];
   if(!p.life)alive++;
   if(!tints.has(tint))tints.set(tint,new T.Color(tint));
   p.x=x;p.y=y;p.z=z;p.w=w;p.h=h;p.angle=angle;
   p.vx=vx;p.vy=vy;p.vz=vz;p.gravity=gravity;
   p.k=k;p.tint=tint;p.rgb=tints.get(tint);p.alpha=alpha;
   p.life=life;p.age=0;
 }
 function clash(kind,x,y,z,dx,dz,power){
   const broken=kind==='break',scale=.58+.42*power;
   const hot=broken?'#ffb359':'#f5edbe',tint=broken?'#ed7338':'#75edff';
   const n=broken?13:23;
   const slope=rand(-.42,.42);
   add(HOT,x,y,z,1.76*scale,1.34*scale,slope,tint,.68,.134);
   add(HOT,x,y,z,1.95*scale,.32*scale,slope,hot,.93,.102);
   // Give the fan some separation from the blade on the held impact frame.
   for(let i=0;i<n;i++){
     const side=i%2?1:-1;
     const tangent=side*rand(.67,1.24),along=rand(-.55,.33);
     const lift=broken?rand(-.78,.34):tangent*slope+rand(-.49,.91);
     const speed=scale*(broken?rand(4,9):rand(7.4,14.6));
     const ax=dz*tangent+dx*along,az=-dx*tangent+dz*along;
     const start=rand(.32,broken?1.38:1.51)*scale;
     add(SPARK,x+ax*start,y+lift*start,z+az*start,rand(.48,.93)*scale,rand(.057,.108),0,
       i%3===1?tint:i%3===2?'#ff9954':hot,.97,rand(.161,.373),ax*speed,lift*speed,az*speed,21);
   }
 }
 function contact(kind,p,dir,power=1,zone=0){
   if(!p||!Number.isFinite(p.x+p.y+p.z+power)||power<=0)return;
   power=sat(power);
   const angle=atan2(dir?.z||0,dir?.x||0),dx=cos(angle),dz=sin(angle);
   const x=p.x,z=p.z;
   if(kind==='parry'||kind==='break'){clash(kind,x,p.y,z,dx,dz,power);return}
   const land=kind==='land',brake=kind==='brake';
   if(!land&&!brake&&kind!=='step')return;
   const [dust,spark,rim,mark,g,volume]=surface[zone]||surface[0];
   const wet=zone===5,hard=zone===0||zone===2||zone===3||zone===7;
   const size=.56+.44*power;
   const y=max(0,p.y)+.042;
   if(land){
     add(RING,x,y,z,4.83*size,4.83*size,angle+rand(0,PI),rim,wet?.62:.51,.34);
     if(wet)add(RING,x,y,z,2.87*size,2.87*size,angle+.6,rim,.35,.54);
   }
   if(brake||land){
     const length=(brake?1.85:.58)*size;
     for(const sign of [-1,1]){
       const across=sign*(brake?.69:.8);
       add(brake?SKID:PRINT,x-across*dz-.63*length*dx,y,z+across*dx-.63*length*dz,
         length,.36,angle,mark,brake?.48:.33,wet?1.1:3.24)
     }
   }else add(PRINT,x,y,z,.52,.31,angle,mark,.14+.16*power,wet?.7:1.63);
   // Abrasion trails the boot. Dust from a stomp rolls along the ground
   // faster than it rises. At low gravity the denser debris hangs longer.
   const n=land?11:brake?7:3;
   for(let i=0;i<n;i++){
     const theta=angle+(land?(i+rand(.06,.88))*tau/n:PI+rand(-1.18,1.18));
     const ax=cos(theta),az=sin(theta),offset=(brake?(i%2?.68:-.68):0);
     const r=land?rand(.56,1.32):rand(.36,.69);
     const radius=size*volume*rand(.77,1.17)*(land?1.08:brake?.94:.61);
     const speed=size*rand(.69,1.21)*(land?9:brake?6:3.3);
     add(wet?SPLASH:SMOKE,x+r*ax-offset*dz,y+.062,z+r*az+offset*dx,
       radius,radius*(wet?.78:.58),theta*.13,dust,
       (land?.4:brake?.42:.37)*size,(land?.75:brake?.58:.42)*rand(.75,1.15),
       ax*speed,rand(.34,.79)*(wet?1.55:1),az*speed);
   }
   const flecks=land?16:brake?12:3;
   for(let i=0;i<flecks;i++){
     const theta=angle+(land?(i+rand(0,1))*tau/flecks:PI+rand(-1.05,1.05));
     const ax=cos(theta),az=sin(theta),offset=brake?(i%2?.68:-.68):0;
     const r=land?rand(.39,.99):rand(.18,.39);
     const hot=hard&&(brake||land&&i%3===1);
     const speed=size*rand(.55,1.1)*(hot?11:land?7:brake?6:4);
     const vy=size*rand(1.5,4.2)*(land?1.06:brake?.96:.73);
     const w=hot?rand(.23,.62):rand(.062,.105);
     add(hot?SPARK:CHIP,x+r*ax-offset*dz,y+.052,z+r*az+offset*dx,
       w,hot?.076:w*.76,theta,i%3||hot?spark:mark,hot?.94:.81,
       min(.75,2.6*vy/g+.056),ax*speed,vy,az*speed,g);
   }
 }
 function update(dt){
   if(!alive||dt<=0)return;
   for(const p of pool)if(p.life&&(p.age+=dt)>=p.life){p.life=0;alive--}
   if(!alive&&mesh)mesh.visible=false
 }
 function init(){
   const atlas=prepare();
   const map=new T.DataTexture(atlas,columns*tile,2*tile);
   map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
   const geo=new T.BufferGeometry();
   function stream(name,stride){
     const a=new T.BufferAttribute(new Float32Array(count*4*stride),stride).setUsage(T.DynamicDrawUsage);
     geo.setAttribute(name,a);return a
   }
   pos=stream('position',3);uv=stream('uv',2);color=stream('color',4);
   const indices=[];
   for(let i=0;i<count*4;i+=4)indices.push(i,i+1,i+2,i,i+2,i+3);
   geo.setIndex(indices);
   mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map,vertexColors:true,
     transparent:true,depthWrite:false,depthTest:true,toneMapped:false,
     side:T.DoubleSide,forceSinglePass:true}));
   mesh.name='Surface contacts';mesh.frustumCulled=false;mesh.renderOrder=4;
   scene.add(mesh)
 }
 function vertex(i,x,y,z,u,v,rgb,a){
   pos.setXYZ(i,x,y,z);uv.setXY(i,u,v);
   color.setXYZW(i,rgb.r,rgb.g,rgb.b,a)
 }
 // Compatibility mode uses a small fixed set of tinted tiles. It never
 // needs to read the WebGL canvas or allocate a gradient per particle.
 function sprite(p){
   const key=p.k+p.tint;
   if(sprites.has(key))return sprites.get(key);
   const atlas=prepare();
   const canvas=document.createElement('canvas');canvas.width=canvas.height=tile;
   const c=canvas.getContext('2d'),image=c.createImageData(tile,tile);
   const hex=parseInt(p.tint.slice(1),16);
   for(let j=0;j<tile;j++)for(let i=0;i<tile;i++){
     const k=4*(tile*j+i);
     const a=((j+(p.k>>2)*tile)*columns*tile+i+(p.k%columns)*tile)*4;
     image.data[k]=hex>>16;image.data[k+1]=(hex>>8)&255;image.data[k+2]=hex&255;image.data[k+3]=atlas[a+3]
   }
   c.putImageData(image,0,0);sprites.set(key,canvas);
   return canvas
 }
 const axis=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(),front=new T.Vector3();
 const a=new T.Vector3(),b=new T.Vector3();
 function paint(camera,soft,ctx){
   if(!alive)return;
   if(!ctx&&!scene)return;
   if(!ctx&&!mesh)init();
   quads=0;
   const m=camera.matrixWorld.elements;
   right.fromArray(m);up.fromArray(m,4);front.fromArray(m,8);
   const focal=camera.projectionMatrix.elements[5]*.5;
   const gain=(soft?.53:1)/sqrt(max(1,alive/68));
   for(const p of pool){
     if(!p.life)continue;
     const age=p.age,t=age/p.life,k=p.k;
     const flat=k===PRINT||k===SKID||k===RING;
     const cloud=k===SMOKE||k===SPLASH;
     const travel=cloud?(1-exp(-4.4*age))/4.4:k===SPARK?(1-exp(-3*age))/3:age;
     const x=p.x+p.vx*travel,z=p.z+p.vz*travel;
     let y=p.y+p.vy*age-.5*p.gravity*age*age;
     if(y<.018){
       if(p.vy<0||!p.gravity)continue;
       // The first ricochet loses most of its vertical speed.
       const delay=age-(p.vy+sqrt(p.vy*p.vy+2*p.gravity*(p.y-.018)))/p.gravity;
       y=.018+delay*(.38*p.vy-.5*p.gravity*delay);
       if(y<.018)continue
     }
     const rx=x-m[12],ry=y-m[13],rz=z-m[14];
     const depth=-(rx*m[8]+ry*m[9]+rz*m[10]);
     if(depth<3.4||depth>74)continue;
     const sx=(rx*m[0]+ry*m[1]+rz*m[2])*focal/depth;
     const sy=(rx*m[4]+ry*m[5]+rz*m[6])*focal/depth;
     if(abs(sx)>.5*camera.aspect+.31||abs(sy)>.81)continue;
     let w=p.w,h=p.h,angle=p.angle,fade;
     if(k===RING){
       w=h=w*(.18+.82*(1-(1-t)**3));fade=(1-t)**1.36
     }else if(flat){
       fade=sat((1-t)*1.85)
     }else if(cloud){
       const swell=.42+1.32*(1-(1-t)**2);
       w*=swell;h*=swell;angle+=.39*t;
       fade=sin(PI*(t**.63))*.92
     }else if(k===SPARK){
       const drop=p.vy-p.gravity*age;
       axis.set(p.vx*exp(-3*age),drop,p.vz*exp(-3*age));
       angle=atan2(axis.dot(up),axis.dot(right));
       w*=1-.66*t;h*=1-.45*t;fade=1-t*t
     }else if(k===HOT){
       fade=(1-t)**2
     }else{
       fade=1-t*t;angle+=7*t
     }
     const alpha=gain*p.alpha*fade*sat((depth-3.4)/3.4)*sat((74-depth)/24);
     if(alpha<.01)continue;
     // Clip near-camera geometry on both paths. A spark can only cover
     // a small fraction of the viewport and all colours use source-over.
     const cap=(flat?.29:cloud?.088:k===HOT?.105:.078)*depth/focal;
     const scale=min(1,cap/max(w,h));w*=scale;h*=scale;
     const ca=cos(angle),sa=sin(angle);
     if(flat){
       a.set(w*ca,0,w*sa);b.set(-h*sa,0,h*ca);
       // A print or pressure decal cannot hang over the edge of a roof.
       if(y>.26){
         const sx=abs(a.x)+abs(b.x),sz=abs(a.z)+abs(b.z);
         if(groundAt(x-sx,z-sz,y)<y-.09||groundAt(x+sx,z+sz,y)<y-.09||
            groundAt(x+sx,z-sz,y)<y-.09||groundAt(x-sx,z+sz,y)<y-.09)continue
       }
     }else{
       a.copy(right).multiplyScalar(w*ca).addScaledVector(up,w*sa);
       b.copy(up).multiplyScalar(h*ca).addScaledVector(right,-h*sa)
     }
     if(ctx){
       const height=ctx.canvas.height,s=focal*height/depth;
       ctx.save();
       ctx.globalAlpha=alpha*(flat?.71:.91);
       ctx.transform(s*a.dot(right),-s*a.dot(up),s*b.dot(right),-s*b.dot(up),
         ctx.canvas.width*.5+height*sx,height*(.5-sy));
       ctx.drawImage(sprite(p),-1,-1,2,2);
       ctx.restore()
     }else{
       const u=(k%columns)/columns,v=(k>>2)*.5;
       const i=quads++*4;
       vertex(i,x-a.x-b.x,y-a.y-b.y,z-a.z-b.z,u,v,p.rgb,alpha);
       vertex(i+1,x+a.x-b.x,y+a.y-b.y,z+a.z-b.z,u+.25,v,p.rgb,alpha);
       vertex(i+2,x+a.x+b.x,y+a.y+b.y,z+a.z+b.z,u+.25,v+.5,p.rgb,alpha);
       vertex(i+3,x-a.x+b.x,y-a.y+b.y,z-a.z+b.z,u,v+.5,p.rgb,alpha)
     }
   }
   if(!ctx){
     mesh.visible=quads>0;
     mesh.geometry.setDrawRange(0,6*quads);
     if(quads)for(const attr of [pos,uv,color]){
       attr.clearUpdateRanges();attr.addUpdateRange(0,quads*4*attr.itemSize);attr.needsUpdate=true;
     }
   }
 }
 function clear(){
   for(const p of pool)p.life=0;
   next=alive=0;
   if(mesh){mesh.visible=false;mesh.geometry.setDrawRange(0,0)}
 }
 function dispose(){
   clear();sprites.clear();tints.clear();
   if(mesh){
     mesh.removeFromParent();mesh.geometry.dispose();
     mesh.material.map.dispose();mesh.material.dispose();
     mesh=pos=uv=color=null;
   }
 }
 return {contact,update,paint,clear,dispose};
}
