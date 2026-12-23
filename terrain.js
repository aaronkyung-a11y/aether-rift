import {FIELD_RADIUS,DECK_RADIUS,FIELD_SPAN} from './field.js';
import {makeDeck} from './deck.js';
import {zoneGround} from './zone-grounds.js';

const tau=2*Math.PI,cos=Math.cos,sin=Math.sin;
// The paintings have a shared 100-unit artboard. Move physical scenery
// by the change in rim radius so the player still sees life-size details.
const shift=DECK_RADIUS-49;
function rng(n){
 return (a=0,b=1)=>{
   n=(Math.imul(1664525,n)+1013904223)>>>0;
   return a+(b-a)*(n/4294967296);
 };
}
export function ground(zone,size,canvas){
 const surface=paint(zone,size,canvas);
 // Inset runway marks on the real movement limit, independent of the
 // artboard size. The long double notch points back into the play area.
 const c=surface.getContext('2d');
 c.save();c.translate(size*.5,size*.5);c.scale(size/FIELD_SPAN,size/FIELD_SPAN);
 const tint=['#ffc075','#efffff','#ffd07a','#b8ecff','#ffe1b4','#96efff','#ffc964','#f3dbff'][zone];
 for(let i=0;i<72;i++){
   c.rotate(tau/72);
   c.fillStyle='#09142395';c.fillRect(-1.54,FIELD_RADIUS-.25,3.08,.5);
   c.fillStyle=tint+'d0';c.fillRect(-1.45,FIELD_RADIUS-.11,2.9,.22);
   if(i%3===0)for(const side of [-1,1]){
     c.save();c.scale(side,1);c.translate(0,FIELD_RADIUS-1.52);c.rotate(.53);
     c.fillStyle='#10192588';c.fillRect(-.17,-.23,1.39,.47);
     c.fillStyle=tint;c.fillRect(0,-.1,1.13,.2);c.restore()
   }
 }
 c.restore();return surface
}
function paint(zone,size,canvas){
 if(zone>=4)return zoneGround(zone,size,canvas);
 if(!zone)return makeDeck(size,canvas);
 const ice=zone===1,r=rng(27109+zone),jitter=rng(75331+zone),s=canvas||document.createElement('canvas');
 s.width=s.height=size;
 const c=s.getContext('2d',{alpha:false});
 c.translate(size*.5,size*.5);c.scale(size*.01,size*.01);
 const fill=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
 function line(w,col){c.lineWidth=w;c.strokeStyle=col;c.stroke()}
 function path(ps){
   c.beginPath();c.moveTo(...ps[0]);
   for(let i=1;i<ps.length;i++)c.lineTo(...ps[i]);
 }
 function pool(x,y,w,h,angle,col){
   c.save();c.translate(x,y);c.rotate(angle);c.scale(w,h);
   const g=c.createRadialGradient(0,0,.025,0,0,1);
   g.addColorStop(0,col);g.addColorStop(1,'transparent');
   fill(-1,-1,2,2,g);c.restore();
 }
 // Clip a polygon at the perpendicular bisector of each pair of seeds.
 // Sharing the fault line between neighbouring cells avoids regular tiles.
 function cells(spacing,draw){
   const n=Math.ceil(52/spacing)+2,points=[];
   for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)
     points.push([(i+r(-.45,.45))*spacing,(j+r(-.45,.45))*spacing]);
   for(let k=0;k<points.length;k++){
     const [x,y]=points[k];if(x*x+y*y>(51+spacing)**2)continue;
     let p=[[-60,-60],[60,-60],[60,60],[-60,60]];
     for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
       const other=points[k+i*(n*2+1)+j];if(!other||(!i&&!j))continue;
       const dx=other[0]-x,dy=other[1]-y,mid=x*dx+y*dy+(dx*dx+dy*dy)*.5;
       let a=p[p.length-1],da=a[0]*dx+a[1]*dy-mid;
       const q=[];
       for(const b of p){
         const db=b[0]*dx+b[1]*dy-mid;
         if((da<=0)!==(db<=0)){
           const u=da/(da-db);q.push([a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u]);
         }
         if(db<=0)q.push(b);a=b;da=db;
       }
       p=q;
     }
     draw(x,y,p);
   }
 }
 const cold=['#325376','#254166','#38638b','#274f70','#355e83','#4a7190'];
 const hot=['#241e23','#332b2b','#2e2529','#292127','#251e24','#343034'];
 const colors=ice?cold:hot;
 fill(-50,-50,100,100,ice?'#3a91bc':'#b73a18');
 c.lineJoin='round';
 cells(ice?8.8:5.6,(x,y,ps)=>{
   const color=colors[Math.floor(r(0,6))],inset=r(ice?.975:.94,.999);
   // Shared edge samples keep the same fault on both sides. The long
   // crystal plates shear less than the rapidly cooling volcanic crust.
   const p=[];
   for(let i=0;i<ps.length;i++){
     const [a,b]=ps[i],[d,e]=ps[(i+1)%ps.length];
     const length=Math.hypot(d-a,e-b),n=Math.max(1,Math.round(length/(ice?.88:.54)));
     for(let j=0;j<n;j++){
       const u=a+(d-a)*j/n,v=b+(e-b)*j/n;
       const amp=(ice?.124:.174)*sin(Math.PI*j/n);
       p.push([x+(u-x)*inset+amp*(sin(v*3.8+u*2.2)+.52*sin(u*9-v)),
               y+(v-y)*inset+amp*(cos(v*6.3-u*2.1)+.53*cos(v+u*11))]);
     }
   }
   const g=c.createLinearGradient(x-3,y-4,x+3,y+4);
   g.addColorStop(0,ice?'#5888a2':'#533932');g.addColorStop(.32,color);g.addColorStop(1,ice?'#193a61':'#1d1b21');
   path(p);c.closePath();c.fillStyle=g;c.fill();
   line(ice?.076:.073,ice?'#98d9e877':'#853924');
   const lip=jitter(ice?.68:.76,.91), bevel=p.map(([u,v])=>{
     const f=lip+jitter(-.094,.069);
     return [x+(u-x)*f,y+(v-y)*f];
   });
   for(let j=0;j<p.length;j++){
     const k=(j+1)%p.length,a=p[j],b=p[k];
     const lit=b[0]-a[0]>b[1]-a[1];
     path([a,bevel[j],bevel[k],b]);c.closePath();
     c.fillStyle=lit?(ice?'#bcffff26':'#bb866224'):'#07122651';c.fill();
     if(jitter()<.36){path([a,b]);line(.064,ice?'#a0dee4a3':'#f5873c99')}
   }
   // Crush fragments and trapped air catch a sliver of light on one edge.
   for(let j=0;j<8;j++){
     const q=bevel[Math.floor(jitter(0,p.length))],dx=jitter(-.19,.19),dy=jitter(-.21,.21);
     const a=[q[0]+dx,q[1]+dy],b=[a[0]+jitter(.15,.57),a[1]+jitter(-.17,.17)];
     path([a,b,[a[0]+jitter(-.18,.19),a[1]+jitter(.13,.44)]]);
     c.fillStyle=ice?'#b6e9f42c':'#110c1599';c.fill();
     path([a,b]);line(.067,ice?'#8fd9f572':'#aa80605a')
   }
 });
 // Caustics under the ice and clouded ash on basalt.
 for(let j=0;j<320;j++){
   const x=r(-50,50),y=r(-50,50);
   pool(x,y,r(1.2,11),r(.2,5),ice?r(-.6,.1):r(0,tau),
     ice?(r()<.57?'#81bfcd4f':'#131936b7'):(r()<.66?'#100e15ce':'#c6835230'));
 }
 function fissure(x,y,theta,length,w,branch){
   const points=[[x,y]];let angle=theta;
   for(let j=0;j<length;j++){
     angle=angle*.56+theta*.44+r(-.67,.67);
     const l=r(.27,1.55);
     x+=cos(angle)*l;y+=sin(angle)*l;points.push([x,y]);
     if(branch&&r()<.18)fissure(x,y,angle+(r()<.5?-1.1:1.1),r(3,16),w*.32,false);
   }
   if(branch){
     // Offset translucent walls under the glacier. A dark crust lip above
     // the lava makes the orange vein look recessed rather than painted on.
     const lip=points.map(([u,v],j)=>{
       const depth=w*(1.3+1.55*sin(Math.PI*j/points.length)+jitter(-.54,.54));
       return [u+depth*(ice?.54:.18),v+depth*(ice?1:.44)]
     });
     path(lip);line(w*5,ice?'#14235d46':'#100d17b8');
     line(w*1.85,ice?'#0d305ca0':'#281516da');
     line(w*.46,ice?'#42b1d187':'#bd5b2267');
     for(let i=1;i<points.length;i++){
       const a=points[i-1],b=points[i];
       path([a,b,lip[i],lip[i-1]]);
       c.fillStyle=ice?(i%4?'#1b84b6a6':'#53bddbba'):(i%4?'#de450796':'#911b01bc');c.fill();
       if(i%3===0){path([a,lip[i-1]]);line(w*.56,ice?'#99faff85':'#fc7b209a')}
     }
   }
   path(points);
   line(w*6,ice?'#57e9ff14':'#ff480020');
   line(w*2.7,ice?'#062d569d':'#ed23056b');
   line(w,ice?'#75cfe7':'#f1650b');line(w*.39,ice?'#bde8f2':'#ffcf71');
   if(branch)for(let i=1;i<points.length;i+=3){
     const [u,v]=points[i],s=jitter(.47,1.42);
     pool(u,v,s,s*.79,0,ice?'#8ffaff45':'#ff731968');
   }
 }
 for(let j=0;j<(ice?28:43);j++){
   const angle=r(0,tau),a=r(14,52);
   fissure(a*sin(angle),a*cos(angle),angle+1.8,r(9,34),r(.073,ice?.21:.35),true);
 }
 if(ice){
   // A bank of windswept snow partially covers the fissures at the rim.
   for(let i=0;i<135;i++){
     const a=i*tau/135,d=r(43,49);
     pool(d*cos(a),d*sin(a),r(4,16),r(2,7),-.2,'#9fc4dcc4');
   }
   for(let i=0;i<48;i++){
     const x=r(-44,44),y=r(-44,44);
     pool(x,y,r(2,11),r(.17,1.3),-.2,'#b0daf184');
   }
   // A veil of auroral color reflected under the wind-scoured ice.
   pool(-6,-6,9,60,.06,'#53bed138');
   pool(15,2,6,58,-.19,'#975bc327');
 }else{
   // Glowing caldera lip with incandescent stones, then the cooler crust.
   const g=c.createRadialGradient(0,0,39,0,0,49);
   g.addColorStop(0,'#ff350000');g.addColorStop(.7,'#ef2b0055');
   g.addColorStop(.87,'#ff5401');g.addColorStop(1,'#ffcc50');
   fill(-50,-50,100,100,g);
   for(let i=0;i<550;i++){
     const a=i*tau/550,d=r(45.5,50);
     pool(d*cos(a),d*sin(a),r(.3,1.7),r(.4,2),a,'#311b1a');
   }
 }
 // A fixed-size noise tile supplies both high-frequency grit and larger speckle.
 const grain=document.createElement('canvas');grain.width=grain.height=256;
 const gc=grain.getContext('2d'),pixels=gc.createImageData(256,256);
 for(let i=0;i<pixels.data.length;i+=4){
   const v=r()<.5?255:0;
   pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;pixels.data[i+3]=r(0,v?(ice?53:37):112);
 }
 gc.putImageData(pixels,0,0);
 for(const n of [1,4,8]){
   c.globalAlpha=n===8?.34:.27;
   for(let i=0;i<n;i++)for(let j=0;j<n;j++)c.drawImage(grain,100*i/n-50,100*j/n-50,100/n,100/n);
 }
 c.globalAlpha=1;
 for(let j=0;j<4400;j++){
   const x=r(-49,49),y=r(-49,49),l=r(.02,ice?.49:.17);
   fill(x,y,l,r(.025,.085),ice?(j%5?'#93deff36':'#c4e5f48e'):(j%4?'#12111b88':'#ff882151'));
 }
 // Long striations score the glacier. On basalt these become short
 // ridges of cooled magma with an adjacent dark side and rusted rim.
 for(let i=0;i<128;i++){
   c.save();c.translate(r(-48,48),r(-48,48));c.rotate(ice?r(-.42,-.19):r(0,tau));
   const length=ice?r(1.4,8):r(.2,1.8);
   for(let j=0;j<12;j++){
     const x=r(-1,.4),y=r(-.72,.72),len=length*r(.28,1),w=r(.03,.099);
     fill(x,y,len,w,ice?'#09244439':'#100e164c');
     fill(x+.05,y+w,len*.84,w*.84,ice?'#92d6ee2d':'#bf805523');
   }
   c.restore();
 }
 // Anchors on the periphery give the pilot a range reference even on ice.
 for(let i=0;i<48;i++){
   c.rotate(tau/48);
   fill(-.19,43.62,.38,.95,'#0c192451');
   fill(-.09,43.77,.18,.62,ice?'#bae2ed':'#efa247');
   if(i%3===0)for(let j=0;j<3;j++){
     const y=41.84-j*.38;path([[-.58,y+.32],[0,y],[.58,y+.32]]);
     line(.13,ice?'#98ffe8':'#ffab48');
   }
 }
 c.resetTransform();return s;
}

// Small static triangular meshes are reused by both renderers. Jagged facets
// lean away from the deck, safely beyond the full camera orbit.
export function formations(zone){
 if(zone>=4)return landmarks(zone);
 const r=rng(zone*19477),ice=zone===1,groups=[];
 const palette=ice?['#32658b','#508eb6','#225178','#4378ac','#6eb6d6','#5b97aa']:
                   ['#271d25','#3e2929','#573029','#201923','#4d3031','#392326'];
 function rock(a,radius,w,h){
   radius+=shift;
   const n=5,b=[],m=[],faces=[],x=sin(a)*radius,z=cos(a)*radius;
   const u=r(-.4,.4)*h,v=r(-.18,.18)*h,spin=r(0,tau);
   for(let i=0;i<n;i++){
     const theta=tau*i/n+spin,dx=w*cos(theta),dz=w*sin(theta);
     b.push([x+dx,0,z+dz]);
     m.push([x+dx*r(.45,.83)+u*.62,h*r(.49,.84),z+dz*r(.46,.85)+v*.62]);
   }
   const tip=[x+u,h,z+v];
   for(let i=0;i<n;i++){
     const j=(i+1)%n;
     const shade=palette[Math.floor(r(0,6))],cap=ice?(r()<.64?'#9dcce2':'#83b9d0'):(r()<.28?'#8d4832':shade);
     const tilt=sin((i+.5)*tau/n+spin);
     const rockColor=parseInt(shade.slice(1),16);
     const tint=k=>'#'+[16,8,0].map(bit=>Math.min(255,Math.round(((rockColor>>bit)&255)*k)).toString(16).padStart(2,'0')).join('');
     // Cooler recessed facets and a bevel at the upper ridge catch the sky.
     // Split the physical facet instead of overlaying a coplanar glowing
     // triangle. The lower vein tapers and the shoulder catches the light.
     const seam=r()<.36;
     if(seam){
       const blend=(p,q,f)=>p.map((v,j)=>v+(q[j]-v)*f);
       const toe=blend(b[i],b[j],ice?.043:.108),near=blend(m[i],m[j],ice?.118:.047);
       const line=ice?'#77c7e7':'#bc431c';
       faces.push([b[i],toe,m[i],line],[toe,near,m[i],ice?'#99e1ec':'#f57a2b'],
                  [toe,b[j],near,tint(.8-.16*tilt)],[b[j],m[j],near,tint(.96-.17*tilt)]);
     }else faces.push([b[i],b[j],m[i],tint(.8-.16*tilt)],[b[j],m[j],m[i],tint(.96-.17*tilt)]);
     if(h>2.5){
       const bevel=p=>p.map((v,j)=>v*.58+tip[j]*.42),a=bevel(m[i]),c=bevel(m[j]);
       faces.push([m[i],m[j],a,tint(1.12-.12*tilt)],[m[j],c,a,tint(1.2-.12*tilt)],[a,c,tip,cap]);
     }else faces.push([m[i],m[j],tip,cap]);

   }
   groups.push({x,y:h*.5,z,h,w,faces});
 }
 for(let j=0;j<32;j++){
   const a=tau*(j+r(-.36,.36))/32,h=r(3,ice?13:10),d=r(74,87);
   const count=r()<.33?3:2;
   for(let k=0;k<count;k++)
     rock(a+.045*k,d-r(0,4),r(2.7,6),h*(k===0?1:r(.28,.7)));
 }
 for(let j=0;j<61;j++)rock(tau*(j+r(-.39,.39))/61,r(50,55),r(2.2,5.6),r(.3,1.5));
 return groups;
}
// Near bank, reflected glow and distant haze on the outer shelf.
const bands=[[0x141925,0x141925,0x141925,0x141925],
  [0x89bad4,0x5592ba,0x30567a,0x283e63],
  [0xff941b,0xc34616,0x852b1e,0x562729],
  [0x141925,0x141925,0x141925,0x141925],
  [0x86543f,0x734237,0x955740,0xb87450],
  [0x122736,0x183847,0x1a4453,0x366677],
  [0x43475b,0x383d52,0x34374b,0x5b6072],
  [0x211831,0x191328,0x281d45,0x452b68]];
export function shelfColor(zone,d){
  const t=Math.min(2.99999,Math.max(0,d)*3),i=Math.floor(t),f=t-i;
  const a=bands[zone][i],b=bands[zone][i+1];
  const c=n=>Math.round(((a>>n)&255)*(1-f)+((b>>n)&255)*f);
  return (c(16)<<16)|(c(8)<<8)|c(0);
}

// Static landmarks beyond the combat radius. The two renderers consume the
// same tessellation, including the contact patches and small guidance lamps.
// Positions of adjoining sections are expressed in a tangential frame:
// [along the shore, elevation, outward from the middle of the map].
function landmarks(zone){
 const rand=rng(48613*zone),groups=[];
 const hex=n=>'#'+n.toString(16).padStart(6,'0');
 const shade=(n,f)=>hex([16,8,0].reduce((a,b)=>a|(Math.min(255,Math.round(((n>>b)&255)*f))<<b),0));
 const mix=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u);
 function site(angle,radius){
   radius+=shift;
   const s=sin(angle),c=cos(angle),faces=[];
   const local=([x,y,z])=>[(radius+z)*s+x*c,y,(radius+z)*c-x*s];
   const item={x:radius*s,y:0,z:radius*c,bound:1,faces};
   groups.push(item);
   function poly(vertices,tint){
     const rgb=typeof tint==='number'?hex(tint):tint;
     const pts=vertices.map(local);
     for(const [x,y,z] of pts)item.bound=Math.max(item.bound,Math.hypot(x-item.x,y,z-item.z));
     for(let j=2;j<pts.length;j++)faces.push([pts[0],pts[j-1],pts[j],rgb]);
   }
   // Tapered modules with independently shifted top rings for leaning
   // struts, broken rail sections and non-vertical retaining walls.
   function slab(x,y,z,w,h,d,color,shift=0,taper=1,lean=0){
     const layer=(x,y,z,r)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[x+a*r*w*.5,y,z+b*r*d*.5]);
     const lower=layer(x,y,z,1),upper=layer(x+shift,y+h,z+lean,taper);
     for(let j=0;j<4;j++){
       const i=(j+1)%4;
       poly([lower[j],lower[i],upper[i],upper[j]],shade(color,[.97,.74,.61,1.16][j]));
     }
     poly(upper,shade(color,1.38));
     if(y>0)poly(lower,shade(color,.54));
   }
   // Uniform-width bars, braces, dish feeds and mast antennas.
   function rod(a,b,w,tint,lit=false){
     const [dx,dy,dz]=b.map((p,i)=>p-a[i]);
     const h=Math.hypot(dx,dy),l=Math.hypot(h,dz);
     const x=h>1e-6?dy/h:1,y=h>1e-6?-dx/h:0;
     const side=(p,k)=>[p[0]+x*w*k,p[1]+y*w*k,p[2]];
     const cross=(p,k)=>[p[0]-dz*y/l*w*k,p[1]+dz*x/l*w*k,p[2]+(dx*y-dy*x)/l*w*k];
     for(const [edge,f] of [[side,1],[cross,lit?1:.74]])poly([edge(a,-.5),edge(a,.5),edge(b,.5),edge(b,-.5)],shade(tint,f));
   }
   function sign(x,y,z,w,h,color){
     poly([[x-w*.5,y,z],[x+w*.5,y,z],[x+w*.5,y+h,z],[x-w*.5,y+h,z]],color);
   }
   function shadow(x,z,w,d,ink){
     const loop=Array.from({length:12},(_,i)=>[x+w*cos(i*tau/12),-.009,z+d*sin(i*tau/12)]);
     poly(loop,ink);
   }
   function rock(x,z,w,h,grey=false){
     const spin=rand(0,tau),dx=rand(-.31,.31)*w;
     const widths=rand(.75,1.19),shoulder=rand(.47,.68);
     const aw=rand(.84,1.1),split=rand(.195,.39);
     const profile=grey?[[0,1],[.71,.76],[1,.31]]:
       [[0,1],[split,.71],[split+.065,shoulder],[split+.078,shoulder+.046],
        [.79,.51*aw],[.87,.52*aw],[.97,.46*aw],[1,.38*aw]];
     const outline=Array.from({length:7},(_,i)=>[cos(i*tau/7+spin)*rand(.76,1.13),sin(i*tau/7+spin)*rand(.75,1),rand(.92,1.02)]);
     const walls=grey?[0x454558,0x73788c]:[0x754538,0x95523c,0xca805e,0x7a3f33,0x9a5036,0xc6825c,0xba7651];
     let last;
     for(const [k,[y,r]] of profile.entries()){
       const loop=outline.map(([u,v,q])=>[x+u*w*r*widths+dx*y,y*h*q,z+v*w*.76*r]);
       if(last)loop.forEach((p,i)=>{
         const n=(i+1)%loop.length;
         const gain=(grey?.59:.72)+(.31+.35*cos((i+.5)*tau/loop.length+spin+angle+.5))*(grey?1.3:1);
         const tone=shade(walls[k-1],gain);
         poly([p,loop[n],last[n],last[i]],tone);
         // Narrow, tapering streaks of oxide and fluted erosion on the
         // sunward wall give scale to the otherwise sheer sandstone faces.
         if(!grey&&h>7&&k===4&&p[0]<loop[n][0]){
           const face=(a,b,u)=>{const t=mix(a,b,u);t[2]-=.045;return t};
           const f=rand(.08,.64);
           const l=face(p,loop[n],f),r=face(p,loop[n],f+rand(.05,.29));
           const b=face(last[i],last[n],f-.03);
           poly([l,r,b],shade(walls[k-1],gain*1.17));
           poly([r,b,face(last[i],last[n],f+.18)],shade(walls[k-1],gain*.87));
           const d=rand(.46,.8),e=rand(.15,.26);
           const end=(u,v)=>face(mix(p,last[i],v),mix(loop[n],last[n],v),u);
           poly([end(0,d),end(1,d-.04),end(1,d-.06),end(0,d-.036)],shade(walls[k-1],gain*.71));
           poly([end(.26,e),end(1,e-.01),end(1,e+.027),end(.26,e+.008)],shade(walls[k-1],gain*1.26));
         }
       });
       last=loop;
     }
     poly(last,grey?0x9297a7:0xd18b5f);
   }
   return {poly,slab,rod,sign,shadow,rock};
 }
 if(zone===4){
   // Sandstone buttes and a collapsed ore conveyor. Tall silhouettes are
   // spaced away from the centre sightline and leave open views of the sky.
   for(let j=0;j<15;j++){
     const a=(j+rand(.21,.78))*tau/15;
     const {rock,shadow}=site(a,rand(72,82)),h=rand(j%3?6:13,j%3?16:24),w=rand(6,12);
     shadow(1,0,w*1.3,w*.75,0x633b33);
     rock(0,0,w,h);rock(-w*.66,-w*.24,w*rand(.41,.82),h*rand(.35,.79));
   }
   for(let j=0;j<8;j++){
     const th=(j+.58)*tau/8,{slab,rod,sign,shadow,poly}=site(th,rand(56,63));
     const h=[9,5,13,6,11,3,8,11][j],reach=rand(6,13),drop=rand(1.6,h*.82);
     shadow(1,.8,5.8,2,0x512f2b);
     slab(0,0,0,5.7,1.4,3.6,0x665150,0,.76);
     for(const k of [-1,1]){
       rod([k*1.81,1,-.86],[k*.88,h,-.86],.43,0x44363a);
       rod([k*1.58,1,1],[k*.95,h,1],.44,0x63413d);
       rod([k*1.44,1.5,-.87],[-k*.92,h-.25,-.87],.22,0x99604d);
     }
     slab(0,h,0,4.6,.68,3,0x643c33);
     sign(0,h+.15,-1.55,3.8,.16,0xfca253);
     // An exposed lattice of steel in the twisted end sections.
     for(const offset of [0,1.4]){
       const b=[reach,h-drop+offset,1];
       rod([-3,h+offset,0],b,.37,0x49393a);
     }
     for(let n=0;n<7;n++)rod(mix([-3,h,0],[reach,h-drop,1],n/7),
       mix([-3,h+1.4,0],[reach,h-drop+1.4,1],(n+1)/7),.21,0x88523b);
     if(j%2)for(let k=0;k<3;k++)poly([[.6+k*.74,h+.16,-.38],[1.2+k*.74,h+.16,-.38],[2.6+k*.74,h-1.5,-1.8],[2.2+k*.74,h-1.5,-1.8]],0xbe6337);
     else{
       rod([-.5,h+1.3,0],[-.5,h+4.8,0],.14,0x4e3834);
       sign(-.5,h+4.62,-.05,.28,.28,0xff5a23);
     }
   }
   for(let j=0;j<58;j++)site((j+rand())*tau/58,rand(52,64)).rock(0,0,rand(.8,3.1),rand(.38,1.66));
 }
 if(zone===5){
   // A breakwater with alternating deck lamps. Flat color is used for
   // the lights; importantly they are not additive screen-space glows.
   const piers=3*Math.round(tau*DECK_RADIUS/6.4/3);
   for(let j=0;j<piers;j++){
     const {slab,sign}=site(j*tau/piers,48.92);
     slab(0,0,0,6.34,.31,.82,0x213746);
     slab(0,.31,0,6.28,.08,.57,0x4a6570);
     sign(0,.087,-.44,3.5,.117,j%3?0x70daee:0xff974b);
   }
   for(let j=0;j<6;j++){
     const {slab,sign,rod,shadow}=site((j+.48)*tau/6,rand(68,77));
     const h=j%2?11:7;
     // Floating radar platforms and overhanging bridges.
     shadow(0,0,13,7,0x112c3c);
     slab(0,0,0,21,2.36,9,0x172432,0,1.1);
     sign(0,1,-5.02,19,.12,0x577f87);
     slab(1,2.36,0,11,h*.59,6,0x304350,.52,.74);
     slab(1,h*.59+2.36,0,14,1.2,6,0x0d202b,0,1.12);
     const y=h*.59+3.56;
     for(let k=0;k<14;k++)sign(-5.52+k,y-1,-3.385,.77,.46,k%4?0x8cd0ce:0xfed399);
     slab(1,y,0,16,.43,6.9,0x5f7680);
     slab(2,y+.43,0,6,3,4.5,0x324957,0,.64);
     slab(2,y+3.43,0,1.28,h*.88,1.25,0x15283b,0,.28);
     for(const k of [-1,1]){
       rod([k*5,y+1,-1],[2,y+3+h*.72,0],.08,0x405866);
       slab(2,y+4.28+k,0,6.6,.24,1.9,0x182733);
       sign(2+k*3.15,y+4.52+k,-1,.28,.26,0xf4472b);
     }
     const top=y+3.43+h*.88;
     slab(2,top,0,4.6,.56,.8,0x45637a);
     rod([2,top,0],[2,top+3.6,0],.1,0x475e70);
     sign(2,top+3.17,-.16,.24,.36,0xff5b34);
     for(let k=0;k<5;k++)sign(.5+k*.52,3.56,-3.04,.39,.35,0x7dd1e5);
   }
   // Broken wave crests between maintenance islands.
   for(let j=0;j<128;j++){
     const d=rand(53,88),{poly}=site(rand(0,tau),d),w=rand(1.5,7.1),height=rand(.18,1.13);
     const spine=[[-w,0,0],[-w*.16,height,.22],[w*.45,height*.34,-.15],[w,0,0]];
     for(let i=1;i<4;i++){
       const a=spine[i-1],b=spine[i];
       const edge=p=>[p[0],p[1]*.85,p[2]-.14],toe=p=>[p[0],0,p[2]-1.15];
       poly([a,b,edge(b),edge(a)],0x5e929f);
       poly([edge(a),edge(b),toe(b),toe(a)],i===2?0x276675:0x235161);
     }
   }
 }
 if(zone===6){
   // Long bands of grey regolith below raised receiver dishes and amber
   // navigation strobes. The parabolic cross-section is sampled in 3D.
   for(let j=0;j<43;j++){
     const {rock,shadow}=site((j+rand(-.26,.26))*tau/43,rand(70,83)),w=rand(3.5,11);
     shadow(0,0,w,6,0x232331);
     rock(0,0,w,rand(1.7,7),true);
     rock(w*.53,-4,w*.47,rand(1,3.6),true);
   }
   for(let j=0;j<7;j++){
     const {slab,rod,poly,sign,shadow}=site((j+.09)*tau/7,rand(57,66)),w=j%2?4.85:6.83,tilt=rand(.49,.93),twist=rand(-.79,.64);
     const dish=(r,a,alt=0)=>{
       const depth=alt+r*r*.32*w,dx=r*cos(a)*w,dy=r*sin(a)*w,v=sin(tilt)*dy-cos(tilt)*depth;
       return [cos(twist)*dx+sin(twist)*v,1.44*w+cos(tilt)*dy+sin(tilt)*depth,v*cos(twist)-dx*sin(twist)];
     };
     shadow(0,0,w*.89,w*.75,0x161925);
     slab(0,0,0,6.4,1.37,4.25,0x535866,0,.83);
     slab(0,1.37,0,3,w*1.32,.94,0x414353,0,.54);
     for(const k of [-1,1]){
       rod([k*2.4,1.36,-.7],[k*1.2,w*1.5,-.1],.34,0x8c94a2);
       sign(2.19*k,.48,-2.16,.65,.32,0xffac4a);
     }
     const focus=dish(0,0,w*.76);
     for(let i=0;i<16;i++){
       const a=i*tau/16,b=(i+1)*tau/16;
       const energy=.77+.19*sin(a+.6)+.18*cos(a+.96);
       const p=dish(1,a),q=dish(1,b),p2=dish(.58,a),q2=dish(.58,b);
       poly([p,q,q2,p2],shade(i%2?0xb6bdcd:0xa9afbd,energy));
       poly([p2,q2,dish(0,0)],shade(0x848b9d,energy));
       poly([p,q,dish(1,b,-.28),dish(1,a,-.28)],0x464b5e);
       if(i%4===0)rod(p,focus,.136,0x242d45);
     }
     rod(focus,dish(0,0,w*.63),.52,0x302e38);
     rod(focus,dish(0,0,w*.82),.32,0xff943a,true);
   }
   for(let j=0;j<35;j++){
     const {slab,sign,rock}=site(j*tau/35,rand(50,54));
     if(j%3)rock(0,0,rand(.41,2.72),rand(.54,2.24),true);
     else{
       slab(0,0,0,.56,1.62,.56,0x2e2f42,0,.68);
       sign(0,1.23,-.3,.38,.28,0xffb05d);
     }
   }
 }
 if(zone===7){
   // A fracture in the ring of a vast observatory. Pairs of sword-shaped
   // pillars guard the open arcs; the broken segments float above their bases.
   for(let j=0;j<9;j++){
     const {slab,sign,rod,poly,shadow}=site((j+.31)*tau/9,rand(69,78)),h=rand(16,27);
     shadow(0,0,15,6,0x171027);
     for(const side of [-1,1]){
       const x=side*10;
       slab(x,0,0,7,3,7,0x291f43,0,.74);
       slab(x,3,0,4.4,h*.71,4.3,0x271e3c,side*1.57,.53);
       slab(x+side*1.57,3+h*.71,0,2.32,5.2,2.24,0x51406f,-side*.82,.02);
       rod([x,3,-2.22],[x+side*1.57,3+h*.7,-1.23],.171,0xeda459,true);
       rod([x-side*.51,3,-2.22],[x+side*1.17,3+h*.7,-1.23],.21,0xbb74fb,true);
       for(let i=0;i<3;i++)sign(x,1.1+i*.49,-3.61,4.88-i,.096,0xa069ca);
     }
     for(let i=0;i<15;i++){
       if((i+j*3)%7===0||i===14)continue;
       const t=tau*i/15,u=t+tau/15-.018;
       const arc=(a,w,z=0)=>[cos(a)*w,h*.72+sin(a)*w,z];
       poly([arc(t,9),arc(u,9),arc(u,8),arc(t,8)],0x483065);
       poly([arc(t,8),arc(u,8),arc(u,7.83),arc(t,7.83)],0xc690ff);
       poly([arc(t,8),arc(u,8),arc(u,8,1.8),arc(t,8,1.8)],0x201633);
       poly([arc(t,9),arc(u,9),arc(u,9,1.8),arc(t,9,1.8)],0x655686);
     }
     if(j%3===1){
       const middle=h*.72;
       for(const side of [-1,1]){
         poly([[0,middle+4,0],[side*1.6,middle,0],[0,middle,-1.5]],side===1?0xe393ff:0x9962ed);
         poly([[0,middle-4,0],[side*1.6,middle,0],[0,middle,-1.5]],side===1?0x711dd3:0x442e81);
       }
     }
   }
   for(let j=0;j<76;j++){
     const {slab,rod}=site((j+rand(.13,.95))*tau/76,rand(51,64));
     const y=j%3?0:rand(3,12),w=rand(.56,2.85),h=rand(1.5,6.6),k=rand(-1.34,1.34);
     slab(0,y,0,w,h,w,0x3c295e,k,.075);
     rod([w*.4,y,-w*.51],[k,h+y,-w*.05],.087,0x8b55d0,true);
   }
 }
 return groups;
}
