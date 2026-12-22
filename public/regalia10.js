// Seraph's split mantle hangs from the mechanical wing roots. The two
// sides share one cut, but are gathered in different folds. Running the
// gold borders through the same weave keeps them flush on both faces.
const {sin,cos,PI,hypot,abs,min,max}=Math;
const TAU=2*PI;
const winds=new WeakMap();

export function drape10(wing,bank,mantle,s,t,thrust,kick,air){
  let w=winds.get(mantle);
  if(!w){
    w={t,pu:0,speed:0,local:wing.quaternion.clone()};
    winds.set(mantle,w)
  }
  const dt=min(.067,max(0,t-w.t)),f=thrust*.9+(air?.12:0)+.07*kick;
  w.t=t;
  // Drag on the broad hem lags the vane opening and overshoots on landing.
  const d=w.pu-f,k=w.speed+10*d,h=Math.exp(-10*dt);
  w.pu=f+(d+dt*k)*h;
  w.speed=(w.speed-10*k*dt)*h;
  const gust=sin(2.3*t+s*.71)+.39*sin(6.5*t-s*.89);
  const flutter=sin(t*4.1-s*.96)+.55*sin(7.7*t+s*.65);
  bank.rotation.set(.085*thrust,s*(.16*thrust+.027*kick),s*(.205*thrust+.033*kick));
  const lean=wing.parent.rotation,spread=min(.68,abs(wing.rotation.y));
  // The wing's local hinge fans the vanes, but the cloak only follows
  // the pinned point. Keep the textile from turning into the exhaust.
  mantle.rotation.set(.255*w.pu+.035*gust-.36*lean.x,
    s*(-.07-.046*w.pu)+.031*flutter-.40*lean.y,
    s*(.028+.393*spread+.026*w.pu+.037*flutter)-.45*lean.z,'YXZ');
  mantle.quaternion.premultiply(w.local.copy(wing.quaternion).invert());
}

export function regalia10({wing,s,joint,movingParts,buffers,bake,mat,glow,graphite,metal}){
  const ivory=mat(0xfff3db,.29,.296),silver=mat(0xa6b1c6,.48,.26),enamel=mat(0xe3e2dd,.33,.28);
  const pearl=mat(0xfff8e9,.43,.244),shell=mat(0x536582,.56,.31);
  const gold=mat(0xf3bc5f,.64,.268),glaze=mat(0xffe3a1,.61,.237),brass=mat(0xad661a,.67,.31);
  const ruby=mat(0xae0729,.36,.23),light=glow(0xff253b,.82),eye=glow(0xffd894,1.21);
  const burgundy=mat(0x6c041d,.014,.88),scarlet=mat(0xb7112a,.018,.77),velvet=mat(0x950821,.014,.823);
  const deep=mat(0x40051a,.015,.96);
  const braid=mat(0xf8c567,.37,.36),cord=mat(0xc78c37,.31,.51);
  const seat=[.578,.393,-.671],pin=[.532,.314,-.584];
  const pivot=(name,p)=>{
    const n=joint(wing,name+s,s*p[0],p[1],p[2]);movingParts.push([wing,n]);return n
  };
  const bank=pivot('featherBank',seat),mantle=pivot('mantle',pin);
  function mesh(g,m,ps,ix){
    if(s<0)ix.reverse();
    const p=g===bank?seat:g===mantle?pin:[0,0,0];
    bake(g,m,ps.map(v=>[s*(v[0]-p[0]),v[1]-p[1],v[2]-p[2]]),ix)
  }
  // A set of long, weighted flutes gathered just under the pin, opening
  // into a pointed pennon. Ridges run obliquely as air catches the hem.
  function silk(u,v){
    const fan=(1-Math.exp(-3.2*v))*.42+.58*v;
    const phase=.076*s+.061*sin(6.2*v+s*.712);
    const a=TAU*(2.41*u-.084*v+phase),b=TAU*(3.4*u+.08*v+phase);
    const billow=.85*sin(a)+.22*sin(b)+.125*sin(a*2+.886);
    const lip=v*v*(.16*cos(3*PI*u)+.086*billow+.12*s);
    const x=.397+.017*s+.54*v+.13*v*v+.22*sin(v*6.31+s*.45)*v
       +(.458+1.478*fan)*(u-.15)+.043*billow*v;
    const y=.35-.071*u-v*(3.14+.113*s+.43*(1-u))-
       Math.pow(v,4)*(.51*Math.pow(u,4)+.37*Math.pow(1-u,4))+lip;
    const z=-.58-.26*sin(v*PI)-1.027*v-.451*v*v-.256*u*v
       +(.063+.205*fan)*billow+.094*sin(9*v-3*u+s*.85)*v;
    const p=[x,y,z];
    p.fold=billow;p.hem=v;
    return p
  }
  const U=[0,.016,.026,.035,.06,.075,...Array.from({length:23},(_,j)=>(j+2.5)/27),.925,.94,.965,.974,.984,1];
  const V=[0,.037,.097,.17,.255,.335,.42,.50,.58,.66,.727,.802,.865,.921,.931,.951,.966,.987,1];
  const grid=V.map(v=>U.map(u=>silk(u,v)));
  for(const back of [true,false]){
    const groups=new Map();
    function bit(m,x,y){
      if(!groups.has(m))groups.set(m,{a:[],ix:[],map:new Map()});
      const g=groups.get(m),k=x+y*U.length;
      if(!g.map.has(k)){
        g.map.set(k,g.a.length);
        g.a.push(grid[y][x])
      }
      return g.map.get(k)
    }
    for(let j=0;j<V.length-1;j++)for(let i=0;i<U.length-1;i++){
      const t=min(i,U.length-2-i);
      let m=back?scarlet:velvet;
      if(j===0)m=deep;
      if(t===0||j===17)m=cord;
      else if(t===1||j===16)m=braid;
      else if(t===3||j===14)m=burgundy;
      else if(t===4||j===13)m=cord;
      else if(t===2||j===15)m=deep;
      const a=bit(m,i,j),b=bit(m,i+1,j),c=bit(m,i+1,j+1),d=bit(m,i,j+1);
      groups.get(m).ix.push(a,b,c,a,c,d)
    }
    for(const [m,g] of groups){
      mesh(mantle,m,g.a,back?g.ix:g.ix.reverse());
      if(!buffers||m!==scarlet&&m!==velvet)continue;
      // Soft bounce along the gathering. Recessed folds face opposite
      // directions on the lining and the outer silk.
      const paint=buffers.get(mantle).col;
      let h=paint.length-3*g.a.length;
      for(const p of g.a){
        const ridge=max(.015,min(1,.53+(back?-.49:.49)*p.fold));
        const shade=(.175+1.269*ridge**1.39)*(.545+.455*min(1,p.hem*2.35));
        paint[h++]*=shade;paint[h++]*=.43+shade*.49;paint[h++]*=.468+shade*.62;
      }
    }
  }
  // Interpolate inside the actual cloth triangles, not the generating
  // function. Even at a sharp crease the flat embroidery cannot peel off.
  function sew(u,v,side){
    const i=U.findIndex(x=>x>u)-1,j=V.findIndex(x=>x>v)-1;
    const f=(u-U[i])/(U[i+1]-U[i]),g=(v-V[j])/(V[j+1]-V[j]),diag=min(f,g);
    const a=grid[j][i],b=grid[j][i+1],c=grid[j+1][i+1],d=grid[j+1][i];
    return a.map((x,k)=>x*(1-max(f,g))+b[k]*(f-diag)+c[k]*diag+d[k]*(g-diag)+(k===2?side*.012:0))
  }
  // The stitched crest consists of a long spear and two curled branches.
  function stitch(m,curve,n){
    const ps=[],ix=[];
    for(let j=0;j<=n;j++){
      const [x,y,r]=curve(j/n);
      const k=j*2;
      ps.push([x-r,y],[x+r,y]);
      if(j)ix.push(k-2,k-1,k+1,k-2,k+1,k)
    }
    for(const side of [-1,1])mesh(mantle,m,ps.map(([x,y])=>sew(x,y,side)),side===1?ix.slice().reverse():ix.slice())
  }
  const stone=(x,v,w,h,m)=>stitch(m,t=>[x,v+h*(t-.5),.0002+w*(1-abs(2*t-1))],6);
  stone(.5,.664,.029,.298,braid);
  stone(.5,.477,.015,.056,cord);
  stone(.5,.842,.021,.045,braid);
  for(const d of [-1,1]){
    stitch(braid,t=>[.5+d*.116*sin(t*PI),.531+.248*t,.0002+.015*sin(t*PI)**.45],22);
    stitch(cord,t=>[.5+d*(.11+.185*t-.026*sin(t*PI)),.538+t*.175,.0002+.022*sin(PI*t)**.6],18);
    stitch(braid,t=>[.5+d*(.117+.071*sin(PI*t)),.657+t*.166,.0002+.013*sin(t*PI)],12);
    stone(.5+d*.249,.738,.018,.067,braid);
  }
  // Curved blades use airfoil sections. Each half has a rolled gold lip,
  // hollow-looking inner ridge and an inset track on the reverse face.
  function sword(g,p,q,r,b,width,thick,second){
    const profile=[
      [1,0,glaze],[.961,.31,gold],[.86,.53,ivory],[.53,.76,enamel],[.175,.947,pearl],
      [.1,1,silver],[.026,.92,gold],[-.103,.913,brass],[-.154,.77,shell],
      [-.595,.41,silver],[-.834,.252,ivory],[-.974,.118,glaze],[-1,0,gold],
      [-.973,-.14,silver],[-.795,-.28,shell],[-.26,-.73,graphite],
      [-.097,-.866,brass],[-.015,-.969,gold],[.073,-1,ivory],
      [.366,-.863,enamel],[.81,-.581,pearl],[.943,-.319,gold]
    ];
    const cuts=second?[[0,.24],[.13,.714],[.238,1],[.31,.95],[.354,.863],[.44,.72],[.54,.587],[.62,.502],[.713,.409],[.811,.318],[.904,.173],[.963,.075],[1,.008]]:
      [[0,.36],[.093,.592],[.176,.88],[.234,.997],[.332,1],[.389,.88],[.452,.719],[.508,.597],[.623,.471],[.716,.432],[.81,.385],[.885,.278],[.947,.153],[1,.005]];
    const rows=cuts.map(([t,w])=>{
      const a=1-t;
      const [x,y,z]=p.map((h,i)=>a*a*a*h+3*t*a*a*q[i]+3*t*t*a*r[i]+t*t*t*b[i]);
      const [dx,dy]=p.map((h,i)=>a*a*(q[i]-h)+2*t*a*(r[i]-q[i])+t*t*(b[i]-r[i]));
      const f=.5*w*width/hypot(dx,dy);
      return profile.map(([u,h])=>[x-dy*f*u,y+dx*f*u,z-thick*w*h+.063*w*u*(1-2*t)])
    });
    const N=profile.length;
    for(let i=0;i<N;i++){
      const k=(i+1)%N;
      for(let j=0;j<rows.length-1;j++){
        const a=rows[j],b=rows[j+1];let m=profile[i][2];
        if(j===0)m=[graphite,gold,shell][i%3];
        if(j===1&&i!==6&&i!==17)m=i<13?brass:gold;
        if(second&&i===8)m=graphite;
        if(!second&&(i===2||i===19)&&j<6)m=gold;
        if(second&&(i===6||i===17))m=light;
        if(j===3&&(i===6||i===17))m=eye;
        if(j===rows.length-2)m=i===0||i===5?glaze:gold;
        mesh(g,m,[a[i],a[k],b[k],b[i]],[0,3,2,0,2,1])
      }
    }
    const cap=[];for(let k=2;k<N;k++)cap.push(0,k-1,k);
    mesh(g,metal,rows[0],cap.slice());mesh(g,gold,rows.at(-1),cap.reverse())
  }
  sword(wing,[.134,.094,-.211],[.77,1.79,-.415],[2.035,1.193,-.774],[2.804,2.587,-1.13],.971,.179,false);
  sword(bank,[.512,.359,-.728],[1.272,.845,-1.169],[2.381,.415,-1.418],[3.37,1.338,-1.881],.84,.147,true);
  // Covered bearing with a garnet cabochon held in four chased claws.
  const N=16,loops=[
    [.243,-.132,metal],[.329,-.307,graphite],[.352,-.547,gold],[.361,-.794,ivory],
    [.366,-.991,silver],[.335,-1.037,brass],[.301,-1.065,glaze],[.271,-1.071,gold],
    [.267,-1.11,metal],[.217,-1.124,brass],[.195,-1.16,gold],[.161,-1.171,ruby],
    [.137,-1.247,light],[.084,-1.296,ruby]
  ];
  const P=(u,v,z)=>[seat[0]+u,seat[1]+v,z];
  const circles=loops.map(([r,z])=>Array.from({length:N},(_,j)=>P(r*cos(j*TAU/N),r*sin(j*TAU/N),z)));
  for(let i=0;i<loops.length-1;i++)for(let j=0;j<N;j++){
    const k=(j+1)%N,a=circles[i],b=circles[i+1],m=loops[i][2];
    mesh(bank,i===12&&j%2?ruby:m,[a[j],a[k],b[k],b[j]],[0,3,2,0,2,1])
  }
  const cap=[];for(let i=2;i<N;i++)cap.push(0,i-1,i);
  mesh(bank,graphite,circles[0],cap.slice());mesh(bank,light,circles.at(-1),cap.reverse());
  for(let j=0;j<4;j++){
    const a=j*.5*PI+.209;
    const Q=(x,y,z)=>P(x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z);
    const f=Q(.132,0,-1.253),b=Q(j%2?.527:.444,0,-.918),v=Q(.285,0,-1.209);
    const u=Q(.245,.067,-1.144),w=Q(.245,-.067,-1.144);
    mesh(bank,glaze,[f,u,b,v],[0,1,3,1,2,3]);
    mesh(bank,gold,[f,w,b,v],[0,3,1,3,2,1]);
    mesh(bank,brass,[f,u,b,w],[0,2,1,0,3,2])
  }
}
