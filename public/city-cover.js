// World-space details for the collision roofs. The topmost inlay is only
// 8 mm above the support plane, beneath both renderers' contact shadows.
const dark=0x192635,rail=0x435361,lip=0x92a3a9,paint=0xd7dfd6;
const warning=0xe6a444,lamp=0xffcc70;
export function deckSurface(frame,b,id){
  const {x,z,w,d,h}=b,small=id>=8;
  const deck=frame(x,z);
  const nx=small?3:4,nz=small?1:3;
  const sx=(w-.4)/nx,sz=(d-.4)/nz;
  const colors=[0x4e626e,0x495c69,0x50646f,0x4a5e69];
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const u=sx*(i-(nx-1)/2),v=sz*(j-(nz-1)/2);
    deck.top(u,h-.012,v,sx-.046,sz-.046,colors[(i+3*j+id)%4]);
    // Recessed maintenance panels replace the solid equipment which used
    // to intersect the pilot's feet and block the view along the deck.
    if((i===0||i===nx-1)&&j===(nz-1)/2){
      deck.top(u,h-.006,v,.58*sx,.76*sz,dark);
      for(let k=-2;k<=2;k++)deck.top(u,h,v+k*.135*sz,.53*sx,sz*.073,rail)
    }
  }
  for(let side=0;side<4;side++){
    const {panel,top}=frame(x,z,side*Math.PI/2);
    const len=side%2?d:w,edge=(side%2?w:d)*.5;
    const mark=Math.min(.95,len*.24);
    // Silver cap and a shadow rebate immediately below the grip line.
    top(0,h,edge-.094,len-.02,.188,lip);
    panel(0,h-.27,edge+.034,len-.08,.088,dark,'stone');
    panel(0,h-.12,edge+.036,len-.07,.112,lip,'stone');
    for(const sign of [-1,1]){
      const u=sign*(len*.5-mark*.5-.11);
      top(u,h+.008,edge-.157,mark,.297,warning);
      panel(u,h-.225,edge+.044,mark,.219,warning,'stone');
      panel(u,h-.165,edge+.051,mark*.66,.098,lamp);
      if(len>3.5)top(sign*(len*.5-mark-.425),h+.004,edge-.299,.52,.13,paint)
    }
    if(!small){
      top(0,h-.002,edge-.66,len-1.45,.088,paint);
      top(0,h+.003,edge-.66,len*.24,.19,warning)
    }
  }
}

// Each rib wraps a complete panel, so an end-on battery remains readable.
// Return folds catch the light and cast against the darker armoured inset.
export function battery(frame,quad,b,id){
  const {x,z,w,d,h}=b;
  const skin=id%2?0x9c573d:0x476877,cap=id%2?0xd28c62:0x87a7b4;
  const base=frame(x,z);
  base.box(0,0,0,w,h-.029,d,dark);
  for(let side=0;side<4;side++){
    const {p,panel,bar,text}=frame(x,z,side*Math.PI/2);
    const len=side%2?d:w,v=(side%2?w:d)*.5;
    const count=Math.max(1,Math.floor(len/2.35)),bay=(len-.4)/count;
    const limit=len*.5-.16;
    for(let i=0;i<count;i++){
      const mid=(i-(count-1)*.5)*bay;
      const a=mid-bay*.5+.042,c=mid+bay*.5-.042;
      const lo=.29,hi=h-.34,r=Math.min(bay*.13,.18);
      // Raised rim with folded, splayed ends and a recessed central face.
      panel(mid,lo,v+.022,c-a,hi-lo,skin,'stone');
      for(const sign of [-1,1]){
        const outside=sign<0?a:c,inside=outside-sign*r;
        const col=sign<0?cap:rail;
        const edge=(u,y,z)=>p(u,y,v+z);
        const A=edge(outside,lo,.026),B=edge(inside,lo+r,.103);
        const C=edge(inside,hi-r,.103),D=edge(outside,hi,.026);
        if(sign<0)quad(A,B,C,D,col);else quad(D,C,B,A,col)
      }
      panel(mid,lo+r,v+.103,c-a-2*r,hi-lo-2*r,skin,'stone');
      const bw=c-a-2*r-.11;
      panel(mid,.84,v+.111,bw,h-1.77,id%2?0x693e35:0x283d51,'stone');
      panel(mid,h-1.11,v+.12,bw,.18,rail,'stone');
      if(i===0&&bay>1.64){
        // Stencilled municipal bank number, 01–12, distinct from warnings.
        text(String(id-7).padStart(2,'0'),mid,h*.53,v+.126,Math.min(1.12,bw*.83),0xb9c6bf);
      }else{
        for(let j=0;j<6;j++)panel(mid,h-1.34-j*.17,v+.126,bw*.79,.098,dark);
      }
      const n=Math.floor(bw/.29);
      for(let j=0;j<n;j++){
        const u=mid-.102+.28*(j-(n-1)/2);
        bar(u,.51,u+.21,.78,v+.123,.136,warning,'stone')
      }
    }
    // Two-metre surveying bands share the spacing of the tower corners.
    for(const s of [-1,1]){
      panel(s*limit,.13,v+.039,.104,h-.39,lip,'stone');
      for(let y=2;y<h-.38;y+=2)panel(s*limit,y-.079,v+.128,.28,.158,paint)
    }
    panel(0,.093,v+.075,len-.2,.097,rail,'stone')
  }
  deckSurface(frame,b,id)
}

// A shadow is the swept footprint of the actual cover, using the same
// direction as District 9's key light. Short spans avoid near-plane losses
// in the software rasterizer when the camera slides around a corner.
export function streetShadows(blocks,quad){
  for(const {x,z,w,d,h} of blocks){
    const dx=-.61*h,dz=1.03*h;
    const l=x-.5*w,a=z-.5*d,b=z+.5*d;
    const rows=Math.ceil(h/3);
    for(const [sx,sz,width,depth] of [[l,a,0,d],[l,b,w,0]]){
      const count=Math.ceil((width+depth)/4);
      const point=(i,j)=>[sx+i*width/count+j*dx/rows,.020,sz+i*depth/count+j*dz/rows];
      for(let i=0;i<count;i++)for(let j=0;j<rows;j++){
        quad(point(i,j),point(i,j+1),point(i+1,j+1),point(i+1,j),0x0c1831,'shade')
      }
    }
  }
}

// Shared mipmapped steel finish. Vertical water streaks and short scratches
// are baked once, then projected in metres so adjacent panels keep the grain.
export function millFinish(T){
  const n=128,bytes=new Uint8Array(n*n*4);
  let key=13245;
  const noise=()=>((key=Math.imul(key,1664525)+1013904223)>>>0)/4294967296;
  const streaks=Array.from({length:n},()=>noise()**5);
  for(let j=0;j<n;j++){
    const brush=noise()*10;
    for(let i=0;i<n;i++){
      const damp=streaks[i]*(.56+.41*Math.sin(j*Math.PI/64+streaks[i]*5));
      const v=Math.min(255,214+brush+noise()*26-damp*33);
      const k=(j*n+i)*4;
      bytes[k]=v;bytes[k+1]=v;bytes[k+2]=Math.min(255,v+3);bytes[k+3]=255
    }
  }
  const map=new T.DataTexture(bytes,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map
}

export function steelUV(position){
  const uv=new Float32Array(position.length/3*2);
  let n=0;
  for(let j=0;j<position.length;j+=9){
    const flat=position[j+1]===position[j+4]&&position[j+1]===position[j+7];
    for(let k=j;k<j+9;k+=3){
      uv[n++]=(flat?position[k]:position[k]+position[k+2])*.53;
      uv[n++]=position[k+(flat?2:1)]*.53
    }
  }
  return uv
}
