import {arenaLights} from './arena-light.js';
import {armorLightEnabled} from './armor-light.js';
// Perspective-correct portrait sampling for the software renderer. The
// three-dimensional facial shell writes the same depth as hair and armour.
const portraits=new WeakMap();
function dataFor(canvas){
 if(!portraits.has(canvas))portraits.set(canvas,canvas.getContext('2d').getImageData(0,0,800,655).data);
 return portraits.get(canvas)
}
// Keep the skin response independent of the brushed-metal shader.
// These are linear-space vertex terms for the close-up and rescue model.
const tissue=new Float32Array(18);
const skinCurve=new Uint8ClampedArray(4097);
for(let j=0;j<4097;j++){
 const t=j/4096;
 skinCurve[j]=255*(t<=.0031308?12.92*t:1.055*t**(1/2.4)-.055)
}
function skinLight(ix,n,at,nm,eye,colors,normals,ao){
 const x=normals[at],y=normals[at+1],z=normals[at+2];
 const tx=n[0]*x+n[3]*y+n[6]*z,ty=n[1]*x+n[4]*y+n[7]*z,tz=n[2]*x+n[5]*y+n[8]*z;
 const v=nm/(Math.sqrt(tx*tx+ty*ty+tz*tz)||1);
 const nx=(tx*eye[0]+ty*eye[1]+tz*eye[2])*v,ny=(tx*eye[4]+ty*eye[5]+tz*eye[6])*v,nz=(tx*eye[8]+ty*eye[9]+tz*eye[10])*v;
 const wrap=.5+.5*(-.567*nx+.499*ny+.655*nz);
 const soft=.52+.48*(.887*nx+.175*ny+.427*nz);
 const edge=Math.max(0,1-Math.max(0,nz)),sheen=edge*edge*edge*(.37+.63*soft);
 const h=Math.max(0,-.295*nx+.279*ny+.914*nz),h2=h*h,h4=h2*h2,h8=h4*h4,glint=h8*h8*h8*h2;
 const shape=.29+.674*wrap+.157*soft+.07*ny;
 for(let k=0;k<3;k++){
    const scatter=(k===0?.086:k===1?.018:.013)*(1-soft);
    const add=(k===0?.021:k===1?.013:.011)*glint+(k===0?.081:k===1?.043:.031)*sheen;
    const light=colors[at+k]*(shape+scatter)+add+(k===0?.006:k===1?.004:.007);
    const contact=ao*(k===0?1.37:k===1?1.78:1.52);
    tissue[ix+k]=skinCurve[Math.min(4096,light*Math.exp(-contact)*4096|0)];
    tissue[ix+k+3]=Math.sqrt(.69+.386*shape+scatter+add*2)*Math.exp(-contact*.154);
 }
}
function faceTriangle(s,data,uv,a,b,c,x0,y0,d0,x1,y1,d1,x2,y2,d2,area,base,skin=false){
 const X=Math.max(0,Math.ceil(Math.min(x0,x1,x2)-.5)),Y=Math.max(0,Math.ceil(Math.min(y0,y1,y2)-.5));
 const R=Math.min(s.width,Math.ceil(Math.max(x0,x1,x2)-.5)),B=Math.min(s.height,Math.ceil(Math.max(y0,y1,y2)-.5));
 const du=(y2-y0)/area,dv=(y0-y1)/area;
 for(let y=Y;y<B;y++){
   const q=y+.5-y0;
   let u=du*(X+.5-x0)-q*(x2-x0)/area,v=dv*(X+.5-x0)+q*(x1-x0)/area;
   s.lo[y]=Math.min(s.lo[y],X);s.hi[y]=Math.max(s.hi[y],R);
   for(let x=X;x<R;x++,u+=du,v+=dv){
     const w=1-u-v;
     if(u<-.00001||v<-.00001||w<-.00001)continue;
     const j=y*s.width+x,z=w*d0+u*d1+v*d2;
     if(z<s.depth[j])continue;
     const i0=w*d0/z,i1=u*d1/z,i2=v*d2/z;
     const k=data?Math.min(1,uv[a+2]*i0+uv[b+2]*i1+uv[c+2]*i2):0;
     if(skin&&k<.0001){
       let pix=0xff000000;
       for(let t=0;t<3;t++)pix|=(tissue[t]*i0+tissue[t+6]*i1+tissue[t+12]*i2+.5)<<8*t;
       s.pixels[j]=pix;s.depth[j]=z;continue
     }
     const U=Math.max(0,Math.min(798.99,(uv[a]*i0+uv[b]*i1+uv[c]*i2)*800-.5));
     const V=Math.max(0,Math.min(653.99,(uv[a+1]*i0+uv[b+1]*i1+uv[c+1]*i2)*655-.5));
     const p=((V|0)*800+(U|0))*4,fx=U-(U|0),fy=V-(V|0);
     let color=0xff000000;
     for(let t=0;t<3;t++){
       const l=p+t;const r0=data[l]+fx*(data[l+4]-data[l]),r1=data[l+3200]+fx*(data[l+3204]-data[l+3200]);
       const b0=skin?tissue[t]*i0+tissue[t+6]*i1+tissue[t+12]*i2:(base>>8*t)&255;
       const luma=skin?tissue[t+3]*i0+tissue[t+9]*i1+tissue[t+15]*i2:1;
       color|=Math.min(255,b0*(1-k)+(r0+fy*(r1-r0))*luma*k+.5)<<8*t
     }
     s.pixels[j]=color;s.depth[j]=z
   }
 }
}
// Software fallback for the articulated frames. Keep the cockpit and battlefield on
// the existing canvas; this layer owns only model color and depth.
const parts = new WeakMap();
const layers = new WeakMap();
// A soft toe keeps the deepest recesses dark. An extended shoulder retains
// differences in the brightest metals and LED cores, including charged shots.
const shadeTable = new Uint8ClampedArray(16385);
for(let i=0;i<shadeTable.length;i++){
  const v=i/2048,x=v*v/((v+.014)*(v+.66));
  shadeTable[i]=255*(x<.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055);
}
const channel=x=>shadeTable[Math.max(0,Math.min(16384,x*2048|0))];

// Linear intensities for grazing sunlight, soft sky and ground bounce.
// The edge tint and atmospheric haze are display-space colors.
const lights=[
  {key:[1.56,.69,.29],sky:[.36,.59,.98],ground:[.24,.16,.15],air:[133,125,153],
   rim:[39,25,12,10,19,33],skyPower:1,groundPower:.38,ambient:.135},
  {key:[.58,1.21,1.76],sky:[.25,.38,.81],ground:[.19,.34,.63],air:[88,133,173],
   rim:[18,34,42,11,23,35],skyPower:.78,groundPower:1.06,ambient:.098},
  {key:[1.87,.38,.12],sky:[.43,.36,.53],ground:[1.39,.19,.043],air:[158,76,62],
   rim:[43,14,8,34,12,6],skyPower:.74,groundPower:1.35,ambient:.106},
  // Hangar soft boxes. Neutral fill keeps the porcelain visibly separate
  // from the darker brushed metal at the ribs and the edges of the skirt.
  {key:[1.75,1.064,.55],sky:[.91,1.09,1.38],ground:[.48,.36,.28],air:[86,95,118],
   rim:[48,31,19,21,33,48],skyPower:.91,groundPower:.6,ambient:.166},
  {key:[1.91,1.04,.57],sky:[.41,.62,.98],ground:[.63,.27,.12],air:[187,126,91],
   rim:[45,27,16,18,22,28],skyPower:.89,groundPower:.62,ambient:.124},
  {key:[.5,1.21,1.59],sky:[.27,.51,.68],ground:[.16,.32,.43],air:[88,129,144],
   rim:[21,37,46,12,24,30],skyPower:.91,groundPower:.8,ambient:.125},
  {key:[1.4,1.62,1.96],sky:[.25,.37,.59],ground:[.39,.45,.57],air:[68,88,121],
   rim:[32,39,51,19,26,36],skyPower:.72,groundPower:1.04,ambient:.09},
  {key:[1.43,.66,1.7],sky:[.28,.31,.75],ground:[.42,.18,.64],air:[118,81,148],
   rim:[40,22,55,16,24,36],skyPower:1,groundPower:.72,ambient:.15}
];

// The hangar and the field range use independent light rigs. In particular
// palette 3 is the hangar, while arena index 3 means the night-time city.
const studio={sun:[-.341,.184,-.922],fill:[.675,.61,.415],rim:[-.85,.23,.46]};
const district={key:[1.03,1.15,1.38],sky:[.32,.54,.86],ground:[.23,.22,.33],air:[101,132,163],
 rim:[20,32,46,12,24,35],skyPower:.9,groundPower:.68,ambient:.147};

// Store local-space face data once, including the model's custom per-panel
// metalness, roughness and emissive channel. The armature shares this data.
function compile(geometry){
  const attr=geometry.attributes, pos=attr.position, color=attr.color, fab=attr.fabFinish;
  const count=(geometry.index?.count??pos.count)/3|0;
  const direct=pos.itemSize===3&&pos.array instanceof Float32Array&&!pos.isInterleavedBufferAttribute;
  const positions=direct?pos.array:new Float32Array(pos.count*3);
  if(!direct)for(let j=0;j<pos.count;j++){
    positions[j*3]=pos.getX(j);positions[j*3+1]=pos.getY(j);positions[j*3+2]=pos.getZ(j);
  }
  const faces=new Float32Array(count*13);
  // Project welded positions once, but keep each face's split corner normals.
  // Unpainted city and arena meshes stay on the original flat-shading path.
  const normals=fab&&attr.normal?.itemSize===3?attr.normal.array:null;
  const colors=normals&&color?.itemSize===3?color.array:null;
  const smooth=normals?new Uint8Array(count):null;
  for(let j=0;j<count;j++){
    const offset=j*13,iv=j*3, a=geometry.index?geometry.index.getX(iv):iv,
          b=geometry.index?geometry.index.getX(iv+1):iv+1,c=geometry.index?geometry.index.getX(iv+2):iv+2;
    faces[offset]=a*3;faces[offset+1]=b*3;faces[offset+2]=c*3;
    const u=a*3,v=b*3,w=c*3;
    const ax=positions[v]-positions[u],ay=positions[v+1]-positions[u+1],az=positions[v+2]-positions[u+2];
    const bx=positions[w]-positions[u],by=positions[w+1]-positions[u+1],bz=positions[w+2]-positions[u+2];
    const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx,l=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);
    faces[offset+3]=nx*l;faces[offset+4]=ny*l;faces[offset+5]=nz*l;
    if(normals){
      const du=normals[u]-normals[v],dv=normals[u+1]-normals[v+1],dw=normals[u+2]-normals[v+2];
      const eu=normals[u]-normals[w],ev=normals[u+1]-normals[w+1],ew=normals[u+2]-normals[w+2];
      // Independent flags for rounded normals and multi-colour glazing.
      smooth[j]=du*du+dv*dv+dw*dw+eu*eu+ev*ev+ew*ew>1e-6?1:0;
      if(colors&&(colors[u]!==colors[v]||colors[u+1]!==colors[v+1]||colors[u+2]!==colors[v+2]||
         colors[u]!==colors[w]||colors[u+1]!==colors[w+1]||colors[u+2]!==colors[w+2]))smooth[j]|=2;
    }
    faces[offset+6]=color?(color.getX(a)+color.getX(b)+color.getX(c))/3:1;
    faces[offset+7]=color?(color.getY(a)+color.getY(b)+color.getY(c))/3:1;
    faces[offset+8]=color?(color.getZ(a)+color.getZ(b)+color.getZ(c))/3:1;
    faces[offset+9]=color?.itemSize===4?(color.getW(a)+color.getW(b)+color.getW(c))/3:1;
    faces[offset+10]=fab?fab.getX(a):-1;
    faces[offset+11]=fab?fab.getY(a):-1;
    faces[offset+12]=fab?fab.getZ(a):0;
  }
  let packed=positions;
  if (!geometry.index && pos.count>60 && color?.itemSize!==4) {
    const map=new Map(), dst=new Float32Array(positions.length);
    let size=0;
    for(let i=0;i<faces.length;i+=13)for(let v=i;v<i+3;v++){
      const k=faces[v],x=positions[k],y=positions[k+1],z=positions[k+2];
      const hash=Math.imul((x*65536)|0,73856093)^Math.imul((y*65536)|0,19349663)^Math.imul((z*65536)|0,83492791);
      const idx=map.get(hash);
      if(idx!==undefined&&dst[idx]===x&&dst[idx+1]===y&&dst[idx+2]===z)faces[v]=idx;
      else{map.set(hash,size);faces[v]=size;dst[size++]=x;dst[size++]=y;dst[size++]=z}
    }
    packed=dst.slice(0,size);
  }
  const cache={positions:packed,faces,normals,colors,smooth,view:new Float32Array(packed.length),version:pos.version};
  parts.set(geometry,cache);return cache;
}
function surface(ctx,T){
  const width=ctx.canvas.width,height=ctx.canvas.height;
  let s=layers.get(ctx);
  if(s&&s.width===width&&s.height===height)return s;
  const canvas=typeof document!=='undefined'?document.createElement('canvas'):new OffscreenCanvas(width,height);
  canvas.width=width;canvas.height=height;
  const draw=canvas.getContext('2d',{alpha:true});
  const image=draw.createImageData(width,height);
  s={canvas,width,height,draw,image,depth:new Float32Array(width*height),pixels:new Uint32Array(image.data.buffer),
      projection:new T.Matrix4(),mvp:new T.Matrix4(),normal:new T.Matrix3(),frustum:new T.Frustum(),
      center:new T.Vector3(),lo:new Int32Array(height),hi:new Int32Array(height),late:[]};
  layers.set(ctx,s);
  return s;
}

// Smooth the nozzle's transparent heat falloff across its low-poly cone.
const plume=new Float64Array(12);
function plumeGradient(co,a,b,c,x0,y0,x1,y1,x2,y2,area){
  const values=co.array, dx1=x1-x0,dx2=x2-x0,dy1=y1-y0,dy2=y2-y0;
  for(let k=0;k<4;k++){
    const p=values[a*4+k],u=values[b*4+k]-p,v=values[c*4+k]-p;
    const dx=(u*dy2-v*dy1)/area,dy=(v*dx1-u*dx2)/area;
    plume[k*3]=dx;plume[k*3+1]=dy;plume[k*3+2]=p-x0*dx-y0*dy;
  }
  return plume;
}
// One small, repeatable coating map combines rolled steel grain, machining
// marks and worn chips. Coordinates follow each moving limb, never the screen.
const tooling=new Int8Array(256*256);
{
  let seed=1974;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let y=0;y<256;y++){
    const brushed=(rand()-.5)*6;
    for(let x=0;x<256;x++){
      const haze=Math.sin((x+2*y)*.0491)+Math.sin((3*x-y)*.02454)+Math.sin((x+y)*.14726);
      tooling[(y<<8)+x]=brushed+(rand()-.5)*7+haze*2.5;
    }
  }
  for(let mark=0;mark<630;mark++){
    const x=rand()*256,y=rand()*256,slope=(rand()-.5)*.41;
    const wear=(rand()-.47)*43,len=2+rand()**3*18;
    for(let j=0;j<len;j++){
      const i=((y+j*slope&255)<<8)|(x+j&255);
      tooling[i]+=wear*(1-j/len);
    }
  }
}
// Per-triangle scratch space: UV planes (0–5), reflected horizon (6–10),
// bounds for packed RGB modulation (11–12), and distance fade (13).
const coat=new Float64Array(14);
function materialUV(positions,a,b,c,plane,x0,y0,d0,x1,y1,d1,x2,y2,d2,area){
  const inverse=1/area;
  for(let j=0;j<2;j++){
    const k=j===plane?2:j;
    const base=positions[a+k]*d0,du=positions[b+k]*d1-base,dv=positions[c+k]*d2-base;
    const dx=(du*(y2-y0)-dv*(y1-y0))*inverse,dy=(dv*(x1-x0)-du*(x2-x0))*inverse;
    coat[j*3]=dx;coat[j*3+1]=dy;coat[j*3+2]=base-dx*x0-dy*y0;
  }
}
// Interpolate the display colour of the three lit corners on curved panels.
// The coefficients refer to the original split corners even after the triangle
// is sorted into scanline order. No temporary arrays are allocated per face.
const shades=new Float64Array(15),planes=new Float64Array(15);
function shadeGradient(x0,y0,d0,x1,y1,d1,x2,y2,d2,area,reflect){
  const inverse=1/area;
  for(let k=0;k<(reflect?5:3);k++){
    const base=shades[k]*d0,du=shades[k+5]*d1-base,dv=shades[k+10]*d2-base;
    const dx=(du*(y2-y0)-dv*(y1-y0))*inverse,dy=(dv*(x1-x0)-du*(x2-x0))*inverse;
    planes[k*3]=dx;planes[k*3+1]=dy;planes[k*3+2]=base-dx*x0-dy*y0;
  }
  return planes;
}
function raster(layer,x0,y0,z0,x1,y1,z1,x2,y2,z2,color,alpha,additive,gradient,finish,curve){
  // Walk the two chains of the projected triangle, sampling at pixel centres.
  // All edges run top to bottom so adjacent faces share a consistent edge rule.
  let t;
  if(y1<y0){t=x0;x0=x1;x1=t;t=y0;y0=y1;y1=t;t=z0;z0=z1;z1=t;}
  if(y2<y0){t=x0;x0=x2;x2=t;t=y0;y0=y2;y2=t;t=z0;z0=z2;z2=t;}
  if(y2<y1){t=x1;x1=x2;x2=t;t=y1;y1=y2;y2=t;t=z1;z1=z2;z2=t;}
  const width=layer.width,height=layer.height,depth=layer.depth,pixels=layer.pixels;
  const start=Math.max(0,Math.ceil(y0-.5)),end=Math.min(height,Math.ceil(y2-.5));
  if(end<=start)return;
  const edge=(x2-x0)/(y2-y0),delta=(z2-z0)/(y2-y0);
  const dzdx=(z1-z0-delta*(y1-y0))/(x1-x0-edge*(y1-y0));
  const solid=alpha>=.999&&!additive&&!gradient;
  const split=Math.max(start,Math.min(end,Math.ceil(y1-.5)));
  for(let part=0;part<2;part++){
    const a=part?split:start,b=part?end:split;
    if(a>=b)continue;
    const short=part?(x2-x1)/(y2-y1):(x1-x0)/(y1-y0);
    let lx=x0+edge*(a+.5-y0),lz=z0+delta*(a+.5-y0),sx=part?x1+short*(a+.5-y1):x0+short*(a+.5-y0);
    for(let y=a;y<b;y++,lx+=edge,lz+=delta,sx+=short){
      const xa=Math.ceil(lx-.5),xb=Math.ceil(sx-.5);
      const lo=Math.max(0,xa<xb?xa:xb),hi=Math.min(width,xb<xa?xa:xb);
      if(hi<=lo)continue;
      if(lo<layer.lo[y])layer.lo[y]=lo;
      if(hi>layer.hi[y])layer.hi[y]=hi;
      let d=lz+(lo+.5-lx)*dzdx;
      const right=y*width+hi;
      if(solid){
        if(curve){
          const dx=lo+.5,dy=y+.5;
          let r=curve[0]*dx+curve[1]*dy+curve[2],g=curve[3]*dx+curve[4]*dy+curve[5],b=curve[6]*dx+curve[7]*dy+curve[8];
          const mask=color&0xff000000;
          for(let i=y*width+lo;i<right;i++,d+=dzdx,r+=curve[0],g+=curve[3],b+=curve[6]){
            if(d<=depth[i])continue;
            const z=1/d;
            let wear=0;
            if(finish){
              const x=i-y*width+.5;
              const u=finish[0]*x+finish[1]*dy+finish[2],v=finish[3]*x+finish[4]*dy+finish[5];
              const uv=78*z;
              // Resolve the thin reflected skyline even when its brightest
              // part passes between the three corners of the triangle.
              const horizon=(curve[9]*x+curve[10]*dy+curve[11])*z;
              const light=(curve[12]*x+curve[13]*dy+curve[14])*z;
              wear=tooling[((v*uv&255)<<8)|(u*uv&255)]*finish[13]+light/(1+horizon*horizon);
            }
            const rr=Math.min(255,Math.max(0,r*z+wear+.5));
            const gg=Math.min(255,Math.max(0,g*z+wear+.5));
            const bb=Math.min(255,Math.max(0,b*z+wear+.5));
            pixels[i]=mask|(bb<<16)|(gg<<8)|rr;
            depth[i]=d;
          }
        }else if(finish){
          const dx=lo+.5,dy=y+.5;
          let u=finish[0]*dx+finish[1]*dy+finish[2],v=finish[3]*dx+finish[4]*dy+finish[5];
          let env=finish[6]*dx+finish[7]*dy+finish[8];
          for(let i=y*width+lo;i<right;i++,d+=dzdx,u+=finish[0],v+=finish[3],env+=finish[6]){
            if(d<=depth[i])continue;
            const uv=78/d,grain=tooling[((v*uv&255)<<8)|(u*uv&255)];
            // Screen derivatives of the reflected sky direction sweep a bright
            // horizon through large plates as the pilot and camera turn.
            const gloss=finish[9]/(1+env*env)-finish[10];
            const gray=(grain*finish[13]+gloss)|0;
            const wear=gray<finish[11]?finish[11]:gray>finish[12]?finish[12]:gray;
            pixels[i]=color+wear*0x010101;
            depth[i]=d;
          }
        }else for(let i=y*width+lo;i<right;i++,d+=dzdx){
          if(d>depth[i]){depth[i]=d;pixels[i]=color;}
        }
      }else{
        for(let i=y*width+lo;i<right;i++,d+=dzdx){
          if(d<=depth[i])continue;
          if(gradient){
            const px=i-y*width+.5,py=y+.5;
            if(additive){
              const r=channel(gradient[0]*px+gradient[1]*py+gradient[2]);
              const g=channel(gradient[3]*px+gradient[4]*py+gradient[5]);
              const b=channel(gradient[6]*px+gradient[7]*py+gradient[8]);
              color=(b<<16)|(g<<8)|r;
            }
            alpha=Math.max(0,gradient[9]*px+gradient[10]*py+gradient[11])*(additive?.8:1);
            if(alpha<=.001)continue;
          }
          // Screen blend in premultiplied alpha: front and back faces of
          // a hot jet cannot erase the underlying panel or the silhouette.
          const bg=pixels[i],bgA=(bg>>>24)/255,under=bgA*(1-alpha);
          const a=alpha+under,norm=1/(a||1),weight=additive?bgA:under;
          const r=(color&255)*alpha,g=(color>>8&255)*alpha,b=(color>>16&255)*alpha;
          const inv=additive?1/250:0;
          pixels[i]=(Math.round(a*255)<<24)|
            (((b+(bg>>16&255)*weight*(1-b*inv))*norm)<<16)|
            (((g+(bg>>8&255)*weight*(1-g*inv))*norm)<<8)|
            ((r+(bg&255)*weight*(1-r*inv))*norm|0);
        }
      }
    }
  }
}

function renderPart(s,camera,T,obj,material,first=0,last=Infinity){
  if(!material||material.visible===false||material.opacity<=.002)return;
  const geo=obj.geometry, cache=parts.get(geo);
  const {positions:p,view:q,faces:f,normals,colors,smooth}=cache?.version===geo.attributes.position.version?cache:compile(geo);
  const model=obj.matrixWorld,m=s.mvp.multiplyMatrices(s.projection,model).elements,
        n=s.normal.getNormalMatrix(model).elements, hw=s.width*.5,hh=s.height*.5;
  const perspective=camera.isPerspectiveCamera;
  const near=camera.near*.9999, far=camera.far;
  for(let i=0;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2];
    const w=m[3]*x+m[7]*y+m[11]*z+m[15];
    if(perspective&&(w<near||w>far)){q[i+2]=0;continue;}
    const r=1/w;
    q[i]=hw+hw*(m[0]*x+m[4]*y+m[8]*z+m[12])*r;
    q[i+1]=hh-hh*(m[1]*x+m[5]*y+m[9]*z+m[13])*r;
    q[i+2]=perspective?r:1-(m[2]*x+m[6]*y+m[10]*z+m[14])*r;
  }
  const origin=s.center.copy(geo.boundingSphere.center).applyMatrix4(model),eye=camera.matrixWorld.elements;
  let vx=eye[12]-origin.x,vy=eye[13]-origin.y,vz=eye[14]-origin.z;
  const dist=Math.sqrt(vx*vx+vy*vy+vz*vz)||.001;
  vx/=dist;vy/=dist;vz/=dist;
  const rig=s.rig;
  const {sun:[lx,ly,lz],fill:[fx,fy,fz],rim:[bx,by,bz]}=rig;
  const fog=rig.density?Math.min(.35,1-Math.exp(-dist*dist*rig.density*rig.density)):
    Math.max(0,Math.min(.21,(dist-12)*.0034)),clean=1-fog;
  const {key,sky,ground,air,skyPower,groundPower,ambient}=s.light;
  const charge=material.userData.armorCharge?.value??1;
  const base=obj.userData.caseTint||material.color,em=material.emissive,power=material.emissiveIntensity||0;
  const er=em?em.r*power:0,eg=em?em.g*power:0,eb=em?em.b*power:0;
  const paint=geo.attributes.paintUV?.array,source=paint&&material.fieldPortrait?dataFor(material.fieldPortrait):null;
  const hasVertex=!!material.vertexColors,plain=material.isMeshBasicMaterial;
  const additive=material.blending===T.AdditiveBlending,alpha=material.transparent?material.opacity:1;
  const mirrored=model.determinant()<0,side=material.side;
  // Same reflected skylight as the hardware frame material. Calculate
  // backlighting once per part; pilots, jets and scenery don't use it.
  const backLight=material.userData.frameMetal&&!material.transparent&&armorLightEnabled()?
    Math.min(1,Math.max(.18,.5-1.15*(lx*vx+ly*vy+lz*vz))):0;
  let hx=vx+lx,hy=vy+ly,hz=vz+lz;
  const invH=1/(Math.sqrt(hx*hx+hy*hy+hz*hz)||1);
  hx*=invH;hy*=invH;hz*=invH;
  // Cull only subpixel slivers as the unit recedes.
  const areaCut = dist < 12 ? .026 : dist < 18 ? .23 : .62;
  const scale=perspective?hh*camera.projectionMatrix.elements[5]:hh;
  const detail=Math.min(1,Math.max(0,(scale/dist-38)*.023));
  // Area here is twice the projected pixel count. Spend the extra samples
  // on faces spanning two pixels up close, seven at combat distances.
  const curveCut=14-11*detail;
  const end=Math.min(f.length,Math.floor(last/3)*13),start=Math.floor(first/3)*13;
  for(let i=start,face=start/13;i<end;i+=13,face++){
    const a=f[i],b=f[i+1],c=f[i+2],d0=q[a+2],d1=q[b+2],d2=q[c+2];
    if(d0<=0||d1<=0||d2<=0)continue;
    const x0=q[a],y0=q[a+1],x1=q[b],y1=q[b+1],x2=q[c],y2=q[c+1];
    const area=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);
    if(Math.abs(area)<areaCut)continue;
    const front=mirrored?area>0:area<0;
    if(front?side===T.BackSide:side===T.FrontSide)continue;
    if(Math.abs(area)<16&&(Math.ceil(Math.min(y0,y1,y2)-.5)>=Math.ceil(Math.max(y0,y1,y2)-.5)||
       Math.ceil(Math.min(x0,x1,x2)-.5)>=Math.ceil(Math.max(x0,x1,x2)-.5)))continue;
    if(Math.max(x0,x1,x2)<0||Math.min(x0,x1,x2)>=s.width||Math.max(y0,y1,y2)<0||Math.min(y0,y1,y2)>=s.height)continue;
    if(paint&&f[i+11]>.85&&colors&&normals){
      const ia=geo.index?a:face*9,ib=geo.index?b:ia+3,ic=geo.index?c:ia+6,sg=front?1:-1;
      const ao=geo.attributes.fabFinish.array;
      skinLight(0,n,ia,sg,eye,colors,normals,ao[ia]);
      skinLight(6,n,ib,sg,eye,colors,normals,ao[ib]);
      skinLight(12,n,ic,sg,eye,colors,normals,ao[ic]);
      faceTriangle(s,source,paint,ia,ib,ic,x0,y0,d0,x1,y1,d1,x2,y2,d2,area,0,true);
      continue
    }
    const optics=f[i+12]>.01?.12+charge*.88:1;
    let cr=base.r*(hasVertex?f[i+6]:1)*optics,cg=base.g*(hasVertex?f[i+7]:1)*optics,cb=base.b*(hasVertex?f[i+8]:1)*optics;
    let rr=cr,gg=cg,bb=cb,finish=null,curve=null;
    if(!plain){
      const metal=f[i+10]<0?material.metalness??.15:f[i+10],rough=f[i+11]<0?material.roughness??.6:f[i+11];
      const emit=f[i+12]*charge;
      const flags=smooth?smooth[face]:0;
      const rounded=(flags&1)&&!material.flatShading,glazed=(flags&2)&&hasVertex;
      // Very small triangles need just one sample of the smoothed normal.
      // Resolve all three corners as soon as the surface spans several pixels.
      const samples=(rounded||glazed)&&Math.abs(area)>curveCut&&alpha>=.999&&perspective&&!additive?3:1;
      const ka=geo.index?a:face*9,kb=geo.index?b:ka+3,kc=geo.index?c:ka+6;
      const fade=detail&&!emit&&!material.transparent&&Math.abs(area)>68?detail*Math.min(1,(Math.abs(area)-68)/130):0;
      for(let j=0;j<samples;j++){
        let x=f[i+3],y=f[i+4],z=f[i+5];
        if(samples>1){
          const at=j===0?ka:j===1?kb:kc;
          if(rounded){
            x=normals[at];y=normals[at+1];z=normals[at+2];
          }
          if(glazed){
            cr=base.r*colors[at]*optics;
            cg=base.g*colors[at+1]*optics;
            cb=base.b*colors[at+2]*optics;
          }
        }else if(rounded){
          x=normals[ka]+normals[kb]+normals[kc];
          y=normals[ka+1]+normals[kb+1]+normals[kc+1];
          z=normals[ka+2]+normals[kb+2]+normals[kc+2];
        }
        // Inverse transpose handles non-uniform scales on articulated armour.
        let nx=n[0]*x+n[3]*y+n[6]*z,ny=n[1]*x+n[4]*y+n[7]*z,nz=n[2]*x+n[5]*y+n[8]*z;
        const norm=(front?1:-1)/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);
        nx*=norm;ny*=norm;nz*=norm;
        // The cold sky reflects on the shoulders, the horizon cuts across
        // vertical steel, and hot rock or ice bounces into the undercarriage.
        const lamp=Math.max(0,lx*nx+ly*ny+lz*nz);
        const fill=Math.max(0,fx*nx+fy*ny+fz*nz);
        const back=Math.max(0,bx*nx+by*ny+bz*nz);
        const ndv=Math.min(1,Math.abs(nx*vx+ny*vy+nz*vz));
        const edge=1-ndv,rim=edge*edge*edge,polish=1-rough;
        const ry=2*ny*ndv-vy,rx=2*nx*ndv-vx,rz=2*nz*ndv-vz;
        const sun=Math.max(0,nx*hx+ny*hy+nz*hz);
        const lobe=sun*sun*sun*sun,high=lobe*lobe*lobe*lobe;
        const solar=high*high*(rough+polish*high*high)*(.82+metal*2.65)*lamp;
        const fresnel=(.035+.32*metal+rim*.72)*(.12+polish);
        const horizon=1.42*fresnel*(samples>1?1-fade:1)/(1+(ry-.104)*(ry-.104)*(62+650*polish));
        const peach=Math.max(0,.28-.58*rx-.55*rz);
        const canopy=Math.max(0,ry),floor=Math.max(0,-ry);
        const glint=Math.max(0,.8*rx+.36*ry+.48*rz);
        const flare=glint*glint*glint*glint;
        const hot=solar*.024+rim*lamp*.64+horizon*peach;
        const cold=(horizon*(1-peach*.73)+fresnel*(.01+canopy*canopy*canopy*.56+flare*flare*flare*1.13)+rim*fill*.72)*skyPower;
        const bounce=(horizon*.1+fresnel*floor*floor*.53+rim*Math.max(0,-ny)*.61)*groundPower;
        const sat=1-.37*metal;
        const sunlit=sat*lamp*.79+solar*metal*.46;
        const diffuse=sat*(fill*.86+back*.47+ambient*(1+.42*ny));
        const below=sat*Math.max(0,-ny*.73+.092);
        const neon=emit*2.48,core=emit*.008;
        const rk=cr*sunlit+hot,rs=cr*diffuse+cold,rg=cr*below+bounce;
        const gk=cg*sunlit+hot,gs=cg*diffuse+cold,ggd=cg*below+bounce;
        const bk=cb*sunlit+hot,bs=cb*diffuse+cold,bg=cb*below+bounce;
        rr=er+rk*key[0]+rs*sky[0]+rg*ground[0]+cr*neon+core+.002;
        gg=eg+gk*key[1]+gs*sky[1]+ggd*ground[1]+cg*neon+core+.004;
        bb=eb+bk*key[2]+bs*sky[2]+bg*ground[2]+cb*neon+core+.008;
        if(backLight&&metal>.21&&!f[i+12]){
          const alloy=Math.min(1,(metal-.21)*3.3);
          const elevated=ry-.21*rx-.33;
          const band=1/(1+elevated*elevated*(54+154*polish));
          const flank=Math.max(0,-.82*rx+.49*ry-.29*rz);
          const bank=1.24*flank*flank*flank*flank,window=.26+1.46*band;
          const gain=alloy*backLight*polish*(.45+1.9*edge*edge)/(1+2.4*Math.max(rr,gg,bb));
          const baseTint=.08*(1-metal);
          rr+=gain*(baseTint+metal*Math.sqrt(cr))*(.69*window+bank);
          gg+=gain*(baseTint+metal*Math.sqrt(cg))*(.88*window+.79*bank);
          bb+=gain*(baseTint+metal*Math.sqrt(cb))*(window+.55*bank)
        }
        if(samples>1){
          shades[5*j]=channel(rr)*clean+fog*air[0];
          shades[5*j+1]=channel(gg)*clean+fog*air[1];
          shades[5*j+2]=channel(bb)*clean+fog*air[2];
          if(fade){
            shades[5*j+3]=(ry-.104)*Math.sqrt(62+650*polish);
            shades[5*j+4]=Math.min(55,216*fresnel)*fade;
          }
        }
        if(!j&&fade){
          const plane=Math.abs(f[i+3])>.7?0:Math.abs(f[i+4])>.7?1:2;
          materialUV(p,a,b,c,plane,x0,y0,d0,x1,y1,d1,x2,y2,d2,area);
          if(samples===1){
            const adj=2*ny*nx,ady=2*ny*ny-1,adz=2*ny*nz;
            const slope=Math.sqrt(62+650*polish);
            coat[6]=-(adj*eye[0]+ady*eye[1]+adz*eye[2])*slope/scale;
            coat[7]=(adj*eye[4]+ady*eye[5]+adz*eye[6])*slope/scale;
            coat[8]=(adj*eye[8]+ady*eye[9]+adz*eye[10]-.104)*slope-hw*coat[6]-hh*coat[7];
            coat[9]=Math.min(60,245*fresnel)*fade;
            coat[10]=coat[9]/(1+(ry-.104)*(ry-.104)*slope*slope);
          }
          coat[13]=fade;
          finish=coat;
        }
      }
      if(samples>1)curve=shadeGradient(x0,y0,d0,x1,y1,d1,x2,y2,d2,area,fade);
    }
    const pixel=((f[i+12]>.5 ? 254 : 255)<<24)|((channel(bb)*clean+fog*air[2])<<16)|((channel(gg)*clean+fog*air[1])<<8)|((channel(rr)*clean+fog*air[0])|0);
    if(finish&&!curve){
      const r=pixel&255,g=pixel>>8&255,b=pixel>>16&255;
      coat[11]=-Math.min(r,g,b)*.52|0;
      coat[12]=(245-Math.max(r,g,b))*.72|0;
    }
    if(source){
      const i0=geo.index?a:face*9,i1=geo.index?b:i0+3,i2=geo.index?c:i0+6;
      if(paint[i0+2]+paint[i1+2]+paint[i2+2]>.001){
        faceTriangle(s,source,paint,i0,i1,i2,x0,y0,d0,x1,y1,d1,x2,y2,d2,area,pixel);
        continue
      }
    }
    const gradient=(additive||material.userData.shadowEdge)&&hasVertex&&geo.attributes.color?.itemSize===4?
      plumeGradient(geo.attributes.color,a/3,b/3,c/3,x0,y0,x1,y1,x2,y2,area):null;
    raster(s,x0,y0,d0,x1,y1,d1,x2,y2,d2,pixel,alpha*(hasVertex?f[i+9]:1),additive,gradient,finish,curve);
  }
}

// A tight bloom kernel only touches neighbouring solid pixels. Keep cores
// sharp and let their dominant hue bleed into the surrounding recesses.
function spill(p,k,r,g,b){
  const v=p[k];
  if((v>>>24)!==255)return;
  const vr=v&255,vg=v>>8&255,vb=v>>16&255;
  if(vr>217||vg>217||vb>217)return;
  p[k]=0xff000000|((vb+b)<<16)|((vg+g)<<8)|(vr+r);
}
// Efficient two-radius contact shading in projected depth. Work only inside
// covered scanlines. Neighbour samples are compared in inverse-depth space
// so occlusion thresholds follow the apparent size of the armour.
function resolve(s){
 const {lo,hi,width:w,height:h,depth:z,pixels:p}=s;
 const step=Math.max(3,Math.min(8,Math.round(h/114))),row=step*w;
 const far=step+1,tint=s.light.rim;
 for(let y=0;y<h;y++){
   const from=y*w+lo[y],to=y*w+hi[y];
   for(let k=from;k<to;k++){
     const d=z[k];if(!d)continue;
     const v=p[k];
     // Alpha 254 temporarily tags the opaque emissive core.
     if((v>>>24)===254){
       if(k>=2*w && k<p.length-2*w && k%w>1 && k%w<w-2){
         const vr=v&255,vg=v>>8&255,vb=v>>16&255;
         const r=(vr*vr*vr)>>>19,g=(vg*vg*vg)>>>19,b=(vb*vb*vb)>>>19;
         spill(p,k-1,r,g,b);spill(p,k+1,r,g,b);spill(p,k-w,r,g,b);spill(p,k+w,r,g,b);
         spill(p,k-2,r>>1,g>>1,b>>1);spill(p,k+2,r>>1,g>>1,b>>1);
         spill(p,k-w*2,r>>1,g>>1,b>>1);spill(p,k+w*2,r>>1,g>>1,b>>1);
       }
       p[k]=v|0xff000000;continue
     }
     const x=k-y*w;
     if(y<far||y>=h-far||x<far||x>=w-far)continue;
     const front=d*1.003,back=d*.996;
     const t=z[k-w],l=z[k-1],r=z[k+1],b=z[k+w];
     const a0=(t>front)+(l>front)+(r>front)+(b>front);
     const warm=(t<back)+(l<back),cool=(r<back)+(b<back);
     const range=d*1.011;
     const a=z[k-row],c=z[k-step],e=z[k+step],f=z[k+row];
     const cavity=(a>range)+(c>range)+(e>range)+(f>range);
     if(!(a0|cavity|warm|cool))continue;
     const o=1-.127*a0-.078*cavity-.039*((a>range)+(c>range));
     const vr=(v&255)*o,vg=(v>>8&255)*o,vb=(v>>16&255)*o;
     const red=vr+(warm*tint[0]+cool*tint[3])*(1-vr/246);
     const green=vg+(warm*tint[1]+cool*tint[4])*(1-vg/246);
     const blue=vb+(warm*tint[2]+cool*tint[5])*(1-vb/246);
     p[k]=0xff000000|(blue<<16)|(green<<8)|red;
   }
 }
}

export function paintModels(ctx,camera,T,roots,zone=0,area){
  if(!roots?.length||!ctx.canvas.width||!ctx.canvas.height)return;
  const s=surface(ctx,T);
  s.light=area===3?district:lights[zone]||lights[0];
  s.rig=arenaLights[area]||studio;
  s.lo.fill(s.width);s.hi.fill(0);s.depth.fill(0);s.pixels.fill(0);s.late.length=0;
  s.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  s.frustum.setFromProjectionMatrix(s.projection);
  const visit=obj=>{
    if(!obj.isMesh||!obj.geometry?.attributes?.position||!obj.layers.test(camera.layers))return;
    const g=obj.geometry;
    if(!g.boundingSphere)g.computeBoundingSphere();
    if(obj.frustumCulled&&!s.frustum.intersectsObject(obj))return;
    if(Array.isArray(obj.material)){
      for(const entry of g.groups)renderPart(s,camera,T,obj,obj.material[entry.materialIndex],entry.start,entry.start+entry.count);
    }else if(obj.material.transparent)s.late.push(obj);
    else renderPart(s,camera,T,obj,obj.material,g.drawRange.start,g.drawRange.start+g.drawRange.count);
  };
  for(const root of roots)if(root?.visible)root.traverseVisible(visit);
  resolve(s);
  for(const obj of s.late){
    const range=obj.geometry.drawRange;
    renderPart(s,camera,T,obj,obj.material,range.start,range.start+range.count)
  }
  s.draw.putImageData(s.image,0,0);
  ctx.save();ctx.globalCompositeOperation="source-over";ctx.globalAlpha=1;ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(s.canvas,0,0);ctx.restore();
}
