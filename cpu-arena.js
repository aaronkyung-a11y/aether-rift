import {FIELD_SPAN,DECK_RADIUS,METRO_RADIUS} from './field.js';
import {arenaLights,makeSunShadows} from './arena-light.js';
import {ground,formations,shelfColor} from './terrain.js';
import {panorama,gantries,W,H,Y,F,R,SHELF} from './arena.js';

const scale=(globalThis.navigator?.maxTouchPoints||0)>1?.5:1;
const L=2048*scale,SW=W*scale,SH=H*scale;
let sky,deck,image,rails,rocks,skySource,skyReverse,zone=-1,outer,city=false,sunShade;
// Fixed-point transmittance per metre. Blend packed RGB in two operations,
// once per floor texel or per distant face, never the whole finished frame.
const maxDepth=METRO_RADIUS*2+105;
let activeRadius;
const mist=new Uint8Array(maxDepth+1);
let air;
function atmosphere(zone){
 const {density,haze}=arenaLights[zone];
 air=((haze&255)<<16)|(haze&0xff00)|(haze>>16);
 for(let i=0;i<mist.length;i++)mist[i]=Math.round(256*(1-Math.exp(-(i*i*density*density))))
}
function fade(rgb,a){
 const b=256-a;
 return 0xff000000|((((rgb&0xff00ff)*b+(air&0xff00ff)*a)>>>8)&0xff00ff)|
   ((((rgb&0xff00)*b+(air&0xff00)*a)>>>8)&0xff00)
}
function pixels(canvas,target){
 const width=canvas.width,height=canvas.height,c=canvas.getContext('2d',{willReadFrequently:true});
 if(!target)return new Uint32Array(c.getImageData(0,0,width,height).data.buffer);
 // Keep the large texture buffers alive across arena switches. Read back
 // only a few rows at a time so the previous arena never needs another copy.
 for(let y=0;y<height;y+=128){
   const part=c.getImageData(0,y,width,Math.min(height-y,128));
   target.set(new Uint32Array(part.data.buffer),y*width);
 }
 return target;
}
function levels(){
 const c=ground(zone,L);deck=deck||[];
 deck[0]=pixels(c,deck[0]);
 const small=document.createElement('canvas');
 for(let i=1;i<=3;i++){
   const n=L>>i;
   small.width=small.height=n;
   const low=small.getContext('2d',{willReadFrequently:true});
   low.imageSmoothingQuality='medium';low.drawImage(c,0,0,n,n);
   deck[i]=pixels(small,deck[i]);
 }
 small.width=small.height=c.width=c.height=1;
}
function structures(){
 return gantries().map(([x,y,z,w,h,d,c,a,lit])=>{
   const U=Math.cos(a),V=Math.sin(a),corners=[];
   for(let j=0;j<8;j++){
     const u=(j&1?.5:-.5)*w,v=(j&2?.5:-.5)*d;
     corners.push([x+u*U+v*V,y+(j&4?.5:-.5)*h,z-u*V+v*U]);
   }
   const shade=k=>'rgb('+Math.round((c>>16)*k)+','+Math.round(((c>>8)&255)*k)+','+Math.round((c&255)*k)+')';
   return {x,y,z,h,U,V,lit,corners,front:shade(1),top:shade(1.34),side:shade(.71),dist:0};
 });
}
// Keep an opaque depth-tested silhouette on the tiny cliff ledges, array
// dishes and arch segments. Triangle-by-triangle canvas antialiasing leaves
// gaps on shared edges; drawing directly into the sky pixels avoids that
// and, unlike a painter's sort, handles intersecting structures.
let depthBuffer;
function meshFor(item){
 const vertices=[],indices=[],colors=[],id=new Map();
 for(const tri of item.faces){
   for(let j=0;j<3;j++){
     const point=tri[j];
     if(!id.has(point)){id.set(point,vertices.length/3);vertices.push(...point)}
     indices.push(id.get(point)*3)
   }
   const c=parseInt(tri[3].slice(1),16);
   colors.push((0xff000000|(c&255)<<16|(c&0xff00)|(c>>16))>>>0)
 }
 return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices),colors:new Uint32Array(colors),screen:new Float32Array(vertices.length)};
}
function drawLandmarks(data,w,h,m,fx,fy){
 if(!depthBuffer||depthBuffer.length!==w*h)depthBuffer=new Float32Array(w*h);
 else depthBuffer.fill(0);
 const px=m[12],py=m[13],pz=m[14],halfW=w*.5,halfH=h*.5;
 for(const item of rocks){
   const X=item.x-px,Y=-py,Z=item.z-pz,r=item.bound;
   const d=-X*m[8]-Y*m[9]-Z*m[10];
   if(d+r<5||Math.abs(X*m[0]+Y*m[1]+Z*m[2])>r+(d+r)*halfW/fx||
      Math.abs(X*m[4]+Y*m[5]+Z*m[6])>r+(d+r)*halfH/fy)continue;
   const {vertices:v,indices,colors,screen:p}=item.mesh??=meshFor(item);
   const haze=mist[Math.min(maxDepth,Math.max(0,d|0))];
   for(let j=0;j<v.length;j+=3){
     const x=v[j]-px,y=v[j+1]-py,z=v[j+2]-pz;
     const depth=-(x*m[8]+y*m[9]+z*m[10]);
     const inv=depth>5?1/depth:0;
     p[j]=halfW+fx*inv*(x*m[0]+y*m[1]+z*m[2]);
     p[j+1]=halfH-fy*inv*(x*m[4]+y*m[5]+z*m[6]);
     p[j+2]=inv;
   }
   for(let j=0,face=0;j<indices.length;j+=3,face++){
     const a=indices[j],b=indices[j+1],c=indices[j+2];
     const az=p[a+2],bz=p[b+2],cz=p[c+2];
     if(!az||!bz||!cz)continue;
     const ax=p[a],ay=p[a+1],bx=p[b],by=p[b+1],cx=p[c],cy=p[c+1];
     const xMin=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),xMax=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)-.5));
     if(xMin>xMax)continue;
     const yMin=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),yMax=Math.min(h-1,Math.floor(Math.max(ay,by,cy)-.5));
     if(yMin>yMax)continue;
     const ux=bx-ax,uy=by-ay,vx=cx-ax,vy=cy-ay,area=ux*vy-uy*vx;
     if(Math.abs(area)<1e-4)continue;
     const iu=vy/area,iv=-uy/area,start=xMin+.5-ax,ink=fade(colors[face],haze);
     for(let y=yMin;y<=yMax;y++){
       const row=y+.5-ay;
       let u=(start*vy-vx*row)/area,v=(ux*row-start*uy)/area;
       for(let k=y*w+xMin,end=y*w+xMax;k<=end;k++,u+=iu,v+=iv){
         if(u<0||v<0||u+v>1)continue;
         const invZ=az+(bz-az)*u+(cz-az)*v;
         if(invZ>depthBuffer[k]){data[k]=ink;depthBuffer[k]=invZ}
       }
     }
   }
 }
}
export function paintArena(ctx,camera,T,t=0,skies,cast){
 const next=skies?.zone||0,isCity=!!skies?.city;
 if(!sky||activeRadius!==DECK_RADIUS||skySource!==skies?.[0]||skyReverse!==skies?.[1]||zone!==next||city!==isCity){
   city=isCity;atmosphere(city?3:next);
   skySource=skies?.[0];skyReverse=skies?.[1];
   const pano=panorama(skies,null,scale);sky=pixels(pano,sky);
   pano.width=pano.height=1;
 }
 if(activeRadius!==DECK_RADIUS||zone!==next){
   activeRadius=DECK_RADIUS;zone=next;levels();
   if(!rails)rails=structures();
   rocks=zone?formations(zone):[];
   if(!outer)outer=new Uint32Array(SHELF*SHELF+1);
   for(let d=R*R;d<outer.length;d++){
     const color=shelfColor(zone,(Math.sqrt(d)-R)/(SHELF-R));
     outer[d]=(0xff000000|(color&255)<<16|(color&0xff00)|(color>>16))>>>0;
   }
 }
 const w=ctx.canvas.width,h=ctx.canvas.height;
 if(!image||image.width!==w||image.height!==h)image=ctx.createImageData(w,h);
 const data=new Uint32Array(image.data.buffer),m=camera.matrixWorld.elements,px=m[12],py=Math.max(.05,m[13]),pz=m[14],f=h*.5*camera.projectionMatrix.elements[5];
 const horiz=h*.5-f*m[9]/Math.max(.1,m[5]);
 // The projection matrix is calculated from the CSS dimensions, while
 // the CPU raster can have a different aspect by a fraction of a pixel.
 const fx=w*.5*camera.projectionMatrix.elements[0];
 const stepX=m[0]/fx,stepZ=m[2]/fx;
 // The camera has no roll. World-space floor intersections advance at a
 // constant rate along each scanline. Interpolate the polar coordinates
 // in short spans, choosing the shortest path across the panorama seam.
 for(let y=0;y<h;y++){
   const b=(h*.5-y-.5)/f,dY=b*m[5]-m[9],depth=dY<0?-py/dY:-1;
   let rx=b*m[4]-m[8]-(w-1)*.5*stepX,rz=b*m[6]-m[10]-(w-1)*.5*stepZ;
   let x0=px+depth*rx,z0=pz+depth*rz;
   const dx=depth*stepX,dz=depth*stepZ;
   const texel=depth*L/FIELD_SPAN/f,haze=depth>0?mist[Math.min(maxDepth,depth|0)]:0;
   const mip=texel<.75?0:texel<1.65?1:texel<3.5?2:3;
   const n=L>>mip,uv=n/FIELD_SPAN,map=deck[mip];
   let i=y*w,u=W*.5+Math.atan2(rx,-rz)*F,v=Y-Math.atan2(dY,Math.sqrt(rx*rx+rz*rz))*F;
   for(let x=0;x<w;x+=24){
     rx+=24*stepX;rz+=24*stepZ;
     const nextU=W*.5+Math.atan2(rx,-rz)*F,nextV=Y-Math.atan2(dY,Math.sqrt(rx*rx+rz*rz))*F;
     const diff=nextU-u,du=(diff>W/2?diff-W:diff< -W/2?diff+W:diff)/24,dv=(nextV-v)/24;
     const end=i+Math.min(24,w-x);
     for(;i<end;i++,x0+=dx,z0+=dz,u+=du,v+=dv){
       if(depth>0&&x0*x0+z0*z0<activeRadius*activeRadius){
         const tex=map[(((z0+FIELD_SPAN*.5)*uv)|0)*n+(((x0+FIELD_SPAN*.5)*uv)|0)];
         data[i]=haze?fade(tex,haze):tex;
       }else{
         data[i]=(zone&&depth>0&&x0*x0+z0*z0<SHELF*SHELF)?fade(outer[(x0*x0+z0*z0)|0],haze):
           sky[Math.min(SH-1,Math.max(0,v*scale|0))*SW+(((u+W)*scale)&(SW-1))];
       }
     }
     u=nextU;v=nextV;
   }
 }
 if(zone>=4)drawLandmarks(data,w,h,m,fx,f);
 ctx.putImageData(image,0,0);
 const project=(x,y,z)=>{
   x-=px;y-=py;z-=pz;
   const d=-x*m[8]-y*m[9]-z*m[10];if(d<2)return null;
   const k=f/d,X=w*.5+(fx/d)*(x*m[0]+y*m[1]+z*m[2]);
   return [X,h*.5-k*(x*m[4]+y*m[5]+z*m[6]),k];
 };
 const visible=[];
 for(const item of skies?.city||zone>=4?[]:zone?rocks:rails){
   const {x,y,z}=item,p=project(x,y,z);
   const radius=item.bound|| (zone?9:4);
   if(!p||p[2]>f/5||p[0]<-p[2]*radius||p[0]>w+radius*p[2]||p[1]<-p[2]*radius||p[1]>h+radius*p[2])continue;
   item.dist=Math.hypot(x-px,y-py,z-pz);visible.push(item);
 }
 visible.sort((a,b)=>b.dist-a.dist);
 if(zone){
   for(const {faces,dist} of visible){
     const haze=mist[Math.min(maxDepth,dist|0)];
     for(const [a,b,c,color] of faces){
       const p=project(...a),q=project(...b),r=project(...c);
       if(!p||!q||!r||Math.max(p[2],q[2],r[2])>f/5)continue;
       // The horizontal loops wind clockwise from above. Cull faces
       // turned away from the pilot before submitting canvas triangles.
       if((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])<0)continue;
       const rgb=parseInt(color.slice(1),16);
       const v=fade(((rgb&255)<<16)|(rgb&0xff00)|(rgb>>16),haze);
       ctx.fillStyle='rgb('+(v&255)+','+(v>>8&255)+','+(v>>16&255)+')';ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.lineTo(r[0],r[1]);ctx.closePath();ctx.fill();
     }
   }
 }else for(const {x,y,z,U,V,corners,lit,front,top,side} of visible){
   const pts=corners.map(v=>project(...v));
   if(pts.some(p=>!p||p[2]>f/5))continue;
   const face=(a,b,c,d,style)=>{
     ctx.fillStyle=style;ctx.beginPath();ctx.moveTo(...pts[a]);ctx.lineTo(...pts[b]);ctx.lineTo(...pts[c]);ctx.lineTo(...pts[d]);ctx.closePath();ctx.fill();
   };
   const j=(px-x)*U-(pz-z)*V>0?1:0;
   face(j,j+2,j+6,j+4,lit?front:side);
   const k=(px-x)*V+(pz-z)*U>0?2:0;
   face(k,k+1,k+5,k+4,front);
   if(py>y)face(4,5,7,6,lit?front:top);
 }
 if(horiz<h){
   const g=ctx.createLinearGradient(0,horiz,0,h);
   // Haze is now a function of scene depth. Keep just the near vignette.
   g.addColorStop(0,'#59658900');g.addColorStop(.38,'#59658904');
   g.addColorStop(1,zone===2?'#24081332':'#020c2044');
   ctx.fillStyle=g;ctx.fillRect(0,Math.max(0,horiz),w,h);
 }
 ctx.save();
 const wind=t*(zone===1?2.37:zone===2?1.72:zone===4?5.2:zone===5?5.6:1);
 for(let j=0;j<(zone===6?0:zone===5?420:zone?152:102);j++){
    const x=(j*43.21+wind*(.84+(j%3)*.5))%FIELD_SPAN-FIELD_SPAN*.5,height=(j*7.1+t*(zone===5?21:zone===4?.34:1))%16,
      y=(zone===1||zone===5)?16-height:height,z=j*23.81%FIELD_SPAN-FIELD_SPAN*.5;
    const p=project(x,y,z);if(!p||p[1]<0||p[1]>h||p[0]<0||p[0]>w)continue;
    const size=Math.max(.5,Math.min(2,p[2]*.035));
    ctx.globalAlpha=(.28+.21*Math.sin(j+t*1.65))*Math.min(1,(f/p[2]-2)*.25);
    if(zone===5){
      const length=size*4;
      ctx.strokeStyle='#c1ecff';ctx.lineWidth=.72;ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(p[0]+length*.21,p[1]+length);ctx.stroke();
      continue;
    }
    ctx.fillStyle=zone===7?'#daa3ff':zone===4?'#ffce89':zone===1?'#e5fdff':zone===2?(j%4===0?'#ff5422':'#ffb252'):(j%4===0?'#c8f9ff':'#ffb16c');
    ctx.fillRect(p[0],p[1],size*1.65,size);
 }
 ctx.restore();
 if(!cast?.length)return null;
 sunShade??=makeSunShadows(T);
 return sunShade.draw(cast,city?3:zone)
}
