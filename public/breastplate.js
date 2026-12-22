// Chest cassettes attach to the existing torso pivot so the entire front
// travels with the backplate, including during deployment and ejection.
export function breastplate({type,root,buffers,bake,mat,glow,fin,rib,bolt,P,S,A,L,metal,nickel,graphite,voidMetal}){
 if(![0,1,4,5].includes(type))return;
 const g=root.getObjectByName('torso'),d=buffers.get(g);
 // Sink the common frontal insert under the new armour. Preserve the side
 // pistons and the rear reactor. Covered emitters shouldn't leak at grazing angles.
 for(let i=0;i<d.pos.length;i+=3){
   const z=d.pos[i+2];
   if(z>.38){
     d.pos[i+2]=.38+(z-.38)*.69;
     d.finish[i+2]=0;
   }
 }
 const ink=mat(0x080f17,.44,.28),gold=mat(0xe6a63c,.61,.22),ivory=mat(0xfff9e6,.29,.26);
 const edge=mat(0xbac7cf,.63,.23),dark=mat(0x273546,.64,.28);
 const pi=Math.PI;
 // Individual tapered pressings, with a machined edge and a raised ridge.
 // Winding is inferred after reflection so opposite faces share a highlight.
 function plate(s,m,points,trim=metal,rise=.032,depth=.17){
   const p=points.map(([x,y,z])=>[x*s,y,z]),n=p.length;
   if(p.reduce((t,[x,y],i)=>t+x*p[(i+1)%n][1]-y*p[(i+1)%n][0],0)<0)p.reverse();
   const center=[0,1,2].map(j=>p.reduce((t,v)=>t+v[j],0)/n);
   const bevel=p.map(([x,y,z])=>[x*.905+center[0]*.095,y*.905+center[1]*.095,z+.019]);
   const back=p.map(([x,y,z])=>[x*.94,y*.94,z-depth]);
   const wall=[],face=[];
   for(let i=0;i<n;i++){
     const j=(i+1)%n;
     wall.push(i,j,n+j,i,n+j,n+i);face.push(i,j,n);
   }
   bake(g,graphite,back.concat(p),wall);
   bake(g,trim,p.concat(bevel),wall);
   center[2]+=.019+rise;
   bake(g,m,[...bevel,center],face);
 }
 // Concentric bevels, pressure seals and circular or octagonal lamp windows.
 function lathe(y,n,steps,start=0){
   let prev;
   for(const [r,z,m] of steps){
     const arc=Array.from({length:n},(_,i)=>[r*Math.cos(start+2*pi*i/n),y+r*Math.sin(start+2*pi*i/n),z]);
     if(prev){
       const ids=[];
       for(let i=0;i<n;i++){
         const j=(i+1)%n;
         if(r===0)ids.push(i,j,n);
         else ids.push(i,j,n+j,i,n+j,n+i);
       }
       bake(g,m,prev.concat(r===0?[[0,y,z]]:arc),ids);
     }
     prev=arc;
   }
 }
 const split=(s,m,path,width=.02,ridge=.006)=>{
   const v=[],ix=[];
   for(const [x,y,z,k=1] of path){
     const j=v.length;
     v.push([s*x,y-width*k,z],[s*x,y,z+ridge],[s*x,y+width*k,z]);
     if(j)for(let i=j;i<j+2;i++)ix.push(i-3,i,i+1,i-3,i+1,i-2);
   }
   if(s<0)ix.reverse();bake(g,m,v,ix);
 };
 // An arched pressing is defined from the sternum outwards. Its folded
 // underside closes on a recessed liner. Raised bands are rolled with it.
 function arch(s,rows,bands){
   const seam=(m,a,b)=>{
     const v=a.concat(b),ix=[],n=a.length;
     for(let i=0;i<n-1;i++)ix.push(i,i+1,i+n+1,i,i+n+1,i+n);
     if(s<0)ix.reverse();bake(g,m,v,ix)
   };
   function line(k,h){
     return rows.map(([x,lo,hi,z,tilt,r])=>[s*x,lo+(hi-lo)*k,z+tilt*(k-.5)+r*(1-(2*k-1)**2)+h])
   }
   let first,last;
   const left=[],right=[];
   for(const [k,h,m] of bands){
     const row=line(k,h);
     left.push(row[0]);right.push(row.at(-1));
     if(last)seam(m,last,row);
     else first=row;
     last=row
   }
   seam(dark,line(0,-.23),first);seam(metal,last,line(1,-.21));
   const under=side=>side.map(([x,y,z])=>[x,y,z-.223]);
   seam(dark,under(right),right);seam(dark,left,under(left))
 }
 function gem(y,xw,yh,z,paint){
   let last;
   const n=8;
   for(const [r,h,m] of paint){
     const row=Array.from({length:n},(_,i)=>{
       const t=2*pi*i/n,dy=Math.sin(t);
       return [xw*r*Math.cos(t)*(1+.29*dy),y+yh*r*dy,z+h+.076*r*dy]
     });
     if(last){
       for(let i=0;i<n;i++){
         const j=(i+1)%n,shade=Array.isArray(m)?m[i%4]:m;
         bake(g,shade,[last[i],last[j],row[j],row[i]],[0,1,2,0,2,3])
       }
     }
     last=row
   }
   const ix=[];for(let i=2;i<n;i++)ix.push(0,i-1,i);
   bake(g,paint.at(-1)[2][0]||L,last,ix)
 }
 if(type===0){
   // Seraph. An arched, fluted cuirass sweeps from a deep amber setting
   // into the high gorget. The curved white porcelain catches broad light.
   const amber=glow(0xf67814,.78),sun=glow(0xffe899,1.12);
   const bronze=mat(0xb77023,.63,.22),porcelain=mat(0xeaedf1,.28,.222);
   for(const s of [-1,1]){
     plate(s,S,[[.01,-.529,.605],[.12,.451,.827],[.693,.58,.577],[.879,.384,.412],[.567,-.195,.633]],nickel);
     arch(s,[[.002,-.603,.356,.842,.222,.117],[.116,-.523,.421,.837,.209,.125],[.26,-.408,.45,.808,.159,.138],[.435,-.277,.484,.777,.112,.096],[.615,-.143,.49,.681,.097,.105],[.807,.058,.61,.46,.083,.127],[.941,.214,.855,.325,.052,.117]],
        [[0,0],[.038,.012,gold],[.074,.02,dark],[.196,.026,porcelain],[.219,.014,gold],[.26,.031,S],[.301,.04,metal],[.391,.04,porcelain],[.47,.026,porcelain],[.546,.034,ivory],[.686,.04,ivory],[.83,.026,ivory],[.933,.011,porcelain],[.959,.01,dark],[1,0,gold]]);
     arch(s,[[.157,.038,.228,1.028,.03,.024],[.304,.145,.305,.985,.012,.021],[.421,.217,.374,.935,.015,.021],[.587,.28,.438,.844,-.036,.033],[.721,.352,.548,.754,-.076,.019],[.859,.574,.775,.562,-.126,.019],[.949,.908,.92,.353,.01,.007]],
       [[0,0],[.118,.005,bronze],[.254,.029,gold],[.45,.03,ivory],[.69,.029,ivory],[.811,.018,porcelain],[1,.01,gold]]);
     split(s,dark,[[.211,-.087,1.005,.34],[.422,.039,.943],[.646,.168,.838],[.778,.323,.704,.07]],.046);
     split(s,gold,[[.232,-.092,1.025,.3],[.426,.019,.951],[.662,.163,.842],[.739,.256,.782,.12]],.012);
     for(let i=0;i<3;i++){
       const x=.378+.065*i;
       split(s,i===1?L:gold,[[x-.056,-.032+i*.032,.984-.025*i,.05],[x,.015+i*.035,.971-.026*i],[x+.068,.067+i*.044,.932-.026*i,.075]],.017)
     }
     plate(s,gold,[[.008,-.601,.809],[.088,-.395,.943],[.202,-.17,.986],[.226,.133,1.022],[.27,.208,.997],[.237,-.21,.985],[.101,-.438,.931]],bronze,.013,.028);
     plate(s,ivory,[[.001,.278,1.043],[.269,.374,.961],[.487,.62,.752],[.292,.489,.959],[.05,.419,1.041]],gold,.023);
   }
   gem(.111,.239,.334,1.014,[[1.21,-.167],[1.18,-.017,dark],[1.093,.017,bronze],[1.018,.026,gold],[.956,.032,ivory],[.866,.021,bronze],[.82,.003,ink],[.738,.006,gold],[.633,.061,[L,amber,amber,L]],[.346,.089,[sun,L,amber,L]],[.024,.094,[L,sun,L,amber]]]);
   plate(1,gold,[[0,.426,1.106],[.073,.364,1.119],[0,.284,1.167],[-.073,.364,1.119]],ivory,.022,.054);
   plate(1,gold,[[0,-.604,.814],[.063,-.27,.992],[0,-.156,1.092],[-.063,-.27,.992]],ivory,.026,.054);
 }else if(type===1){
   // Bastion. Interlocking shoulder blocks with louvres and a triple-cell
   // coolant port behind a blue steel octagonal collar.
   const blue=mat(0x6485a6,.48,.32),stripe=mat(0xf2a141,.37,.32);
   for(const s of [-1,1]){
     plate(s,dark,[[.14,.43,.794],[.731,.536,.665],[.91,.36,.537],[.834,-.077,.56],[.496,-.258,.681],[.144,-.126,.765]],nickel);
     arch(s,[[.042,-.514,-.263,.74,.239,.021],[.229,-.368,-.182,.794,.172,.03],[.591,-.232,.025,.697,.209,.023],[.887,.008,.161,.479,.223,.019]],[[0,0],[.163,0,nickel],[.299,.015,dark],[.691,.04,P],[.89,.049,blue],[1,.016,metal]]);
     plate(s,blue,[[.183,.403,.81],[.291,.537,.774],[.761,.558,.702],[.906,.42,.59],[.853,.247,.738],[.251,.248,.876]],edge,.053);
     plate(s,P,[[.334,.236,.837],[.833,.231,.724],[.785,-.069,.692],[.625,-.185,.732],[.349,-.168,.826]],metal);
     plate(s,ink,[[.372,.189,.918],[.761,.19,.812],[.729,-.046,.807],[.374,-.075,.9]],graphite,0,.081);
     for(let j=0;j<4;j++){
       const y=.152-j*.057;
       split(s,j===3?A:metal,[[.391,y,.961],[.594,y,.916],[.727,y,.846]],.016,.021);
     }
     split(s,L,[[.383,.304,.93],[.523,.305,.891],[.71,.307,.828]],.016);
     for(let j=0;j<3;j++)rib(g,stripe,s*(.587+j*.053),.413,.895-.017*j,.029,.087,.019,0,s*.27,-s*.31);
     for(const x of [.355,.77])bolt(g,s*x,.463,x>.5?.787:.884,.026,edge,1);
   }
   lathe(.071,8,[[.413,.576],[.415,.823,dark],[.348,.916,blue],[.316,.954,edge],[.29,.963,P],[.245,.962,S],[.224,.918,metal],[0,.918,ink]],pi/8);
   for(let i=0;i<8;i++){
     const a=pi*i/4;
     bolt(g,.304*Math.cos(a),.071+.304*Math.sin(a),.96,.021,nickel,1);
   }
   for(const s of [-1,1]){
     arch(s,[[.018,.277,.414,.987,-.031,.039],[.26,.29,.491,.981,-.081,.064],[.657,.346,.562,.821,-.082,.084],[.776,.421,.718,.743,-.113,.042],[.867,.523,.759,.53,-.088,.038]],
       [[0,0],[.066,.019,edge],[.246,.033,dark],[.383,.05,blue],[.825,.026,P],[.957,.013,S],[1,.005,nickel]]);
     split(s,L,[[.049,.327,1.059,.08],[.243,.353,1.085],[.456,.383,1.002],[.689,.435,.908,.05]],.012);
     plate(s,blue,[[.013,-.529,.816],[.041,-.277,.966],[.246,-.152,.991],[.437,-.021,.922],[.287,-.27,.894]],edge,.022);
     split(s,ink,[[.017,-.454,.892,.42],[.117,-.275,.985],[.327,-.128,.965,.076]],.033);
   }
   plate(1,dark,[[-.159,.468,1.009],[.159,.468,1.009],[.151,.359,1.058],[0,.223,1.061],[-.151,.359,1.058]],edge,.025,.11);
   plate(1,blue,[[-.113,.456,1.061],[.113,.456,1.061],[.085,.352,1.104],[0,.289,1.126],[-.085,.352,1.104]],nickel,.02,.05);
   for(let j=-1;j<=1;j++)rib(g,j===0?L:A,j*.049,.396,1.122-Math.abs(j)*.011,.029,j===0?.09:.059,.027);
   const glint=glow(0xc8f4ff,1.62);
   for(let i=-1;i<=1;i++){
     rib(g,A,i*.113,.071,.934,.091,i?.24:.368,.015);
     rib(g,L,i*.113,.071,.949,.065,i?.206:.316,.014);
     rib(g,glint,i*.113,.071,.96,.017,i?.177:.286,.009);
     for(const s of [-1,1]){
       const y=.071+s*(i?.111:.166);
       rib(g,metal,i*.113,y,.957,.089,.037,.023);
       rib(g,ink,i*.113,y,.974,.048,.012,.012);
     }
   }
 }else if(type===4){
   // Vesper. A crimson carapace flares into two swept horns. Paired
   // thermal slits sit above the serrated, overlapping mandible blades.
   const blood=mat(0x7c0d2a,.49,.26),scarlet=mat(0xf02753,.37,.25),rose=mat(0xff8793,.58,.28);
   for(const s of [-1,1]){
     plate(s,ink,[[.02,-.304,.78],[.026,.394,.886],[.79,.59,.613],[.858,.186,.642],[.446,-.102,.79]],blood);
     for(let j=0;j<3;j++){
       const x=.13+.144*j,y=-.43+.113*j,z=.837-.037*j;
       plate(s,j===0?scarlet:P,[[x,y,z-.171],[x-.024,y+.283,z],[x+.171,y+.511,z-.033],[x+.274,y+.471,z-.111],[x+.153,y+.165,z-.069]],j===0?rose:blood,.047);
       split(s,L,[[x+.025,y+.076,z-.092,.1],[x+.113,y+.244,z+.015],[x+.197,y+.377,z-.013,.1]],.012);
     }
     plate(s,scarlet,[[.046,.157,.923],[.175,.456,.86],[.571,.496,.757],[.946,.806,.419],[.807,.344,.708],[.331,.243,.927]],rose,.074);
     fin(g,blood,s*.381,.308,.873,s*.941,.686,.593,.16,.113,.57);
     split(s,ink,[[.058,.059,.94,.4],[.256,.153,.971,1.15],[.54,.265,.807],[.78,.429,.73,.03]],.092);
     split(s,L,[[.077,.052,.954,.07],[.278,.156,.988],[.543,.272,.829,.56],[.693,.383,.771,.05]],.051);
     split(s,rose,[[.144,.364,.944,.16],[.356,.426,.917],[.601,.511,.773,.04]],.015);
     for(let j=0;j<3;j++){
       const x=.275+.063*j;
       split(s,blood,[[x,.324+j*.02,.988-.024*j,.31],[x+.061,.345+j*.025,.969-.024*j,.71],[x+.098,.377+j*.025,.942-.026*j,.1]],.012);
     }
     bolt(g,s*.206,.383,.946,.016,rose,1);
     for(let j=0;j<3;j++)fin(g,scarlet,s*(.258+.073*j),.025+.037*j,.912-.036*j,s*(.404+.11*j),.251+.041*j,.886-.045*j,.044,.045,.43);
   }
   for(const s of [-1,1]){
     arch(s,[[.063,-.342,-.151,.894,.092,.01],[.197,-.215,.003,.942,.069,.049],[.409,-.017,.169,.881,.059,.036],[.611,.113,.259,.776,.013,.046],[.822,.269,.517,.614,-.12,.036],[.936,.525,.786,.39,-.055,.015]],
       [[0,0],[.073,.013,rose],[.281,.034,blood],[.409,.048,ink],[.553,.051,scarlet],[.651,.056,L],[.86,.025,scarlet],[1,.008,blood]]);
     arch(s,[[.061,.182,.248,1.009,.026,.008],[.21,.225,.376,1.012,-.055,.017],[.49,.333,.459,.892,-.058,.044],[.678,.44,.649,.749,-.091,.046],[.816,.591,1.021,.538,-.152,.026]],
       [[0,0],[.184,.03,rose],[.635,.043,blood],[.79,.037,scarlet],[1,.017,rose]]);
   }
   plate(1,blood,[[0,.531,.795],[.142,.288,.956],[0,-.382,.797],[-.142,.288,.956]],rose,.094);
   plate(1,ink,[[0,.351,1.012],[.088,.174,1.029],[0,-.23,.926],[-.088,.174,1.029]],scarlet,.03);
   plate(1,L,[[0,.298,1.063],[.042,.151,1.078],[0,-.147,.979],[-.042,.151,1.078]],blood,.013,.03);
 }else{
   // Atlas. An emerald gyroscope is suspended in a pair of gilded arcs.
   const jade=mat(0x2ca889,.41,.27),brass=mat(0xb78749,.63,.29);
   for(const s of [-1,1]){
     plate(s,S,[[.027,.407,.77],[.654,.531,.648],[.828,.414,.601],[.65,-.108,.569],[.241,-.263,.791]],brass);
     plate(s,jade,[[.19,.352,.812],[.488,.539,.792],[.838,.52,.581],[.744,.194,.712],[.531,.039,.812],[.277,.029,.798]],gold,.061);
     plate(s,ivory,[[.32,-.184,.791],[.576,-.008,.823],[.877,.529,.643],[.776,.108,.711],[.595,-.154,.735],[.267,-.357,.697]],brass,.024);
     split(s,gold,[[.301,-.293,.762,.09],[.582,-.089,.849],[.804,.312,.731,.14]],.025);
     split(s,L,[[.33,.196,.884,.08],[.495,.257,.89],[.717,.458,.752,.14]],.019);
     plate(s,brass,[[.421,.324,.894],[.56,.421,.873],[.637,.427,.8],[.569,.378,.862]],gold,.006,.063);
     bolt(g,s*.632,.228,.849,.018,gold,1);
     split(s,brass,[[.402,.094,.897,.2],[.528,.136,.879],[.718,.292,.794,.1]],.011);
     fin(g,brass,s*.273,.201,.839,s*.644,.681,.684,.117,.086,.472);
   }
   for(const s of [-1,1]){
     arch(s,[[.002,-.581,-.282,.751,.114,.075],[.198,-.433,-.166,.827,.083,.083],[.456,-.291,.011,.814,.06,.036],[.758,-.101,.257,.731,.051,.05],[.885,.199,.506,.535,.18,.019]],[[0,0],[.073,.009,gold],[.169,.023,P],[.289,.029,brass],[.389,.039,gold],[.708,.026,ivory],[.818,.013,ivory],[.909,.009,brass],[1,0,metal]]);
     arch(s,[[.19,.232,.337,.828,-.023,.016],[.341,.221,.451,.915,.006,.026],[.486,.282,.563,.868,-.073,.024],[.674,.312,.617,.816,-.149,.03],[.853,.441,.691,.638,-.038,.019],[.913,.719,.746,.581,.014,.012]],[[0,0],[.069,.016,gold],[.292,.027,P],[.418,.037,L],[.564,.039,jade],[.846,.034,P],[.909,.014,gold],[1,0,brass]]);
     for(let j=0;j<3;j++)split(s,gold,[[.408+j*.033,.351+j*.027,.949-j*.008,.01],[.546+j*.039,.412+j*.036,.921-j*.026],[.789,.537+j*.035,.767,.06]],.009);
   }
   lathe(.086,24,[[.396,.51],[.427,.789,S],[.398,.848,brass],[.365,.87,gold],[.332,.862,ink],[.31,.872,L],[.286,.912,brass],[.259,.907,gold],[.235,.873,S],[0,.89,ink]]);
   for(let i=0;i<12;i++){
     const a=i*pi/6;
     rib(g,i%3===0?ivory:brass,.35*Math.cos(a),.086+.35*Math.sin(a),.884,.054,i%3===0?.049:.023,.028,0,0,a);
   }
   lathe(.086,12,[[.187,.873],[.187,.912,brass],[.142,.956,jade],[.119,.965,L],[0,.969,S]]);
   plate(1,jade,[[0,.609,.818],[.098,.081,1.013],[0,-.489,.712],[-.098,.081,1.013]],gold,.063);
   plate(1,L,[[0,.333,.985],[.056,.087,1.081],[0,-.192,.964],[-.056,.087,1.081]],ivory,.023,.036);
 }
}
