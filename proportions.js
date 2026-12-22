// Stature is set in joint space before the armour is merged. The upper frame
// remains rigid, so every arm, sensor, muzzle and wing follows the same lift.
export function shapeChassis({type,root,buffers,shell,fin,rib,pin,bake,P,S,A,L,M,metal,steel,brass,graphite,voidMetal}){
  const part=name=>root.getObjectByName(name);
  const body=part('body'),torso=part('torso');
  const hero=[0,1,4,5].includes(type),heavy=[1,3,8].includes(type);
  const rise=1,hipLift=.75,kneeLift=.4;
  const ramp=(a,b,v)=>Math.min(1,Math.max(0,(v-a)/(b-a)));
  const plate=(joint,edit)=>{
    const p=buffers.get(joint).pos;
    for(let i=0;i<p.length;i+=3)edit(p,i,p[i],p[i+1],p[i+2])
  };
  // Both ends of each short piston are captive. Open hexagonal tubes
  // with a flared retaining collar need just 36 triangles per strut.
  const ram=(joint,x,y,z,X,Y,Z,r)=>{
    const rings=[[0,.402],[.436,.402],[.529,.838],[1,.70]];
    const vertices=rings.map(([t,k])=>Array.from({length:6},(_,i)=>{
      const a=i*Math.PI/3;
      return [x+(X-x)*t+r*k*Math.cos(a),y+(Y-y)*t,z+(Z-z)*t+r*k*Math.sin(a)]
    }));
    const sides=[];
    for(let i=0;i<6;i++){
      const j=(i+1)%6;
      sides.push(i,i+6,j+6,i,j+6,j);
    }
    [metal,brass,graphite].forEach((color,i)=>bake(joint,color,vertices[i].concat(vertices[i+1]),sides))
  };
  torso.position.y+=rise;
  // Tuck the skirt plates into the hip saddle. Keep a broader base at the
  // actual hip sockets and a narrow bearing directly below the chest.
  plate(body,(v,i,x,y,z)=>{
    const belt=ramp(2.08,2.42,y);
    v[i]=x*((heavy?.96:.923)-belt*.105);
    v[i+1]=y+hipLift;
    v[i+2]=z*(.973-belt*.046)
  });
  for(const s of [-1,1]){
    const hip=part('hip'+s),knee=part('knee'+s);
    hip.position.y+=hipLift;
    knee.position.y+=kneeLift-hipLift;
    // Only lengthen the load-bearing centre of the femur. The shoulder of
    // the joint is round, the thigh flares at the top and tapers distally.
    plate(hip,(v,i,x,y,z)=>{
      const t=ramp(.19,.785,-y),cut=(heavy?.09:.142)*t;
      const axis=.044*s*t;
      v[i]=axis+(x-axis)*(1-cut);
      v[i+1]=y-(hipLift-kneeLift)*t;
      v[i+2]=z*(1-cut*.55);
    });
    // Narrow ridges below the patella while preserving the joint pins.
    // The boot, heel joint and toes are translated intact, never stretched.
    plate(knee,(v,i,x,y,z)=>{
      const d=-y,t=ramp(.218,.807,d);
      const sculpt=ramp(.095,.37,d)*(1-ramp(.665,.809,d));
      const axis=s*.073;
      v[i]=axis+(x-axis)*(1-sculpt*(heavy?.09:.146));
      v[i+1]=y-kneeLift*t;
      v[i+2]=z*(1-sculpt*.069);
    });
    // An articulated knee seat bridges the visible break between thigh and
    // knee. The upper ends move with the hip, the repeater rod with the shin.
    shell(hip,graphite,[-1.122,.279,.335,s*.051,.01],[-1.047,.362,.431,s*.048,.012],[-.976,.331,.392,s*.047,.028]);
    rib(hip,metal,s*.048,-1.057,.215,.254,.056,.051,.03,0,-s*.092);
    // Long folded flanges define a readable apex and a narrow ankle. Keep
    // the vents and the existing patella covers visible between the rails.
    fin(knee,graphite,s*.229,-.205,.321,s*.203,-1.23,.186,.193,.202,.324);
    fin(knee,P,s*.244,-.226,.358,s*.219,-1.177,.228,.154,.202,.299);
    fin(knee,A,s*.258,-.264,.415,s*.234,-1.082,.292,.044,.09,.29);
    fin(knee,metal,-s*.142,-.182,.282,-s*.112,-1.206,.186,.143,.173,.34);
    fin(knee,P,-s*.133,-.177,.341,-s*.104,-1.116,.222,.125,.143,.335);
    fin(knee,graphite,s*.11,-.749,-.342,s*.12,-1.275,-.241,.274,.259,.318);
    fin(knee,P,s*.107,-.791,-.39,s*.136,-1.254,-.292,.234,.177,.462);
    fin(knee,A,s*.109,-.818,-.457,s*.131,-1.199,-.335,.077,.087,.424);
    if(hero||type===3){
      ram(hip,-s*.112,-1.116,-.14,-s*.163,-.434,-.218,.078);
      ram(knee,-s*.087,-1.311,-.203,-s*.118,-.722,-.374,.084);
      rib(hip,S,s*.073,-.922,.346,.213,.085,.073,-.079,0,s*.134);
      rib(hip,L,s*.075,-.913,.394,.117,.028,.025,-.079,0,s*.134);
    }
  }
  // The lower pressure drum stays with the pelvis, its upper gimbal with
  // the rotating thorax. Overlapping caps let both parts turn independently.
  pin(body,voidMetal,0,3.304,0,.589,.498,.589);
  shell(body,graphite,[3.033,.853,.636],[3.127,.896,.654],[3.256,.702,.522],[3.422,.628,.49]);
  shell(body,metal,[3.102,.87,.685],[3.151,.849,.664],[3.179,.772,.602]);
  pin(body,brass,0,3.292,0,.703,.054,.703);
  shell(torso,steel,[-.513,.69,.567],[-.432,.775,.683],[-.32,.91,.735]);
  shell(torso,S,[-.508,.493,.186,0,.248],[-.372,.728,.23,0,.302]);
  // Twin side actuators, a precision machined belt and small running
  // lights show movement at both the front and rear without a new mesh.
  for(const s of [-1,1]){
    ram(body,s*.355,3.032,.187,s*.452,3.482,.108,.095);
    ram(body,s*.343,3.052,-.166,s*.428,3.445,-.148,.084);
    fin(body,S,s*.157,2.985,.377,s*.493,3.194,.266,.173,.207,.571);
    fin(body,P,s*.176,3.018,.424,s*.475,3.182,.316,.142,.122,.549);
    fin(body,M,s*.201,3.067,.469,s*.437,3.188,.363,.035,.079,.559);
    fin(body,P,s*.092,3.032,-.471,s*.439,3.201,-.28,.142,.155,.403);
    fin(body,A,s*.137,3.075,-.521,s*.41,3.201,-.338,.064,.092,.397);
  }
  for(const face of [-1,1]){
    const z=face>0?.428:-.392;
    shell(body,graphite,[2.958,.2,.119,0,z],[3.114,.437,.157,0,z*.95],[3.17,.363,.118,0,z*.953]);
    rib(body,metal,0,3.091,z+face*.078,.263,.095,.044);
    rib(body,voidMetal,0,3.092,z+face*.102,.206,.059,.021);
    rib(body,L,0,3.092,z+face*.115,.146,.029,.017);
  }
  // A succession of forged sections, with a continuous perimeter at the
  // material changes. The narrow bevels share the broad panels' edges.
  function skin(joint,loops,colors,close=true){
    const n=loops[0].length,wall=[],caps=[];
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      wall.push(i,i+n,j+n,i,j+n,j);
    }
    for(let i=1;i<n-1;i++)caps.push(0,i,i+1,n,n+i+1,n+i);
    for(let k=0;k<loops.length-1;k++)bake(joint,colors[k],loops[k].concat(loops[k+1]),wall);
    if(close)bake(joint,colors[0],loops[0].concat(loops[loops.length-1]),caps);
  }
  const section=(n,fn)=>Array.from({length:n},(_,i)=>{
    const a=i*Math.PI*2/n;
    return fn(Math.cos(a),Math.sin(a))
  });
  const curve=(t,k)=>Math.sign(t)*Math.pow(Math.abs(t),k);
  // Loft from the ankle upwards. Each station has its own centre, chord
  // and corner radius, letting the armour curl around the moving joint.
  function forge(joint,n,k,rows,colors){
    skin(joint,rows.map(([y,x,z,w,d])=>section(n,(u,v)=>
      [x+w*curve(u,k),y,z+d*curve(v,k)])),colors);
  }
  const detailed=hero||type===3;
  const delta=.92,shin=.49;
  torso.position.y+=delta;
  plate(body,(p,i,x,y)=>{p[i+1]=y+delta});
  for(const s of [-1,1]){
    const hip=part('hip'+s),knee=part('knee'+s);
    hip.position.y+=delta;
    knee.position.y+=shin-delta;
    plate(hip,(p,i,x,y,z)=>{
      const t=ramp(.216,1.055,-y);
      p[i+1]=y-(delta-shin)*t;
      p[i+2]=z*(1-.03*t)
    });
    plate(knee,(p,i,x,y)=>{
      p[i+1]=y-shin*ramp(.248,1.183,-y)
    });

    const light=type===4||type===9,blade=type===0||type===6;
    const cut=heavy?.53:light?.851:.744;
    const flare=heavy?1.14:light?.921:1;
    const trim=type===5?A:M;
    // Contoured quadriceps above the exposed condyle. Taper in both axes,
    // leaving room behind the lower edge for the calf during a deep bend.
    forge(hip,detailed?14:10,cut,[
      [-1.506,.041*s,.026,.153,.168],[-1.43,.044*s,.023,.198,.237],
      [-1.37,.044*s,.042,.213,.253],[-.96,.053*s,.05,.254,.291],
      [-.694,.056*s,.036,.284,.324],[-.537,.047*s,.039,.289,.318],
      [-.425,.029*s,.018,.234,.271]
    ],[steel,trim,P,P,P,S]);
    if(!hero){
      fin(hip,S,.133*s,-1.407,.257,.252*s,-.529,.341,.147,.117,.614);
      fin(hip,A,.142*s,-1.342,.312,.247*s,-.664,.376,.053,.086,.65);
      fin(hip,S,.072*s,-1.411,-.226,.027*s,-.598,-.381,.279,.187,.632);
      fin(hip,trim,.069*s,-1.314,-.308,.034*s,-.667,-.471,.088,.112,.564);
    }
    // Concave tibial fairing. The sweeping ridge turns into a stepped
    // silver ankle cuff. A dark inner section separates foot and greave.
    forge(knee,detailed?16:10,cut,[
      [-1.787,.073*s,-.018,.166,.221],[-1.691,.075*s,-.024,.197,.278],
      [-1.638,.074*s,.002,.216,.29],[-1.589,.073*s,.013,.219,.301],
      [-1.336,.065*s,.003,.211,.313],[-1.091,.078*s,-.041,.248,.361],
      [-.838,.089*s,-.065,.303*flare,.416],[-.642,.084*s,-.066,.311*flare,.434],
      [-.411,.073*s,-.017,.27,.348],[-.267,.039*s,.012,.202,.285]
    ],[graphite,metal,A,P,P,P,P,P,S]);
    fin(knee,S,.077*s,-1.756,.303,.049*s,-.437,.464,.248,.193,.639);
    fin(knee,heavy?M:P,.083*s,-1.713,.358,.051*s,-.562,.529,.164,.151,.612);
    fin(knee,A,.092*s,-1.64,.418,.062*s,-.806,.558,.048,.068,.71);
    // The flared outer calf shields the rear nozzle. Vary the sweep and
    // outlet section by frame, keeping the smaller opponents economical.
    const tip=blade?.538:light?.619:heavy?.491:.451;
    const top=light?-.027:blade?-.121:heavy?-.294:-.263;
    forge(knee,detailed?10:8,cut,[
      [-1.479,.227*s,-.162,.062,.093],[-1.272,.296*s,-.242,.098,.204],
      [-1.063,.321*s,-.295,.127*flare,.267],[-.655,.361*s,-.339,.117*flare,.234],
      [top-.116,(tip-.057)*s,-.361,heavy?.087:.042,heavy?.16:.089],
      [top,tip*s,-.424,heavy?.062:.013,heavy?.091:.017]
    ],[graphite,metal,P,P,A]);
    fin(knee,S,.312*s,-1.34,-.409,tip*s,top-.044,-.436,.14,.305,.434);
    fin(knee,A,.333*s,-1.188,-.523,(tip-.021)*s,top-.154,-.543,.052,.142,.447);

    // Recessed, aft-facing vector nozzle. An unlit lip shades its throat
    // and keeps the small luminous core readable even in bright sunlight.
    const n=detailed?(heavy?12:16):8;
    const x0=.093*s,y0=-1.036;
    const nozzle=detailed?[
      [.318,.144],[.537,.212],[.629,.209],[.688,.196],[.716,.172],[.719,.137],
      [.661,.124],[.648,.102],[.674,.078],[.684,.039]
    ]:[[.303,.144],[.53,.183],[.629,.153],[.632,.113],[.603,.087],[.618,.013]];
    const rings=nozzle.map(([d,r])=>section(n,(u,v)=>
      [x0+flare*r*curve(u,cut),y0+(light?1.27:1)*r*curve(v,cut),-d-.094*r*v]));
    skin(knee,rings,detailed?[steel,S,P,trim,A,voidMetal,metal,graphite,L]:[steel,S,A,voidMetal,L],false);
    const centre=[];
    for(let j=1;j<n-1;j++)centre.push(0,j+1,j);
    bake(knee,detailed?steel:L,rings.at(-1),centre);
    // Split, raised heel and a two-step armoured toe. Preserve the actual
    // outsole datum; all overlays finish above the treads.
    const foot=part('ankle'+s);
    forge(foot,detailed?12:8,.532,[
      [-2.059,.08*s,.419,.261,.317],[-2.001,.08*s,.441,.278,.358],
      [-1.968,.08*s,.438,.272,.349],[-1.891,.079*s,.406,.249,.312],
      [-1.817,.079*s,.301,.181,.252]
    ],[S,trim,P,P]);
    fin(foot,S,.093*s,-1.804,.583,.094*s,-1.999,.826,.288,.135,.56);
    fin(foot,A,.093*s,-1.811,.647,.094*s,-1.994,.857,.128,.096,.526);
    if(detailed){
      // Each family has a different outer radiator profile. A wide blade,
      // parallel canards, or a stack of broad adjustable shutter vanes.
      if(light){
        fin(knee,S,.337*s,-1.074,-.397,.722*s,-.525,-.528,.114,.156,.47);
        fin(knee,P,.382*s,-1.038,-.454,.709*s,-.53,-.561,.081,.126,.514);
        fin(knee,A,.402*s,-.98,-.537,.689*s,-.572,-.573,.031,.058,.441)
      }else if(heavy){
        for(const y of [-.581,-.735,-.887])
          fin(knee,M,.307*s,y-.186,-.568,.543*s,y,-.473,.128,.155,.51)
      }else if(type===5){
        fin(knee,S,.041*s,-1.247,-.516,-.213*s,-.541,-.449,.142,.184,.615);
        fin(knee,A,.016*s,-1.131,-.611,-.197*s,-.594,-.496,.064,.118,.556)
      }else{
        fin(knee,M,.267*s,-1.418,-.232,.625*s,-.354,-.123,.173,.161,.414);
        fin(knee,P,.312*s,-1.378,-.187,.631*s,-.363,-.102,.143,.125,.455)
      }
      // Keeper plate over the transverse knee hinge. Its flush face
      // sits inside the barrel radius when the knee rotates.
      const lock=[[.168,.173,.074],[.211,.173,.073],[.228,.143,.047],[.231,.097,.029]]
        .map(([z,w,h])=>[[-w,0],[-.69*w,-h],[.69*w,-h],[w,0],[.69*w,h],[-.69*w,h]]
          .map(([x,y])=>[x,y-.029,-z]));
      skin(knee,lock,[graphite,metal,S],false);
      bake(knee,A,lock[3],[0,2,1,0,3,2,0,4,3,0,5,4]);
      // Layered ankle bearing with a dark seal between opposing bevels.
      skin(knee,[[.226,.136],[.316,.152],[.345,.129],[.348,.09],[.322,.074],[.351,.051]]
        .map(([d,r])=>section(12,(u,v)=>[(.068+d)*s,-1.827+r*v,s*r*u])),
        [steel,M,S,voidMetal,A]);
      fin(knee,P,.327*s,-1.97,-.052,.268*s,-1.405,-.247,.142,.214,.76);
      fin(knee,metal,.061*s,-1.747,-.283,.154*s,-1.151,-.396,.282,.188,.45);
      fin(knee,S,.076*s,-1.718,-.342,.145*s,-1.211,-.451,.211,.132,.473);
      fin(knee,L,.093*s,-1.627,-.406,.133*s,-1.281,-.486,.069,.068,.451);
    }
  }

  // Inset channels are cut into each fairing's section. The metallic lip,
  // shadowed reveal and recessed insert meet along shared edges. A left and
  // right pair use mirrored winding and stay on their original joint mesh.
  if(!hero)return;
  const knight=type===0,bulwark=type===1,raptor=type===4;
  const accent=knight||type===5?A:raptor?M:metal;
  const lining=bulwark?A:raptor?P:knight?M:S;
  const shapes=knight?[
    [-.493,.038,.181,.334,.52,.08],[-.604,.054,.201,.363,.434,.139],
    [-.777,.034,.189,.361,.16,.166],[-1.017,.007,.156,.349,-.095,.161],
    [-1.205,-.027,.098,.316,-.269,.146],[-1.329,-.066,.018,.294,-.21,.099]
  ]:bulwark?[
    [-.533,.014,.136,.35,.14,.308],[-.613,.019,.208,.366,.17,.29],
    [-.816,.012,.198,.364,.17,.307],[-.872,.007,.152,.359,.21,.36],
    [-1.183,-.008,.147,.334,.115,.293],[-1.249,-.023,.102,.321,.03,.246]
  ]:raptor?[
    [-.516,.086,.097,.354,-.49,.075],[-.616,.054,.189,.359,-.364,.139],
    [-.824,.011,.199,.359,.062,.257],[-.963,-.025,.119,.342,.267,.286],
    [-1.191,-.066,.065,.316,.431,.207],[-1.357,-.102,.012,.281,.217,.093]
  ]:[
    [-.512,.035,.077,.341,.062,.18],[-.625,.031,.178,.365,.052,.184],
    [-.834,.022,.199,.356,.055,.414],[-.928,.037,.172,.349,.081,.423],
    [-1.133,.026,.136,.324,.072,.183],[-1.293,.018,.048,.31,.047,.06]
  ];
  for(const s of [-1,1]){
    const hip=part('hip'+s),knee=part('knee'+s);
    function recess(joint,face,rows,base,edge,insert,outer=base,depth=.94){
      // The lateral plane uses -Z as horizontal so +X remains outward.
      const lateral=face===0;
      const vertex=(u,y,h)=>lateral?[s*h,y,-u]:[s*u,y,face*h];
      const flip=lateral?s<0:s*face<0;
      function stamp(m,verts,ids){bake(joint,m,verts,flip?ids.reverse():ids)}
      const palette=[graphite,metal,base,base,edge,voidMetal,insert,voidMetal,edge,outer,outer,metal,graphite];
      const loops=rows.map(([y,c,w,d,a,r])=>{
        const l=a-r,b=a+r,f=Math.min(1,w*13);
        const profile=[[-1,-.093],[-1,-.034],[-.886,-.007],
          [(l-.87)*.5,.014],[l-.081,.022],[l,.018],
          [l+r*.47,-.011],[b-r*.47,-.011],[b,.018],[b+.081,.022],
          [(b+.87)*.5,.016],[.89,-.005],[1,-.029],[1,-.093]];
        return profile.map(([x,z])=>vertex(c+w*x,y,d+z*depth*(z<-.04?1:f)));
      });
      for(let k=0;k<loops.length-1;k++){
        for(let j=0;j<palette.length;j++){
          const m=typeof palette[j]==='function'?palette[j](k):palette[j];
          stamp(m,[loops[k][j],loops[k+1][j],loops[k+1][j+1],loops[k][j+1]],[0,1,2,0,2,3]);
        }
      }
      // Close the two ends onto the straight, buried underside of the plate.
      for(const k of [0,loops.length-1]){
        const row=loops[k],ids=[];
        for(let j=1;j<row.length-1;j++)ids.push(0,j,j+1);
        stamp(graphite,row,k?ids.reverse():ids);
      }
    }
    // Keep the forged underlayer clear of the inset liner. Neither the
    // sockets nor the moving hydraulic struts are displaced by the armour.
    plate(hip,(p,i,x,y,z)=>{
      const t=ramp(.32,.484,-y)*(1-ramp(1.217,1.426,-y));
      if(z>.284&&Math.abs(x)<.206)p[i+2]-=t*.046;
      if(s*x>.224&&Math.abs(z)<.238)p[i]-=s*.035*t;
    });
    plate(knee,(p,i,x,y,z)=>{
      if(z>.388&&y>-.243&&y<.236&&Math.abs(x)<.219)p[i+2]-=.065
    });
    const enamel=bulwark?S:P;
    // The four armour families use a swept foil, a segmented breacher
    // block, a diagonal fork and a lozenge with a deep brass bezel.
    recess(hip,1,shapes,enamel,accent,k=>bulwark?(k===2?M:A):k===2&&raptor?L:knight?A:metal,raptor?S:P);
    const center=bulwark?.036:raptor?-.062:0;
    recess(hip,0,[
      [-.541,.024,.118,.306,-.283,.12],[-.637,center,.193,.317,-.192,bulwark?.362:.177],
      [-.812,center,.204,.317,-.038,bulwark?.351:.215],
      [-1.088,center+.019,.151,.282,raptor?.365:.121,knight?.094:.237],
      [-1.317,bulwark?.022:.092,bulwark?.118:.036,.246,.053,.117]
    ],S,accent,k=>k===1?lining:graphite,P);
    recess(hip,-1,[
      [-.663,.041,.107,.393,-.21,.12],[-.771,.05,.148,.412,-.127,bulwark?.37:.241],
      [-.977,.071,.137,.375,raptor?.281:.024,knight?.154:.291],
      [-1.174,.051,.118,.329,raptor?.362:.128,.152],
      [-1.363,knight?.083:.049,bulwark?.114:.05,.284,.184,.104]
    ],P,metal,k=>k===1?accent:graphite,bulwark?P:S);
    // Faceted patella housing on the shin carrier, with an inset bearing
    // cover that flares at the hinge and narrows over the first vent.
    recess(knee,1,[
      [.209,.048,bulwark?.124:.052,.442,.26,.162],
      [.094,.046,.177,.514,raptor?-.278:.108,.211],
      [.003,.052,.18,.523,.013,type===5?.395:.231],
      [-.109,.061,.116,.51,raptor?.304:-.011,.191],
      [-.191,.069,bulwark?.077:.028,.465,.021,.102]
    ],P,accent,k=>k===1?L:metal,bulwark?S:P,.72);
    // An annular retainer is recessed into the existing axle. The cap
    // shape and collar finish identify the frame even in strict profile.
    const count=bulwark?8:raptor?6:10;
    const hub=[[.281,.123],[.322,.132],[.333,.113],[.336,.086],[.328,.075],[.341,.052]]
      .map(([x,r])=>section(count,(u,v)=>[s*x,r*v,s*r*u]));
    skin(knee,hub,[graphite,M,S,voidMetal,accent],false);
    const cap=[];
    for(let j=1;j<count-1;j++)cap.push(0,j+1,j);
    bake(knee,bulwark?metal:brass,hub[5],cap);
    // A forward skirt follows the fixed pelvic saddle. Section centres
    // fan out toward the outside to leave space for the rising thigh.
    const width=bulwark?.227:knight?.178:.193;
    recess(body,1,[
      [3.889,.244,.096,.486,-.294,.114],
      [3.775,.317,width,.539,-.151,.169],
      [3.633,raptor?.469:.434,width*.966,.598,knight?.288:.015,.217],
      [3.505,.519,width*(bulwark?.962:.656),.618,knight?.299:.178,.131],
      [bulwark?3.426:3.363,raptor?.675:.569,bulwark?.135:.028,.614,.281,.086]
    ],P,accent,knight?A:lining,bulwark||raptor?S:P);
    recess(body,0,[
      [3.838,.062,.134,.638,-.177,.104],
      [3.677,.05,.27,.739,0,.262],
      [3.509,-.065,.201,.826,.084,.188],
      [3.423,-.126,bulwark?.142:.046,.852,.231,.078]
    ],P,metal,accent,S);
  }
}
