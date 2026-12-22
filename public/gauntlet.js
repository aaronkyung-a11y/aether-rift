// The metacarpal shell is pinned to the wrist bearing. The four curled
// fingers form an actual opening down the bore of the grip (+Z). The thumb
// passes over the index finger on the inboard side of the gauntlet.
export function gauntlet(f,el,s,local=false){
  const {bake,type,metal,nickel,graphite,colors}=f;
  const {enamel,shade,gold,rim,ink,jewel}=colors;
  const open=s<0&&(type===1||type===5);
  const mass=type===1?1.045:type===4?.99:1;
  const xyz=([x,y,z])=>local?[s*x*mass,y*mass*1.095,z*mass*1.12]:[s*(.071+x*mass),-1.01+y*mass*1.095,.21+z*mass*1.12];
  const cut=[[1,.51],[.58,1],[-.58,1],[-1,.51],[-1,-.51],[-.58,-1],[.58,-1],[1,-.51]];
  // Closed chamfered sections run from proximal to distal along a tendon.
  function sweep(rows,band,section,cap){
    const shells=new Map();
    function face(c,verts,indices){
      if(!shells.has(c))shells.set(c,{p:[],i:[],keys:new Map()});
      const {p,i,keys}=shells.get(c);
      for(const j of indices){
        const v=verts[j];
        if(!keys.has(v))keys.set(v,p.push(xyz(v))-1);
        i.push(keys.get(v))
      }
    }
    const rings=rows.map((r,k)=>cut.map(([x,y])=>section(r,x,y,k)));
    for(let k=0;k<rings.length-1;k++)for(let j=0;j<8;j++){
      const a=rings[k],b=rings[k+1],n=(j+1)%8;
      face(band(k,j),[a[j],a[n],b[j],b[n]],[0,1,2,2,1,3])
    }
    for(let j=1;j<7;j++){
      face(cap,rings[0],[0,j+1,j]);face(cap,rings.at(-1),[0,j,j+1])
    }
    for(const [m,{p,i}] of shells)bake(el,m,p,s<0?i.reverse():i)
  }
  // Each cylindrical finger pad rolls around the grip while its separate
  // outer enamel cap breaks at the flexor creases. The inboard tips of the
  // unarmed hands are longer, with a stagger to the last row of plates.
  function link(a,b,w,d,n,thumb=false){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],q=Math.hypot(dx,dy);
    const length=Math.hypot(q,dz),ux=-dy/q,uy=dx/q;
    const vx=-dz*dx/(q*length),vy=-dz*dy/(q*length),vz=q/length;
    const outer=thumb?-1:1;
    const colour=n===0?enamel:n===1?metal:shade;
    sweep([[-.114,.67],[.026,.88],[.136,1],[.643,1.015],[.805,.925],[1.064,.692]],
      (k,j)=>{
        const back=j===0||j===7||j===6;
        if(k===0||k===4)return ink;
        if(!back)return j===1||j===5?graphite:ink;
        if(k===1)return n===0?gold:nickel;
        if(k===3)return n===0?shade:graphite;
        return j===7?colour:n===0?shade:metal
      },([t,r],x,y)=>{
        const h=outer*x*d*r,l=outer*y*w*r;
        return [a[0]+dx*t+h*ux+l*vx,a[1]+dy*t+h*uy+l*vy,a[2]+dz*t+l*vz]
      },graphite)
  }
  // Recessed bearing caps on the exposed sides of the joints.
  function pivot([x,y,z],d,w,r){
    sweep([[.019,.69],[w,.84],[w+.007,.77],[w+.011,.44],[w+.008,.35]],
      k=>[graphite,metal,gold,ink][k],
      ([t,h],u,v)=>[x+r*h*u,y+d*r*h*v,z+t*d],nickel)
  }
  // The knuckle bar tapers into a slimmer wrist. Recess the inside of the
  // palm so the sword hilt never floats in front of the metal.
  sweep([
    [.194,.006,.13,.119],[.158,.012,.162,.157],[.119,.022,.187,.185],
    [.101,.029,.186,.199],[.045,.097,.12,.202],[-.023,.14,.062,.194],
    [-.069,.149,.037,.179]
  ],(k,j)=>[gold,ink,metal,j===7?enamel:graphite,ink,ink][k],
  ([y,c,w,d],x,z)=>[c+w*x,y,d*z],ink);
  // Back of the hand. The fluted plate rises into a leaf above the outer
  // wrist. Gold return edges remain visible when seen in profile.
  sweep([
    [.215,.14,.015,.032],[.159,.164,.022,.13],[.121,.185,.034,.164],
    [.09,.187,.04,.179],[.048,.192,.037,.181],[.024,.199,.026,.17],
    [.006,.195,.018,.155]
  ],(k,j)=>j===3?ink:j===1||j===5?gold:k===0?rim:k===4?gold:k===5?shade:enamel,
  ([y,c,w,d],x,z)=>[c+x*w,y-.036*Math.abs(z),d*z],shade);
  sweep([[.188,.175,.007,.011],[.099,.224,.015,.048],[.055,.23,.014,.035],[.026,.221,.006,.006]],
   (k,j)=>j===7?jewel:j===0||j===6?rim:gold,
   ([y,c,w,d],x,z)=>[c+w*x,y,d*z],gold);
  for(const d of [-1,1]){
    sweep([[.119,.206,.101,.008,.004],[.081,.224,.091,.012,.019],[.033,.229,.064,.006,.006]],
      (k,j)=>j===7?rim:j===6||j===0?gold:shade,
      ([y,c,z,w,t],a,b)=>[c+w*a,y,d*z+b*t],gold)
  }
  for(let j=0;j<4;j++){
    const z=.149-j*.1,w=[.049,.051,.048,.044][j],h=[.002,0,.008,.029][j];
    const p=[.155-.005*j,-.012+h,z];
    const finger=open?[
      p,[.14-j*.011,-.157+h,z+.012-.008*j],
      [.088-j*.025,-.278+h*1.91,z+.029-.017*j],
      [.029-j*.035,-.365+h*3.05+j*.012,z+.04-.024*j]
    ]:[
      p,[.103,-.145+h,z],[ -.068,-.158+.62*h,z],
      [-.137,-.053+.39*h,z-.009]
    ];
    if(j===0||j===3){
      const d=j===0?1:-1;
      pivot(finger[1],d,w,.058);
      pivot(finger[2],d,w-.003,.047)
    }
    for(let i=0;i<3;i++)link(finger[i],finger[i+1],w*(1-.044*i),.064-.006*i,i)
  }
  const thumb=open?[
    [-.068,.102,.091],[-.143,.039,.173],[-.183,-.05,.23],[-.156,-.144,.251]
  ]:[
    [-.069,.103,.084],[-.152,.065,.15],[-.18,-.061,.179],[-.115,-.17,.132]
  ];
  pivot(thumb[2],1,.057,.059);
  for(let i=0;i<3;i++)link(thumb[i],thumb[i+1],.075-.008*i,.081-.008*i,i,true);
}
