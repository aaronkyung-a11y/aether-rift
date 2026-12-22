// All surfaces share the original chunk mesh and move with the joint they
// belong to. Blind fittings have no back faces or hidden interior cylinders.
export function detailFrame({type,root,rib,pin,P,A,B,D,M,S,W,metal,voidMetal,mat,bake}){
  if(type!==0 && type!==1 && type!==4 && type!==5)return;
  const part=name=>root.getObjectByName(name);
  const neck=part('neck'),torso=part('torso');
  const ink=mat(0xbec1b8,.22,.54),titanium=mat(0x81848b,.68,.33);
  const graphite=mat(0x202629,.58,.45),bronze=mat(0xb18756,.64,.34);
  const enamel=type===5?W:P;
  const id=[1,2,0,0,3,4][type];
  const {sin,cos,PI}=Math;

  // A tilted tangent plane anchors each engraved line, marking and bevel to
  // its host panel. +z is the front of the frame. Depth is outward locally.
  function surface(g,x,y,z,f=1,dx=0,dy=0,angle=0){
    const u=cos(angle),v=sin(angle);
    const point=(a,b,h)=>[x+u*a-v*b,y+v*a+u*b,z+a*dx+b*dy+h*f];
    function face(m,points,h=0){
      const verts=points.map(([a,b,d=h])=>point(a,b,d)),indices=[];
      for(let j=1;j<verts.length-1;j++)indices.push(0,f>0?j:j+1,f>0?j+1:j);
      bake(g,m,verts,indices);
    }
    function bar(m,a,b,w,l,h=0,skew=0){
      const i=a-w*.5,j=a+w*.5,k=b-l*.5,t=b+l*.5;
      face(m,[[i-skew,k],[j-skew,k],[j+skew,t],[i+skew,t]],h);
    }
    // Chamfered corners and a narrow shoulder, also used in reverse as
    // the countersink of a hex socket head.
    function bevel(m,ring,h,H,scale,cap,a=0,b=0){
      const inner=ring.map(([x,y])=>[a+(x-a)*scale,b+(y-b)*scale]);
      const verts=[],idx=[];
      for(let j=0;j<ring.length;j++){
        verts.push(point(...ring[j],h),point(...inner[j],H));
        const i=j*2,n=(i+2)%(ring.length*2);
        if(f>0)idx.push(i,n,i+1,i+1,n,n+1);
        else idx.push(i,i+1,n,i+1,n+1,n);
      }
      bake(g,m,verts,idx);
      face(cap,inner,H);
    }
    function plate(m,w,l,d,h=0,edge=graphite,scale=.88){
      const a=w/2,b=l/2,c=Math.min(a,b)*.43;
      bevel(edge,[[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]],h,d,scale,m);
    }
    function bolt(a,b,r,h=0){
      const ring=[];
      for(let j=0;j<6;j++)ring.push([a+r*cos(PI*j/3),b+r*sin(PI*j/3)]);
      bevel(titanium,ring,h+.009,h+.002,.56,voidMetal,a,b);
    }
    function marks(a,b,h,length=.07){
      for(let i=-1;i<=1;i++)bar(i===-1?bronze:ink,a+i*length*.64,b,length*.36,length,h,.26*length);
    }
    // Stencil digits are solid triangles, never text textures or extra draws.
    function stencil(a,b,h,number){
      const masks=[63,6,91,79,102];
      for(let j=0;j<2;j++){
        const mask=masks[j?number:0],x=a+f*(j-.5)*.061;
        for(let bit=0;bit<7;bit++){
          if(!(mask&(1<<bit)))continue;
          if(bit===0||bit===3||bit===6)bar(ink,x,b+(bit===0?.039:bit===3?-.039:0),.029,.012,h);
          else bar(ink,x+f*(bit<3?.02:-.02),b+(bit===1||bit===5?.021:-.021),.011,.036,h);
        }
      }
    }
    return {face,bar,plate,bolt,marks,stencil};
  }

  // Split the wing skins into replaceable panels. The coordinates follow
  // the actual tapered section of the spar, including its rear dihedral.
  function wingSkin(g,x,y,z,X,Y,Z,width,depth,k,flank){
    const vx=X-x,vy=Y-y,len=Math.hypot(vx,vy);
    function at(t,q,h){
      const a=(t-k)/(1-k),w=(1-a)*width*.5+a*.009,d=(1-a)*depth*.5+a*.014;
      return [x+t*vx+q*w*vy/len,y+t*vy-q*w*vx/len,z+t*(Z-z)-(1-Math.abs(q))*d-h];
    }
    function strip(m,s,t,T,p,P,h,H=h){
      const v=[at(t,s*p,h),at(T,s*p,h),at(T,s*P,H),at(t,s*P,H)];
      bake(g,m,v,s>0?[0,1,2,0,2,3]:[0,2,1,0,3,2]);
    }
    for(const s of [-1,1]){
      strip(graphite,s,.578,.603,.23,.986,.007);
      strip(M,s,.602,.615,.26,.978,.008);
      strip(S,s,.612,.943,.836,.986,.006,.004);
      strip(metal,s,.621,.868,.787,.835,.009);
      if(s===flank){
        strip(graphite,s,Math.max(k,.473),.576,.711,.85,.007);
        strip(A,s,.651,.682,.412,.786,.008);
        strip(ink,s,.702,.714,.51,.782,.008);
      }
    }
  }

  // Neck gaiter, sliding seal and lower lock nut.
  pin(neck,voidMetal,0,-.097,0,.498,.097,.498);
  pin(neck,metal,0,-.048,0,.453,.047,.453);
  pin(neck,bronze,0,-.014,0,.384,.026,.384);

  const chin=surface(neck,0,.122,.437,1,0,.42);
  chin.face(B,[[-.029,-.084],[.029,-.084],[.079,.022],[.042,.061],[-.042,.061],[-.079,.022]],.004);
  chin.face(enamel,[[-.016,-.071],[.016,-.071],[.058,.012],[.036,.048],[-.036,.048],[-.058,.012]],.009);
  for(let j=0;j<3;j++)chin.bar(graphite,0,.017-j*.024,.083-.016*j,.011,.013);
  const brow=surface(neck,0,.418,.29,1,0,-.54);
  brow.plate(D,.113,.144,.028,-.029,metal);
  brow.bar(B,0,.005,.071,.077,.032);
  brow.bar(A,0,.002,.043,.052,.035);

  // An inset service hatch occupies the gap between the breastplate halves.
  const badge=surface(torso,0,.424,.686,1,0,-.802);
  badge.plate(D,.374,.115,.026,-.022,metal);
  badge.stencil(0,.002,.03,id);
  const spine=surface(torso,0,.536,-.704,-1,0,.739);
  spine.plate(graphite,.481,.195,.052,-.036,metal,.81);
  spine.plate(type===0?S:D,.321,.126,.068,.053,voidMetal);
  spine.stencil(0,.004,.072,id);

  for(const s of [-1,1]){
    const wing=part('wing'+s),knee=part('knee'+s),arm=part('arm'+s),elbow=part('elbow'+s);
    badge.bolt(s*.127,0,.019,.026);
    spine.bolt(s*.177,0,.023,.052);

    // Temple service caps and overlapping jaw guards sit clear of the visor.
    const cheek=surface(neck,s*.318,.175,.237,1,0,.319,-s*.053);
    cheek.plate(graphite,.128,.228,.032,-.057,metal);
    cheek.plate(P,.103,.18,.044,.032,titanium);
    cheek.bolt(0,-.048,.022,.044);
    cheek.bar(S,0,.019,.069,.011,.047);
    cheek.bar(A,0,.044,.069,.012,.047);
    const lens=surface(neck,s*.155,.288,type===1?.431:.391,1,0,0,s*(type===1?.084:.19));
    lens.bar(D,0,type===1?.049:.029,.213,.009,.002);
    lens.bar(metal,s*.093,type===1?.028:0,.012,.048,.003);
    for(let j=0;j<3;j++){
      const vane=surface(neck,s*.186,.217-.044*j,.387,1,0,0,s*.24);
      vane.bar(metal,0,.003,.1,.006,.002);
    }
    const ear=surface(neck,s*.326,.228,-.209,-1,0,-.181);
    ear.plate(S,.116,.193,.049,-.025,metal);
    ear.bolt(0,.029,.032,.049);
    ear.bar(titanium,0,-.032,.068,.018,.053);
    const nape=surface(neck,s*.094,.195,-.282,-1,0,-.404);
    nape.plate(B,.116,.103,.029,-.023,graphite);
    for(let j=0;j<3;j++)nape.bar(metal,0,.024-j*.024,.079,.013,.032);

    // Collared linear actuators between the shoulder blades and the helmet.
    const angle=-s*.58;
    for(const [d,length,t,color] of [[.061,.311,0,M],[.098,.142,.087,D],[.109,.036,.024,bronze]]){
      pin(torso,color,s*(.281+.548*t),.617+.837*t,.174,d,length,d,0,0,angle);
    }
    rib(torso,graphite,s*.376,.749,.167,.114,.08,.119,0,0,angle);
    rib(torso,D,s*.412,.736,.037,.135,.096,.289,0,-s*.31,angle);
    const pivot=surface(torso,s*.376,.749,.227,1,0,0,angle);
    pivot.bolt(0,0,.032,.003);

    const chest=surface(torso,s*.615,.448,.636,1,-s*.43,.056,s*.283);
    chest.plate(S,.254,.089,.036,-.041,graphite);
    chest.marks(0,0,.039,.045);
    chest.bolt(-s*.088,0,.014,.036);
    const intake=surface(torso,s*.554,.216,.722,1,0,0,s*.244);
    intake.bar(metal,0,-.016,.348,.016,.005);
    for(let j=0;j<5;j++)intake.bar(voidMetal,(j-2)*.048,-.017,.015,.023,.009,.006);

    // Inspection hatches and tension clamps on the back of the shoulder.
    const cap=surface(arm,s*.711,-.032,-.456,-1,0,-.23,-s*.29);
    cap.plate(S,.34,.193,.052,-.133,graphite,.84);
    cap.plate(P,.28,.148,.069,.053,metal);
    cap.bar(B,0,.003,.203,.056,.071);
    cap.marks(0,.003,.075,.042);
    for(const side of [-1,1])cap.bolt(side*.103,-.039,.017,.07);
    const gauntlet=surface(elbow,s*.095,-.116,-.355,-1,0,-.11);
    gauntlet.plate(D,.189,.152,.03,-.064,metal);
    gauntlet.bolt(0,0,.049,.03);

    // A narrow, dark shoulder gap and replaceable keys across the visor
    // side of the cap. The seam follows the slope of the original shroud.
    const front=surface(arm,s*.429,-.021,.414,1,-s*.044,.45,-s*.235);
    front.plate(S,.327,.113,.036,-.075,voidMetal);
    front.bar(metal,0,.009,.274,.036,.039);
    front.bar(A,s*.068,.009,.085,.035,.043,.011);
    front.bolt(-s*.102,0,.019,.041);
    for(let k=0;k<3;k++)front.bar(voidMetal,s*(-.045+k*.03),.009,.014,.034,.044,.008);

    // Split the rear calf guards along their load-bearing ridge.
    const shinRail=surface(knee,s*.306,-.381,-.491,-1,0,-.033,-s*.146);
    shinRail.plate(S,.124,.362,.051,-.055,graphite,.83);
    shinRail.bar(P,0,.018,.056,.223,.054);
    shinRail.bolt(0,-.112,.022,.056);
    const shin=surface(knee,s*.057,-.566,-.484,-1,0,-.479);
    shin.plate(metal,.195,.084,.041,-.034,voidMetal);
    shin.bar(B,0,.002,.13,.032,.045);
    shin.bar(A,0,.002,.072,.016,.048);
    const ankle=surface(part('ankle'+s),s*.154,-.99,-.468,-1);
    ankle.bolt(0,0,.052,.002);

    // Heat shield stencil uses the fixed yoke. Four equally spaced clamp
    // segments move with the animated turbine, just outside the impeller.
    const cooler=surface(wing,s*.105,.63,-.459,-1,0,.55);
    cooler.plate(S,.304,.125,.062,-.064,metal);
    cooler.marks(0,0,.066,.068);
    for(const side of [-1,1])cooler.bolt(side*.098,0,.019,.062);
    const compressor=part('compressor'+s);
    const hardware=part('hardware'+s)||wing;
    for(let i=0;i<4;i++){
      const a=PI*i*.5;
      const lug=surface(compressor,.326*cos(a),.326*sin(a),-.185,-1,0,0,a);
      lug.plate(i%2===0?S:bronze,.089,.13,.017,-.048,graphite);
      lug.bolt(0,0,.029,.017);
    }
    if(type===1){
      const x=.468*s,y=s===1?.925:.804;
      for(let j=0;j<8;j++){
        const a=j*PI/4;
        const stop=surface(hardware,x+.229*cos(a),y+.229*sin(a),-1.425,-1,0,0,a);
        stop.bolt(0,0,.029,.004);
      }
      for(const side of [-1,1]){
        const port=surface(hardware,x+side*.292,y,-1.069,-1,0,0,-side*.118);
        port.plate(P,.123,.432,.116,-.173,metal);
        port.bar(voidMetal,0,0,.081,.242,.12);
        for(let j=0;j<5;j++)port.bar(M,0,.082-j*.041,.068,.016,.124);
        port.bolt(0,-.15,.023,.117);
      }
      const feed=surface(hardware,x,y-.272,-1.178,-1);
      feed.plate(P,.386,.118,.051,-.061,graphite);
      feed.marks(0,0,.054,.072);
      for(const k of [-1,1])feed.bolt(k*.12,0,.022,.052);
    }else if(type===4){
      const x=s*.513,y=.23;
      for(const [u,v,w] of [[1.55,1.429,.36],[2.131,.613,.371],[2.283,-.252,.31],[1.769,-1.089,.249]]){
        wingSkin(wing,s*.492,.329,-.455,s*u,v+.031,-1.081,w,.253,.49,s);
      }
      const cannon=part(s>0?'weapon':'weaponL');
      for(let j=0;j<5;j++){
        const a=j*PI*.4;
        const collar=surface(cannon,s*.19+.235*cos(a),-.063+.235*sin(a),-.676,-1,0,0,a);
        collar.plate(D,.071,.096,.042,-.035,metal);
        collar.bolt(0,0,.018,.042);
      }
      for(let j=0;j<8;j++){
        const a=(j+.5)*PI/4;
        const lock=surface(wing,x+.371*cos(a),y+.371*sin(a),-.742,-1,0,0,a);
        lock.plate(j%2?P:D,.073,.128,.039,-.03,graphite);
        lock.bolt(0,0,.021,.039);
      }
    }else if(type===5){
      const pod=s*1.036;
      wingSkin(hardware,pod*.689,.238,-.774,pod*1.46,-.882,-1.11,.207,.319,.339,s);
      for(const side of [-1,1]){
        const band=surface(hardware,pod+side*.167,.597,-1.008,-1,side*.43,.072,side*.048);
        band.plate(S,.129,.398,.021,-.132,metal);
        band.bar(A,0,-.01,.058,.211,.028);
        band.bolt(0,.121,.023,.025);
      }
      for(let j=0;j<6;j++){
        const a=(j+.5)*PI/3;
        const lock=surface(hardware,s*1.036+.585*sin(a),.556+.585*cos(a),-.802,-1,0,0,-a);
        lock.plate(D,.19,.119,.031,-.081,graphite);
        lock.bolt(0,0,.032,.031);
        for(const k of [-1,1])lock.bar(W,k*.055,0,.018,.067,.034);
      }
    }
  }
}
