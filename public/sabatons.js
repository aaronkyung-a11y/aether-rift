// The forged boot, folded greave and rear guard ride on the knee
// carrier. The flex line at the ankle stays clear of the rotating hub.
export function sabatons({type,root,buffers,bake,mat,glow,P,S,A,L,M,metal,nickel,graphite,voidMetal}){
 const ivory=type===0,navy=type===1,rose=type===4,jade=type===5;
 if(!(ivory||navy||rose||jade))return;
 const finish=mat(ivory?0xfbf6eb:navy?0x516d89:rose?0xe22852:0x20977d,.33,.275);
 const bright=mat(ivory?0xe5b56c:navy?0x9fb5cb:rose?0xe4898d:0xd2a456,.62,.244);
 const dark=mat(ivory?0x293242:navy?0x0f2035:rose?0x340e24:0x133539,.43,.365);
 const steel=mat(0x4e5963,.66,.36);
 const hot=glow(ivory?0xffd886:navy?0x9fdfff:rose?0xff8597:0x96ffe3,.97);
 const boot=navy?1.106:rose?.885:jade?1.016:.978;
 const length=navy?.984:rose?1.123:jade?1.024:1.084;
 for(const s of [-1,1]){
   const g=root.getObjectByName('knee'+s),p=buffers.get(g).pos;
   // Tuck the older carrier into the new outer shell. Preserve the
   // tread height, seal, rear nozzle and both transverse axle centres.
   for(let i=0;i<p.length;i+=3){
     const y=p[i+1],z=p[i+2];
     if(y< -1.755&&z>.153){
       const t=Math.min(1,(z-.153)/.359);
       p[i]=.079*s+(p[i]-.079*s)*(1-t*(navy?.123:.268));
       p[i+2]=.153+(z-.153)*.835
     }else if(z>.181&&y>=-1.755){
       p[i+2]=.181+(z-.181)*(navy?.634:.52)
     }
   }
   // One closed sweep, split at each material boundary. The longitudinal
   // creases accent the light across the convex centres of the plates.
   function sweep(rows,paint,end=metal){
     const n=rows[0].length;
     function add(c,verts,ids){bake(g,c,verts,s<0?ids.reverse():ids)}
     for(let k=0;k<n;k++){
       const l=(k+1)%n;
       for(let j=1;j<rows.length;j++){
         const a=rows[j-1],b=rows[j];
         add(paint(k,j-1),[a[k],a[l],b[l],b[k]],[0,1,2,0,2,3])
       }
     }
     const cap=[];
     for(let i=1;i<n-1;i++)cap.push(0,i,i+1);
     add(end,rows.at(-1),cap.slice());add(steel,rows[0],cap.reverse())
   }
   // The rolling toe changes section from a flat, broad wedge under
   // the load-bearing plate to a narrow upswept point past the tread.
   const outsole=[
     [-.264,.215,.033,.147],[-.079,.277,.006,.18],[.298,.292,.002,.163],
     [.501,.29,.005,.134],[.718,.241,.038,.146],[.869,navy?.208:.143,.078,.163],
     [.985,navy?.149:.042,.134,.186]
   ];
   const soleShape=[[-.82,0],[.82,0],[1,.34],[1,.666],[.924,.911],[.761,1],
      [-.761,1],[-.924,.911],[-1,.666],[-1,.34]];
   sweep(outsole.map(([z,w,h,H])=>soleShape.map(([u,v])=>
     [s*(.079+u*w*boot),-2.12+h+(H-h)*v,length*z])),
     (k,j)=>[voidMetal,graphite,dark,j>3?bright:steel,M,graphite,M,j>3?bright:steel,dark,graphite][k]);
   // Telescoping instep. Narrow dark channels between the larger
   // ceramic lames articulate the ankle visually at low resolutions.
   const instep=[
     [.038,.213,.106,.31],[.237,.267,.115,.477],[.378,.289,.127,.437],
     [.398,.27,.125,.412],[.432,.288,.124,.416],[.552,.277,.12,.349],
     [.584,.25,.124,.324],[.609,.267,.12,.33],[.777,navy?.254:.215,.126,.291],
     [.896,navy?.228:.147,.142,.267],[1,navy?.16:.041,.157,.219],
     [1.018,navy?.136:.009,.189,.213]
   ];
   const profile=[[-.81,0],[.81,0],[1,.124],[.975,.389],[.799,.65],[.248,.943],
     [0,1],[-.248,.943],[-.799,.65],[-.975,.389],[-1,.124]];
   sweep(instep.map(([z,w,h,H])=>profile.map(([u,v])=>
     [s*(.079+u*w*boot),-2.12+h+(H-h)*v,z*length-.064*Math.abs(u)])),
     (k,j)=>{
       const lip=k===1||k===10;
       if(k===0)return graphite;
       if(j===2||j===5)return dark;
       if(j===3||j===6)return lip?metal:nickel;
       if(lip)return j>6?bright:S;
       if(k===5||k===6)return j>6?(rose?hot:bright):navy?A:dark;
       if(k===2||k===9)return navy?S:P;
       return j===10?bright:finish
     },bright);
   // Damascened prow. The height and rake, section and width of the
   // ridge, and the split at the poleyn are characteristic to each suit.
   const stalk=navy?.243:rose?.504:jade?.344:.455;
   const blade=navy?.7:rose?.9:jade?.495:.83;
   const leg=navy?1.17:rose?.899:jade?1.06:1;
   const guard=[
     [-1.816,.081,.077,.434,.026],[-1.63,.078,.153,.429,.032],
     [-1.322,.07,.174,.422,.038],[-.833,.064,.244,.468,.074],
     [-.527,.049,.276,.489,.092],[-.44,.048,.267,.501,.105],
     [-.38,.049,.249,.491,.113],[-.321,.042,.246,.509,.129],
     [-.104,.038,navy?.319:jade?.33:.302,.561,rose?.106:.196],[.061,.04,navy?.318:rose?.232:.289,.525,navy?.275:.162],
     [.184,rose?.116:.045,navy?.276:rose?.171:jade?.147:.212,.497,.116],
     [stalk,rose?.238:jade?.026:.061,navy?.22:.014,rose?.524:.459,.046]
   ];
   const crown=guard.map(([y,c,w,z,r],j)=>{
     const inset=Math.min(.91,w*4.92),tr=(j>6?1:.69)*inset;
     const lift=(j<7?1.1:1.45)*inset;
     const row=[[-1,-.289],[-1,-.155],[-.87,-.094],[-.806,-.089],
      [-.742,-.096],[-.651,-.072],[-r-.089,-.004],[-r,.009],
      [0,.018],[r,.009],[r+.089,-.004],[.651,-.072],
      [.742,-.096],[.806,-.089],[.87,-.094],[1,-.155],[1,-.289]];
     return row.map(([u,q])=>{
       const v=Math.abs(u);
       return [s*(c+leg*w*u),y+(j===0?.184:j===11?navy?-.012:-.099:j===7?.201:j===6?.194:j===5?.188:j===8?.126:j===9?.051:-.063)*v*tr,
          z+q*(j===11?.28:lift)-(j>6?.007:.016)*v*blade]
     })
   });
   sweep(crown,(k,j)=>{
     const q=Math.min(k,15-k);
     if(k===16||q===0)return graphite;
     if(j===5)return q<2?steel:graphite;
     if(j===6)return q===7?L:q<2?steel:metal;
     if(q===1)return navy?A:metal;
     if(q===2)return bright;
     if(q===3)return dark;
     if(q===6)return j===10?bright:navy?M:jade?bright:rose?dark:A;
     if(q===7)return j===8?dark:j===7||j===9?bright:j===10?P:ivory?bright:navy?S:rose?finish:dark;
     return q===5?finish:P
   },bright);
   // A raised heraldic setting with an exposed dark return and a
   // polished bezel. Heights follow the slope of the front casting.
   const lens=navy?[
     [-.135,.041,.118,.542],[-.091,.041,.182,.589],[.021,.041,.182,.563],
     [.068,.04,.138,.51]
   ]:jade?[
     [-.243,.044,.008,.521],[-.103,.04,.113,.583],[-.032,.04,.124,.588],
     [.056,.044,.084,.559],[.149,.045,.008,.503]
   ]:rose?[
     [-.276,-.056,.008,.533],[-.121,.003,.083,.574],[-.058,.037,.077,.586],
     [.053,.086,.054,.569],[.219,.173,.008,.517]
   ]:[
     [-.258,.043,.006,.523],[-.097,.04,.087,.579],[.043,.04,.072,.554],
     [.127,.044,.031,.526],[.231,.046,.004,.49]
   ];
   const bezel=[[-1,-.067],[-1,.018],[-.662,.05],[-.46,.035],[0,.057],
        [.46,.035],[.662,.05],[1,.018],[1,-.067]];
   sweep(lens.map(([y,x,w,z])=>bezel.map(([u,q])=>
      [s*(x+u*w),y,z+q*(q<0?1:Math.min(1,w*25))])),
      (k,j)=>k===1||k===6?bright:k===3||k===4?j===0?A:hot:k===8?steel:dark);
   if(navy){
     // Twin ceramic dividers on the rectangular artillery optic.
     for(const t of [-1,1]){
       const c=.041+.069*t;
       sweep([[-.125,.565],[-.087,.604],[.028,.586],[.061,.54]]
         .map(([y,z])=>[[-.011,-.037],[-.011,.039],[.011,.039],[.011,-.037]]
           .map(([x,d])=>[s*(c+x),y,z+d])),k=>k===1?S:graphite)
     }
   }
   // Reverse sweep. The return blade reaches backwards past the piston
   // shield while leaving the actual hot exhaust unobstructed.
   const spike=[
     [-1.636,.242,-.224,.028],[-1.277,.33,-.337,.11],[-.83,.411,-.412,.134],
     [-.496,.47,-.439,.127],[-.313,.52,-.457,.108],
     [navy?-.113:jade?.079:rose?.249:.201,navy?.577:rose?.811:jade?.612:.688,
       navy?-.514:rose?-.855:-.663,navy?.081:.011]
   ];
   const fang=[[-1,0],[-.964,.755],[-.514,1.274],[-.333,1.172],[.042,1.411],[.912,.815],
     [1,.189],[.448,-1.026],[-.592,-.734]];
   if(!navy){
     // A short counterpart to the tall fin, on the outer face. The
     // heel can clear the floor even at full compression.
     const shroud=ivory?[
       [-1.455,.276,-.205,.026],[-1.054,.445,-.291,.109],[-.779,.533,-.381,.085],
       [-.355,.738,-.603,.004]
     ]:jade?[
       [-1.564,.281,-.167,.011],[-1.036,.457,-.279,.095],[-.759,.53,-.371,.1],
       [-.179,.555,-.698,.006]
     ]:[
       [-1.36,.273,-.148,.011],[-.941,.487,-.27,.096],[-.689,.574,-.326,.069],
       [-.294,.808,-.571,.004]
     ];
     sweep(shroud.map(([y,x,z,w])=>fang.map(([u,v])=>[s*(x+w*u),y,z-v*w])),
       (k,j)=>[graphite,metal,dark,j===2?bright:A,P,finish,bright,S,steel][k]);
   }
   sweep(spike.map(([y,x,z,w])=>fang.map(([u,v])=>[s*(x+w*u),y,z-v*w])),
     (k,j)=>[steel,P,dark,j===1?L:bright,finish,P,navy?A:metal,S,steel][k]);
 }
}
