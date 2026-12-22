// The shell, laminated visor and jaw share two splines at their boundaries.
// Every fixture is part of the existing helmet rigid body, including on release.
export function flightHelmet({T,index,slim,lamp,carbon,rubber,slate,steel,shell,detail,triangle,smoothTriangle,lathe,port}) {
  const {sin,cos,abs,exp,PI}=Math, tau=2*PI;
  const lyra=index===0,kael=index===1,rose=index===2,sol=index===3;
  const mix=(a,b,k)=>new T.Color(a).lerp(new T.Color(b),Math.max(0,Math.min(1,k))).getHex();
  const metal=0x616e83,ink=0x080d19,chrome=0xb6c7d3;
  const [enamel,accent,glaze,horizon,dusk]=[
    [0xe6e7ed,0xe1a24a,0xff8a17,0xffdf88,0x681550],
    [0x364560,0xbbcedb,0x0e6fff,0x64eaff,0x3720b3],
    [0xb51039,0xff6788,0xfe1150,0xff89b1,0x7a0ec4],
    [0x0c554d,0xedb757,0x00b6a9,0x75ffe0,0x193da1]
  ][index];
  const graphite=mix(carbon,slate,.36), chin=sol?0xe7d7b2:enamel;
  const quad=(c,a,b,d,e,side=1)=>{
    if(side===1){triangle(c,a,b,d);triangle(c,a,d,e)}
    else {triangle(c,a,d,b);triangle(c,a,e,d)}
  };
  // Reuse vertices across the material changes within a continuous surface.
  function grid(nx,ny,sample,side=1,closed=false){
    let last;
    for(let j=0;j<=ny;j++){
      const row=[];
      for(let k=0;k<=nx;k++){
        const v=k===nx&&closed?row[0]:sample(k/nx,j/ny,k,j);
        row.push(v);
        if(k&&j){
          const a=last[k-1],b=last[k],c=v,d=row[k-1];
          if(side===1){
            smoothTriangle([a.c,b.c,c.c],a,b,c);smoothTriangle([a.c,c.c,d.c],a,c,d)
          }else{
            smoothTriangle([a.c,c.c,b.c],a,c,b);smoothTriangle([a.c,d.c,c.c],a,d,c)
          }
        }
      }
      last=row;
    }
  }
  const finish=(p,c,gloss=.314,metal=.33,luma=0)=>Object.assign(p,{c,gloss,metal,luma});
  const lerp=(a,b,t)=>a+(b-a)*t;
  const gauss=x=>exp(-x*x);
  const width=kael?.275:sol?.267:.263, half=kael?1.33:sol?1.38:1.426;
  function bounds(a) {
    const u=abs(sin(a)),v=cos(a);
    const top=rose?3.759+.092*u:kael?3.765+.006*u*u:
      sol?3.778+.048*u*u:3.795+.041*u*u-.017*u;
    const low=rose?3.506+.115*u+.047*u*u:kael?3.582+.042*u*u:
      sol?3.557+.094*u*u:3.488+.148*u*u;
    return [low,top-.086*Math.max(0,-v)];
  }
  function lens(a,t,offset=0){
    const [lo,hi]=bounds(a),q=4*t*(1-t);
    const z=kael?.017:rose?.033:.027;
    const radius=width-.011+.011*t+q*.009;
    return [sin(a)*(radius+offset),lerp(lo,hi,t),z+cos(a)*(.287-.012*t+q*(kael?.022:.036)+offset)];
  }

  // A deep soft boot follows the head down into the raised neck guard,
  // closing the gap in a backward glance or a landing nod.
  shell(ink,[[3.185,.115,.108],[3.283,.121,.117],[3.358,.132,.134],[3.415,.156,.159,0,.021]],32);
  for(let n=0;n<4;n++){
    const y=3.275+n*.025,w=.125+n*.004;
    shell(n===2?metal:graphite,[[y,w,w],[y+.008,w+.006,w+.006],[y+.014,w+.006,w+.006],[y+.019,w,w]],32,-PI,tau,false);
  }
  if(slim)shell(rubber,[[3.349,.119,.134,0,.013],[3.392,.181,.211,0,.026],
    [3.517,.225,.254,0,.012],[3.671,width-.018,.262,0,.004],
    [3.749,width-.014,.261,0,-.004],[3.814,.221,.221]],40);
  else shell(rubber,[[3.367,.115,.1],[3.438,.172,.182,0,.009],[3.56,.217,.229],
    [3.674,width-.021,.248],[3.749,width-.014,.261,0,-.004],[3.814,.221,.221]],40);

  // A turned crown with smooth sweep over the brow, a recessed lower
  // lip and tapered longitudinal inlays milled along the shell.
  function cap(a,t,pad=0){
    const v=cos(a),u=sin(a),f=Math.max(0,v),h=bounds(a)[1];
    const rise=sin(t*PI*.5),span=cos(t*PI*.5);
    const y0=h+.019;
    const sweep=(kael?.056:rose?.038:sol?.028:.032)*f*f;
    const dome=(kael?.274:rose?.261:.255)+sweep*(1-rise);
    return [u*(width+.009+pad)*span,lerp(y0,kael?3.99:4.002,rise)+pad*rise,
        -.022+.039*f*(1-rise)+v*(dome+.022+pad)*span];
  }
  grid(56,14,(u,t)=>{
    const a=u*tau;
    return finish(cap(a,.996*t),mix(enamel,ink,.34*gauss(t/.16)),.278,.39)
  },1,true);
  shell(enamel,[[3.999-(kael?.012:0),.017,.017,0,-.022],[4.003-(kael?.012:0),.012,.012,0,-.022]],16);
  for(const side of [-1,1]){
    const track=(t)=>side*(lyra?.53+.27*t:rose?.88-.55*t:kael?.255+.025*t:.69+.19*t);
    const w=lyra?.084:rose?.142:kael?.139:.11;
    for(const [c,dx,h,n] of [[graphite,1,.0026,1],[accent,.64,.0043,2],[chrome,.068,.0052,1]]){
      grid(n,12,(u,t)=>{
        const v=.043+.835*t,x=track(t)+((u*2-1)*dx-(c===chrome?.54:0))*w;
        return finish(cap(x,v,h),c,.244,.56)
      })
    }
    // Lower layered wrap continuing behind the ear and around the nape.
    grid(17,6,(u,t)=>{
      const a=side*lerp(1.21,PI,u),f=Math.max(0,-cos(a));
      const start=3.436+.049*u,end=cap(a,.046)[1];
      const w=width-.045*(1-t)**2+.008*t;
      return finish([sin(a)*w,lerp(start,end,t),-.027+cos(a)*(.226+.046*t+.017*f)],
             mix(graphite,enamel,.1+.48*t),.374,.33)
    },side);
    for(const [t0,t1,c] of [[-.038,.024,ink],[.001,.029,metal],[.038,.056,accent]]){
      grid(22,1,(u,t)=>finish(cap(side*lerp(1.24,PI,u),lerp(t0,t1,t),.003),c),side)
    }
    // Flared visor stop, continuous between shell and glazing.
    const lip=kael?.039:.013;
    grid(32,4,(u,t,i,j)=>{
      const a=u*side*1.46;
      const b=lens(a,1,.005),p=cap(a,.046,.003);
      const q=b.map((k,d)=>lerp(k,p[d],t));
      q[0]+=sin(a)*.011*sin(PI*t);
      q[2]+=cos(a)*lip*sin(PI*t);
      return finish(q,[ink,slate,metal,enamel,enamel][j],.258,.42)
    },side);
  }

  // The clearcoat reflects a cool upper field against a deeply tinted
  // lower field. A transition in hue at grazing angles mimics a polariser.
  const base=mix(ink,glaze,.014);
  grid(64,30,(u,t)=>{
    const x=u*2-1,a=x*half;
    const v=t-.051*cos(1.73*a)+.035*abs(x),incidence=sin(a)**4;
    const sun=gauss((a+.53-.21*(1-t))/.57);
    const falloff=Math.min(1,Math.min(1-abs(x),t,1-t)*7.1);
    let coat=mix(base,dusk,.085*gauss((v-.76)/.23)+.12*incidence);
    coat=mix(coat,glaze,.086*gauss((v-.72)/.139)+.084*gauss((v-.16)/.083)+.18*incidence);
    coat=mix(coat,glaze,(.185+.57*sun)*gauss((v-.54)/.086));
    coat=mix(coat,horizon,(.08+.73*sun)*gauss((v-.465)/.031));
    coat=mix(coat,0xd5ecff,.23*gauss((a+.39+t*.445)/.13)*gauss((v-.73)/.17));
    coat=mix(coat,0xbde7ff,.09*gauss((a-.94+t*.126)/.178)*gauss((v-.77)/.11));
    coat=mix(ink,coat,.036+.964*falloff);
    return finish(lens(a,t),coat,.086,.29,.036)
  });
  function ribbon(lo,hi,h0,h1,color,pad,gloss=.25,luma=0){
    const count=Math.ceil(abs(hi-lo)*24);
    grid(count,1,(u,t)=>{
      const a=lerp(lo,hi,u);
      return finish(lens(a,lerp(h0,h1,t),pad),color,gloss,.42,luma)
    })
  }
  for(const [a,b,c,pad] of [[-.05,.025,rubber,.004],[.015,.036,metal,.006],[.036,.044,accent,.006],
      [.948,1.012,ink,.003],[.948,.965,steel,.004],[.931,.94,accent,.005]])
    ribbon(-half,half,a,b,c,pad);
  for(const side of [-1,1]){
    for(const [w,h,pad,c,luma] of [[1,.049,.0038,ink,0],[.968,.024,.005,horizon,.55],[.823,.017,.006,lamp,1]]){
      grid(22,1,(u,t)=>{
        const a=side*lerp(1.287,1.287-(kael?1.11:.95)*w,u);
        const v=.525+.097*u-.168*u*u+(t-.5)*h*(1-u*.98);
        return finish(lens(a,v,pad),c,.166,.23,luma)
      },-side)
    }
    // Broken reflections from two hangar strip lights follow the curve
    // of the glass. The fades are encoded as glancing-angle colour.
    const cool=0xe3f7ff;
    for(const [lo,hi,h,c] of [[-.995,-.568,.066,cool],[-1.022,-.743,.021,horizon],[.776,1.118,.037,cool]]){
      if(Math.sign(lo)!==side)continue;
      grid(8,2,(u,t)=>{
        const a=lerp(lo,hi,u);
        const v=(lo< -1?.914:lo<0?.849:.807)-(lo<0?u:1-u)*.162+(t-.5)*h*(1-.88*u);
        const strength=(lo<0?1-u:u)*(.54+.43*t);
        return finish(lens(a,v,.002),mix(0x667289,c,strength),.126,.3,.21)
      })
    }
    // Peripheral telemetry ticks oblique to the seal.
    for(let j=0;j<7;j++){
      const a=side*(.852+j*.072),h=j%3===0?.071:.039;
      grid(1,1,(u,t)=>finish(lens(a+u*.012-t*.021*side,.11+h*t,.003),j===3?lamp:accent,.168,.3,.31));
    }
  }

  // Kael and Sol share a continuous undercut, from the flexible neck
  // sleeve to the bottom seal of the glass. Each horizontal contour
  // carries its own cheek width, chin projection, and rearward sweep.
  function flightGuard(){
    const lift=kael?.093:.105;
    const rings=[
      // half-width, front z, back z, lower edge y, lift toward the ear
      [.115,.117,-.114,3.345,.040],
      [.145,.176,-.147,3.359,.067],
      [kael?.180:.170,.216,-.171,kael?3.374:3.377,.085],
      [kael?.199:.189,.244,-.185,kael?3.389:3.391,lift],
      [kael?.219:.208,.260,-.204,kael?3.408:3.407,lift+.004],
      [kael?.231:.222,.270,-.220,kael?3.430:3.424,lift],
      [kael?.249:.236,kael?.278:.285,-.238,kael?3.482:3.466,lift-.013],
      [kael?.260:.250,.295,-.255],
      [width-.010,kael?.300:.311,-.268],
      [width-.012,kael?.303:.313,-.275]
    ];
    // Blend neighbouring rings along the meridian. The last three
    // contours follow the glazing so the seal never crosses the intake.
    function surface(a,t,pad=0){
      const c=cos(a),x=sin(a),front=Math.max(0,c);
      const i=Math.min(rings.length-2,Math.floor(t)),v=t-i;
      const top=bounds(a)[0]+.09*Math.max(0,-c)**2,arch=1-front*front;
      const row=k=>{
        const [w,z,back,y,sweep]=rings[k];
        const h=k===9?top+.003:k===8?top-.014:k===7?top-.047:y+sweep*arch;
        return [x*w,h,(z+back+(z-back)*c)*.5]
      };
      const p=row(i),q=row(i+1),r=row(Math.max(0,i-1)),s=row(Math.min(9,i+2));
      const out=p.map((b,k)=>b+.5*v*(q[k]-r[k]+v*(2*r[k]-5*b+4*q[k]-s[k]+v*(3*(b-q[k])+s[k]-r[k]))));
      out[0]+=x*pad;out[2]+=c*pad;
      return out
    }
    // One shared set of vertices at the chin centre and along both
    // jawlines keeps highlights continuous as the head turns.
    grid(72,22,(u,v)=>{
      const a=(u-.5)*tau,t=v*9;
      const c=t<1?rubber:t<3?graphite:t<4?slate:t<8.42?enamel:ink;
      return finish(surface(a,t),mix(c,ink,.55*Math.max(0,-cos(a))),.33,.38)
    },1,true);
    // Return the edges of raised plates into the common backing.
    // Corner points on each side are mirrored from the same coordinate field.
    function patch(side,n,m,shape,color,depth,metalness=.42,light=0){
      const point=(u,v,d)=>{
        const [a,t]=shape(u,v);
        return surface(side*a,t,d)
      };
      const sample=(u,v)=>point(u,v,typeof depth==='function'?depth(u,v):depth);
      grid(n,m,(u,v)=>finish(sample(u,v),typeof color==='function'?color(u,v):color,.264,metalness,light),side);
      for(const [k,uv] of [[n,i=>[i,0]],[m,i=>[1,i]],[n,i=>[1-i,1]],[m,i=>[0,1-i]]]){
        for(let j=0;j<k;j++){
          const a=uv(j/k),b=uv((j+1)/k);
          quad(graphite,point(...a,-.001),point(...b,-.001),sample(...b),sample(...a),side)
        }
      }
    }
    for(const s of [-1,1]){
      // Sweep toward the receiver, tapering to a fine edge under the hinge.
      const flank=(u,v)=>[lerp(.30+.24*v,1.65-.16*v,u),lerp(3.67+1.66*u,8.21-.42*u,v)];
      patch(s,22,8,flank,(u,v)=>mix(enamel,kael?metal:0x139381,.08+.18*v), (u,v)=>.006+.008*sin(PI*u)*sin(PI*v));
      patch(s,22,1,(u,v)=>[lerp(.28,1.55,u),3.42+1.68*u+v*(.33-.22*u)],accent,.009,.62);
      patch(s,12,1,(u,v)=>[lerp(.55,1.28,u),7.66+.23*u+v*.19],graphite,.011);
      patch(s,7,1,(u,v)=>[lerp(.61,.78,u),7.68+.041*u+v*.13],lamp,.013,.33,.49);
      // Shallow relief along the cheek. The dark outer rim touches the backing.
      for(let j=0;j<2;j++){
        const bolt=(u,v)=>[.59+j*.098+.051*u,5.69+.16*v+.174*u+.015*j];
        patch(s,2,1,bolt,kael?steel:accent,.017,.51);
      }
      for(let j=0;j<3;j++){
        const slit=(u,v)=>[.83+j*.119+u*.067+v*.148,5.21+.135*j+v*(1.69-.257*j)];
        patch(s,2,4,slit,ink,(u,v)=>.016-u*.002,.22)
      }
    }
    // A low shield with a shallow central ridge replaces the projecting
    // rectangular respirator. Its vents follow the actual chin in profile.
    const shield=(u,v)=>{
      const x=u*2-1,w=lerp(.296,kael?.552:.486,v)+.014*sin(PI*v);
      return [x*w,lerp(3.04+.47*x*x,8.29-.14*x*x,v)]
    };
    const relief=(a,t)=>.011+.010*(1-Math.min(1,abs(a)/.443))*sin((t-3)*PI/5.5);
    const ridge=(u,v)=>relief(...shield(u,v));
    patch(1,24,11,shield,(u,v)=>mix(kael?enamel:chin,ink,(1-v)*.27),ridge,.45);
    for(const s of [-1,1]){
      const lip=(u,v)=>{
        const [a,t]=shield(1,v);
        return [a-.025+u*.045,t];
      };
      patch(s,1,10,lip,graphite,(u,v)=>.003+relief(...lip(u,v)),.27);
    }
    for(const side of [-1,1]){
      // Low-profile twin intakes have a solid return and a machined rim.
      for(let j=0;j<3;j++){
        const slot=(u,v)=>{
          const t=4.91+j*.92+(kael?.54:.42)*v;
          const end=kael?.31+.056*j:.25+.052*j;
          const a=lerp(.038+(2-j)*.005,end,u);
          return [a,t+(kael?-.18*u+.13*u*u:.42*u-.08*u*u)]
        };
        const profile=(u,v)=>.0025+relief(...slot(u,v));
        patch(side,9,2,slot,ink,profile,.2);
        const bevel=(u,v)=>slot(u,v*.24);
        patch(side,9,1,bevel,j===2?accent:metal,(u,v)=>profile(u,v*.24)+.0013,.62)
      }
      const line=(u,v)=>[lerp(.056,.325,u),7.79+.098*u+v*.108];
      patch(side,7,1,line,sol?0xa57842:accent,(u,v)=>.003+relief(...line(u,v)),.62)
    }
  }
  if(!slim)flightGuard();
  else{
    // The jaw has a continuous undertray around the mouthpiece.
    // Interlocking cheek plates wrap from the intake to the temple pivot.
    function jaw(a,t,pad=0){
      const up=lens(a,-.003),f=cos(a),d=sin(a);
      const lo=3.355+.096*(1-f),end=up[1]+.012;
      const w=lerp(.146,.259,sin(t*PI*.5));
      const y=lerp(lo,end,t),z=lerp(.138+.09*f,up[2],t);
      return [d*(w+pad),y,z+f*(pad+.018*sin(t*PI))];
    }
    grid(48,7,(u,t)=>finish(jaw(lerp(-1.54,1.54,u),t),graphite));
    for(const s of [-1,1]){
      for(const [h0,h1,pad,c] of [[.037,.123,.009,metal],[.122,.744,.011,chin],[.746,.806,.013,accent],[.823,.948,.012,ink]]){
        grid(26,2,(u,t)=>{
          const v=lerp(h0,h1,t),a=s*lerp(.31+.144*v,1.55+.2*v,u);
          const y=jaw(a,v,pad+.012*sin(PI*t));
          return finish(y,mix(c,ink,.29*(1-t)),.32,.395);
        },s)
      }
      // Rear cheek armour closes the triangular patch under each ear.
      const lines=[[.145,3.397,.104],[.241,3.458,.036],[.273,3.567,.038],[.275,3.594,-.078],
        [.214,3.53,-.188],[.212,3.49,-.168]];
      const fan=(col,middle,outline)=>{
        const center=middle.slice();center[0]*=s;
        const pts=outline.map(([x,y,z])=>[s*x,y,z]);
        for(let n=0;n<pts.length;n++){
          const next=pts[(n+1)%pts.length];
          if(s<0)triangle(col,center,pts[n],next);
          else triangle(col,center,next,pts[n]);
        }
      };
      fan(graphite,[.263,3.5,.01],lines);
      // A narrow trim contrasts the graphite below the ceramic jaw.
      grid(18,1,(u,t)=>{
        const a=s*lerp(.28,1.386,u),p=jaw(a,lerp(.052,.085,t),.018);
        return finish(p,accent,.227,.56)
      },s)
      for(let j=0;j<3;j++){
        grid(2,2,(u,t)=>{
          const a=s*(.739+j*.125+u*.068+t*.123);
          return finish(jaw(a,.206+t*.282,.032),t===0?steel:ink,.36,.18)
        },s)
      }
    }
    const jawY=3.492;
    shell(chin,[[3.354,.077,.057,0,.194],[3.395,.102,.064,0,.223],
      [jawY-.041,.124,.051,0,.256],[jawY,.094,.027,0,.277]],26);
    shell(ink,[[3.379,.05,.021,0,.251],[3.414,.084,.021,0,.288],
      [jawY-.036,.105,.019,0,.298],[jawY-.016,.084,.017,0,.293]],24);
    const n=3;
    for(let i=0;i<n;i++){
      const h=i/(n-1),y=lerp(3.409,jawY-.037,h),w=lerp(.04,.085,h);
      grid(10,2,(u,t)=>{
        const x=(u*2-1);
        return finish([x*w,y+.009*t+.005*x*x,.314+.01*h+.003*sin(PI*t)-.009*x*x],
          t===0?slate:t===1?metal:i===n-1?accent:chrome)
      })
    }
  }

  function vane(side,base,tip,width,inklay){
    // Tapered wing section with a returned trailing edge and a swept ridge.
    const [x0,y0,z0]=base,[x1,y1,z1]=tip,dy=y1-y0,dz=z1-z0,length=Math.hypot(dy,dz);
    const vector=(u,t,offset=0)=>{
      const chord=(1-u)*(.48+.61*sin(PI*u)+.26*u);
      const k=width*(t*chord+sin(u*PI)*.33);
      return [side*(x0+(x1-x0)*u+.024*(1-abs(t))*chord+offset),y0+dy*u-k*dz/length,z0+dz*u+k*dy/length]
    };
    const rim=[[-1,-.79,graphite],[-.79,-.64,metal],[-.64,.02,enamel],[.02,.26,inklay],[.26,.83,enamel],[.83,1,ink]];
    for(const [a,b,c] of rim){
      grid(7,1,(u,t)=>finish(vector(u*.998,lerp(a,b,t)),c),side)
    }
    grid(7,1,(u,t)=>finish(vector(u*.998,lerp(-1,1,t)),graphite),-side);
  }

  for(const side of [-1,1]){
    const wheelR=kael?.122:rose?.099:sol?.107:.102;
    const hz=sol?.015:-.013,hy=kael?3.656:3.682;
    const bearing=(x,r,a)=>[side*x,hy+cos(a)*r*wheelR,hz+sin(a)*r*wheelR];
    const steps=[[.199,.986,ink],[.268,1.09,graphite],[.288,1.03,enamel],[.294,.885,metal],
      [.297,.85,ink],[.304,.809,graphite],[.313,.788,accent],[.317,.669,ink],
      [.318,.625,metal],[.323,.494,graphite],[.329,.401,chrome],[.332,.308,ink],[.334,.279,lamp]];
    const span=kael?12:32;
    for(let i=1;i<steps.length;i++){
      const [x0,r0,c]=steps[i-1],[x1,r1]=steps[i];
      grid(span,1,(u,t)=>finish(bearing(lerp(x0,x1,t),lerp(r0,r1,t),u*tau),c,.31,.49),side,true)
    }
    for(let i=0;i<24;i++){
      triangle(ink,bearing(.334,.279,i*tau/24),bearing(.334,.279,(i+side)*tau/24),bearing(.334,0,0));
    }
    for(let i=0;i<4;i++){
      const a=i*PI/2+PI*.25;
      const center=bearing(.32,.728,a);
      lathe(rubber,center,[side,0,0],[[-.009,.007],[.001,.006]],6);
      lathe(steel,center,[side,0,0],[[.001,.0035],[.003,.0035]],6);
    }
    for(let j=0;j<3;j++){
      grid(8,1,(u,t)=>finish(bearing(.324,lerp(.58,.51,t),u*1.72+j*tau/3),lamp,.223,.27,.61),side)
    }
    lathe(lamp,[side*.335,hy,hz],[side,0,0],[[0,.017],[.002,.017],[.005,.011]],16);
    // Hinged side fastener ties the ear cap to both ends of the lens seal.
    const clamp=(x,y,z)=>[side*(.255+.82*x+.33*y+.38*z),3.646-.34*x+.923*y+.024*z,.119-.374*x-.15*y+.918*z];
    const profile=[[-.031,-.078],[.012,-.078],[.044,-.043],[.047,.051],[.008,.082],[-.026,.082],[-.035,.048],[-.035,-.045]];
    const corners=[[1.13,-.049,ink],[1.15,.007,graphite],[1.10,.024,enamel],[.901,.033,metal],[.735,.034,ink],[.645,.035,graphite]];
    for(let j=1;j<corners.length;j++){
      const [w0,z0,c]=corners[j-1],[w1,z1]=corners[j];
      for(let k=0;k<profile.length;k++){
        const [x,y]=profile[k],[u,v]=profile[(k+1)%profile.length];
        quad(c,clamp(x*w0,y*w0,z0),clamp(u*w0,v*w0,z0),clamp(u*w1,v*w1,z1),clamp(x*w1,y*w1,z1),side);
      }
    }
    for(let k=0;k<profile.length;k++){
      const [x,y]=profile[k],[u,v]=profile[(k+1)%profile.length];
      const a=clamp(x*.645,y*.645,.035),b=clamp(u*.645,v*.645,.035);
      triangle(ink,clamp(0,0,.035),side===1?a:b,side===1?b:a);
    }
    for(let j=-1;j<=1;j++){
      const u=j===0?.019:.014,y=j*.022;
      quad(j===0?lamp:accent,clamp(-u,y-.006,.038),clamp(u,y-.006,.038),clamp(u,y+.006,.038),clamp(-u,y+.006,.038),side)
    }
    for(const j of [-1,1]){
      lathe(ink,clamp(.003,j*.062,.031),[side*.38,.024,.918],[[0,.006],[.006,.006]],8);
      lathe(chrome,clamp(.003,j*.062,.036),[side*.38,.024,.918],[[0,.003],[.003,.003]],6);
    }
    // Recessed status indicator and tiny radiating notches in the rear arch.
    for(let i=0;i<5;i++){
      const a=side*(1.887+i*.093),b=a+side*.056;
      const seat=(v,z,d)=>[sin(v)*(.26+z),d,-.034+cos(v)*(.279+z)];
      const y=3.584+.019*i;
      quad(i===4?lamp:metal,seat(a,.004,y),seat(b,.004,y),seat(b,.009,y+.017),seat(a,.009,y+.017),side);
    }
    for(let i=0;i<3;i++){
      const x=side*(.245-i*.016),y=3.534-.015*i,z=-.078-.041*i;
      detail(ink,x,y,z,.026,.086,.032,-side*.39,side*.537,-.26);
      detail(i===2?accent:metal,x+side*.01,y+.012,z,.021,.056,.019,-side*.39,side*.537,-.26);
    }
    if(lyra){
      vane(side,[.275,3.718,.047],[.383,4.012,-.23],.084,accent);
      vane(side,[.281,3.667,-.007],[.376,3.859,-.288],.058,chrome);
      vane(side,[.271,3.635,-.049],[.328,3.692,-.274],.048,accent);
    }else if(rose){
      vane(side,[.269,3.715,.066],[.328,4.071,-.084],.089,lamp);
      vane(side,[.276,3.672,.057],[.393,3.928,-.145],.061,accent);
      vane(side,[.277,3.614,-.04],[.34,3.801,-.261],.056,accent);
    }else if(kael){
      detail(graphite,side*.273,3.76,-.058,.095,.114,.253,-side*.23,0,-.183);
      detail(enamel,side*.267,3.79,-.041,.117,.096,.249,-side*.21,0,-.221);
      detail(ink,side*.321,3.8,-.034,.017,.061,.191,-side*.21,0,-.221);
      for(let j=0;j<4;j++)detail(j===0?lamp:metal,side*.33,3.789+j*.009,.021-j*.04,.016,.038,.014,-side*.19,0,-.347);
    }else{
      vane(side,[.246,3.701,.055],[.295,3.786,-.31],.092,accent);
      if(side===1){
        const axis=[.127,.927,-.353];
        lathe(ink,[.248,3.76,-.118],axis,[[-.06,.034],[.055,.039],[.11,.023],[.299,.012]],14);
        lathe(metal,[.248,3.76,-.118],axis,[[.15,.024],[.16,.026],[.21,.026],[.23,.019],[.306,.014]],14);
        lathe(lamp,[.248,3.76,-.118],axis,[[.27,.018],[.287,.018]],14)
      }
    }
  }
  // Recessed crest or forward optical instruments, fixed to the brow.
  if(slim){
    const y=lyra?3.876:3.852,z=lyra?.284:.298;
    for(const [c,w,dz] of [[ink,.088,0],[accent,.076,.01],[carbon,.059,.017],[lamp,.039,.024]]){
      detail(c,0,y+dz*.42,z+dz,w,w,.022,.785,0,-.42)
    }
  }else{
    const y=kael?3.844:3.853;
    detail(ink,0,y,.285,.174,.08,.074,0,0,-.304);
    detail(enamel,0,y+.005,.301,.152,.065,.058,0,0,-.304);
    if(kael){
      detail(ink,0,y+.011,.333,.134,.043,.01,0,0,-.304);
      detail(lamp,0,y+.013,.34,.111,.017,.009,0,0,-.304);
    }else for(const s of [-1,1])port(s*.034,y+.011,.337,.023,16,[0,.22,1],accent)
  }
  // Lamellar nape guard, upper exhaust and a locking service plug.
  for(let j=0;j<3;j++){
    const y=3.51+.028*j;
    shell(j===0?metal:graphite,[[y,.211,.245,0,-.031],[y+.013,.24,.264,0,-.029],
      [y+.023,.231,.259,0,-.032]],28,1.916,tau-3.832,false)
  }
  detail(ink,0,3.665,-.29,.197,.159,.055);
  detail(enamel,0,3.669,-.319,.169,.131,.026);
  detail(ink,0,3.666,-.334,.142,.104,.015);
  for(let i=-1;i<=1;i++)detail(i===0?lamp:metal,.041*i,3.666,-.343,.023,.069,.012);
}
