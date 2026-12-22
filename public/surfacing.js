// Build the sections once, in part space, so the same curves survive the
// launch, combat and break-up rigs. Wide parts receive rolled metal edges.
const arc=[];
for(const n of [1,2,3,4]){
 const ring=[];
 for(const [u,v,k] of [[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]]){
  for(let i=0;i<=n;i++){
    const a=(k+i/n)*Math.PI*.5;
    ring.push([u,v,Math.cos(a),Math.sin(a)])
  }
 }
 arc[n]=ring
}
export function contour(bake,parent,material,levels,hero){
 let widest=0;
 for(const l of levels)widest=Math.max(widest,Math.min(l[1],l[2]));
 const height=levels.at(-1)[0]-levels[0][0];
 const style=widest>.17?(hero?3:2):widest>.09&&hero?2:1;
 const loop=arc[style],N=loop.length,vertices=[],indices=[];
 const lip=style>1&&height>.16&&(hero||widest>.31);
 const edge=Math.min(.029,widest*.092,height*.123);
 function row([y,width,depth,x=0,z=0,ch=.30],dy=0,inset=0){
  const w=width*.5-inset,d=depth*.5-inset,n=vertices.length;
  const radius=ch*(style===1?1:1.22);
  for(const [sx,sz,c,s] of loop)vertices.push([x+w*(sx+(c-sx)*radius),y+dy,z+d*(sz+(s-sz)*radius)]);
  if(n)for(let i=0;i<N;i++){
    const a=n+i,b=n+(i+1)%N;
    indices.push(a-N,a,b,a-N,b,b-N)
  }
 }
 for(let i=0;i<levels.length;i++){
   const l=levels[i];
   const cut=lip&&Math.min(l[1],l[2])>edge*3.9;
   if(cut&&i===0&&levels[1][0]-l[0]>edge*2){row(l,0,edge*.81);row(l,edge)}
   else if(cut&&i===levels.length-1&&l[0]-levels[i-1][0]>edge*2){row(l,-edge);row(l,0,edge*.81)}
   else row(l)
 }
 const q=vertices.length-N;
 for(let i=1;i<N-1;i++)indices.push(0,i,i+1,q,q+i+1,q+i);
 bake(parent,material,vertices,indices)
}

// A truncated block has six seats, twelve chamfers and eight corner facets.
// Preserve sharp boundaries on the tiny vents and painted markings.
export function chamfer(bake,parent,material,matrix,w,h,d){
 const scale=[w*.5,h*.5,d*.5],r=Math.min(.023,Math.min(...scale)*.256);
 const v=[],idx=[],m=matrix.elements;
 for(let k=0;k<8;k++)for(let a=0;a<3;a++){
   const x=(k&1?1:-1)*(scale[0]-(a===0?0:r));
   const y=(k&2?1:-1)*(scale[1]-(a===1?0:r));
   const z=(k&4?1:-1)*(scale[2]-(a===2?0:r));
   v.push([x,y,z])
 }
 function panel(a,b,c,d){
   const [x,y,z]=v[a],u=v[b],q=v[c];
   const f=x*(u[1]*q[2]-u[2]*q[1])+y*(u[2]*q[0]-u[0]*q[2])+z*(u[0]*q[1]-u[1]*q[0]);
   if(f>0){idx.push(a,b,c);if(d!==undefined)idx.push(a,c,d)}
   else{idx.push(a,c,b);if(d!==undefined)idx.push(a,d,c)}
 }
 for(let i=0;i<8;i++){
   const k=i*3;panel(k,k+1,k+2);
   for(let a=0;a<3;a++){
     const A=1<<a,b=(a+1)%3,c=(a+2)%3,B=1<<b,C=1<<c;
     if(!(i&A))panel(k+b,k+c,(i+A)*3+c,(i+A)*3+b);
     if(!(i&(B|C)))panel(k+a,(i+B)*3+a,(i+B+C)*3+a,(i+C)*3+a)
   }
 }
 for(const t of v){
   const [x,y,z]=t;
   t[0]=m[0]*x+m[4]*y+m[8]*z+m[12];t[1]=m[1]*x+m[5]*y+m[9]*z+m[13];t[2]=m[2]*x+m[6]*y+m[10]*z+m[14]
 }
 bake(parent,material,v,idx)
}

// Angle-weighted split normals. A single shared vertex may sit on a curved
// shell and a perpendicular cap. The cap must keep its own shading plane.
export function finishPlates(T,source){
 const g=source.toNonIndexed();
 g.computeVertexNormals();
 const ix=source.index.array,n=g.attributes.normal.array,p=g.attributes.position.array;
 const t=source.attributes.position.count;
 const first=new Int32Array(t).fill(-1),next=new Int32Array(ix.length),raw=n.slice();
 const weights=new Float32Array(ix.length);
 for(let j=0;j<ix.length;j++){
   next[j]=first[ix[j]];first[ix[j]]=j;
   const i=j*3,b=(j-j%3+(j+1)%3)*3,c=(j-j%3+(j+2)%3)*3;
   const x=p[b]-p[i],y=p[b+1]-p[i+1],z=p[b+2]-p[i+2];
   const u=p[c]-p[i],v=p[c+1]-p[i+1],w=p[c+2]-p[i+2];
   const m=(x*x+y*y+z*z)*(u*u+v*v+w*w);
   const cos=m?(x*u+y*v+z*w)/Math.sqrt(m):1;
   weights[j]=Math.acos(Math.min(1,Math.max(-1,cos)))*Math.max(.26,Math.min(1,Math.sqrt(Math.sqrt(m))*7));
 }
 for(let j=0;j<ix.length;j++){
   const i=j*3,x=raw[i],y=raw[i+1],z=raw[i+2];
   let a=0,b=0,c=0;
   for(let k=first[ix[j]];k>=0;k=next[k]){
     const h=k*3,u=raw[h],v=raw[h+1],w=raw[h+2],d=x*u+y*v+z*w;
     if(d<.563)continue;
     const f=weights[k]*Math.min(1,(d-.563)*4.2);
     a+=u*f;b+=v*f;c+=w*f
   }
   const l=Math.sqrt(a*a+b*b+c*c);
   if(l>1e-7){n[i]=a/l;n[i+1]=b/l;n[i+2]=c/l}
 }
 // Cast a short-range, static contact shade onto layered panels. The local
 // density field belongs to the moving part and cannot swim with the camera.
 const color=g.attributes.color.array,finish=g.attributes.fabFinish.array;
 const grid=new Set(),unit=11;
 function key(x,y,z){return (Math.round(x*unit)*256+Math.round(y*unit))*256+Math.round(z*unit)}
 for(let i=0;i<p.length;i+=3)grid.add(key(p[i],p[i+1],p[i+2]));
 for(let i=0;i<p.length;i+=3){
   if(finish[i+2]>.01)continue;
   const x=p[i],y=p[i+1],z=p[i+2],a=n[i],b=n[i+1],c=n[i+2];
   const k=key(x+a*.147,y+b*.147,z+c*.147);
   const covered=+grid.has(k)*2+grid.has(k+1)+grid.has(k-1)+grid.has(k+256)+grid.has(k-256)+grid.has(k+65536)+grid.has(k-65536);
   const occlusion=1-Math.min(.46,covered*.079);
   color[i]*=occlusion;color[i+1]*=occlusion;color[i+2]*=.10+.90*occlusion
 }
 g.computeBoundingSphere();source.dispose();return g
}
