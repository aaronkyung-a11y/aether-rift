// The face is built from two opposed sheets of folded armour. Each column
// follows the optic, from the medial ridge to its seat at the temple.
// All masks share the original rotary bearing and the same neck socket.
export function crown({type,root,neck,bake,mat,glow,shell,rib,fin,pin,bolt,P,S,A,L,M,B,metal,nickel,graphite,voidMetal}){
 const seraph=type===0,fort=type===1,red=type===4,jade=type===5;
 const at=(...t)=>t[seraph?0:fort?1:red?2:3];
 const ivory=mat(0xfaf2e6,.265,.246),gold=mat(0xeab355,.6,.238),brass=mat(0xa4652b,.62,.29);
 const moon=mat(0xc1cbd5,.43,.26),obsidian=mat(0x111824,.53,.25),dark=mat(0x070d17,.47,.196);
 const pomegranate=mat(0xb31339,.392,.306),wine=mat(0x4c1020,.53,.244),malachite=mat(0x146a60,.382,.239);
 const gray=mat(0x344460,.6,.312),gun=mat(0x243142,.546,.294),steel=mat(0x485769,.7,.34);
 const coat=at(ivory,gray,pomegranate,malachite),base=at(P,gun,wine,malachite);
 const face=at(ivory,gun,moon,ivory),inlay=at(gold,metal,mat(0xe54a61,.53,.27),gold);
 const glass=mat(at(0x582607,0x06143b,0x680527,0x005727),.395,.25);
 const lit=glow(at(0xff8408,0x1666ff,0xfa0061,0x8aff21),2.13);
 const hot=glow(at(0xffed92,0x72eaff,0xff8bcf,0xbaffe3),1.98);
 const half=Math.PI/2;
 function patch(s,m,points,indices){
   const ix=indices||[];
   if(!indices)for(let i=2;i<points.length;i++)ix.push(0,i-1,i);
   bake(neck,m,points.map(([x,y,z])=>[x*s,y,z]),s<0?ix.slice().reverse():ix)
 }
 function grid(s,m,cols){
   const n=cols[0].length,v=cols.flat(),idx=[];
   for(let i=0;i<cols.length-1;i++)for(let j=0;j<n-1;j++){
     const a=i*n+j;
     idx.push(a,a+n,a+n+1,a,a+n+1,a+1)
   }
   patch(s,m,v,idx)
 }
 // Local X is the transverse direction of the crest. The flat sides and
 // bevels retain their hard seams, including on the back of each vane.
 function spear(s,rows,colors){
   const lip=[[-1,0],[-.78,.41],[-.38,.82],[-.11,.97],[.04,1],[.6,.67],[.902,.28],[1,0],[.57,-.58],[-.15,-.77],[-.84,-.42]];
   const rings=rows.map(([x,y,z,w,d,k=0])=>lip.map(([u,v])=>[x+w*u,y-w*u*k,z+v*d]));
   for(let i=0;i<lip.length;i++){
     const j=(i+1)%lip.length;
     grid(s,colors[i]||colors.at(-1),[rings.map(r=>r[i]),rings.map(r=>r[j])])
   }
   patch(s,steel,rings[0]);patch(s,colors[0],rings.at(-1).slice().reverse())
 }
 function band(g,s,m,corners,width=0){
   const v=[],ix=[];
   for(const [x,y,z,h] of corners){
     const n=v.length;
     v.push([s*x,y-h,z],[s*x,y,z+width],[s*x,y+h,z]);
     if(n)for(let i=n;i<n+2;i++)ix.push(i-3,i,i+1,i-3,i+1,i-2)
   }
   if(s<0)ix.reverse();bake(g,m,v,ix)
 }
 function ribbon(g,s,m,coords,w,k,offset){
   band(g,s,m,coords.map(([x,y,z,d])=>[x,y,z+offset,d*w]),k)
 }
 pin(neck,voidMetal,0,.019,0,.379,.306,.379);
 for(const [i,y] of [-.104,-.052,-.016].entries())pin(neck,[graphite,metal,inlay][i],0,y,0,.48-.037*i,.033,.48-.037*i);
 shell(neck,obsidian,[-.033,.293,.284,0,.085],[.116,.53,.632,0,.025],[.274,.698,.735,0,.009],[.456,.662,.655],[.606,.409,.437,0,-.054]);
 shell(neck,steel,[.062,.396,.294,0,-.11],[.193,.652,.424,0,-.163],[.404,.69,.472,0,-.14],[.587,.47,.361,0,-.12]);
 // Folded skull plates, with a high occipital ridge and swept crown.
 function engraving(s,plate,i,j,u,v,r,t,slant,c,depth=.004){
   const a=plate[i][j],b=plate[i+1][j],d=plate[i][j+1],f=plate[i+1][j+1];
   function xy(x,y){
     const h=Math.min(x,y);
     return a.map((q,k)=>q*(1-x-y+h)+b[k]*(x-h)+d[k]*(y-h)+f[k]*h+(k===2?depth:0))
   }
   patch(s,c,[xy(u,v),xy(r,v+slant),xy(r,t+slant),xy(u,t)])
 }
 const scale=at(1,.95,1.014,1.026);
 for(const s of [-1,1]){
   // x, eye-line height, distance forward, aperture width
   const path=fort?
    [[0,.307,.552,.022],[.039,.312,.534,.019],[.104,.341,.502,.022],[.152,.34,.477,.022],[.224,.369,.429,.025],[.302,.403,.342,.022],[.357,.418,.231,.009],[.372,.444,.121,.001]]:
    red?
    [[0,.289,.563,.01],[.058,.305,.552,.023],[.123,.337,.499,.028],[.18,.329,.47,.031],[.212,.344,.439,.035],[.281,.414,.364,.023],[.335,.45,.263,.004],[.356,.474,.147,.001]]:
    [[0,.291,.559,.001],[.048,.321,.536,.014],[.118,.343,.513,.027],[.169,.348,.477,.032],[.209,.357,.45,.036],[.281,.415,.376,.02],[.335,.449,.262,.005],[.359,.461,.134,.001]];
   const visor=path.map(([x,y,z,h],i)=>[x,y*scale,z,h*(jade?1.12:1)]);
   const side=visor.map(([x,y,z,h],i)=>[x,y+h,z]);
   const roof=side.map(([x,y,z],i)=>[
     [x,y+.038,z+.029],[x*1.052,y+.147-i*.005,z+.002],
     [x*1.018,.584+.047*i/7,z*.869-.053],[x*.696,.707-.041*i/7,z*.448-.09],
     [x*.46,.754-.065*i/7,z*.28-.209],[x*.679,.682-.081*i/7,z*.181-.356],
     [x*.879,.542-.06*i/7,z*.165-.464],[x*.78,.27,z*.162-.422]
   ]);
   for(let i=0;i<roof.length-1;i++)grid(s,i===2||i===6?base:coat,[roof[i],roof[i+1]]);
   for(let i=1;i<7;i++){
     const line=jade?gold:fort?steel:seraph?moon:wine;
     engraving(s,roof,i,1,.01,.352,.99,.403,0,line);
     engraving(s,roof,i,1,.01,.407,.99,.427,0,graphite);
     if(i===3||i===6)engraving(s,roof,i,2,.61,.014,.716,.726,.032,steel)
   }
   // Brow is folded around an inset dark visor. Sharp leading corner and
   // gunmetal return cast a distinct lip over the eye.
   const thick=side.map(([x,y,z],i)=>{
     const k=i/(side.length-1),v=.044+.063*Math.sin(k*Math.PI),f=.039*(1-k);
     return [[x,y+.001,z+.004],[x,y+.009,z+.034+f],[x,y+.018,z+.042+f],
       [x*1.051,y+v,z+.025],[x*1.07,y+v+.023,z-.006],[x*1.03,y+v+.026,z-.046]]
   });
   for(const [i,c] of [dark,fort?metal:jade?gold:base,red?pomegranate:coat,at(moon,steel,wine,malachite),graphite].entries())
     grid(s,c,thick.map(row=>row.slice(i,i+2)));
   patch(s,base,thick.at(-1).slice().reverse());
   for(let i=1;i<7;i++){
     engraving(s,thick,i,2,.001,.258,.999,.286,0,fort?metal:jade?gold:seraph?nickel:wine);
     if(i===3||i===5){
       engraving(s,thick,i,2,.08,.01,.179,.651,0,fort?gun:seraph?nickel:jade?S:wine);
       engraving(s,thick,i,2,.267,.463,.51,.552,-.056,inlay)
     }
   }
   ribbon(neck,s,dark,visor.map(([x,y,z,h])=>[x,y,z,h+.049]),1,.012,-.014);
   ribbon(neck,s,glass,visor.map(([x,y,z,h])=>[x,y,z,h+.008]),1,.006,.001);
   if(jade||seraph){
     visor[1][3]*=.27;visor[2][3]*=.78;visor[5][3]*=.84;
   }
   ribbon(neck,s,lit,visor,1,.004,.011);
   ribbon(neck,s,hot,visor,.394,.003,.015);
   // A continuous mask descends into a pointed bevor, with fine channels
   // and independent cheek panels beyond the seam under the outer eye.
   const trim=red?[0,.058,.073,.09,.106,.16,.208,.239]:fort?[0,.056,.076,.092,.106,.16,.208,.239]:[0,.028,.038,.062,.106,.16,.208,.239];
   const lowY=fort?[.001,.005,.031,.062,.084,.129,.179,.224]:red?[-.032,-.012,.032,.069,.064,.119,.172,.189]:[-.071,-.046,.035,.061,.025,.133,.167,.212];
   const lowZ=fort?[.404,.398,.379,.372,.343,.296,.268,.166]:[.478,.461,.404,.398,.394,.324,.277,.192];
   const mask=visor.map(([x,y,z,h],i)=>{
     const X=trim[i]*(fort?1.15:1),Y=lowY[i],Z=lowZ[i],ey=y-h;
     return [[X,Y,Z-.022],[X,Y+.013,Z],[x*.77+X*.23,ey*.56+Y*.44,z*.61+Z*.39+(i===0?.063:i<4?.034:0)],
       [x,ey-.029,z+.008],[x,ey-.015,z+.006],[x,ey-.005,z-.015]]
   });
   for(let i=0;i<7;i++){
     const c=[red?wine:jade?malachite:seraph?nickel:steel,face,face,face,face,metal,steel][i];
     const j=mask[i],k=mask[i+1];
     grid(s,i===0?at(gold,nickel,metal,gold):metal,[j.slice(0,2),k.slice(0,2)]);
     grid(s,c,[j.slice(1,4),k.slice(1,4)]);
     grid(s,i===0?glass:fort?metal:moon,[j.slice(3,5),k.slice(3,5)]);
     grid(s,obsidian,[j.slice(4),k.slice(4)])
   }
   // Inlaid rails sink into the cut lines on the mask.
   for(let i=0;i<6;i++){
     engraving(s,mask,i,2,.015,.734,.982,.78,0,fort?metal:red?steel:seraph?nickel:brass,.005);
     if(i===2||i===4)engraving(s,mask,i,2,.055,.382,.184,.738,0,steel,.006);
     if(i===3||i===4){
       engraving(s,mask,i,1,.121,.348,.215,.997,0,fort?nickel:metal);
       engraving(s,mask,i,1,.265,.514,.713,.614,.029,voidMetal);
       engraving(s,mask,i,1,.265,.647,.713,.73,.029,graphite)
     }
   }
   if(!red){
     engraving(s,mask,0,2,.01,.08,.257,.671,-.002,seraph?gold:fort?gray:inlay)
   }
   grid(s,gun,mask.map(([x])=>[[x[0]*.8,x[1]+.044,x[2]-.226],x]));
   patch(s,graphite,mask[7].slice().reverse());
   // Armoured mandible with a split exhaust.
   const panels=[
     [[.129,.038,.351],[.222,.191,.393],[.259,.291,.39],[.294,.355,.349]],
     [[.158,.029,.331],[.263,.157,.344],[.295,.271,.353],[.328,.35,.316]],
     [[.192,.023,.317],[.291,.146,.321],[.327,.226,.31],[.365,.325,.267]],
     [[.238,.045,.291],[.325,.131,.28],[.359,.224,.269],[.375,.294,.221]],
     [[.302,.096,.213],[.35,.152,.227],[.373,.219,.214],[.398,.287,.146]]
   ];
   for(let i=0;i<4;i++)grid(s,[obsidian,coat,base,steel][i],[panels[i],panels[i+1]]);
   grid(s,graphite,panels.map(c=>[[c[0][0]-.05,c[0][1]+.068,c[0][2]-.094],c[0]]));
   grid(s,steel,panels.map(c=>[c[3],[c[3][0]-.056,c[3][1]+.014,c[3][2]-.048]]));
   for(let j=0;j<3;j++){
     const a=.18+.027*j,y=.106+.045*j;
     band(neck,s,j===2?inlay:steel,[[a,y+.007,.372+j*.008,.004],[a+.035,y-.011,.362+j*.008,.006]],.006)
   }
   engraving(s,panels,1,1,.042,.003,.972,.998,0,obsidian,.007);
   engraving(s,panels,1,2,.04,.01,.979,.46,.11,dark,.006);
   engraving(s,panels,1,2,.154,.121,.716,.241,.088,inlay,.01);
   engraving(s,panels,1,1,.2,.08,.813,.86,.018,metal,.01);
   for(let i=0;i<3;i++)
     engraving(s,panels,1,1,.12,.23+.17*i,.88,.31+.17*i,.013,gun,.013);
   engraving(s,panels,2,1,.59,.093,.73,.964,0,steel,.008);
   // Outer ear housings and bearings.
   for(const [i,[r,x,m]] of [[.34,.353,gun],[.301,.394,base],[.207,.413,steel],[.159,.428,obsidian],[.118,.437,inlay],[.078,.449,graphite]].entries())
     pin(neck,m,x*s,.29,-.037,r,i?.031:.084,r,0,0,half);
   for(let j=0;j<6;j++){const p=j*Math.PI/3;rib(neck,nickel,s*.406,.29+.12*Math.cos(p),-.037+.12*Math.sin(p),.024,.031,.024,p)}
   spear(s,[[.332,.087,.042,.038,.056],[.389,.258,.067,.077,.155],[.373,.379,.045,.093,.176],
     [.339,.526,-.027,.066,.168],[.298,.62,-.161,.037,.112],[.269,.645,-.248,.011,.025]],
     [gun,steel,coat,base,inlay,coat,coat,base,graphite,steel,metal]);
   // Counterweighted nape and split cooling galleries.
   shell(neck,coat,[.032,.073,.183,s*.306,-.201],[.176,.176,.296,s*.288,-.214],[.355,.201,.246,s*.282,-.228],[.52,.172,.242,s*.233,-.247],[.618,.153,.231,s*.187,-.237]);
   fin(neck,steel,s*.118,.623,-.27,s*.231,.117,-.431,.126,.164,.518);
   fin(neck,inlay,s*.124,.616,-.305,s*.231,.115,-.473,.049,.106,.518);
   for(let j=0;j<3;j++)rib(neck,j===1?lit:steel,s*(.267+.01*j),.189+.046*j,-.369,.101,.018,.051,0,0,s*.194);
   if(seraph){
     for(let i=0;i<3;i++){
       const x=.391+.078*i,y=.357+.083*i,z=.005-.098*i;
       spear(s,[[.325,.262+.037*i,.014-.069*i,.035,.051,.48],[x,y,z,.104,.104,.5],
         [x+.041,y+.053,z-.098,.081,.099,.68],[x+.093,y+.113,z-.213,.064,.062,.74],
         [x+.175,y+.223,z-.405,.015,.024,.71],[x+.212,y+.306,z-.513,.002,.004,.55]],
         [steel,moon,ivory,ivory,gold,ivory,moon,metal,ivory,moon,steel])
     }
     spear(s,[[.271,.456,.245,.046,.054,.38],[.348,.529,.231,.079,.07,.54],[.431,.622,.121,.052,.06,.71],[.548,.777,-.023,.033,.042,.68],[.676,.989,-.147,.003,.006,.47]],[brass,brass,gold,lit,gold,gold,brass,nickel,gold,brass]);
   }else if(fort){
     spear(s,[[.304,.349,.098,.08,.103],[.381,.487,.072,.102,.105],[.416,.577,.018,.061,.064],[.469,.719,-.087,.037,.042],[.502,.903,-.167,.005,.006]],
       [steel,gun,metal,nickel,metal,gun,gun,steel,gun,steel,obsidian]);
     rib(neck,gun,s*.412,.326,-.194,.172,.264,.335,-.43,0,-s*.066);
     for(let j=0;j<3;j++)rib(neck,j===0?lit:steel,s*.506,.269+j*.049,-.196,.015,.023,.146,-.318);
   }else if(red){
     for(let i=0;i<2;i++){
       const x=.34+.097*i,z=.182-.172*i;
       spear(s,[[.29,.366-i*.133,z,.047,.092,.43],[x,.524-.114*i,z-.071,.113,.101,.54],
         [x+.116,.685-.096*i,z-.304,.085,.117,.58],[x+.181,.84-.113*i,z-.57,.059,.084,.439],
         [x+.25,1.123-.186*i,z-.921,.003,.005,.262]],
         [wine,wine,pomegranate,P,inlay,coat,coat,wine,P,wine,metal])
     }
   }else{
     for(let i=0;i<3;i++){
       const x=.12+.124*i,y=.511-.066*i;
       spear(s,[[x*.76,y,.484-i*.159,.023,.044,.32],[x,y+.088,.389-i*.169,.048,.073,.58],
         [x+.044,y+.186,.251-i*.179,.039,.051,.46],[x+.08,y+.328,.187-i*.192,.026,.035,.46],
         [x+.185,y+.651-.056*i,.032-i*.223,.003,.004,.36]],
         [brass,gold,gold,ivory,gold,brass,gold,brass,gold,brass,malachite])
     }
   }
   // Nape socket and shadowed cooling vanes over the spine.
   spear(s,[[.062,.377,-.361,.038,.056],[.067,.53,-.461,.077,.067],[.064,.58,-.406,.071,.067],[.043,.694,-.334,.035,.062],[.04,.736,-.228,.022,.061]],
     [gun,steel,coat,base,inlay,coat,coat,base,graphite,inlay,metal]);
   for(let i=0;i<3;i++)rib(neck,i===0?inlay:steel,s*.077,.421+.034*i,-.463-i*.021,.106,.017,.037,-.37,0,s*.187);
   // Layered, slightly arched shoulder mantles in the pilot's livery.
   const a=root.getObjectByName('arm'+s);
   const folds=seraph?3:fort?1:red?2:2;
   for(let j=0;j<folds;j++){
     const y=.29-j*.092,x=.248+j*.078,r=fort?.29:.136-j*.021;
     const v=j===0?0:-.119;
     const f=seraph?.19:red?.29:fort?-.136:.066;
     const points=[[x,y,.228,r*.57],[x+.24,y+.043,.213,r],[.698+j*.086,y+f*.32,.112+v,r*.92],[.896+j*.088,y+.68*f,-.121+v,r*.61],[1.154+j*.071,y+f,-.493+v,.006]];
     ribbon(a,s,graphite,points,1.17,.186,-.067);
     ribbon(a,s,j===0?coat:P,points,.96,.177,.012);
     ribbon(a,s,j===1?lit:inlay,points.map(([x,y,z,h])=>[x,y-h*.39,z,h*.13]),1,.126,.057);
     ribbon(a,s,P,points.slice().reverse(),1,-.205,-.06);
   }
 }
 // Occipital cooling manifold, visible in the flight camera.
 rib(neck,gun,0,.271,-.376,.31,.202,.092,.085);
 rib(neck,dark,0,.278,-.422,.261,.149,.038,.047);
 rib(neck,lit,0,.312,-.449,.222,.029,.023,.053);
 for(let j=0;j<3;j++)rib(neck,metal,0,.273-j*.029,-.44-j*.003,.194-j*.019,.014,.02,.105);
 // Distinct forehead carriage and central spire.
 if(seraph){
   spear(1,[[0,.311,.591,.008,.021],[0,.425,.543,.059,.073],[0,.572,.391,.053,.112],[0,.705,.249,.04,.121],[0,.861,.15,.031,.109],[0,1.077,.062,.003,.008]],
     [brass,gold,gold,ivory,gold,gold,brass,metal,brass,gold,brass]);
   for(const s of [-1,1]){
     const p=[[0,.461,.534,.041],[.034,.469,.532,.038],[.098,.487,.483,.027],[.153,.521,.433,.015],[.203,.591,.387,.001]];
     ribbon(neck,s,brass,p,1.3,.023,.013);ribbon(neck,s,gold,p,.85,.016,.034);
   }
 }else if(red){
   spear(1,[[0,.295,.567,.009,.029],[0,.421,.552,.066,.056],[0,.562,.428,.077,.104],[0,.682,.295,.057,.103],[0,.834,.096,.039,.107],[0,1.001,-.184,.003,.009]],
     [wine,pomegranate,P,wine,coat,coat,P,wine,P,wine,metal])
 }else{
   spear(1,[[0,.328,.574,.009,.023],[0,.462,.523,.084,.084],[0,.545,.464,.113,.117],[0,.669,.316,.069,.106],[0,.751,.104,.046,.108],[0,fort?.797:.911,-.105,.016,.071]],
     fort?[steel,gun,steel,metal,gun,gray,steel,metal,gun,steel]:[brass,gold,brass,gold,gold,gold,brass,malachite,brass,gold]);
 }
 const gem=seraph?.028:fort?.021:red?.043:.068;
 spear(1,[[0,.391,.609,.001,.011],[0,.481,.577,gem,.045],[0,.55,.535,gem*.59,.042],[0,.591,.483,.003,.008]],
   [dark,glass,lit,hot,lit,glass,obsidian,dark]);
}
