// A wreck keeps its original chest mesh and its local coordinate system.
// Only the geometry reference changes. Copies of a given frame share all
// three cut buffers, including the hardware on the inside of the hatch.
const cuts = new WeakMap();
const bulkhead = -.105;

// Most faces lie entirely in one piece. Copy those directly, with no
// temporary vertex objects or new normals on the original polished facets.
const channels=['position','normal','color','fabFinish'];
function batch(capacity) {
  const out={length:0};
  for(const k of channels)out[k]=new Float32Array(capacity*3);
  return out;
}
function reserve(out,n) {
  const offset=out.length;
  out.length+=n;
  if(out.length>out.position.length) {
    for(const k of channels) {
      const a=new Float32Array(out.length+2048);
      a.set(out[k]); out[k]=a;
    }
  }
  return offset;
}
function copyFace(out,attrs,i) {
  const dst=reserve(out,9);
  for(const k of channels) {
    const v=attrs[k].array,d=out[k];
    for(let j=0;j<9;j++)d[dst+j]=v[i+j];
  }
}
function put(out,v) {
  const start=reserve(out,3);
  let j=0;
  for(const k of channels) {
    const d=out[k];
    d[start]=v[j++]; d[start+1]=v[j++]; d[start+2]=v[j++];
  }
}
function fan(out,polygon) {
  for(let i=2;i<polygon.length;i++) {
    put(out,polygon[0]); put(out,polygon[i-1]); put(out,polygon[i]);
  }
}

// Split a convex face in one pass, emitting the same intersection on both
// sides. Vertices lying exactly on a cut need no duplicate edge crossings.
function split(face,axis,plane,low,high) {
  let negative=false,positive=false;
  for(const point of face) {
    if(point[axis]<plane)negative=true;
    if(point[axis]>plane)positive=true;
  }
  if(!positive)return low(face);
  if(!negative)return high(face);
  const a=[], b=[];
  let p=face[face.length-1], u=p[axis]-plane;
  for(const q of face) {
    const v=q[axis]-plane;
    if(u*v<0) {
      const t=u/(u-v);
      const edge=p.map((x,k)=>x+(q[k]-x)*t);
      edge[axis]=plane;
      a.push(edge); b.push(edge);
    }
    if(v<=0)a.push(q);
    if(v>=0)b.push(q);
    p=q; u=v;
  }
  if(a.length>2)low(a);
  if(b.length>2)high(b);
}

function addLiner(T,back,left,right) {
  const gasket=0x0e141c, frame=0x283544, steel=0x627587, brass=0xba7840;
  const cube=new T.BoxGeometry(), {position,normal}=cube.attributes;
  function plate(part,paint,x,y,z,w,h,d,light=0) {
    const {r,g,b}=new T.Color(paint);
    for(const j of cube.index.array) {
      put(part,[x+w*position.getX(j),y+h*position.getY(j),z+d*position.getZ(j),
        normal.getX(j),normal.getY(j),normal.getZ(j),r,g,b,light ? .1 : .56,.42,light]);
    }
  }

  // The fixed pressure shell is recessed behind the exit path.
  plate(back,gasket,0,.046,-.168,1.10,.98,.13);
  plate(back,frame,0,.112,-.092,.59,.774,.038);
  plate(back,gasket,0,.112,-.063,.48,.698,.025);
  for(let j=0;j<5;j++)plate(back,frame,0,.328-j*.112,-.039,.411,.046,.029);

  for(const s of [-1,1]) {
    const door=s<0?left:right;
    plate(back,frame,s*.483,.081,-.085,.129,.798,.09);
    plate(back,steel,s*.444,.081,-.031,.045,.678,.038);
    plate(back,brass,s*.444,.245,-.021,.062,.073,.052);

    // Two rail sockets bridge the opened leaf and the rear chassis.
    for(const y of [-.12,.307]) {
      plate(back,frame,s*.63,y,-.105,.421,.129,.136);
      plate(back,steel,s*.786,y,-.044,.324,.058,.083);
      plate(door,frame,s*.394,y,-.037,.311,.117,.146);
      plate(door,brass,s*.366,y,-.064,.046,.132,.124);
    }
    // Close the cut at the centre line with a contoured dark edge. The
    // stepped profile follows the waist, breastplate and upper collar.
    const section=[[-.508,.286],[-.38,.563],[-.147,.755],[.158,.909],[.28,.799],[.49,.636],[.538,.377]];
    for(let k=1;k<section.length;k++) {
      const [y,z]=section[k-1],[Y,Z]=section[k];
      const v=(h,d)=>[s*.001,h,d,-s,0,0,.017,.027,.041,.45,.46,0];
      const panel=[v(y,bulkhead),v(Y,bulkhead),v(Y,Z),v(y,z)];
      fan(door,s>0?panel.reverse():panel);
    }
    plate(door,frame,s*.186,.044,-.084,.366,.814,.052);
    plate(door,steel,s*.018,.052,.358,.051,.728,.054);
    plate(door,frame,s*.019,.102,.563,.062,.473,.11);
    plate(door,0xff8020,s*.016,.124,.607,.076,.315,.052,2.1);
  }
  cube.dispose();
}

function cut(T,source) {
  const {position,normal,color,fabFinish}=source.attributes;
  const n=position.count, p=position.array;
  const back=batch(Math.ceil(n*.65)+700),sides=Math.ceil(n*.22)+1240;
  const left=batch(sides),right=batch(sides);
  const read=i=>{
    const j=i*3,n=normal.array,c=color.array,f=fabFinish.array;
    return [p[j],p[j+1],p[j+2],n[j],n[j+1],n[j+2],c[j],c[j+1],c[j+2],f[j],f[j+1],f[j+2]];
  };
  const rear=face=>fan(back,face), port=face=>fan(left,face), starboard=face=>fan(right,face);
  const front=face=>split(face,0,0,port,starboard);
  for(let i=0;i<n;i+=3) {
    const j=3*i;
    if(Math.max(p[j+2],p[j+5],p[j+8])<=bulkhead) {
      copyFace(back,source.attributes,j);
      continue;
    }
    if(Math.min(p[j+2],p[j+5],p[j+8])>=bulkhead) {
      if(Math.max(p[j],p[j+3],p[j+6])<=0){copyFace(left,source.attributes,j);continue;}
      if(Math.min(p[j],p[j+3],p[j+6])>=0){copyFace(right,source.attributes,j);continue;}
    }
    split([read(i),read(i+1),read(i+2)],2,bulkhead,rear,front);
  }
  addLiner(T,back,left,right);
  return [back,left,right].map(buffer=>{
    const geometry=new T.BufferGeometry();
    for(const key of channels)geometry.setAttribute(key,new T.BufferAttribute(buffer[key].subarray(0,buffer.length),3));
    geometry.computeBoundingSphere();
    return geometry;
  });
}

export function makeRelease(T,torsoPlates) {
  const original=torsoPlates.geometry;
  if(!cuts.has(original))cuts.set(original,cut(T,original));
  const [back,left,right]=cuts.get(original);
  const doors=[left,right].map((geo,i)=>{
    const leaf=new T.Mesh(geo,torsoPlates.material);
    leaf.name=i?'hatchR':'hatchL';
    leaf.castShadow=torsoPlates.castShadow;
    leaf.receiveShadow=torsoPlates.receiveShadow;
    leaf.visible=false;
    torsoPlates.add(leaf);
    return leaf;
  });
  return function open(f) {
    const t=Math.max(0,Math.min(1,f));
    torsoPlates.geometry=t>0?back:original;
    // Unseat the seal before the hydraulic rails travel. The sliding pivot
    // stays on the outer edge while the inner edges swing up and apart.
    const slide=1-(1-t)**2;
    const u=Math.max(0,(t-.11)/.89);
    const yaw=.59*u*u*(3-2*u), c=Math.cos(yaw), sn=Math.sin(yaw);
    const x=.503*slide+.48*(1-c)-bulkhead*sn;
    const z=.48*sn+bulkhead*(1-c)+.07*Math.sin(t*Math.PI);
    for(let i=0;i<2;i++) {
      const leaf=doors[i],s=i?1:-1;
      leaf.visible=t>0;
      leaf.position.set(s*x,.053*slide,z);
      leaf.rotation.y=s*yaw;
    }
  };
}
