// Rebuild with "node tools/bake-skin.mjs" after changing any head geometry.
// The order must match makeSuit. Flat triangles with split vertices retain
// their own normals. Only skin receives shadows but every part casts them.
import {writeFile} from 'node:fs/promises';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {portrait} from '../dist/portrait.js';
import {hair} from '../dist/pilot-hair.js';
import {comms} from '../dist/comms.js';
const {sin,cos,sqrt,abs,min,max,PI}=Math;
const reach=.21, bias=.0011, samples=72;
function bake(index){
 const ids=new Map(),vertices=[],faces=[],normals=[],edges=[];
 function add(p){
   if(!ids.has(p)){
     ids.set(p,vertices.length);vertices.push(p);
     normals.push([0,0,0]);edges.push(new Set());
   }
   return ids.get(p);
 }
 const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const unit=v=>{const k=1/(sqrt(dot(v,v))||1);return v.map(x=>x*k)};
 function tri(a,b,c){
   const aa=add(a),bb=add(b),cc=add(c);
   const u=diff(b,a),v=diff(c,a),n=cross(u,v);
   if(dot(n,n)<1e-24)return;
   if(a.flesh||b.flesh||c.flesh){
     for(const i of [aa,bb,cc]){
       for(let j=0;j<3;j++)normals[i][j]+=n[j];
       for(const j of [aa,bb,cc])if(j!==i&&vertices[j].flesh)edges[i].add(j);
     }
   }
   const box=[];
   for(let j=0;j<3;j++){
     box[j]=min(a[j],b[j],c[j]);box[j+3]=max(a[j],b[j],c[j]);
   }
   faces.push({box,v:[...a,...u,...v]});
 }
 for(const build of [portrait,hair,comms])build({index,tri});
 // Depth-first hierarchy. Each node contains its subtree's end offset, so
 // the nearest contact search can skip a missed branch without a stack.
 const tree=[],data=[];
 function split(lo,hi){
   const at=tree.length;
   const box=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
   for(let i=lo;i<hi;i++){
     const b=faces[i].box;
     for(let j=0;j<3;j++){box[j]=min(b[j],box[j]);box[j+3]=max(b[j+3],box[j+3])}
   }
   tree.push(...box,-1,0,0);
   if(hi-lo>6){
     let ax=0;
     for(let j=1;j<3;j++)if(box[j+3]-box[j]>box[ax+3]-box[ax])ax=j;
     const mid=box[ax]+box[ax+3];let m=lo;
     for(let i=lo;i<hi;i++){
       const t=faces[i],b=t.box;
       if(b[ax]+b[ax+3]<mid){faces[i]=faces[m];faces[m++]=t}
     }
     if(m===lo||m===hi)m=(lo+hi)>>1;
     split(lo,m);split(m,hi);
   }else{
     tree[at+6]=data.length;
     for(let i=lo;i<hi;i++)data.push(...faces[i].v);
     tree[at+7]=data.length;
   }
   tree[at+8]=tree.length;
 }
 split(0,faces.length);
 const boxes=Float64Array.from(tree),mesh=Float64Array.from(data);
 function trace(x,y,z,u,v,w){
   const rx=1/(u||1e-16),ry=1/(v||1e-16),rz=1/(w||1e-16);
   let hit=reach;
   for(let i=0;i<boxes.length;){
     const a=(boxes[i]-x)*rx,b=(boxes[i+3]-x)*rx;
     const c=(boxes[i+1]-y)*ry,d=(boxes[i+4]-y)*ry;
     const e=(boxes[i+2]-z)*rz,f=(boxes[i+5]-z)*rz;
     if(max(0,min(a,b),min(c,d),min(e,f))>min(hit,max(a,b),max(c,d),max(e,f))){
       i=boxes[i+8];continue
     }
     if(boxes[i+6]>=0)for(let j=boxes[i+6];j<boxes[i+7];j+=9){
       const ax=mesh[j+3],ay=mesh[j+4],az=mesh[j+5];
       const bx=mesh[j+6],by=mesh[j+7],bz=mesh[j+8];
       const h=v*bz-w*by,k=w*bx-u*bz,l=u*by-v*bx;
       const det=ax*h+ay*k+az*l;
       if(abs(det)<1e-14)continue;
       const dx=x-mesh[j],dy=y-mesh[j+1],dz=z-mesh[j+2];
       const s=(dx*h+dy*k+dz*l)/det;
       if(s<0||s>1)continue;
       const qx=dy*az-dz*ay,qy=dz*ax-dx*az,qz=dx*ay-dy*ax;
       const t=(u*qx+v*qy+w*qz)/det;
       if(t<0||s+t>1)continue;
       const distance=(bx*qx+by*qy+bz*qz)/det;
       if(distance>.00001&&distance<hit)hit=distance;
     }
     i+=9
   }
   const r=hit/reach;
   return 1-r*r*(3-2*r)
 }
 // Cosine-weighted Fibonacci hemispheres, rotated independently at each
 // vertex. The short support radius keeps a distant ponytail from blacking
 // out the neck. Blur only across connected, similarly facing neighbours.
 const receivers=[];
 let ao=new Float64Array(vertices.length);
 for(let i=0;i<vertices.length;i++)if(vertices[i].flesh){
   receivers.push(i);
   const n=normals[i]=unit(normals[i]),p=vertices[i];
   const a=unit(cross(n,abs(n[1])<.88?[0,1,0]:[0,0,1])),b=cross(n,a);
   const x=p[0]+bias*n[0],y=p[1]+bias*n[1],z=p[2]+bias*n[2];
   for(let j=0;j<samples;j++){
     const r=(j+.5)/samples,t=2*PI*(j*.61803398875+i*.41421356237);
     const u=sqrt(r)*cos(t),v=sqrt(r)*sin(t),w=sqrt(1-r);
     ao[i]+=trace(x,y,z,a[0]*u+b[0]*v+n[0]*w,a[1]*u+b[1]*v+n[1]*w,a[2]*u+b[2]*v+n[2]*w);
   }
   ao[i]/=samples;
 }
 for(let pass=0;pass<2;pass++){
   const out=ao.slice();
   for(const i of receivers){
     let sum=ao[i]*2,weights=2;
     for(const j of edges[i]){
       const d=diff(vertices[i],vertices[j]);
       const w=max(0,dot(normals[i],normals[j]))**2/(1+dot(d,d)*12000);
       sum+=ao[j]*w;weights+=w;
     }
     out[i]=sum/weights;
   }
   ao=out;
 }
 return Buffer.from(receivers.map(i=>Math.round(255*ao[i]))).toString('base64');
}
if(!isMainThread)parentPort.postMessage(bake(workerData));
else{
 const result=await Promise.all([0,1,2,3].map(index=>new Promise((resolve,reject)=>{
   const w=new Worker(new URL(import.meta.url),{workerData:index});
   w.once('message',resolve);w.once('error',reject);
 })));
 const text='// Regenerate with node tools/bake-skin.mjs. One byte per unique skin vertex.\nexport default [\n'+result.map(s=>"  '"+s+"'").join(',\n')+'\n];\n';
 await writeFile(new URL('../dist/skin-ao.js',import.meta.url),text);
 console.log('Skin occlusion bytes',result.map(s=>Buffer.byteLength(s,'base64')));
}
