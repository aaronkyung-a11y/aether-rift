// Repose is defined at the shoulder bearing. Each of the overlapping lames
// follows that bearing throughout docking, recoil and separation.
export function mantle({type,root,buffers,bake,mat,glow,rib,P,S,A,L,M,metal,nickel,graphite,voidMetal}){
  if(![0,1,4,5].includes(type))return;
  const pearl=type===0,fort=type===1,thorn=type===4,jade=type===5;
  const {sin,cos,PI,pow,abs,sign}=Math;
  const white=mat(0xfff9e5,.31,.241),gold=mat(0xeabe69,.67,.234);
  const skin=pearl?white:mat(fort?0x2c4967:thorn?0xbf0c37:0x086559,.38,.263);
  const accent=mat(pearl?0xe5eaf4:fort?0x6588ad:thorn?0xfd3158:0x1a9481,.33,.27);
  const dark=mat(pearl?0x1c2a46:fort?0x112031:thorn?0x3b1325:0x0e3432,.53,.297);
  const lip=pearl||jade?gold:fort?mat(0xaabed2,.59,.235):mat(0xea6882,.65,.29);
  const hot=glow(pearl?0xffaf28:fort?0x66daff:thorn?0xff416a:0x5affce,1.83);
  const n=fort?12:20;
  const curve=(q,r)=>sign(q)*pow(abs(q),r);
  for(const s of [-1,1]){
    const arm=root.getObjectByName('arm'+s);
    const p=buffers.get(arm).pos;
    for(let i=0;i<p.length;i+=3){
      const k=Math.max(0,Math.min(1,(p[i+1]+.446)/.319));
      p[i]*=1-.221*k;p[i+1]*=1-.225*k;p[i+2]*=1-.29*k;
    }
    // Ordered cross-sections, preserving welded normals along curves.
    function seam(c,a,b,face=1,close=true){
      const v=a.concat(b),ix=[],N=a.length;
      for(let j=0;j<N-(close?0:1);j++){
        const i=(j+1)%N;
        ix.push(j,i,N+i,j,N+i,N+j);
      }
      if(face*s<0)ix.reverse();
      bake(arm,c,v,ix)
    }
    function cap(c,v,face=1){
      const ix=[];for(let j=2;j<v.length;j++)ix.push(0,j-1,j);
      if(face*s<0)ix.reverse();
      bake(arm,c,v,ix)
    }
    // Individual chine profiles. The inner side sweeps up to clear the
    // collar and the outer lip rolls down to shade the upper arm actuator.
    function section(layer,t,r,y){
      const power=fort?.432:thorn?.795:.938;
      const u=curve(sin(t),power),v=curve(cos(t),power);
      const c=fort?.577:thorn?.471:.408;
      const width=(fort?.763:thorn?.687:.65)+.036*layer;
      const x=c-(thorn?0:layer*.022)+r*width*(1-layer*(thorn?.018:.081))*u;
      const z=(fort?.634:.596)*v*r*(1-.103*layer)-.034-.104*Math.max(0,u);
      const slope=fort?.071:thorn?.019:jade?.248:.184;
      const fall=r*(slope*u+(fort?.054:.135)*pow(abs(v),5)
        +layer*(fort?.067:.104)*Math.max(0,u+.46)
        +layer*(pearl?.073:jade?.05:0)*pow(abs(v),6));
      const hook=thorn?.359*r*pow(Math.max(0,u),3):pearl?.063*r*Math.cos(t*4):0;
      return [s*x,y-fall+hook,z]
    }
    function lamina(layer,rows){
      let prev;
      for(const [r,y,m] of rows){
        const ring=Array.from({length:n},(_,i)=>section(layer,PI*2*i/n,r,y));
        if(prev)seam(m,prev,ring);
        else cap(graphite,ring,-1);
        prev=ring
      }
      cap(skin,prev)
    }
    const H=fort?.465:thorn?.466:jade?.661:.72;
    lamina(2,[[.42,-.319],[.853,-.309,graphite],[.883,-.285,metal],[.872,-.249,lip],[.496,.003,jade?P:thorn?dark:fort?P:accent]]);
    lamina(1,[[.45,-.22],[.99,-.165,graphite],[1.022,-.126,lip],[1.004,-.109,dark],[.874,.119,jade?white:thorn?P:fort?P:accent],[.65,.289,S]]);
    lamina(0,[[.557,-.053],[1.063,.015,graphite],[1.086,.052,lip],[1.079,.084,dark],
      [1.069,.145,skin],[1.01,fort?.345:.271,skin],[fort?.931:.844,H*.731,skin],
      [fort?.81:.57,H*.9,accent],[.343,H*.98,skin],[.168,H,skin]]);
    // Gilt edge and alternating recessed slots on both exposed flanks.
    const arc=(t,u,v)=>section(0,t,u,v);
    for(const f of [0,PI]){
      for(const [r,y,R,Y,c] of [[1.087,.144,1.081,.174,lip],[1.077,.178,1.072,.191,dark]]){
        const a=[],b=[];
        for(let j=-3;j<=3;j++){
          a.push(arc(f+j*PI*2/n,r,y));
          b.push(arc(f+j*PI*2/n,R,Y));
        }
        seam(c,a,b,1,false)
      }
      // An inlaid channel marks the side of the crown. Each fleck is
      // seated between adjacent longitudinal faces of the plate.
      if(!fort){
        const angle=(f?-1:1)*PI*2/n;
        const row=(k,t,i)=>section(0,f+angle*i,k,t);
        const triangle=(p,q,r,u,v)=>p.map((a,i)=>a+(q[i]-a)*u+(r[i]-a)*v);
        for(let j=0;j<2;j++){
          const a=row(1.026,.276,-j),b=row(1.026,.276,-j-1);
          const d=row(.871,H*.737,-j),e=row(.871,H*.737,-j-1);
          const on=(u,v)=>u>v?triangle(a,b,e,u-v,v):triangle(a,e,d,u,v-u);
          for(const [color,l,k] of [[dark,.28,.357],[lip,.372,.446]]){
            const start=j?.009:.407,end=j?.791:.995;
            cap(color,[on(start,l),on(end,l),on(end,k),on(start,k)],f?1:-1);
          }
        }
      }
    }
    // Crests are hollow double-edged pressings. From the front the raised
    // line rises out of the helmet-side slope and continues beyond the rim.
    const crest=pearl?[
      [-.15,.185,.359,.04,-.096],[.13,.374,.624,.179,-.074],[.443,.414,.799,.223,-.047],
      [.685,.336,.843,.202,-.067],[.963,.189,.812,.159,-.151],
      [1.192,.19,.819,.116,-.274],[1.392,.43,.841,.086,-.331],[1.563,.983,.994,.008,-.447]
    ]:fort?[
      [.124,.062,.224,.328,0],[.524,.143,.508,.572,-.014],[.763,.167,.596,.596,-.024],
      [1.121,.118,.654,.53,-.086],[1.289,.022,.731,.469,-.167],[1.403,-.031,.641,.406,-.204]
    ]:thorn?[
      [-.18,.146,.267,.072,-.098],[.218,.136,.412,.315,-.052],[.442,.201,.551,.321,-.041],
      [.691,.209,.577,.247,-.066],[.893,.228,.579,.211,-.191],[1.163,.296,.714,.154,-.37],
      [1.422,.571,.961,.109,-.56],[1.593,1.295,1.303,.006,-.718]
    ]:[
      [-.178,.124,.363,.163,-.041],[.092,.313,.702,.193,-.044],[.409,.367,.839,.229,-.071],
      [.639,.23,.77,.192,-.127],[.91,.013,.517,.162,-.212],[1.141,-.087,.239,.117,-.299],
      [1.317,-.307,-.208,.065,-.384],[1.368,-.536,-.522,.008,-.427]
    ];
    function plate(rows,base,bright,edge,shade){
      const profile=[[0,.041,shade],[.227,.832,base],[.38,1,base],[.763,.568,bright],[.842,.534,edge],[.966,.297,edge],[1,.046]];
      for(const f of [-1,1]){
        let prev;
        for(let j=0;j<profile.length;j++){
          const [k,r]=profile[j],row=rows.map(([x,lo,hi,d,z])=>[s*x,lo+k*(hi-lo),z+d*r*f]);
          if(prev)seam(profile[j-1][2],prev,row,f,false);
          prev=row;
        }
      }
      for(const q of [0,1]){
        const [x,lo,hi,d,z]=q?rows.at(-1):rows[0];
        const arc=profile.map(([k,r])=>[s*x,lo+k*(hi-lo),z+d*r]);
        cap(shade,arc.concat(arc.map(([a,b,c])=>[a,b,2*z-c]).reverse()),q?1:-1);
      }
    }
    plate(crest,skin,accent,lip,dark);
    if(thorn||pearl)plate([
      [.49,.053,.324,.18,-.123],[.823,-.054,.325,.325,-.146],
      [1.165,-.146,.19,.215,-.169],[1.26,thorn?.039:-.361,.075,.108,-.226],
      [1.553,thorn?.522:-.565,thorn?.535:-.55,.008,-.368]
    ],thorn?dark:accent,skin,lip,dark);
    // A faceted heraldic clasp bolts the crown to its lower shell.
    const count=fort?8:jade?12:6,theta=fort?PI/8:PI/2;
    for(const f of [-1,1]){
      const cx=fort?.647:thorn?.432:.39,cy=fort?.201:thorn?.147:.146;
      const z0=(fort?.68:.643)*f-.036;
      function ring(r,h,stretch=1.13){
        return Array.from({length:count},(_,i)=>{
          const a=theta+i*2*PI/count;
          const x=r*cos(a),y=r*sin(a)*stretch;
          return [s*(cx+x),cy+y,z0+f*h-.12*x]
        })
      }
      let row=ring(.219,-.18);
      for(const [r,h,c] of [[.208,.004,dark],[.187,.037,lip],[.142,.052,skin],[.124,.039,dark],[.081,.058,lip]]){
        const next=ring(r,h);seam(c,row,next,f);row=next
      }
      cap(dark,row,f);
      const jewel=ring(.061,.063,1.18);
      cap(hot,jewel,f);
      // Sword, fretwork, rose and star. The fine lines take their
      // relief directly from the dome underneath the locket.
      const span=jade?.285:pearl?.262:.195;
      const mark=(color,path,w)=>{
        const v=path.map(([x,y,h,k=1])=>[s*x,y-w*k,z0+f*h]);
        const upper=path.map(([x,y,h,k=1])=>[s*x,y+w*k,z0+f*h]);
        seam(color,v,upper,f,false)
      };
      if(pearl||jade){
        for(let i=0;i<3;i++){
          const y=.181+i*.052;
          mark(i===1?gold:dark,[[.484,y-.103,.044,.14],[.58,y-.036,.018],[.71,y+.032,-.022],[.789,y+.122,-.079,.02]],.031);
          mark(i===1?white:lip,[[.507,y-.074,.056,.05],[.62,y+.004,.012],[.7,y+.049,-.011],[.789,y+.125,-.068,.03]],.009);
        }
      }else if(fort){
        for(let i=0;i<3;i++){
          const y=.158+i*.055;
          mark(i===1?hot:metal,[[.09,y+.08,-.098,.06],[.219,y+.01,-.021],[.41,y,.008],[.531,y,.02,.07]],.017);
        }
      }else{
        mark(dark,[[.241,.029,.052,.01],[.59,.163,.046],[.774,.317,-.041],[.885,.584,-.151,.04]],.059);
        mark(hot,[[.359,.091,.068,.03],[.586,.173,.054],[.762,.307,-.018],[.863,.53,-.134,.08]],.014)
      }
      for(let j=0;j<(jade?8:4);j++){
        const a=j*PI*(jade?.25:.5),w=jade&&j%2?.018:.032;
        const v=(u,b,h)=>[s*(cx+u*cos(a)-b*sin(a)),cy+u*sin(a)+b*cos(a),z0+f*h];
        cap(lip,[v(.053,0,.073),v(.13,-w,.075),v(span,0,.044),v(.13,w,.075)],f);
      }
    }
    if(fort){
      rib(arm,graphite,1.41*s,.297,-.201,.062,.512,.741);
      for(let j=-2;j<=2;j++)rib(arm,j===-1?hot:j?metal:lip,1.447*s,.291+j*.085,-.201,.023,.041,.627)
    }
  }
}
