// The Metro district. Distances are world metres. Only these footprints
// participate in collision, even when the chase camera hides a facade.
import * as T from './three.module.js';
import {additions,buildMetroBlock,blockName} from './metro-blocks.js';
import {FIELD_RADIUS,DECK_RADIUS,FIELD_SPAN,metropolis} from './field.js';
import {facade,pave} from './city-detail.js';
import {battery,deckSurface,millFinish,steelUV,streetShadows} from './city-cover.js';

const districtBlocks=[
  [-14,11,9,10,12.6],[16,11,10,11,17.6],
  [-13,-18,10,9,16.4],[14.8,-18.5,11,10,12.7],
  [-28.5,-5,8.4,13.5,8.1],[28.6,-2.5,7.5,12,10.8],
  [-19,27.8,8.5,6.6,6],[20.2,25.6,9,7,9],
  [8.5,-33,8,4,5.02],[-13,-33,9.4,5.2,4.8],
  [-17,1,5,1.65,4.8],[18,.6,5,1.65,4.8],
  [-8,28,5,2,4.59],[8,29,5,2,4.59],
  // Municipal banks 07–12 shelter the outer approaches. The original
  // central avenues, drill stations and a complete bypass remain clear.
  [-51,24,3.8,7,5.4],[51,-24,3.8,7,5.4],
  [-49,-28,4.2,6.8,6.2],[49,28,4.2,6.8,6.2],
  [-14,55,7.8,3.8,4.9],[14,-55,7.8,3.8,4.9]
].map(([x,z,w,d,h])=>({x,z,w,d,h}));

// Retract the northern battery from the raid corridor without changing
// the classic map or any of its authored mission/cover drill coordinates.
const wideBlocks=districtBlocks.map((b,i)=>i===19?{...b,x:24}:b).concat(additions);
export let blocks=districtBlocks;
export function selectBlocks(){blocks=metropolis?wideBlocks:districtBlocks}
const bypass=44;
const railSpan=14.4;
const PI=Math.PI,TURN=2*PI,cos=Math.cos,sin=Math.sin;
const black=0x101925,steel=0x435668,alloy=0x8496a2,amber=0xffa23c,
      cyan=0x5cefff,pink=0xff6085,lemon=0xffdc74,glass=0x1b3244;
const accents=[amber,pink,cyan,amber,lemon,cyan,pink,cyan];

// Stroke signs are true geometry, including in the software renderer.
const strokes={
  A:[[0,0,2,6],[2,6,4,0],[.62,2,3.38,2]],
  B:[[0,0,0,6],[0,6,3,6],[3,6,4,5],[4,5,4,4],[4,4,3,3],[0,3,3,3],[3,3,4,2],[4,2,4,1],[4,1,3,0],[3,0,0,0]],
  E:[[0,0,0,6],[0,6,4,6],[0,3,3,3],[0,0,4,0]],
  I:[[2,0,2,6]],K:[[0,0,0,6],[0,2,4,6],[1.5,3.5,4,0]],
  M:[[0,0,0,6],[0,6,2,3],[2,3,4,6],[4,6,4,0]],
  N:[[0,0,0,6],[0,6,4,0],[4,0,4,6]],
  O:[[0,0,0,6],[0,6,4,6],[4,6,4,0],[4,0,0,0]],
  R:[[0,0,0,6],[0,6,4,6],[4,6,4,3],[4,3,0,3],[1,3,4,0]],
  S:[[4,6,0,6],[0,6,0,3],[0,3,4,3],[4,3,4,0],[4,0,0,0]],
  T:[[0,6,4,6],[2,6,2,0]],U:[[0,6,0,0],[0,0,4,0],[4,0,4,6]],
  V:[[0,6,2,0],[2,0,4,6]],X:[[0,6,4,0],[0,0,4,6]],
  '0':[[0,0,0,6],[0,6,4,6],[4,6,4,0],[4,0,0,0],[0,0,4,6]],
  '1':[[2,0,2,6],[2,6,0,4]],'2':[[0,6,4,6],[4,6,4,3],[4,3,0,3],[0,3,0,0],[0,0,4,0]],
  '3':[[0,0,4,0],[4,0,4,6],[4,6,0,6],[1,3,4,3]],
  '4':[[0,6,0,3],[0,3,4,3],[3,6,3,0]],
  '5':[[4,6,0,6],[0,6,0,3],[0,3,4,3],[4,3,4,0],[4,0,0,0]],
  '6':[[4,6,0,6],[0,6,0,0],[0,0,4,0],[4,0,4,3],[4,3,0,3]],
  '7':[[0,6,4,6],[4,6,1.5,0]],
  '8':[[0,0,0,6],[0,6,4,6],[4,6,4,0],[4,0,0,0],[0,3,4,3]],
  '9':[[0,0,4,0],[4,0,4,6],[4,6,0,6],[0,6,0,3],[0,3,4,3]]
};

// All meshes are batched by city block and surface. Wall backs and roof
// accessories use the same positions, normals and colors on both paths.
export function createCity(){
  const root=new T.Group();root.name='Metro';
  // A cached city keeps its own topology, even after switching modes.
  const blocks=metropolis?wideBlocks:districtBlocks,asphaltRadius=FIELD_RADIUS+6;
  let state=87023;
  function rand(a=0,b=1){state=(Math.imul(state,1664525)+1013904223)>>>0;return a+(b-a)*(state/4294967296)}
  function pick(items){return items[Math.floor(rand(0,items.length))]}
  const colors=new Map(),occluders=[],trains=[];
  function tint(c){
    if(!colors.has(c))colors.set(c,new T.Color(c));
    return colors.get(c);
  }
  function asphalt(){
    if(typeof document==='undefined')return null;
    const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
    const c=canvas.getContext('2d');if(!c?.createImageData)return null;
    let seed=31863;
    const noise=()=>((seed=(Math.imul(seed,16807)+7)>>>0)/4294967296);
    const im=c.createImageData(1024,1024);
    for(let i=0;i<im.data.length;i+=4){
      const v=172+Math.floor(78*noise());
      im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255;
    }
    c.putImageData(im,0,0);
    c.translate(512,512);c.scale(1024/FIELD_SPAN,1024/FIELD_SPAN);
    for(let k=0;k<4;k++){
      c.rotate(PI/2);
      for(const x of [-4.77,-2.55,2.55,4.77]){
        for(let j=0;j<72;j++){
          c.fillStyle='rgba(10,13,17,'+noise()*.085+')';
          c.fillRect(x+noise()*.43-.22,noise()*FIELD_RADIUS,.045+noise()*.48,noise()*9);
        }
      }
      for(let k=0;k<6;k++){
        const u=noise()*12-6,v=4+noise()*(FIELD_RADIUS-8);
        c.save();c.translate(u,v);c.rotate(noise()*.9-.45);
        for(let j=-1;j<=1;j+=2){
          c.beginPath();c.arc(-11,0,11+j*.68,-.36,.27);
          c.strokeStyle='#16192544';c.lineWidth=.24;c.stroke();
        }
        c.restore();
      }
    }
    for(let i=0;i<1350;i++){
      const x=(noise()-.5)*FIELD_SPAN,z=(noise()-.5)*FIELD_SPAN;
      const g=c.createRadialGradient(x,z,0,x,z,.5+noise()*3);
      g.addColorStop(0,i%3?'#0d141e33':'#ffeec833');g.addColorStop(1,'#0a121900');
      c.fillStyle=g;c.fillRect(x-4,z-4,8,8);
    }
    // Bitumen seams, cracks and damp wheel tracks in actual street units.
    // One static texture drives the surface color and spread of its reflections.
    c.save();c.translate(0,-4.5);
    for(let side=0;side<4;side++){
      c.rotate(PI/2);
      for(const sign of [-1,1]){
        c.fillStyle='#101d2a44';
        c.fillRect(sign*5.91,8,.075,FIELD_RADIUS-9);
        for(let i=0;i<12;i++){
          const y=8+(FIELD_RADIUS-10)*noise(),x=sign*(1+4.8*noise());
          c.beginPath();c.moveTo(x,y);
          let xx=x,yy=y;
          for(let k=0;k<7;k++){
            xx+=.64*noise()-.21;yy+=noise()*.68;
            c.lineTo(xx,yy)
          }
          c.strokeStyle='#10192277';c.lineWidth=.065;c.stroke();
        }
        for(let i=0;i<32;i++){
          const x=sign*(i%2?5.14:2.37)+noise()*.61-.3;
          const y=7+noise()*(FIELD_RADIUS-9);
          c.save();c.translate(x,y);c.scale(.6,2.8);
          const wet=c.createRadialGradient(0,0,.07,0,0,1);
          wet.addColorStop(0,'#b7daed40');wet.addColorStop(1,'#d5eaff00');
          c.fillStyle=wet;c.fillRect(-1,-1,2,2);c.restore()
        }
      }
    }
    c.restore();
    // Worn tyre pairs in both lanes of the circular bypass.
    for(const side of [-1,1])for(const tyre of [-1,1]){
      c.strokeStyle='#0d182535';c.lineWidth=.43;
      c.beginPath();c.arc(0,0,bypass+1.95*side+.72*tyre,0,TURN);c.stroke()
    }
    // Bake short contact shadows and store lighting on the street. This
    // preserves depth on mobile GPUs when shadow maps are switched off.
    const mobile=globalThis.matchMedia?.('(pointer:coarse)').matches??((globalThis.navigator?.maxTouchPoints||0)>0);
    for(const [i,b] of blocks.entries()){
      const x=b.x-b.w*.5,z=b.z-b.d*.5;
      if(mobile){
        const dx=-b.h*.61,dz=b.h*1.03;
        c.fillStyle='#13233b50';
        c.beginPath();c.moveTo(x,z);c.lineTo(x+b.w,z);c.lineTo(x+b.w,z+b.d);
        c.lineTo(x+b.w+dx,z+b.d+dz);c.lineTo(x+dx,z+b.d+dz);
        c.lineTo(x+dx,z+dz);c.closePath();c.fill();
      }
      c.save();
      c.globalCompositeOperation='multiply';
      for(let n=1;n<=7;n++){
        const a=n*.41;
        c.fillStyle='#13264213';c.fillRect(x-a,z-a,b.w+a*2,b.d+a*2)
      }
      c.globalCompositeOperation='screen';
      const glow='#'+accents[i%8].toString(16).padStart(6,'0');
      for(const sign of [-1,1]){
        const X=b.x+sign*b.w*.53,Z=b.z;
        const g=c.createRadialGradient(X,Z,0,X,Z,5.4);
        g.addColorStop(0,glow+'58');g.addColorStop(.42,glow+'25');g.addColorStop(1,glow+'00');
        c.fillStyle=g;c.fillRect(X-5.4,Z-5.4,10.8,10.8)
      }
      c.restore()
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return map;
  }
  // Draw the road in the software pass without running the armor-specific
  // cavity detector on its long planar surface. It still writes depth.
  const roadSoftware=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:1});
  const steelMap=millFinish(T);
  const materials={
    stone:new T.MeshStandardMaterial({vertexColors:true,roughness:.74,metalness:.19}),
    road:new T.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.14,map:asphalt()}),
    lit:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
    shade:new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.34,depthWrite:false})
  };
  const sky={value:null};
  function reflect(renderer,scene){
    sky.value=scene.userData.armorReflection||null;
  }
  pave(materials.road,sky);
  let bins;
  function start(){bins={}}
  function triangle(a,b,c,color,kind='stone'){
    const bin=bins[kind]??={p:[],c:[],uv:[]},ink=tint(color);
    bin.p.push(...a,...b,...c);
    for(const v of [a,b,c]){
      bin.c.push(ink.r,ink.g,ink.b);
      if(kind==='road'){
        bin.uv.push(.5+v[0]/FIELD_SPAN,.5-v[2]/FIELD_SPAN);
        let shade=1;
        for(const b of blocks){
          const s=Math.max(Math.abs(v[0]-b.x)-b.w*.5,Math.abs(v[2]-b.z)-b.d*.5);
          shade=Math.min(shade,.57+.143*Math.max(0,s))
        }
        const t=bin.c.length-3;
        bin.c[t]*=shade;bin.c[t+1]*=shade;bin.c[t+2]*=.07+.93*shade
      }
    }
  }
  function quad(a,b,c,d,col,kind){
    triangle(a,b,c,col,kind);triangle(a,c,d,col,kind);
  }
  function finish(name,bounds,parent=root){
    const group=new T.Group();group.name=name;
    const fade={value:1};
    for(const [kind,bin] of Object.entries(bins)){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(bin.p,3));
      g.setAttribute('color',new T.Float32BufferAttribute(bin.c,3));
      if(bin.uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(bin.uv,2));
      g.computeVertexNormals();g.computeBoundingSphere();
      if(bin.rooms){
        while(bin.rooms.length<bin.p.length)bin.rooms.push(0);
        g.setAttribute('roomLocal',new T.Float32BufferAttribute(bin.rooms,3));
      }
      const mat=bounds?facade(materials[kind],fade,sky,!!bin.rooms):materials[kind];
      if(bounds?.deck&&kind==='stone'){
        mat.map=steelMap;g.setAttribute('uv',new T.BufferAttribute(steelUV(bin.p),2))
      }
      const mesh=new T.Mesh(g,mat);mesh.name=name+'-'+kind;
      if(kind==='road'||bin.rooms)mesh.onBeforeRender=reflect;
      mesh.castShadow=kind==='stone';mesh.receiveShadow=kind!=='lit';
      mesh.matrixAutoUpdate=false;
      group.add(mesh);
    }
    if(bounds)occluders.push({group,fade,hidden:false,hold:0,...bounds});
    parent.add(group);return group;
  }
  function frame(x,z,a=0){
    const C=cos(a),S=sin(a);
    const p=(u,y,v)=>[x+C*u+S*v,y,z-S*u+C*v];
    function panel(u,y,v,w,h,color,kind='lit'){
      const l=u-w*.5,r=u+w*.5;
      quad(p(l,y,v),p(r,y,v),p(r,y+h,v),p(l,y+h,v),color,kind);
    }
    function pane(u,y,v,w,h,col,seed){
      panel(u,y,v,w,h,col);
      const target=bins.lit.rooms??=[];
      while(target.length<bins.lit.p.length-18)target.push(0);
      target.push(0,0,seed,1,0,seed,1,1,seed, 0,0,seed,1,1,seed,0,1,seed);
    }
    function top(u,y,v,w,d,col,kind){
      const l=u-w*.5,r=u+w*.5,f=v+d*.5,b=v-d*.5;
      quad(p(l,y,f),p(r,y,f),p(r,y,b),p(l,y,b),col,kind);
    }
    function box(u,y,v,w,h,d,col,bottom=false,kind='stone'){
      const l=u-w*.5,r=u+w*.5,f=v+d*.5,b=v-d*.5;
      panel(u,y,f,w,h,col,kind);
      quad(p(r,y,b),p(l,y,b),p(l,y+h,b),p(r,y+h,b),col,kind);
      quad(p(r,y,f),p(r,y,b),p(r,y+h,b),p(r,y+h,f),col,kind);
      quad(p(l,y,b),p(l,y,f),p(l,y+h,f),p(l,y+h,b),col,kind);
      top(u,y+h,v,w,d,col,kind);
      if(bottom)quad(p(l,y,b),p(r,y,b),p(r,y,f),p(l,y,f),col,kind);
    }
    function bar(x1,y1,x2,y2,depth,width,col,kind='lit'){
      const L=Math.hypot(x2-x1,y2-y1)||1,dx=(y1-y2)*width*.5/L,dy=(x2-x1)*width*.5/L;
      quad(p(x1-dx,y1-dy,depth),p(x2-dx,y2-dy,depth),
        p(x2+dx,y2+dy,depth),p(x1+dx,y1+dy,depth),col,kind);
    }
    function text(name,u,y,v,width,color){
      const k=width/(name.length*6-2);
      let cursor=u-width*.5;
      for(const char of name){
        for(const [a,b,c,d] of strokes[char]||[])bar(cursor+a*k,y+b*k,cursor+c*k,y+d*k,v,k*.86,color);
        cursor+=6*k;
      }
    }
    return {p,panel,pane,box,top,bar,text};
  }
  const ground=frame(0,0);
  start();
  // A tiled asphalt table avoids a single giant triangle crossing the
  // software near plane. The flight deck remains as the peripheral apron.
  const tile=metropolis?5.2:4.2,extent=Math.ceil(asphaltRadius/tile);
  for(let i=-extent;i<extent;i++)for(let j=-extent;j<extent;j++){
    const x=(i+.5)*tile,z=(j+.5)*tile,r=Math.hypot(x,z);
    if(r>asphaltRadius)continue;
    const avenue=metropolis&&(Math.abs(z-64)<5||Math.abs(r-135)<4.25)||Math.abs(x)<7||Math.abs(z+4.5)<6.5||Math.abs(r-bypass)<4.4||Math.abs(Math.abs(x)-22)<3&&r<35;
    const col=avenue?pick([0x3d4149,0x3c4149,0x3e424a,0x3b4047]):pick([0x454d55,0x474f57,0x454e55]);
    ground.top(x,.009,z,tile,tile,col,'road');
  }
  function marking(u,v,w,d,c,turn=0){
    frame(u,v,turn).top(0,.019,0,w,d,c,'stone');
  }
  const paint=0xc1c7ba,ochre=0xe09a39;
  // Parallel yellow dividers, recessed service stops and four crosswalks.
  for(let k=0;k<4;k++){
    const turn=k*PI/2,lane=frame(0,-4.5,turn),end=FIELD_RADIUS+4.5*cos(turn);
    for(let z=7;z<end;z+=3){
      if(Math.abs(z+.98-4.5*cos(turn)-bypass)<4.6)continue;
      for(const sign of [-1,1]){
        lane.top(sign*.15,.016,z+.98,.087,2.94,ochre);
        lane.top(sign*6.35,.016,z+.98,.128,2.96,paint);
        lane.top(sign*3.21,.016,z+.81,.082,1.51,0x9faaa9);
        if(z%2===1)lane.top(sign*6.7,.015,z+.98,.27,2.93,steel);
      }
    }
    // Drainage grilles, inspection covers and transverse repair bands.
    for(const sign of [-1,1]){
      for(const z of [11.7,23.9,33.6]){
        const x=sign*5.85;
        lane.top(x,.024,z,.64,1.49,0x313f52);
        lane.top(x,.030,z,.48,1.26,0x141b24);
        for(let j=-2;j<=2;j++)lane.top(x,.038,z+j*.226,.42,.087,0x526270);
      }
      for(const z of [16.5,28.5]){
        lane.top(sign*4.76,.014,z,2.74,.075,0x202a38);
        lane.top(sign*3.67,.014,z+.66,.08,1.27,0x202a38);
        lane.top(sign*3.67,.014,z+1.35,.34,.09,0x202a38);
      }
      lane.top(sign*5,.013,19.54,1.12,1.33,0x263648);
      lane.top(sign*5,.019,19.54,.98,1.19,0x46505a);
      for(const k of [-1,1])lane.top(sign*5,.022,19.54+k*.38,.47,.078,0x29313a);
    }
    for(let i=-8;i<=8;i++)lane.top(i*.702,.017,6.57,.42,1.3,0xacb3b0);
    for(const sign of [-1,1]){
      lane.top(sign*3.18,.018,8.17,5.94,.22,paint);
      for(const z of [13,25,32,55,62]){
        const x=sign*1.65;
        lane.top(x,.018,z,.172,1.98,paint);
        triangle(lane.p(x-.54,.02,z+.68),lane.p(x+.54,.02,z+.68),lane.p(x,.02,z-.35),paint);
      }
    }
  }
  // Painted arcs leave a gap at each cross street. A full turning
  // circle is available between the old core and the new outer batteries.
  const arc=(a,b,r,w,col)=>{
    const at=(angle,d)=>[sin(angle)*d,.017,cos(angle)*d];
    quad(at(a,r+w/2),at(b,r+w/2),at(b,r-w/2),at(a,r-w/2),col)
  };
  for(let i=0;i<80;i++){
    const a=TURN*i/80,b=TURN*(i+1)/80,m=(a+b)*.5;
    if(Math.abs(sin(m)*bypass)>6.6&&Math.abs(cos(m)*bypass+4.5)>6.6){
      for(const side of [-1,1])arc(a,b,bypass+side*4.25,.135,paint);
      arc(a,a+.59*(b-a),bypass,.175,ochre)
    }
    const limit=FIELD_RADIUS-.4;
    marking(sin(a)*limit,cos(a)*limit,4.72,.14,ochre,a);
  }
  if(metropolis){
    // Parallel 254m half-ring feeder past the blue tunnel markers.
    for(let i=-31;i<32;i++){
      const x=i*4;
      if(Math.abs(x)<7)continue;
      for(const side of [-1,1]){
        ground.top(x,.018,64+side*4.2,3.91,.148,paint);
        ground.top(x,.018,64+side*2.23,2.06,.12,0x9faaa9)
      }
      ground.top(x,.018,64,3.86,.15,ochre)
    }
    // Northbound runway and the high-speed ring both point back toward
    // downtown. Gaps in the transverse markers leave the slip roads open.
    for(let i=0;i<160;i++){
      const a=TURN*i/160,b=TURN*(i+1)/160;
      if(Math.abs(sin(a))<.068||Math.abs(cos(a)+.035)<.074)continue;
      for(const side of [-1,1])arc(a,b,135+side*4.24,.24,paint);
      arc(a,a+(b-a)*.64,135,.16,ochre)
    }
    for(const side of [-1,1]){
      const lane=frame(0,0,side<0?PI:0);
      for(let n=0;n<9;n++)for(const sign of [-1,1]){
        const x=sign*4.82,z=66+n*6;
        lane.top(x,.03,z,.52,2.3,sign<0?0x4ea5a9:ochre)
      }
    }
  }
  streetShadows(blocks.filter(b=>!b.bottom),quad);
  const roads=finish('Crossroads'),street=roads.getObjectByName('Crossroads-road');
  const shadows=roads.getObjectByName('Crossroads-shade');
  shadows.visible=false;

  function tree(f,u,v,size){
    const {p,box}=f;
    box(u,.11,v,.17*size,1.75*size,.17*size,0x433838);
    const tips=[p(u,2.93*size,v),p(u,1.23*size,v)];
    const edge=[];
    for(let j=0;j<7;j++){
      const a=TURN*j/7,k=rand(.63,.98)*size;
      edge.push(p(u+sin(a)*k,rand(1.92,2.46)*size,v+cos(a)*k));
    }
    for(let j=0;j<7;j++){
      const a=edge[j],b=edge[(j+1)%7];
      triangle(a,b,tips[0],pick([0x56766b,0x607c5f,0x5b8a72,0x8c9158]));
      triangle(b,a,tips[1],pick([0x254b4c,0x29463d,0x395d4e]));
    }
    // Stagger small off-axis leaf clusters so the tree crowns read as
    // irregular silhouettes rather than single cones against the glazing.
    for(let k=0;k<3;k++){
      const a=k*TURN/3+u,dx=sin(a)*.45,dy=k===0?2.57:k===1?2.06:1.93;
      const point=(x,y,z)=>p(u+size*(dx+x),size*(dy+y),v+size*(.31*cos(a)+z));
      const crown=point(-.09,.53,.09),foot=point(.08,-.52,-.08);
      for(let j=0;j<5;j++){
        const branch=j=>point(sin(j*TURN/5)*.47,.15*sin(j*TURN/5+a),cos(j*TURN/5)*.45);
        const l=branch(j),r=branch(j+1);
        triangle(l,r,crown,[0x5d8e79,0x8b9f69,0x67946c,0x49735d,0x567865][j]);
        triangle(r,l,foot,j%2?0x365744:0x304f47);
      }
    }
  }

  function tower(b,id,distant=false){
    const {x,z,w,d,h}=b,accent=accents[id%8],base=frame(x,z);
    const trim=pick([0x798797,0x90857b,0x5b6d82,0x758392]);
    start();
    base.box(0,0,0,w,h-.071,d,0x253244);
    base.box(0,h-.36,0,w+.045,.33,d+.045,distant?trim:0x263240,true);
    const levels=Math.max(1,Math.floor((h-(distant?1:3))/2.25));
    const step=(h-(distant?.9:3.51))/levels;
    for(let side=0;side<4;side++){
      const a=side*PI*.5,f=frame(x,z,a),B=(side%2?w:d)/2,L=side%2?d:w;
      const {box,panel,bar,text}=f;
      const outward=x*sin(a)+z*cos(a);
      if(distant&&outward>1)continue;
      const heroFace=outward<-.46*Math.hypot(x,z);
      const panels=distant?4:Math.max(3,Math.floor(L/1.64));
      const win=(L-.92)/panels;
      for(let row=0;row<levels;row++){
        const y=(distant?.54:3.15)+row*step;
        const col=row>=levels-2?0x42576e:0x2c4155;
        panel(0,y+.04,B+.023,L-.54,step*.75,col,'stone');
        if(distant)panel(0,y+.87*step,B+.031,L-.12,.09,trim,'stone');
        else{
          box(0,y+.81*step,B+.08,L-.54,.15,.27,trim,true);
          panel(0,y+.85*step-.17,B+.067,L-.71,.077,0x142234);
        }
        for(let j=0;j<panels;j++){
          const u=(j-(panels-1)/2)*win;
          const lit=rand()<.23;
          const pane=lit?pick([0xd99357,0xffc076,0xacc9cc,0xeac59f,0x72b7cc]):
            pick([0x1e384f,0x29445d,0x202f47,0x213956,0x334f65]);
          if(distant)panel(u,y+.16,B+.049,win-.109,.58*step,pane);
          else{
            f.pane(u,y+.16,B+.049,win-.109,.58*step,pane,1+row*panels+j+side*37);
            if(lit){
              panel(u,y+.26,B+.075,win-.106,.116,0x443e41);
              panel(u,y+.08+.54*step,B+.073,win*.57,.07,0xffedc8);
              panel(u+win*.13,y+.39,B+.067,.071,.46*step,0x4a5155);
            }
          }
        }
      }
      if(distant){
        panel(L*.39,.5,B+.064,.18,h-.8,accent);
        continue;
      }
      for(const sign of [-1,1]){
        const edge=sign*(L*.5-.214);
        box(edge,.18,B+.08,.35,h-.46,.28,trim);
        panel(edge,3.3,B+.236,.087,Math.max(.48,h-4.03),accent);
        for(let y=2;y<h-.55;y+=2)panel(edge,y-.077,B+.241,.35,.154,0xd7dfd6);
      }
      // Street-front retail glazing, recessed doors and a lit canopy.
      panel(0,.24,B+.04,L-.88,2.43,glass,'stone');
      for(let i=0;i<panels;i++){
        const u=(i-(panels-1)/2)*win;
        f.pane(u,.39,B+.075,win-.107,1.93,i%3===0?0x49647b:0x203748,11+i+side*5);
        if(i%3===1){
          panel(u,.65,B+.103,win-.26,1.14,0x192a35);
          panel(u+.24,1.065,B+.121,.08,.46,alloy);
          panel(u-.07,.86,B+.131,.07,1.12,steel);
        }
        if(i>0)box(u-win*.5,.225,B+.114,.11,2.38,.147,steel);
        panel(u,2.255,B+.127,win*.5,.073,0xeff5d9);
        panel(u,2.08,B+.092,win-.139,.153,i%2?0xf5b675:0xabe6ef);
        panel(u,.61,B+.096,win-.09,.08,alloy);
      }
      box(0,2.62,B+.33,L-.63,.25,1.02,steel,true);
      panel(0,2.68,B+.849,L-.73,.099,accent);
      box(0,0,B+.54,L+.45,.168,1.96,0x58666c);
      panel(0,.06,B+1.53,L+.42,.076,0x99a2a0);
      for(let i=1;i<panels;i++)f.top(i*win-(L-.92)*.5,.18,B+.81,.06,1.34,0x313e49);
      f.top(0,.185,B+1.29,L-.3,.115,0xc19a62);
      if(heroFace){
        const title=['AXIS','METRO','NOVA','ORBIT','KITE','NEXUS','S7','M2'][id];
        const signW=Math.min(L*.81,(h-4)*(title.length*6-2)/6),signH=signW/(title.length*6-2)*6;
        const y=Math.max(3.18,h-signH-1.3);
        box(0,y-.27,B+.26,signW+.54,signH+.52,.42,black,true);
        panel(0,y-.21,B+.482,signW+.31,signH+.39,0x172637);
        text(title,0,y,B+.507,signW,accent);
        panel(0,y-.31,B+.488,signW+.6,.069,accent);
        if(h>9){
          bar(-L*.42,3.23,-L*.22,4.85,B+.22,.16,accent);
          bar(-L*.34,3.23,-L*.14,4.85,B+.22,.16,accent);
        }
        for(const s of [-1,1]){
          const u=s*(L*.5-1.16);
          box(u,.15,B+.87,1.38,.4,.91,steel);
          tree(f,u,B+.87,rand(.84,1.13));
        }
      }
    }
    const height=rand(1.3,4.4);
    if(distant){
      base.box(0,h-.03,0,w*.5,.9,d*.42,0x3e5265);
      base.box(-w*.15,h+.84,0,.124,height,.124,steel);
      base.box(-w*.15,h+.85+height,0,.2,.16,.2,0xff6347,false,'lit')
    }else deckSurface(frame,b,id);
    finish((distant?'Skyline ':'Metro ')+id,{x,z,w:w+1.62,d:d+1.62,h:distant?h+1:h,deck:!distant});
  }
  for(let i=0;i<8;i++)tower(blocks[i],i);
  for(let i=8;i<blocks.length;i++){
    start();
    const b=blocks[i];
    if(b.kind)buildMetroBlock(frame,b,i);
    else battery(frame,quad,b,i);
    finish(blockName(b,i),{...b,deck:true});
  }
  // Sparse towers outside the navigable rim keep the sunset in view.
  for(let i=0;i<18;i++){
    const a=(i+.5)*TURN/18,r=rand(DECK_RADIUS,DECK_RADIUS+7);
    if(Math.abs(sin(a))<.29)continue;
    const h=rand(10,20)+(i%3===0?8:0);
    tower({x:sin(a)*r,z:cos(a)*r,w:rand(8.5,13),d:rand(7,11),h},i,true);
  }
  // Elevated intercity line and articulated train crossing the distant avenue.
  for(const side of [1,-1]){
    const z=-side*(FIELD_RADIUS+8);
    for(let j=-3;j<=3;j++){
      const x=railSpan*j,f=frame(x,z);
      start();
      for(const sign of [-1,1]){
        f.box(sign*.94,0,0,.88,7.63,1.87,steel);
        f.box(sign*.94,0,0,1.21,1.39,2.39,alloy);
      }
      f.box(0,7.41,0,4.9,.74,3.96,0x52606c,true);
      f.box(0,8.15,0,railSpan+.03,.77,4.16,0x273847,true);
      for(const sign of [-1,1]){
        f.box(0,8.76,sign*2,railSpan+.02,.29,.19,alloy);
        f.box(0,8.49,sign*2.11,railSpan-.36,.073,.076,cyan,false,'lit');
        f.box(0,8.92,sign*.8,railSpan+.01,.19,.14,steel);
      }
      finish('Transit '+side+'-'+j,{x,z,w:railSpan,d:4.2,h:9.11});
    }
    start();
    const train=frame(0,0);
    for(let car=-1;car<=1;car++){
      const u=car*5.98;
      train.box(u,.24,0,5.79,1.83,2.48,0x9eabb6,true);
      train.box(u,0,0,5.28,.33,1.9,black);
      train.box(u,2.06,0,4.9,.19,1.86,steel);
      train.panel(u,.89,1.256,5.7,.81,0x182b43);
      train.panel(u,.51,1.265,5.72,.21,0xe5853d);
      for(let k=-2;k<=2;k++)train.panel(u+k*1.06,1.03,1.274,.82,.49,car===1&&k===2?lemon:0x6cb4ca);
    }
    const unit=finish('Express '+side);
    unit.rotation.y=side===1?0:PI;unit.position.set(0,9.1,z);trains.push(unit);
  }
  // Guard rails at the perimeter and small signal cabinets on the pavement.
  for(let i=0;i<24;i++){
    const angle=i*TURN/24,x=sin(angle)*(FIELD_RADIUS+2.1),z=cos(angle)*(FIELD_RADIUS+2.1);
    start();const f=frame(x,z,angle+PI);
    f.box(0,0,0,13.2,.59,.85,0x646f76);
    f.box(0,.585,0,13.11,.17,.68,0x222c36);
    for(let k=-3;k<=3;k++)f.bar(k*1.82-.39,.11,k*1.82+.16,.57,.436,.29,k%2?amber:black);
    if(i%2===0){
      for(const s of [-1,1]){
        f.box(s*5.92,.12,0,.23,2.17,.29,steel);
        f.box(s*5.92,2.19,0,.27,.42,.33,amber,false,'lit');
      }
    }
    finish('Crash barrier '+i,{x,z,w:4,d:4,h:1.4});
  }
  for(let i=0;i<4;i++){
    const a=PI*i*.5,u=7.65,v=7.26;
    const x=cos(a)*u+sin(a)*v,z=-4.5-sin(a)*u+cos(a)*v;
    const f=frame(x,z,a);
    start();
    f.box(0,0,0,.42,.64,.44,black);
    f.box(0,.61,0,.13,5.98,.13,steel);
    f.box(-1.29,6.37,0,2.79,.146,.19,steel,true);
    f.box(-2.11,5.75,0,1.68,.56,.41,black,true);
    for(let k=0;k<3;k++){
      const color=k===i%2?(k?amber:0xff483d):k===2&&i%2?0x46dfc6:0x3e5355;
      const xLamp=-2.63+.52*k;
      f.panel(xLamp,5.835,.221,.397,.376,0x304050);
      f.panel(xLamp,5.88,.239,.31,.28,color);
      f.panel(xLamp-.06,6.065,.254,.127,.06,color===0x3e5355?0x72888e:0xffedb6);
      f.box(xLamp,6.212,.275,.411,.065,.205,0x324959,true);
      const reverse=frame(x,z,a+PI);
      reverse.panel(-xLamp,5.876,.225,.285,.265,color);
      reverse.panel(-xLamp,6.224,.22,.38,.043,steel);
    }
    f.box(0,.02,.86,.57,1.16,.56,0x586672);
    f.panel(0,.43,1.164,.44,.55,glass);
    f.panel(0,.73,1.18,.31,.096,cyan);
    finish('Traffic signal '+i,{x:x-1.29*cos(a),z:z+1.29*sin(a),w:i%2?1.9:3.42,d:i%2?3.42:1.9,h:6.6});
  }

  // The software model layer is composited over the original deck shadows.
  // Add a small contact patch at the pilot's feet on the asphalt overlay.
  start();
  for(let j=0;j<16;j++){
    const a=j*PI/8,b=(j+1)*PI/8;
    const p=(k,r)=>[1.82*r*sin(k),.023,1.02*r*cos(k)];
    triangle([0,.023,0],p(a,.53),p(b,.53),0x1f2531,'lit');
    quad(p(a,.53),p(a,.79),p(b,.79),p(b,.53),0x2b3341,'lit');
    quad(p(a,.79),p(a,1),p(b,1),p(b,.79),0x363e4d,'lit');
  }
  const patch=finish('Contact');patch.visible=false;
  const patchMesh=patch.children[0],positions=patchMesh.geometry.attributes.position;
  const shade=new T.BufferAttribute(new Float32Array(positions.count*4),4);
  for(let i=0;i<positions.count;i++){
    const r=Math.hypot(positions.getX(i)/1.82,positions.getZ(i)/1.02);
    shade.setXYZW(i,.002,.006,.014,r>.94?.01:r>.72?.22:r>.4?.47:.76)
  }
  patchMesh.geometry.setAttribute('color',shade);
  patchMesh.material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false});
  function fitPatch(shadow,q){
    const level=q.ground||0;
    const k=q.scale.x*(1-Math.max(0,q.position.y-level)*.16);
    shadow.position.copy(q.position).setY(level);
    shadow.scale.set(k,1,k);
    if(!level)return;
    // Seat the ring on the remaining ledge, not in the air beside it.
    for(const b of blocks){
      if(b.h!==level||Math.abs(q.position.x-b.x)>b.w*.5||Math.abs(q.position.z-b.z)>b.d*.5)continue;
      const rx=Math.min(k*1.82,b.w*.5),rz=Math.min(k*1.02,b.d*.5);
      shadow.scale.set(rx/1.82,1,rz/1.02);
      shadow.position.x=T.MathUtils.clamp(q.position.x,b.x-b.w*.5+rx,b.x+b.w*.5-rx);
      shadow.position.z=T.MathUtils.clamp(q.position.z,b.z-b.d*.5+rz,b.z+b.d*.5-rz);
      return
    }
    shadow.visible=false
  }

  const extraPatches=[];
  for(let i=0;i<12;i++){const next=patch.clone();extraPatches.push(next);root.add(next)}
  // Clip only the groups touching the swept camera-to-cockpit segment.
  // The physics boxes above stay fixed while an occluding tower is hidden.
  function obscures(b,eye,hero,margin){
    if(b.bottom&&Math.max(eye.y,hero.y+1.12)<b.bottom-.16)return false;
    const halfX=b.w*.5+margin,halfZ=b.d*.5+margin;
    const ex=eye.x-b.x,ez=eye.z-b.z;
    if(Math.abs(ex)<halfX+1.48&&Math.abs(ez)<halfZ+1.48&&eye.y<b.h+.74+margin)return true;
    const dx=hero.x-eye.x,dz=hero.z-eye.z;
    let lo=0,hi=.968;
    if(Math.abs(dx)<.00001){if(Math.abs(ex)>halfX)return false}
    else{
      const a=(-halfX-ex)/dx,c=(halfX-ex)/dx;
      lo=Math.max(lo,Math.min(a,c));hi=Math.min(hi,Math.max(a,c));
    }
    if(Math.abs(dz)<.00001){if(Math.abs(ez)>halfZ)return false}
    else{
      const a=(-halfZ-ez)/dz,c=(halfZ-ez)/dz;
      lo=Math.max(lo,Math.min(a,c));hi=Math.min(hi,Math.max(a,c));
    }
    if(lo>hi)return false;
    const dy=hero.y+1.12-eye.y;
    return eye.y+Math.min(dy*lo,dy*hi)<b.h+.14+.56*margin;
  }
  let previousTime=NaN;
  // A signed clearance band anticipates camera entry. A short hold delays
  // reappearance at corners so a sideways boost cannot strobe a tower.
  function clearance(b,eye,hero){
    if(!obscures(b,eye,hero,2.55))return 1;
    if(obscures(b,eye,hero,.43))return 0;
    let lo=.43,hi=2.55;
    for(let n=0;n<6;n++){
      const m=(lo+hi)*.5;
      if(obscures(b,eye,hero,m))hi=m;else lo=m;
    }
    let k=(lo-.43)/2.12;
    if(b.deck){
      // A wall in front of a mech at its cover stop is not between
      // the mech and the camera. Keep it solid when leaning around it.
      for(const axis of ['x','z']){
        const gap=hero[axis]-b[axis],edge=.5*(axis==='x'?b.w:b.d);
        const away=Math.sign(gap)*(eye[axis]-hero[axis]);
        if(Math.abs(gap)>edge)k=Math.max(k,Math.min(1,away/2.5))
      }
    }
    return k*k*(3-2*k);
  }
  function update(camera,hero,time=0,cpu=false,units=[],cast=null,opponent=null){
    const eye=camera.position;
    const delta=time-previousTime,reset=!Number.isFinite(delta)||delta<0||delta>.45;
    const dt=reset?0:Math.min(.14,delta);
    previousTime=time;
    for(const b of occluders){
      if(b.group.userData.breached){b.fade.value=1;continue}
      // A camera and a pilot above the same walkable plane cannot
      // cross its solid volume. In this case the sweep margin used for
      // tall walls would hide the roof right under the pilot's feet.
      if(b.deck&&eye.y>b.h+.03&&hero.y>=b.h-.001&&(!opponent||opponent.y>=b.h-.001)){
        b.hold=0;b.hidden=false;b.group.visible=true;b.fade.value=1;continue
      }
      if(reset){b.hold=0;b.hidden=false}
      // Only consider an opponent that has a clear line to the pilot.
      const pilotClear=clearance(b,eye,hero);
      const k=opponent?Math.min(pilotClear,clearance(b,eye,opponent)):pilotClear;
      if(k<=.08)b.hold=.105;
      else b.hold=Math.max(0,b.hold-dt);
      const goal=b.hold>0?0:k;
      if(cpu){
        b.hidden=b.hidden?goal<.83:goal<.25;
        b.group.visible=!b.hidden;
        b.fade.value=b.hidden?0:1
      }else{
        // Never leave a solid facade across the cockpit. Reveal gradually
        // after leaving cover. The sun continues to cast its original shadow.
        b.group.visible=true;
        const f=b.fade.value;
        b.fade.value=reset?goal:goal<f?Math.min(goal+.17,f+(goal-f)*(1-Math.exp(-56*dt))):Math.min(goal,f+dt*5.35);
      }
    }
    for(let i=0;i<trains.length;i++){
      const unit=trains[i],x=(time*9.2+34+i*39)%116-58;
      unit.position.x=i?-x:x;
      unit.visible=Math.abs(x)<45&&unit.position.distanceToSquared(eye)>13*13;
    }
    street.material=cpu?roadSoftware:materials.road;
    shadows.visible=cpu;
    for(const [i,shadow] of extraPatches.entries()){
      if(cast){
        const q=cast[i];
        shadow.visible=!!cpu&&!!q?.visible&&q.position.y-(q.ground||0)<4;
        if(shadow.visible)fitPatch(shadow,q)
        continue;
      }
      const e=units[i];
      shadow.visible=!!cpu&&!!e?.alive&&e.mesh.position.y<4;
      if(shadow.visible){
        shadow.position.copy(e.mesh.position).setY(0);
        shadow.scale.setScalar(e.size*(1-shadow.position.distanceTo(e.mesh.position)*.16))
      }
    }
    patch.visible=!cast&&!!cpu&&hero.y<2.4;
    if(patch.visible){
      patch.position.set(hero.x,0,hero.z);
      patch.scale.setScalar(1-.12*Math.max(0,hero.y));
    }
    root.updateMatrixWorld(true);
  }
  root.updateMatrixWorld(true);
  return {root,update,blocks};
}
