import {tailor} from './anatomy.js';
import {addPilotHelmet} from './pilot-helmet.js';
// The pilot stays in the same coordinate system as the exoskeleton during the lock sequence.
const pilots = new Map();
export function createPilot(T, index=0) {
  if (!pilots.has(index)){
    const root=makeSuit(T,index);
    if(index!==4)tailor(T,root.children[0].geometry,index);
    pilots.set(index,root)
  }
  return pilots.get(index).clone();
}
function makeSuit(T,index) {
  const slim=index===0 || index===2;
  const [ceramic, trim, tint, lamp, edge]=[
    [0xe8e7e7,0xd56321,0xcd5309,0xff930a,0xfff4ce],
    [0x31394e,0x636875,0x0752c4,0x5299ff,0xd6f7ff],
    [0xb0193c,0x732139,0xb0043b,0xff196c,0xffecf2],
    [0x0d4c42,0xe5ae56,0x067e7e,0x7afdda,0xffe9ad],
    [0x434855,0xce3126,0x9a190c,0xff5120,0xffd097]
  ][index];
  const carbon=0x151c2b,rubber=0x0c101c,slate=0x303b50,steel=0x7b8ca5;
  const pos=[], colors=[], finishes=[], ids=[];
  // Store the triangle boundaries of the actual suit. Assembly remains one
  // draw, while a released pilot can articulate the same pressure suit.
  const cuts=[];
  const part=name=>cuts.push([name,ids.length]);
  const col=new Map();
  function point(p,c) {
    if(!col.has(c)) col.set(c,new T.Color(c));
    const v=col.get(c);
    pos.push(...p);
    colors.push(v.r,v.g,v.b);
    finishes.push(c===rubber||c===liner?.08:c===steel?.68:.37,c===rubber||c===liner?.64:c===steel?.27:.32,c===lamp?1.25:0);
  }
  // Contour rings, also used for open wraps such as the visor and shin guards.
  // Each row is [height, horizontal radius, depth radius, center x, center z, optional downward V].
  function shell(c,rows,n=10,start=-Math.PI,arc=Math.PI*2,capEnds=true) {
    const closed=arc>=6.28, count=n+(closed?0:1), base=pos.length/3;
    for(let j=0;j<rows.length;j++) {
      const [y,w,d,cx=0,cz=0,sweep=0]=rows[j];
      for (let k=0;k<count;k++){
        const a=start+arc*k/n;
        point([cx+Math.sin(a)*w,y-sweep*Math.cos(a),cz+Math.cos(a)*d],c);
        const p=base+j*count+k, q=base+j*count+((k+1)%count);
        if(j && k<n) ids.push(p-count,q-count,p,p,q-count,q);
      }
    }
    if(closed&&capEnds) {
      const top=base+(rows.length-1)*n;
      const cap=pos.length/3;
      for(const row of [base,top])for(let j=0;j<n;j++){
        const k=(row+j)*3;
        point([pos[k],pos[k+1],pos[k+2]],c);
      }
      const t=cap+n;
      for(let k=1;k<n-1;k++)ids.push(cap,cap+k+1,cap+k,t,t+k,t+k+1);
    }
  }
  // Isolate planar faces from the shared vertices of curved sections.
  function triangle(c,a,b,d){
    const i=pos.length/3;point(a,c);point(b,c);point(d,c);ids.push(i,i+1,i+2);
  }
  // The visor grid reuses its vertices within each curved lens surface.
  const patches=new Map(),seams=new Map();
  function smoothTriangle(paint,a,b,d){
    let i=0;
    for(const v of [a,b,d]){
      const c=Array.isArray(paint)?paint[i++]:paint;
      if(!patches.has(c))patches.set(c,new WeakMap());
      const batch=patches.get(c);
      if(!batch.has(v)){
        const id=pos.length/3;
        batch.set(v,id);
        if(!seams.has(v))seams.set(v,[]);
        seams.get(v).push(id);
        point(v,c);
        finishes[id*3+1]=v.gloss??.185;
        if(v.metal!==undefined)finishes[id*3]=v.metal;
        if(v.luma!==undefined)finishes[id*3+2]=v.luma;
      }
      ids.push(batch.get(v));
    }
  }
  function detail(c,x,y,z,w,h,d,rz=0,ry=0,rx=0){
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'ZYX'));
    const corners=Array.from({length:8},(_,j)=>{
      const v=new T.Vector3((j&1?.5:-.5)*w,(j&2?.5:-.5)*h,(j&4?.5:-.5)*d).applyMatrix4(m);
      return [v.x+x,v.y+y,v.z+z];
    });
    for(const face of [[4,5,7,6],[1,0,2,3],[0,4,6,2],[5,1,3,7],[0,1,5,4],[6,7,3,2]]){
      const o=pos.length/3;
      for(const j of face)point(corners[j],c);
      ids.push(o,o+1,o+2,o,o+2,o+3);
    }
  }
  // Stepped turned parts, in a local frame along the bearing or finger axis.
  function lathe(c,centre,axis,profile,n=10){
    const dir=new T.Vector3(...axis).normalize(),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir);
    const first=pos.length;
    shell(c,profile.map(([depth,r])=>[depth,r,r]),n);
    const v=new T.Vector3();
    for(let k=first;k<pos.length;k+=3){
      v.fromArray(pos,k).applyQuaternion(q);
      pos[k]=centre[0]+v.x;pos[k+1]=centre[1]+v.y;pos[k+2]=centre[2]+v.z;
    }
  }
  function port(x,y,z,r,n=12,axis=[0,0,1],rim=trim) {
    const face=(c,a,b,h,d)=>lathe(c,[x,y,z],axis,[[a*r,h*r],[b*r,d*r]],n);
    face(carbon,-.5,.06,1.2,1.13);face(rim,.05,.21,1,.89);
    face(rubber,.2,.25,.72,.72);face(lamp,.24,.308,.56,.49);
  }
  // The split collar follows the shoulder slope. A core of stretch fabric
  // is visible through the gaps between floating abdominal couplers.
  const lyra=index===0,kael=index===1,rhea=index===2,sol=index===3;
  const hip=slim?.357:.387,mid=slim?.25:.308,chest=slim?.397:kael?.478:.449;
  const second=[0x505360,0x646a75,0x43152e,0xd9cfb7,0x782b32][index];
  const liner=[0x202d44,0x15293e,0x331d32,0x112e34,0x221e28][index];
  part('belt');
  shell(liner,[[1.837,.152,.164],[1.924,hip*.9,.225],[2.031,hip,.249],[2.129,hip*.957,.235],[2.245,mid,.18]],16);
  shell(carbon,[[2.088,hip+.007,.243,0,0,.068],[2.148,hip+.014,.259,0,0,.045],[2.222,hip-.014,.236,0,0,.037],[2.254,mid+.046,.21,0,0,.014]],16);
  shell(steel,[[2.191,hip,.248,0,0,.042],[2.21,hip-.004,.247,0,0,.041]],10,-1.6,3.2);
  detail(slate,0,2.126,.249,.22,.119,.065);
  detail(ceramic,0,2.137,.281,.17,.095,.024);
  detail(carbon,0,2.137,.297,.11,.051,.018);
  detail(lamp,0,2.137,.309,.075,.013,.009);
  part('chest');
  shell(liner,[[2.15,mid+.033,.189],[2.314,mid,.181],[2.434,mid-.009,.16],[2.54,mid+.006,.184],[2.733,chest*.843,.217],[2.934,chest,.245],[3.127,chest,.202],[3.231,chest*.804,.18],[3.312,.186,.149]],18);
  for(let i=0;i<4;i++){
    const y=2.289+i*.109,w=mid+[.01,-.003,.012,.043][i],z=.195+Math.max(0,i-1)*.012;
    shell(i===3?second:slate,[[y,w*.82,z-.008,0,0,.071],[y+.03,w*.998,z+.005,0,0,.071],[y+.106,w+.007,z+.014,0,0,.062]],12,-1.45,2.9);
    detail(carbon,0,y+.006,z+.014,.059,.071,.015);
    detail(i===3?lamp:steel,0,y+.003,z+.024,.029,.011,.011);
  }
  // Plate sections run down a curved spine. Sweep each station about the
  // local tangent. The returned lip on the underside carries the dark seal.
  const hero=index<4, gold=kael?0xce7531:sol?0xe6b45f:rhea?0xcd9070:0xd8a059;
  const frost=[0xe4e5e9,0x525b70,0xad1a42,0xf7e5c4][index],ink=0x10131c;
  const burnish=[0xffefe3,0x80889b,0xe34468,0xffecab][index];
  const velvet=[0x35333e,0x363943,0x461228,0x103938][index];
  const collar=[0x24242d,0x2f3341,0x6d1123,0x0b282b][index];
  const flare=[0xfe7205,0x317aff,0xff0b7e,0x00daae][index];
  const chestEnamel=sol?0xece3c6:ceramic;
  function paired(a,b,c,d,m,side=1,smooth=true){
    const tri=smooth?smoothTriangle:triangle;
    if(side===1){tri(m,a,b,c);tri(m,a,c,d)}
    else {tri(m,a,c,b);tri(m,a,d,c)}
  }
  const metal=0x69646b;
  const profile=[[-1,0],[-.88,.59],[-.57,.808],[.21,1],[.59,.766],[.947,.418],[1,0],[.618,-.76],[-.71,-.68]];
  function sweep(s,rows,m,trim=metal,n=[0,0,1],ridge=trim,lean=0){
    const vectors=rows.map(p=>new T.Vector3(...p.slice(0,3)));
    const outward=new T.Vector3(...n);
    const rings=rows.map(([x,y,z,w,d],i)=>{
      const t=vectors[Math.min(i+1,rows.length-1)].clone().sub(vectors[Math.max(0,i-1)]).normalize();
      const u=new T.Vector3().crossVectors(outward,t).normalize().applyAxisAngle(t,lean);
      const v=new T.Vector3().crossVectors(t,u);
      return profile.map(([a,b])=>[s*(x+u.x*w*a+v.x*d*b),y+u.y*w*a+v.y*d*b,z+u.z*w*a+v.z*d*b]);
    });
    for(let i=1;i<rings.length;i++){
      const a=rings[i-1],b=rings[i];
      for(let j=0;j<a.length;j++){
        const k=(j+1)%a.length,col=[trim,m,m,ridge,m,metal,slate,ink,carbon][j];
        paired(a[j],b[j],b[k],a[k],col,s,j===1||j===2);
      }
    }
    for(const [row,f] of [[rings[0],s],[rings.at(-1),-s]])for(let k=2;k<row.length;k++){
      if(f>0)triangle(velvet,row[0],row[k-1],row[k]);
      else triangle(velvet,row[0],row[k],row[k-1]);
    }
  }
  // Pressed front plates with curved shoulders and contrasting double rims.
  // Clockwise/anticlockwise winding is derived independently of the mirror.
  function plaque(s,m,outline,h=.022,rim=metal,crease=.91){
    const centre=[0,0,0];
    for(const p of outline)for(let i=0;i<3;i++)centre[i]+=p[i]/outline.length;
    const pts=outline.map(([x,y,z])=>[s*x,y,z]);
    const inside=pts.map(([x,y,z])=>[x*crease+s*centre[0]*(1-crease),y*crease+centre[1]*(1-crease),z+h]);
    const back=pts.map(([x,y,z])=>[x,y,z-.074]);
    const mid=[s*centre[0],centre[1],centre[2]+h+.008];
    const dir=Math.sign(pts.reduce((v,[x,y],i)=>v+x*pts[(i+1)%pts.length][1]-y*pts[(i+1)%pts.length][0],0));
    for(let k=0;k<pts.length;k++){
      const j=(k+1)%pts.length;
      paired(back[k],back[j],pts[j],pts[k],ink,dir,false);
      paired(pts[k],pts[j],inside[j],inside[k],rim,dir,false);
      if(dir>0){
        smoothTriangle(m,inside[k],inside[j],mid);
        if(k>=2)triangle(slate,back[0],back[k],back[k-1]);
      }else{
        smoothTriangle(m,inside[j],inside[k],mid);
        if(k>=2)triangle(slate,back[0],back[k-1],back[k]);
      }
    }
  }
  // The standing collar opens below the chin. Sol's heavy silk scarf is
  // gathered diagonally at one shoulder and falls in several creased folds.
  function throat(){
    // The neck sits in an open, turned textile gasket. A return on the
    // inside replaces the old broad grey cap through which the neck passed.
    const lip=sol?3.306:3.371,rad=slim?.151:.168;
    const open=(c,rows)=>shell(c,rows,48,-Math.PI,2*Math.PI,false);
    open(rubber,[[3.147,.273,.194],[3.272,.214,.184],[lip-.03,rad+.017,.169,0,0,.032],
      [lip,rad,.155,0,.001,.042],[lip+.004,rad-.009,.144,0,.001,.042],
      [lip-.004,rad-.019,.133,0,.001,.042],[lip-.067,rad-.029,.128,0,.001,.042]]);
    if(!sol)for(let j=0;j<3;j++){
      const w=rad+.004+.005*j,d=.159+.004*j,h=lip-.004-j*.01;
      open(j===0?0x28202b:j===1?ink:slate,
       [[h-.006,w,d,0,0,.041],[h-.002,w+.001,d+.001,0,0,.041],[h,w-.003,d-.003,0,0,.041]])
    }
    for(const s of [-1,1]){
      const width=sol?2.34:kael?2.77:3.01;
      const arc=(c,rows)=>shell(c,rows,14,s>0?Math.PI-width:-Math.PI,width);
      arc(ink,[[3.406,.269,.212,0,0,.107],[3.352,.243,.199,0,0,.085],[3.281,.244,.218],[3.147,.293,.229]]);
      const a=s*(Math.PI-width);
      const upright=[[3.181,.29,.244,.066],[3.27,.267,.25,.043],[3.405,.277,.232,.107]].map(([y,w,d,dip])=>[Math.sin(a)*w,y-dip*Math.cos(a),Math.cos(a)*d]);
      for(let j=1;j<upright.length;j++){
        const [x,y,z]=upright[j-1],[u,v,w]=upright[j];
        paired([x,y,z],[u,v,w],[u*.934,v,w*.917],[x*.934,y,z*.917],metal,s,false);
      }
      arc(collar,[[3.161,.291,.243,0,0,.068],[3.263,.267,.252,0,0,.046],[3.372,.27,.241,0,0,.097],[3.405,.277,.231,0,0,.107]]);
      arc(sol?gold:metal,[[3.396,.282,.235,0,0,.107],[3.406,.28,.234,0,0,.107],[3.406,.269,.212,0,0,.107]]);
      if(!sol){
        for(let j=0;j<4;j++){
          const a=s*(.746+j*.108),r=.256;
          detail(velvet,Math.sin(a)*r,3.252,Math.cos(a)*.246,.016,.075,.012,s*.051,a);
        }
        detail(ink,s*.114,3.22,.237,.066,.163,.038,s*-.179,s*.36,-.14);
        detail(kael?steel:gold,s*.114,3.239,.261,.054,.106,.022,s*-.179,s*.36,-.127);
        detail(ink,s*.115,3.24,.276,.031,.06,.011,s*-.179,s*.36,-.161);
        detail(steel,s*.115,3.24,.282,.021,.014,.011);
      }
    }
    if(!sol)return;
    const rows=[[.365,.365,3.237,.333,0],[.376,.382,3.262,.338,0],[.366,.384,3.286,.334,.005],
      [.366,.38,3.312,.344,.019],[.353,.366,3.306,.31,.031],[.361,.379,3.309,.264,.067],
      [.341,.358,3.318,.225,.073],[.309,.296,3.306,.215,.025],[.303,.288,3.327,.181,.012],
      [.32,.302,3.336,.146,-.023],[.29,.277,3.352,.111,-.057],[.259,.26,3.36,.08,-.066],
      [.237,.25,3.376,.067,-.048],[.209,.203,3.37,.078,-.03]];
    const bands=rows.map(([w,d,y,sweep,slant])=>Array.from({length:33},(_,k)=>{
      const a=(k-16)*Math.PI/16,tx=Math.sin(a),tz=Math.cos(a);
      return [w*tx,y+tx*slant-Math.max(0,tz)*sweep,d*tz+.012]
    }));
    const colors=[ink,gold,0x0c2329,0xc2985e,0x102327,0x123436,0x092125,0x142c2e,0x194041,0x112d30,0x112d30,0x1d3b39,0x071b20];
    for(let j=1;j<bands.length;j++)for(let k=0;k<32;k++)
      paired(bands[j-1][k],bands[j-1][k+1],bands[j][k+1],bands[j][k],colors[j-1]);
  }
  function cuirass(){
    shell(carbon,[[2.674,chest*.7,.216],[2.877,chest+.015,.251],[3.093,chest+.018,.226],[3.231,chest*.733,.19]],20);
    shell(velvet,[[2.743,chest*.763,.223,0,-.058],[3.021,chest+.024,.242,0,-.045],[3.207,chest*.824,.213,0,-.011]],18);
    for(const s of [-1,1]){
      const w=chest;
      if(slim){
        const c=rhea?0x8f1634:0xebe8e9;
        // Fitted, roll-formed double shells. Inset mechanical stays follow
        // their outside edges rather than floating on the uniform.
        const rows=[[2.655,.089,.101,.139,.096],[2.709,.152,.141,.166,.135],
        [2.78,.194,.18,.188,.148],[2.875,.206,.199,.195,.151],
        [2.958,.192,.191,.192,.146],[3.043,.171,.147,.18,.147],
        [3.112,.111,.092,.187,.143]];
        shell(c,rows.map(([y,x,z,u,v])=>[y,x,z,u*s,v]),20);
        shell(carbon,[[2.608,.104,.103,s*.141,.135],[2.645,.12,.14,s*.143,.132],[2.694,.144,.162,s*.152,.12],[2.734,.16,.176,s*.171,.119]],16);
        shell(rhea?gold:metal,[[2.672,.142,.16,s*.151,.125],[2.689,.149,.163,s*.154,.123]],12,-1.56,3.12);
        shell(rhea?0x5d172a:trim,rows.slice(1).map(([y,x,z,u,v])=>[y,x+.005,z+.005,u*s,v]),4,s*.456-.082,.164);
        sweep(s,[[.278,2.697,.27,.014,.011],[.342,2.81,.28,.048,.023],[.376,2.96,.264,.029,.025],[.346,3.066,.187,.026,.014]],carbon,gold,[.44,0,1],slate);
        sweep(s,[[.351,2.828,.304,.008,.005],[.364,2.872,.299,.014,.008],[.388,2.952,.28,.006,.008]],lamp,flare,[.52,0,1],lamp);
        sweep(s,[[.026,2.938,.28,.008,.012],[.105,3.02,.324,.025,.019],[.212,3.055,.301,.046,.031],[.339,3.036,.243,.017,.008]],slate,gold,[0,.6,1],rhea?gold:frost);
      }else{
        const scale=kael?1:.945;
        plaque(s,chestEnamel,[[.038,2.672,.276],[.241,2.713,.253],[w*.912,2.855,.168],[w*.966,3.03,.148],[.273,3.091,.22],[.078,3.035,.283]].map(([x,y,z])=>[x*scale,y,z]),.042,kael?0x4d5369:gold);
        plaque(s,frost,[[.079,2.755,.319],[.173,2.76,.302],[.395,2.914,.224],[.347,2.966,.246],[.224,2.938,.287]],.011,sol?gold:slate);
        plaque(s,carbon,[[.109,3.081,.265],[.37,3.15,.218],[.386,3.057,.22],[.248,3.01,.275],[.104,3.034,.29]]);
        sweep(s,[[.104,3.023,.327,.006,.005],[.257,3.05,.303,.018,.011],[.354,3.096,.258,.009,.009]],lamp,flare,[0,0,1],lamp);
        for(let k=0;k<3;k++)detail(kael?steel:gold,s*(.14+.031*k),2.778+k*.017,.329-.008*k,.018,.056,.01,-s*.21,s*.28);
      }
      // Collarbone stays and textile harness with load-bearing buckles.
      sweep(s,[[.023,3.031,.292,.013,.012],[.13,3.1,.267,.047,.033],[.267,3.161,.233,.078,.052],[w,3.215,.145,.067,.036],[w+.071,3.217,-.058,.012,.014]],kael?slate:collar,metal,[0,.74,1],chestEnamel);
      sweep(s,[[.162,3.108,.313,.004,.006],[.264,3.154,.288,.018,.011],[.343,3.177,.263,.006,.007]],flare,metal,[0,.32,1],lamp);
      const u=w*.839;
      detail(ink,s*u,3.103,.217,.101,.291,.065,-s*.225,s*.69,-.277);
      detail(kael?metal:gold,s*u,3.131,.256,.109,.09,.03,-s*.203,s*.52,-.273);
      detail(ink,s*u,3.137,.276,.072,.052,.021,-s*.203,s*.52,-.228);
      detail(steel,s*u,3.137,.287,.063,.016,.012,-s*.203,s*.52,-.228);
      for(let k=0;k<(kael?3:2);k++){
        const y=2.521+k*.111;
        sweep(s,[[.041,y,.212,.015,.012],[.18,y+.038,.215,.064,.026],[w*.788,y+.089,.136,.066,.041],[w*.886,y+.125,-.051,.04,.023]],k?collar:velvet,metal,[.4,0,1],k===1?chestEnamel:slate)
      }
    }
    const center=kael?.136:.086;
    plaque(1,carbon,[[-center,3.003,.311],[0,3.108,.315],[center,3.003,.311],[.063,2.673,.305],[0,2.598,.276],[-.063,2.673,.305]],.018,slim?metal:gold);
    if(kael){
      plaque(1,frost,[[-.158,3.111,.301],[.158,3.111,.301],[.104,3.01,.34],[0,2.962,.351],[-.104,3.01,.34]]);
      for(const s of [-1,1])sweep(s,[[0,2.927,.35,.014,.008],[.112,2.99,.34,.019,.008],[.256,3.029,.322,.003,.005]],flare,metal,[0,0,1],lamp);
    }else{
      plaque(1,sol?lamp:gold,[[0,2.913,.351],[.044,2.818,.339],[0,2.715,.345],[-.044,2.818,.339]],.017,sol?gold:metal,.77);
    }
    for(let i=0;i<3;i++){
      const y=2.231+.11*i;
      for(const s of [-1,1]){
        const x=mid*.86;
        sweep(s,[[.047,y,.24,.014,.009],[.155,y+.038,.206,.037,.02],[x,y+.065,.134,.049,.018],[x+.031,y+.127,.102,.011,.008]],metal,ink,[.374,0,1],i===1?trim:velvet)
      }
    }
    throat();
  }
  // Distinct pauldron tooling. The edge of each feather is formed from a
  // closed, curved wedge. Each echelon peels out from the preceding fan.
  function pauldron(s){
    const x=span;
    if(lyra||rhea){
      const c=lyra?0xd7d4d6:0x8e102f;
      for(let tier=0;tier<3;tier++){
        const h=3.153+tier*.068,len=(lyra?.413:.322)-tier*.067;
        for(let k=0;k<5;k++){
          const t=(k-2)*.674,u=Math.cos(t),v=Math.sin(t);
          const tip=.318+.041*(2-k)+tier*.023;
          const dep=(i)=>.222+i*.063+tier*.012;
          const root=x+.034;
          const lift=lyra?.012:.084;
          const wing=[[root+u*dep(-1),h+.035,v*dep(-1),.051,.027],
            [root+u*dep(.2)+.026,h-.014,v*dep(.2),.087,.028],
            [root+u*dep(.71)+tip*.328,h-len*.478+lift*.68,v*dep(.71)-.052,.078,.022],
            [root+u*dep(.59)+tip*.605,h-len*.734+lift,v*dep(.21)-.098,.048,.023],
            [root+u*dep(.45)+tip*.89,h-len+lift,v*dep(-.11)-.177,.002,.004]];
          sweep(s,wing,(tier+k)%3===0?c:frost,lyra?steel:collar,[u,.336,v],lyra?0xf2ece7:0xe32656);
        }
      }
      sweep(s,[[x-.077,3.159,.138,.045,.038],[x+.018,3.249,.192,.081,.061],[x+.166,3.327,.133,.132,.069],[x+.358,3.286,.008,.112,.053],[x+.482,3.216,-.171,.006,.008]],frost,metal,[0,1,.58],lyra?0xf7f4ed:collar);
      const m=lyra?ceramic:velvet;
      detail(velvet,s*(x+.219),3.298,.17,.116,.043,.024,-s*.37,s*.55);
      detail(lamp,s*(x+.216),3.296,.187,.068,.017,.019,-s*.37,s*.55);
      plaque(s,m,[[x-.059,3.047,.18],[x+.063,3.063,.258],[x+.26,3.19,.205],[x+.204,3.254,.166],[x-.018,3.189,.177]],.018,metal);
      port(s*(x+.083),3.115,.264,.101,14,[s*.347,0,.94],lyra?gold:metal);
      lathe(velvet,[s*(x+.083),3.115,.264],[s*.347,0,.94],[[.029,.043],[.039,.039]],14);
      lathe(steel,[s*(x+.083),3.115,.264],[s*.347,0,.94],[[.039,.029],[.045,.023]],10);
      plaque(s,lyra?ceramic:velvet,[[x-.031,3.042,.239],[x+.072,3.015,.258],[x+.158,3.052,.241],[x+.075,2.9,.214],[x-.007,2.94,.183]],.021,metal);
      sweep(s,[[x+.079,3.213,.207,.005,.004],[x+.203,3.281,.18,.018,.011],[x+.32,3.243,.144,.003,.007]],lamp,flare,[0,1,1],lamp)
    }else if(kael){
      for(let k=0;k<3;k++){
        const y=2.849+k*.129,a=x+.165-k*.031;
        shell(slate,[[y,.164,.164,s*a],[y+.033,.223,.248,s*a],[y+.139,.21,.255,s*(a-.033)],[y+.23,.139,.19,s*(a-.091)]],8);
        plaque(s,k===2?0x41485a:0x272c3e,[[a-.167,y+.114,.192],[a+.093,y+.03,.227],[a+.215,y+.059,.123],[a+.212,y+.145,.148],[a+.086,y+.188,.23],[a-.129,y+.217,.194]],.023,metal);
        detail(k===2?gold:steel,s*(a+.034),y+.068,.248,.083,.014,.02,-s*.28);
      }
      plaque(s,carbon,[[.463,3.235,.235],[.538,3.138,.259],[.78,3.192,.222],[.843,3.269,.181],[.692,3.327,.122],[.513,3.295,.171]],.011,steel);
      for(let k=0;k<4;k++)detail(gold,s*(.566+.03*k),3.188+.006*k,.275-.005*k,.016,.044,.016,-s*.49,s*.217);
      sweep(s,[[.441,3.175,.263,.014,.008],[.435,3.091,.26,.018,.01],[.469,2.949,.22,.015,.008]],lamp,flare,[0,0,1],lamp);
    }else{
      // Hand-trimmed enamel plate with the same four-lobed star as Sol's
      // insignia. Fine gold pinstripes follow a folded base.
      shell(collar,[[2.906,.153,.219,s*.627],[3.042,.242,.268,s*.595],[3.209,.205,.251,s*.554],[3.317,.091,.134,s*.518]],16);
      plaque(s,0x164840,[[.396,3.04,.231],[.547,3.013,.274],[.811,2.904,.183],[.87,3.083,.165],[.787,3.211,.168],[.62,3.311,.162],[.496,3.285,.209],[.42,3.211,.228]],.028,gold,.932);
      for(let k=0;k<8;k++){
        const a=k*Math.PI*.25+.281,dx=Math.cos(a),dy=Math.sin(a),len=k%2?.084:.143;
        const pt=(u,v)=>[.626+dx*u+dy*v,3.158+dy*u-dx*v,.298-.181*(dx*u+dy*v)-.284*(dy*u-dx*v)];
        const p=pt(.009,0),q=pt(len*.443,.022),r=pt(len,0),b=pt(len*.443,-.022);
        for(const [u,v] of [[p,q],[q,r],[r,b],[b,p]]){
          const m=[u[0]*s,u[1],u[2]],n=[v[0]*s,v[1],v[2]],l=Math.hypot(v[0]-u[0],v[1]-u[1]);
          const x=.007*(v[1]-u[1])/l,y=.007*(u[0]-v[0])/l;
          paired(m,n,[n[0]+s*x,n[1]+y,n[2]],[m[0]+s*x,m[1]+y,m[2]],gold,-s,false);
        }
      }
      port(s*.626,3.159,.301,.022,8,[s*.18,.28,1],gold);
      sweep(s,[[.394,3.114,.258,.017,.011],[.489,3.262,.244,.027,.016],[.609,3.323,.198,.04,.023],[.777,3.231,.207,.009,.01]],gold,velvet,[0,.42,1],burnish);
    }
    const arm=span+.124;
    sweep(s,[[arm+.082,2.608,.131,.015,.008],[arm+.083,2.759,.174,.055,.023],[arm+.062,2.908,.182,.058,.036],[arm-.007,3.004,.142,.01,.008]],sol?chestEnamel:ceramic,metal,[.586,0,1],trim);
  }
  // Flexible undersuit joins slim gauntlets to a segmented bracer. Solid
  // ceramic deflectors follow the calf instead of obscuring the foot pivot.
  function bracer(s){
    const n=span,c=sol?chestEnamel:frost;
    sweep(s,[[n+.39,2.04,.251,.04,.017],[n+.365,2.16,.306,.092,.025],[n+.31,2.295,.278,.119,.036],[n+.225,2.463,.218,.081,.039],[n+.21,2.495,.162,.011,.014]],c,kael?steel:gold,[.081,0,1],velvet);
    sweep(s,[[n+.375,2.108,.317,.006,.004],[n+.332,2.215,.323,.016,.011],[n+.26,2.381,.283,.011,.006]],flare,ink,[0,0,1],lamp);
    for(let j=0;j<(kael?3:2);j++){
      const c=kael?slate:ceramic,h=j*.051;
      lathe(c,[n*s+s*(.363-h*.21),2.102+h,.171-h*.539],[-s*.37,.86,-.415],[[-.019,.111],[.003,.137],[.035,.134]],10);
    }
  }
  function thighCover(s){
    const m=sol?chestEnamel:ceramic;
    const over=lyra?.06:kael?.047:rhea?-.017:.037;
    sweep(s,[[.377,1.247,.153,.009,.01],[.372,1.423,.211,.067,.017],[.393,1.638,.174,.078,.023],[.349,1.805,.122,.108,.046],[.311,1.946,.167,.027,.017]],m,metal,[.649,.093,1],kael?steel:trim);
    sweep(s,[[.274,1.28,.226,.012,.01],[.253,1.42,.265,.023,.009],[.151,1.707,.227,.012,.012]],velvet,metal,[.11,0,1],slate);
    if(!kael)plaque(s,m,[[.187,1.787,.211],[.273,1.847,.241],[.328,1.947,.213],[.354,2.057,.14],[.189,2.043,.226],[.124,1.933,.218]],.024,sol?gold:metal);
    for(let j=0;j<2;j++){
      const t=j*.081;
      sweep(s,[[.373+t,1.592-over,.071,.008,.006],[.416+t*.51,1.753-over,.103,.061,.026],[.397,1.996,.11,.069,.037],[.331,2.094,.166,.029,.026]],j===0?m:slate,j===0?gold:metal,[.721,0,1],velvet)
    }
    if(kael){
      for(let i=0;i<3;i++){
        const y=1.668+i*.113;
        plaque(s,i===1?steel:slate,[[.084,y,.196],[.185,y-.038,.251],[.354,y+.014,.203],[.396,y+.105,.138],[.223,y+.14,.235],[.091,y+.103,.192]],.028,ink)
      }
    }
  }
  function greave(s){
    const m=sol?chestEnamel:ceramic;
    sweep(s,[[.367,.339,.136,.017,.01],[.372,.483,.172,.063,.019],[.36,.772,.212,.095,.032],[.32,.903,.218,.094,.031],[.315,.966,.201,.043,.023]],m,metal,[.156,.045,1],trim);
    const w=kael?.161:.134;
    plaque(s,sol?collar:m,[[.313,.886,.243],[.31+w,.991,.212],[.304+w,1.123,.201],[.294,1.19,.213],[.295-w,1.098,.211],[.304-w,.984,.205]],.035,gold,.872);
    detail(velvet,.302*s,1.046,.265,w*1.342,.057,.037);
    detail(lamp,.302*s,1.048,.289,w*.8,.017,.013);
    for(let i=0;i<2;i++){
      const a=.516+i*.05;
      detail(velvet,s*.35,a,.206,.118,.028,.024,s*.241);
    }
    sweep(s,[[.478,.52,.041,.016,.013],[.462,.759,.097,.056,.029],[.456,.922,.035,.051,.023],[.423,.985,-.072,.008,.007]],m,metal,[1,0,.097],trim)
  }
  if(hero)cuirass();
  else{
    // Ceramic cuirass with a rolled lip at the base and plate cut-outs at
    // the upper arms. The wrapped pinstripes meet at the keel of the chest.
    const rise=lyra?.167:kael?.067:rhea?.122:.09;
    shell(carbon,[[2.745,chest*.725,.248,0,0,rise],[2.82,chest*.927,.261,0,0,.091],[3.09,chest+.019,.241],[3.197,chest,.221,0,0,.039],[3.267,chest*.754,.194,0,0,.042]],18);
    shell(ceramic,[[2.763,chest*.735,.257,0,0,rise],[2.825,chest*.958,.285,0,0,rise*.64],[2.945,chest+.012,.302],[3.07,chest+.018,.266],[3.162,chest+.005,.254,0,0,.011],[3.224,chest*.85,.21,0,0,.022],[3.25,chest*.65,.188,0,0,.038]],20);
    shell(trim,[[2.801,chest*.887,.29,0,0,rise*.85],[2.822,chest*.95,.299,0,0,rise*.822]],14,-1.48,2.96);
    shell(slate,[[2.751,.044,.027,0,.272],[2.931,.147,.052,0,.28],[3.063,.151,.053,0,.263],[3.186,.08,.036,0,.223]],10);
    port(0,2.981,.323,kael?.115:.091,sol?14:rhea?5:lyra?4:8);
    shell(carbon,[[3.178,.202,.197],[3.251,.256,.23],[3.308,.222,.219],[3.39,.173,.167]],16);
    shell(trim,[[3.251,.264,.238,0,0,.014],[3.275,.248,.233,0,0,.012]],16);
    shell(rubber,[[3.285,.221,.207],[3.336,.203,.185],[3.41,.157,.157]],14);
  }
  // Spine, coolant feed and release studs on the rear of the harness.
  shell(slate,[[2.349,.083,.073,0,-.16],[2.694,.132,.119,0,-.21],[3.02,.214,.161,0,-.222],[3.191,.254,.143,0,-.18],[3.239,.178,.113,0,-.152]],10);
  for(let i=0;i<5;i++)detail(i===3?lamp:steel,0,2.609+.091*i,-.317-i*.019,.121,.043,.035,0,0,-.2);
  const span=slim?.446:.503;
  for(const s of [-1,1]){
    const strip=(c,rows,width,offset=0,n=8)=>shell(c,rows,n,s*offset-width/2,width);
    if(hero)part('chest');
    else{
      detail(second,s*.237,3.068,.214,.195,.086,.049,s*.317,s*.58);
      detail(carbon,s*.241,3.066,.24,.172,.074,.026,s*.317,s*.58);
      for(let i=0;i<3;i++)detail(i===0?lamp:steel,s*(.203+.037*i),3.046+i*.014,.286-.024*i,.018,.045,.016,s*-.23,s*.561);
    }
    detail(trim,s*.195,3.113,-.287,.04,.141,.047,-s*.413);
    detail(ceramic,s*.164,2.944,-.32,.069,.292,.085,-s*.245,0,.12);
    shell(ceramic,[[2.184,.05,.092,s*(mid+.011),.038],[2.233,.064,.121,s*(mid+.016),.032],[2.441,.046,.107,s*(mid-.021),.031],[2.589,.052,.112,s*(mid+.01),.032],[2.779,.06,.13,s*(chest*.79),.024]],10);
    detail(trim,s*(mid+.011),2.27,.129,.036,.113,.026,s*.231,s*.376);
    detail(carbon,s*.18,2.908,-.342,.055,.164,.069,-s*.235,0,.17);
    for(let j=0;j<3;j++)detail(j===0?lamp:steel,s*(.17+.006*j),2.878+.036*j,-.376,.046,.012,.012,s*.232);
    detail(slate,s*.083,2.547,-.238,.024,.227,.05,-s*.198,0,-.236);
    part('belt');
    shell(ceramic,[[1.837,.046,.076,s*.367,-.013],[1.908,.082,.126,s*.372,.003],[2.099,.086,.157,s*.343,.026],[2.161,.064,.129,s*.316,.015]],10);
    detail(slate,s*.257,2.129,.179,.132,.123,.111,s*.14,s*.65);
    detail(trim,s*.286,2.135,.232,.068,.081,.022,s*.14,s*.65);
    part('boot'+s);
    const boot=s*.392;
    shell(rubber,[[0,.145,.251,boot,.065],[.043,.158,.263,boot,.068],[.098,.155,.256,boot,.063]],12);
    shell(slate,[[.072,.153,.255,boot,.07],[.15,.146,.231,boot,.062],[.202,.124,.156,boot,.031],[.284,.115,.126,s*.382,-.01],[.355,.112,.122,s*.376,-.014]],12);
    strip(ceramic,[[.076,.16,.269,boot,.064],[.119,.157,.265,boot,.067],[.158,.141,.244,boot,.052],[.196,.133,.19,boot,.036]],3.27,0,10);
    strip(trim,[[.071,.164,.27,boot,.066],[.091,.164,.27,boot,.068]],2.88);
    detail(second,boot,.196,.193,.207,.036,.065,0,0,.427);
    detail(carbon,boot,.235,.13,.206,.045,.062,0,0,.437);
    detail(steel,boot,.25,.154,.084,.032,.046,0,0,.436);
    detail(slate,boot,.161,-.143,.196,.139,.081,0,0,-.145);
    part('shin'+s);
    shell(liner,[[.25,.11,.132,boot,-.013],[.428,.096,.114,s*.365,-.025],[.637,.143,.156,s*.343,-.038],[.751,.15,.168,s*.328,-.029],[.866,.149,.152,s*.316,0],[1.046,.126,.138,s*.3,.033],[1.17,.121,.132,s*.296,.031]],12);
    shell(steel,[[.292,.124,.142,s*.378,-.018],[.333,.126,.146,s*.374,-.014]],10);
    strip(ceramic,[[.338,.113,.122,s*.373,.027],[.434,.121,.133,s*.364,.022],[.74,.161,.192,s*.332,.003],[.889,.154,.166,s*.31,.047,.029],[.954,.129,.147,s*.296,.058,.059]],4.07,0,12);
    strip(second,[[.459,.131,.145,s*.371,.031],[.753,.167,.19,s*.33,.026],[.915,.164,.154,s*.308,.067,.029]],.81,.88,5);
    strip(trim,[[.414,.083,.133,s*.365,.03],[.729,.164,.192,s*.335,.012],[.866,.141,.164,s*.316,.057]],.269,0,4);
    detail(lamp,s*.342,.733,.209,.02,.148,.015,s*.121,0,.145);
    shell(slate,[[.422,.044,.052,s*.364,-.091],[.644,.086,.077,s*.342,-.138],[.779,.079,.074,s*.33,-.151],[.912,.051,.062,s*.309,-.078]],8);
    detail(trim,s*.341,.694,-.219,.036,.125,.013,s*.09,0,-.1);
    detail(steel,s*.341,.785,-.216,.074,.019,.026,0,0,.26);
    shell(rubber,[[.932,.136,.131,s*.303,.055],[1.011,.159,.139,s*.3,.059],[1.132,.144,.143,s*.292,.035],[1.17,.126,.119,s*.292,.036]],12);
    shell(kael?ceramic:slate,[[.9,.044,.049,s*.311,.159],[.986,.118,.084,s*.303,.167],[1.071,.146,.11,s*.3,.154],[1.132,.126,.106,s*.292,.139],[1.177,.064,.065,s*.285,.122]],10);
    detail(trim,s*.297,1.061,.255,.135,.044,.022);
    detail(lamp,s*.298,1.064,.268,.093,.018,.011);
    lathe(second,[s*.428,1.078,.045],[s,0,0],[[-.033,.084],[.022,.083],[.041,.065]],8);
    if(hero)greave(s);
    part('thigh'+s);
    shell(liner,[[1.102,.123,.132,s*.287,.04],[1.266,.15,.159,s*.276,.026],[1.438,.179,.206,s*.251,.024],[1.676,.194,.22,s*.216,.009],[1.82,.183,.222,s*.204,-.014],[1.998,.18,.203,s*.181,-.021],[2.092,.15,.154,s*.17,-.014]],14);
    strip(slate,[[1.19,.139,.143,s*.279,.05],[1.399,.191,.205,s*.248,.044],[1.659,.204,.221,s*.228,.024],[1.788,.19,.218,s*.209,.003,.08]],2.95,.07,10);
    strip(ceramic,[[1.237,.153,.182,s*.272,.051],[1.393,.201,.221,s*.253,.044],[1.705,.211,.217,s*.229,.031],[1.846,.209,.205,s*.203,.017,.074]],kael?2.21:1.35,1.07);
    strip(trim,[[1.336,.198,.213,s*.26,.046],[1.506,.212,.236,s*.25,.036],[1.779,.224,.211,s*.217,.023,.082]],.18,.664,3);
    detail(carbon,s*.432,1.558,.032,.062,.277,.128,s*.086);
    strip(slate,[[1.25,.157,.176,s*.27,.01],[1.521,.179,.202,s*.242,-.005],[1.776,.194,.229,s*.209,-.018]],1.366,2.89,7);
    strip(second,[[1.465,.197,.217,s*.241,.004],[1.51,.195,.219,s*.242,-.004]],1.294,2.89,7);
    detail(second,s*.469,1.594,.027,.022,.178,.081,s*.086);
    if(hero)thighCover(s);
    part('arm'+s);
    const a=s*span;
    shell(liner,[[2.472,.111,.117,a+s*.205,.03],[2.632,.112,.121,a+s*.173,.018],[2.78,.131,.138,a+s*.13,0],[2.936,.138,.148,a+s*.081,0],[3.086,.162,.151,a,0],[3.208,.136,.111,a-s*.021,0]],12);
    shell(second,[[2.651,.122,.131,a+s*.169,.018],[2.698,.132,.142,a+s*.157,.016]],10);
    strip(slate,[[2.733,.132,.159,a+s*.153,.002,.033],[2.89,.147,.167,a+s*.103,-.004],[2.997,.148,.171,a+s*.061,.009]],3.08,.41);
    const cap=kael?.237:rhea?.181:sol?.22:.199;
    shell(carbon,[[2.887,cap*.66,.157,a+s*.097,0],[3.023,cap*.88,.191,a+s*.057,0],[3.166,cap*.828,.17,a+s*.03,0],[3.243,.116,.128,a,0]],12);
    if(hero)pauldron(s);
    else{
      shell(ceramic,[[2.941,cap*.804,.173,a+s*.099,0,.023],[2.999,cap*.977,.211,a+s*.081,0],[3.099,cap,.219,a+s*.053,0],[3.195,cap*.889,.192,a+s*.041,0],[3.252,cap*.623,.136,a+s*.017,0],[3.282,.053,.075,a,0]],16);
      strip(trim,[[2.958,cap*.891,.202,a+s*.097,0,.029],[2.989,cap*.978,.217,a+s*.085,0,.024]],3.74,.43);
      port(a+s*.231,3.119,0,.095,10,[s,.21,0]);
      detail(carbon,a+s*.067,3.115,.211,.115,.046,.028);
      detail(lamp,a+s*.067,3.115,.231,.081,.016,.016);
    }
    shell(rubber,[[2.427,.074,.085,a+s*.23,.053],[2.517,.139,.147,a+s*.202,.016],[2.603,.128,.126,a+s*.173,.011]],10);
    lathe(steel,[a+s*.313,2.542,.024],[s,.13,0],[[-.042,.076],[.023,.083],[.043,.069]],8);
    part('sleeve'+s);
    shell(liner,[[1.977,.079,.085,a+s*.409,.212],[2.17,.1,.118,a+s*.342,.145],[2.356,.124,.141,a+s*.267,.086],[2.455,.119,.121,a+s*.224,.05],[2.554,.103,.108,a+s*.19,.019]],12);
    strip(ceramic,[[2.073,.096,.11,a+s*.386,.193],[2.213,.112,.145,a+s*.332,.141],[2.36,.145,.153,a+s*.268,.086],[2.44,.136,.131,a+s*.238,.065],[2.488,.106,.103,a+s*.221,.055]],4.4,.372,10);
    strip(trim,[[2.111,.114,.119,a+s*.386,.189],[2.337,.152,.162,a+s*.285,.092],[2.482,.133,.111,a+s*.23,.067]],.236,.91,4);
    if(!hero)detail(slate,a+s*.314,2.256,.253,.104,.201,.042,s*.408,0,-.34);
    if(!hero)detail(lamp,a+s*.32,2.236,.283,.023,.129,.016,s*.405,0,-.34);
    lathe(second,[a+s*.392,2.051,.2],[-s*.37,.86,-.415],[[-.047,.098],[-.028,.116],[.024,.116],[.043,.097]],10);
    if(hero)bracer(s);
    // Four independent knuckles, curled phalanges and an opposing thumb.
    const palm=a+s*.434;
    shell(rubber,[[1.864,.088,.06,palm+s*.025,.261],[1.92,.101,.079,palm+s*.012,.247],[1.971,.094,.084,palm,.236],[2.042,.074,.077,palm-s*.027,.209]],10);
    strip(ceramic,[[1.913,.094,.079,palm+s*.017,.256],[1.97,.093,.094,palm,.231],[2.011,.076,.088,palm-s*.011,.219]],2.08,.074);
    for(let j=0;j<4;j++){
      const x=palm+s*(j*.047-.048),h=1.865+[.006,0,.006,.024][j];
      lathe(slate,[x,h,.283],[-s*.12,1,.32],[[-.053,.019],[-.042,.024],[.017,.026],[.037,.02]],6);
      lathe(rubber,[x+s*.004,h-.056,.249],[-s*.035,.35,1],[[-.045,.016],[-.036,.022],[.018,.023]],6);
      detail(second,x,h+.007,.311,.033,.034,.016,0,0,.18);
    }
    lathe(steel,[palm-s*.086,1.916,.245],[s*.37,.89,-.21],[[-.06,.026],[-.006,.039],[.06,.031]],7);
    lathe(carbon,[palm-s*.086,1.866,.225],[-s*.54,.65,.49],[[-.049,.022],[-.019,.03],[.034,.029]],7);
  }
  part('helmet');
  addPilotHelmet({T,index,slim,ceramic,trim,tint,lamp,edge,carbon,rubber,slate,steel,shell,detail,triangle,smoothTriangle,lathe,port});
  const raw=new T.BufferGeometry();
  raw.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  raw.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  raw.setAttribute('fabFinish',new T.Float32BufferAttribute(finishes,3));
  raw.setIndex(ids);
  raw.computeVertexNormals();
  // A change of visor tint needs two colors but one continuous reflection.
  const normals=raw.attributes.normal,mean=new T.Vector3(),temp=new T.Vector3();
  for(const group of seams.values())if(group.length>1){
    mean.set(0,0,0);
    for(const i of group)mean.add(temp.fromBufferAttribute(normals,i));
    mean.normalize();
    for(const i of group)normals.setXYZ(i,mean.x,mean.y,mean.z);
  }
  const geo=raw.toNonIndexed(); raw.dispose();
  geo.computeBoundingSphere();
  geo.userData.suitPanels=cuts;
  const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.33,metalness:.34});
  skin.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 fabFinish; varying vec3 vSuit;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSuit=fabFinish;');
    shader.fragmentShader='varying vec3 vSuit;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      metalnessFactor = vSuit.x;
      roughnessFactor = vSuit.y;
      totalEmissiveRadiance += diffuseColor.rgb * vSuit.z;
    `).replace('#include <opaque_fragment>', `
      vec3 eyeDirection=normalize(vViewPosition);
      float depthFactor=1.-clamp(dot(normal,eyeDirection),0.,1.);
      vec3 envDir=reflect(-eyeDirection,normal)*mat3(viewMatrix);
      float lensMask=1.-smoothstep(.195,.26,vSuit.y);
      float skyline=1.-smoothstep(.015,.084+min(.16,fwidth(envDir.y)),abs(envDir.y-.174));
      float softbox=smoothstep(.75,.97,dot(envDir,normalize(vec3(.35,.65,.75))));
      float lampStrip=1.-smoothstep(.012,.045+min(.12,fwidth(envDir.x)),abs(envDir.x+.44));
      vec3 lustre=vec3(.57,.77,1.)*(.13*skyline+.44*softbox)+vec3(1.,.6,.32)*lampStrip*.24;
      outgoingLight+=lustre*(.21+.79*lensMask)+vec3(.089,.164,.258)*pow(depthFactor,3.);
      outgoingLight+=vec3(.036,.064,.12)*lensMask*max(0.,envDir.y);
      // The low-roughness dielectric shield is the only surface whose
      // reflection takes a two-tone interference coating. No transparent
      // layers are needed, including when the pilot turns edge-on.
      float shield=1.-smoothstep(.10,.15,vSuit.y);
      vec2 footprint=fwidth(envDir.xy);
      if(shield>.01) {
        vec3 band=normalize(diffuseColor.rgb+.022);
        float above=smoothstep(-.22,.77,envDir.y);
        float spec=1.-smoothstep(.015,.05+footprint.y,abs(envDir.y-.38));
        float bars=1.-smoothstep(.03,.055+footprint.x,abs(envDir.x-.2));
        float hue=depthFactor*depthFactor;
        vec3 film=mix(band,band.brg,.32*hue+.13*above);
        outgoingLight+=shield*(film*(.11*above+.21*hue+.15*spec)+
            vec3(.44,.64,.85)*bars*above*.39);
      }
      #include <opaque_fragment>
    `);
  };
  const mesh=new T.Mesh(geo,skin);
  mesh.castShadow=true; mesh.receiveShadow=true;
  const root=new T.Group();root.name='Pilot';root.add(mesh);return root;
}
