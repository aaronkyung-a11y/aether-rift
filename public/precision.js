// Detail shells follow the same joint transforms as the armour. Their open
// backs terminate inside the host shell. No overlays or extra draw calls.
export function precision({type,bossStyle=0,root,bake,mat,glow,P,S,A,L,metal,nickel,graphite,voidMetal,brass}){
  const hero=[0,1,4,5].includes(type), part=id=>root.getObjectByName(id);
  const {cos,sin,PI}=Math;
  const enamel=hero?mat(({0:0xf0f4f7,1:0x6591bb,4:0xd62c4f,5:0x22af95})[type],.25,.29):P;
  const silver=mat(0xc5d6e0,.47,.3),copper=mat(0xe49d43,.54,.32);
  const pale=bossStyle?L:hero?glow(({0:0xffedbd,1:0xcaf3ff,4:0xffcad1,5:0xcaffef})[type],.94):glow(0xff792e,1.64);
  const stripe=type===0?copper:type===4?silver:type===5?copper:A;
  // A plane has local longitudinal and transverse axes. Positive relief
  // points outwards, including on the surfaces facing the chase camera.
  function plane(g,x,y,z,angle=0,slope=0,cross=0,f=-1,lateral=false) {
    const c=cos(angle),s=sin(angle);
    const vertex=lateral?(u,v,h)=>[x+u*slope+v*cross+f*h,y+s*u+c*v,z-c*u+s*v]:
                                (u,v,h)=>[x+c*u-s*v,y+s*u+c*v,z+u*slope+v*cross+f*h];
    function patch(m,coords,h,depth=0){
      const vertices=coords.map(([a,b,t=h])=>vertex(a,b,t)),ix=[];
      for(let i=1;i<vertices.length-1;i++)ix.push(0,f>0?i:i+1,f>0?i+1:i);
      bake(g,m,vertices,ix);
      if(depth>0){
        const rim=[],side=[];
        for(let j=0;j<coords.length;j++){
          const [a,b,t=h]=coords[j];
          rim.push(vertex(a,b,t-depth),vertex(a,b,t));
          const k=j*2,l=(k+2)%(2*coords.length);
          side.push(k,l,k+1,k+1,l,l+1)
        }
        if(f<0)side.reverse();
        bake(g,graphite,rim,side)
      }
    }
    function line(m,x,y,w,d,h,slant=0){
      const a=w/2,b=d/2;
      patch(m,[[x-a-slant,y-b],[x+a-slant,y-b],[x+a+slant,y+b],[x-a+slant,y+b]],h)
    }
    function cap(m,x,y,w,d,h,edge=metal,cut=.24,lip=.017){
      const a=w/2,b=d/2,q=Math.min(a,b)*cut,r=Math.min(a*.34,b*.34,lip);
      const outline=(u,v)=>[[-u+q,-v],[u-q,-v],[u,-v+q],[u,v-q],[u-q,v],[-u+q,v],[-u,v-q],[-u,-v+q]].map(([a,b])=>[x+a,y+b]);
      const p=outline(a,b),inner=outline(a-r,b-r);
      const v=[],idx=[];
      for(let j=0;j<8;j++){
        v.push(vertex(...p[j],h-.091),vertex(...inner[j],h));
        const k=j*2,l=(k+2)%16;
        if(f>0)idx.push(k,l,k+1,k+1,l,l+1);else idx.push(k,k+1,l,k+1,l+1,l);
      }
      bake(g,edge,v,idx);patch(m,inner,h)
    }
    function band(m,r,R,h,H,start,end,count){
      let v=[],ix=[];
      for(let i=0;i<=count;i++){
        const a=start+(end-start)*i/count,dx=cos(a),dy=sin(a);
        v.push(vertex(dx*r,dy*r,h),vertex(dx*R,dy*R,H));
        const k=i*2;
        if(i!==count)ix.push(k,k+1,k+2,k+2,k+1,k+3)
      }
      if(f<0)ix.reverse();
      bake(g,m,v,ix);
    }
    return {line,cap,patch,band}
  }
  const torso=part('torso');
  if(hero){
    // The centre's iris sits inside a bronze lip. Three pressure segments
    // give the reactor an easily recognisable silhouette in the cockpit.
    const core=plane(torso,0,.14,-1.014);
    core.band(graphite,.095,.219,.004,.003,0,2*PI,18);
    core.band(stripe,.204,.227,.022,.001,0,2*PI,18);
    core.band(silver,.101,.126,.023,.004,0,2*PI,12);
    for(let k=0;k<3;k++){
      const a=PI*(2*k/3+.12);
      core.band(L,.148,.188,.012,.013,a,a+1.55,5)
    }
    core.patch(pale,[[0,-.065],[.047,.036],[-.047,.036]],.023)
  }else if(type!==8){
    // Vented rose-steel breastplate, separate from the centrally mounted
    // main sensor. Enemy-facing surfaces are built for the front view.
    const chin=plane(torso,0,-.113,.787,0,0,.29,1);
    chin.patch(graphite,[[-.18,.091],[0,-.203],[.18,.091]],.067,.175);
    chin.patch(A,[[-.163,.074],[0,-.17],[.163,.074]],.073);
    chin.patch(voidMetal,[[-.132,.065],[0,-.13],[.132,.065]],.078);
    chin.patch(pale,[[-.088,.042],[0,-.081],[.088,.042]],.084);
  }
  for(const s of [-1,1]){
    const arm=part('arm'+s),knee=part('knee'+s),elbow=part('elbow'+s),wing=part('wing'+s);
    // Side inspection plates break the broad shoulders and leave the
    // hot elbow pivot exposed on both sides of the frame.
    const edgeX=type===8?1.084:type===1?.969:hero||type===3?.924:.853;
    const hatch=plane(arm,s*edgeX,.048,-.032,.103*s,0,-s*.184,s,true);
    hatch.cap(graphite,0,0,.638,.347,.044,metal,.65,.027);
    hatch.cap(enamel,0,0,.555,.254,.067,voidMetal,.59);
    hatch.line(S,0,0,.364,.119,.072);
    for(let i=-1;i<=1;i++)hatch.line(i===1?stripe:silver,.091*i,0,.048,.081,.077,.026*s);
    const hinge=plane(elbow,s*.251,0,0,0,0,0,s,true);
    hinge.band(metal,.067,.137,.019,-.057,0,2*PI,10);
    hinge.band(stripe,.051,.083,.023,.009,0,2*PI,10);
    hinge.line(voidMetal,0,0,.073,.062,.025);
    hinge.line(L,0,0,.054,.025,.029);
    if(!hero){
      const tank=type===8,boss=type===3;
      const shoulder=plane(arm,s*(boss?.605:tank?.391:.313),.267,tank?.531:.46,s*.25,0,-.35,1);
      shoulder.cap(S,0,0,.463,.155,.044,metal,.41);
      for(let j=-1;j<=1;j++)shoulder.line(j===-1?pale:stripe,j*.099,0,.066,.079,.048,-s*.018);
      const boot=plane(knee,s*.078,-.532,tank?.455:.391,-s*.069,0,.126,1);
      boot.cap(S,0,0,.272,.516,.046,metal,.56,.028);
      boot.line(A,0,.028,.078,.286,.05);
      boot.line(voidMetal,0,.024,.036,.231,.053);
      for(let j=0;j<2;j++)boot.line(nickel,0,.12-j*.081,.193,.029,.059);
      const toe=plane(part('ankle'+s),s*.082,-1.085,.661,0,0,-.44,1);
      toe.line(graphite,0,0,.383,.075,.021);toe.line(A,0,0,.249,.039,.027);
      if(!tank){
        const forearm=plane(elbow,s*.072,-.27,.297,-s*.207,0,.15,1);
        forearm.cap(P,0,0,.283,.465,.053,graphite,.5,.022);
        forearm.line(S,0,0,.182,.214,.057);
        for(let j=-1;j<=1;j++)forearm.line(j===0?pale:metal,0,j*.066,.142,.035,.061,.009*s);
        const chest=plane(torso,s*.533,.168,.687,s*.219,-s*.12,.277,1);
        chest.cap(graphite,0,0,.479,.14,.052,metal,.29);
        chest.line(L,0,.011,.32,.055,.062);
        for(let j=-1;j<=1;j++)chest.line(silver,s*(.11+j*.053),.007,.018,.095,.068,s*.016);
      }
      if(type===2||type===6){
        const brow=plane(arm,s*.532,-.070,.341,-s*.293,-s*.18,.69,1);
        brow.cap(P,0,0,.474,.223,.074,graphite,.48,.028);
        brow.line(S,0,0,.303,.083,.078);
        for(let j=-1;j<=1;j++)brow.line(j===1?A:nickel,j*.078,0,.048,.054,.083,.016*s)
      }
      if(boss&&!bossStyle){
        const gun=plane(wing,s*.717,.793,1.787,0,0,0,1);
        gun.band(metal,.241,.34,.01,-.058,0,2*PI,16);
        for(let j=0;j<8;j++){
          const a=j*PI/4;
          gun.band(j%2?pale:L,.26,.308,.012,-.013,a+.13,a+.62,2)
        }
      }
      continue
    }
    const compressor=part('compressor'+s),hardware=part('hardware'+s)||wing;
    // Individual compressor sectors rotate with the impeller. The outer
    // lip reflects light, while the aperture remains a dark silhouette.
    const port=plane(compressor,0,0,-.201);
    port.band(graphite,.132,.298,.009,-.02,0,2*PI,16);
    port.band(silver,.214,.246,.022,-.002,0,2*PI,16);
    port.band(stripe,.119,.14,.016,.003,0,2*PI,16);
    for(let j=0;j<4;j++){
      const a=j*PI*.5;
      port.band(L,.151,.204,.014,.018,a+.095,a+1.476,4);
      port.band(enamel,.261,.343,.027,-.017,a+.279,a+1.278,4);
    }
    // Split cowl with an inset secondary grille. Covers, latches and
    // warning marks keep a strong value difference at phone resolution.
    for(const d of [-1,1]){
      const edge=plane(wing,s*.072+d*.233,.211,-.725,-d*.042,0,.272);
      edge.cap(d===s?enamel:stripe,0,0,.136,.613,.026,graphite,.45);
      edge.line(d===s?S:graphite,0,.136,.062,.169,.03);
      edge.line(d===s?L:silver,0,.168,.022,.083,.035);
    }
    const intake=plane(wing,s*.073,.228,-.703,.034*s,0,.242);
    intake.line(voidMetal,0,0,.337,.488,.039);
    for (let j=0;j<6;j++){
      const y=.207-j*.082;
      intake.line(j===0?L:j===4?stripe:metal,0,y,.297,.041,.053);
      intake.line(j===0?pale:silver,0,y+.018,.297,.009,.055)
    }
    const greave=plane(knee,s*.11,-.453,-.528,-s*.077,0,-.127);
    greave.cap(enamel,0,0,.371,.467,.041,graphite,.63,.025);
    greave.cap(S,0,-.023,.231,.323,.058,metal,.47);
    for(let j=-1;j<=1;j++)greave.line(j===1?L:j?stripe:silver,0,.07*j-.016,.158,.033,.062);
    const heel=plane(part('ankle'+s),s*.088,-1.109,-.364);
    heel.cap(enamel,0,0,.437,.167,.046,graphite,.31);
    heel.line(voidMetal,0,-.017,.244,.037,.05);
    heel.line(L,0,-.017,.128,.03,.054);
    const kneelock=plane(knee,s*.191,-.097,-.352,-s*.232,0,.414);
    kneelock.cap(enamel,0,0,.243,.252,.046,graphite,.65);
    kneelock.line(stripe,0,.029,.147,.04,.05);
    const collar=plane(part('neck'),s*.213,.299,-.342,s*.133,0,.084);
    collar.cap(enamel,0,0,.136,.271,.045,graphite,.5);
    collar.line(S,0,-.026,.081,.138,.049);
    collar.line(L,0,-.03,.04,.096,.053);
    if(type===4){
      const fins=[[1.55,1.429,1.029,.36],[2.131,.613,1.029,.371],[2.283,-.252,1.029,.31],[1.769,-1.089,1.029,.249]];
      fins.forEach(([x,y,z,width],i)=>{
        const bx=.492,by=.329,bz=-.455;
        const dx=x-bx,dy=y-by,len=Math.hypot(dx,dy),a=Math.atan2(dy,dx*s);
        const c=plane(wing,s*bx,by+.057,bz-.352,a,(bz+z)*-1/len+.224/len);
        function panel(m,vertices,h){
          const points=vertices.map(([u,v])=>[u*len,s*v*width]);
          c.patch(m,s===1?points:points.reverse(),h,m===graphite?.249:m===L?.204:0);
        }
        // A split leading-edge cover, visual taper, narrow anodised race
        // and flush latch table repeat on each individual feather.
        panel(graphite,[[.305,.051],[.41,-.11],[.808,-.056],[.937,-.016],[.654,.17],[.393,.374]],.024);
        panel(enamel,[[.317,.06],[.432,-.039],[.799,-.016],[.673,.096],[.397,.31]],.043);
        panel(stripe,[[.447,.192],[.62,.083],[.797,.013],[.641,.123],[.469,.235]],.052);
        panel(L,[[.387,-.066],[.513,-.167],[.918,-.024],[.651,-.051]],.047);
        panel(voidMetal,[[.453,.015],[.525,.005],[.479,.221],[.427,.256]],.058);
        for(let j=0;j<2;j++){
          const u=.458+j*.029;
          panel(j===0?stripe:silver,[[u,.044],[u+.014,.044],[u-.015,.186],[u-.028,.186]],.067)
        }
      })
    }else if(type===1){
      const x=.468*s,y=s===1?.925:.804;
      const back=plane(hardware,x,y,-1.452);
      back.band(voidMetal,.157,.239,.005,-.025,0,2*PI,16);
      for(let j=0;j<4;j++)back.band(L,.172,.204,.009,.01,j*PI/2+.246,j*PI/2+1.325,3);
      const shoulder=plane(arm,s*.823,.155,-.376,-.24*s,0,-.15);
      shoulder.cap(enamel,0,0,.525,.447,.064,graphite,.36,.035);
      shoulder.line(S,0,0,.376,.257,.069);
      for(let j=-1;j<=1;j++)shoulder.line(j?stripe:L,j*.099,0,.057,.175,.072,.038*s)
    }else if(type===5){
      const pod=plane(hardware,s*1.036,.556,-.894);
      for(let j=0;j<6;j++){
        const a=PI*j/3;
        pod.band(graphite,.492,.711,.029,.031,a+.184,a+.862,4);
        pod.band(graphite,.711,.711,.031,-.229,a+.184,a+.862,4);
        pod.band(enamel,.534,.682,.053,.036,a+.229,a+.82,4);
        pod.band(stripe,.635,.662,.051,.049,a+.283,a+.773,4);
        pod.band(L,.506,.542,.073,.069,a+.258,a+.785,4);
        pod.band(S,.526,.675,.079,.059,a+.431,a+.616,2);
        pod.band(silver,.559,.642,.081,.073,a+.475,a+.572,2)
      }
      pod.cap(S,0,0,.29,.416,.173,brass,.86);
      pod.patch(L,[[0,-.162],[.094,0],[0,.163],[-.094,0]],.178);
      pod.patch(pale,[[0,-.109],[.03,0],[0,.109],[-.03,0]],.183);
    }
  }
}
