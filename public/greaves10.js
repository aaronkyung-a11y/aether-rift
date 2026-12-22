// Plate armour cast directly in hip and knee space. All the seams below
// follow the fork of the knee or the rolling section of a single casting.
export function greaves10({type,root,bake,metal,nickel,colors}){
 const {enamel,shade,gold,rim,ink,jewel,glint}=colors;
 const angel=type===0,keep=type===1,wyrm=type===4,solar=type===5;
 const bulk=keep?1.135:wyrm?.894:solar?1.035:1;
 const tip=keep?.892:wyrm?1.119:solar?1:1.07;
 const relief=keep?rim:gold;
 const {sin,cos,PI,abs,pow,max,min}=Math;
 const curve=(v,p)=>Math.sign(v)*pow(abs(v),p);
 const ring=(n,vertex)=>Array.from({length:n},(_,i)=>{
   const a=2*PI*i/n;return vertex(sin(a),cos(a),a,i)
 });
 for(const side of [-1,1]){
   const thigh=root.getObjectByName('hip'+side),greave=root.getObjectByName('knee'+side);
   // Share vertices along the smooth sweeps on either side of each machined
   // crease. Reverse winding at the mirror plane, including the closed ends.
   function cast(part,rows,finish,ends=[ink,metal]){
     const n=rows[0].length,N=n*(rows.length-1),v=rows.flat(),batches=new Map();
     function face(m,a,b,c){
       let batch=batches.get(m);
       if(!batch){
         batch={id:new Map(),points:[],tri:[]};
         batches.set(m,batch)
       }
       const {id,points,tri}=batch;
       for(const k of side>0?[a,b,c]:[a,c,b]){
         if(!id.has(k)){
           const [x,y,z]=v[k];id.set(k,points.length);points.push([x*side,y,z])
         }
         tri.push(id.get(k))
       }
     }
     for(let i=0;i<N;i++){
       const k=i%n,j=i-k+(k+1)%n,t=(i/n)|0;
       const m=typeof finish==='function'?finish(t,k,min(k,n-1-k)):finish[t];
       face(m,i,j,j+n);face(m,i,j+n,i+n)
     }
     if(ends)for(let i=1;i<n-1;i++){
       face(ends[0],0,i+1,i);
       face(ends[1],N,N+i,N+i+1)
     }
     for(const [m,b] of batches)bake(part,m,b.points,b.tri);
   }
   // Elliptical conical turned sections for the pneumatic joints.
   function turned(part,x,z,rows,mats,n=12){
     cast(part,rows.map(([y,r,d=r])=>ring(n,(u,v)=>[x+r*u,y,z+d*v])),mats)
   }
   // The opposed seals and the transverse lock share a single axis.
   function axle(y,x,z,r,w){
     const profile=[[-1,.45],[-.991,.68],[-.946,.81],[-.785,.83],[-.696,.97],
        [.671,.97],[.682,.87],[.743,.81],[.794,.978],[.914,.978],
        [.98,.861],[1,.673],[.956,.583],[.933,.537],[1.014,.459],[1.054,.261]];
     cast(greave,profile.map(([a,b])=>ring(y===0?14:10,(u,v)=>[x+w*a,y+r*b*v,z+r*b*u])),
       [relief,metal,ink,shade,ink,metal,nickel,ink,shade,relief,enamel,relief,ink,metal,relief],
       [metal,y===0?jewel:ink])
   }
   // The auxiliary vanes and sabre-like ribs taper to a single gilded tip.
   function plume(part,rows,a=enamel,b=relief,tint=shade){
     const contour=[[0,1],[.19,.802],[.78,.256],[1,-.094],[.59,-.66],
        [0,-1],[-.61,-.76],[-.85,-.19],[-.63,.385],[-.19,.802]];
     cast(part,rows.map(([x,y,z,w,d,twist=0])=>contour.map(([u,v])=>
       [x+w*u,y,z+d*(v+u*twist)])),(i,k,h)=>{
         if(i===rows.length-2)return b;
         if(!h)return b;
         if(k===2||k===6)return tint;
         return k===4||k===5?shade:a
       },[ink,b])
   }
   turned(thigh,.022,0,[[-.47,.197],[-.392,.211],[-.311,.241],[-.298,.246],
     [-.256,.246],[-.208,.232],[-.193,.238],[-.164,.238],[-.104,.209],
     [-.034,.214],[.099,.177]],[ink,shade,relief,metal,ink,metal,nickel,ink,shade,metal]);
   turned(thigh,.054,.017,[[-1.729,.143],[-1.51,.181],[-1.463,.19],
     [-1.404,.19],[-1.381,.197],[-1.312,.169]],[metal,ink,nickel,relief,ink]);

   // The front of the cuisse is raised and swept around the femur. At
   // the rear the two flanks fall away, exposing polished transfer rods.
   const cuisse=[
      [-1.498,.054,.015,.182,.176,.17,.04],
      [-1.455,.054,.02,.206,.209,.194,.048],
      [-1.437,.053,.021,.217,.227,.204,.048],
      [-1.398,.052,.021,.225,.243,.222,.049],
      [-1.349,.051,.021,.219,.231,.215,.062],
      [-1.32,.05,.022,.222,.238,.221,.064],
      [-1.222,.042,.02,.221,.246,.214,.069],
      [-1.016,.039,.018,.233,.286,.234,.054],
      [-.746,.047,.015,.266,.332,.276,.022],
      [-.578,.046,.01,.29,.338,.297,.009],
      [-.436,.035,.006,.297,.315,.301,-.021],
      [-.364,.025,.005,.274,.284,.283,-.034],
      [-.335,.02,.005,.242,.243,.246,-.039],
      [-.326,.019,0,.221,.2,.221,-.031]
   ];
   cast(thigh,cuisse.map(([y,x,z,w,d,r,bias],j)=>ring(24,(u,v,a,k)=>{
      const crease=max(0,cos(8*a))**3;
      const f=(j===0||j>11?0:1)*(v>0?.014:.009)*crease;
      return [x+bulk*curve(u,keep?.772:.96)*(w+.57*f),
        y+bias*(abs(u)+max(-v,0)*.42),z+curve(v,keep?.787:.916)*((v>0?d:r)+f)]
   })),(i,k,h)=>{
      if(i===0||i===12)return ink;
      if(i===1||i===10)return metal;
      if(i===2||i===11)return relief;
      if(i===3)return shade;
      if(i===4)return rim;
      if(h===11)return ink;
      if(h===10||h===7)return shade;
      if(h===6)return keep?metal:enamel;
      return h===0&&solar?gold:enamel
   });
   for(const d of [-1,1]){
     const rows=cuisse.slice(5,12);
     cast(thigh,rows.map(([y,x,z,w,p,r],i)=>{
       const t=i/(rows.length-1),a=.13+d*(.425+.216*sin(PI*t));
       const b=x+bulk*w*sin(a),c=z-r*cos(a),size=i===1?.04:.032;
       return ring(7,(u,v)=>[b+size*u,y,c+size*v])
     }),[shade,gold,metal,nickel,metal,gold]);
   }
   plume(thigh,[
     [.041,-1.352,.248,.006,.007],[.057,-1.216,.269,.036,.023],
     [.079,-1.03,.302,.071,.033],[.097,-.827,.33,.099,.042],
     [.091,-.644,.341,.094,.041],[.066,-.562,.357,.057,.022],
     [.061,-.515,.351,.009,.004]
   ],angel?enamel:shade,solar?rim:relief);
   axle(0,.043,.013,.21,.293*bulk);
   axle(-1.785,.073,-.029,.138,.252*bulk);

   // Continuous forged tibia. The high calf recedes sharply above the
   // pastern. The front keel and the deep grooves alongside it are part
   // of the same loft, so the specular line follows the whole shin.
   const stalk=angel?.464:keep?.215:wyrm?.565:.326;
   const shin=[
     [-1.814,.079,.152,.183,.197,.123,.017],
     [-1.713,.076,.172,.266,.237,.091,.035],
     [-1.689,.075,.192,.312,.246,.088,.052],
     [-1.653,.074,.194,.337,.258,.082,.055],
     [-1.623,.073,.176,.314,.249,.087,.048],
     [-1.579,.072,.182,.309,.244,.087,.048],
     [-1.456,.073,.183,.299,.25,.081,.047],
     [-1.26,.079,.196,.302,.303,.069,.046],
     [-1.048,.085,.227,.322,.367,.044,.056],
     [-.856,.093,.27,.353,.436,.012,.067],
     [-.637,.091,.309,.376,.471,-.044,.076],
     [-.482,.077,.315,.398,.426,-.076,.091],
     [-.352,.061,.279,.41,.344,-.073,.095],
     [-.311,.057,.255,.411,.286,-.071,.094],
     [-.279,.049,.229,.368,.248,-.053,.066],
     [-.204,.042,.202,.286,.203,-.028,.043],
     [-.092,.043,.164,.236,.146,0,.009]
   ];
   cast(greave,shin.map(([y,x,w,d,r,slope,f],j)=>ring(28,(u,v,a,k)=>{
      const arch=pow(max(0,1-abs(u)),4)*f;
      const flute=max(0,cos(7*a))**3*(j<2||j>13?0:.016);
      const radius=v>=0?d+arch:r*(keep?1.07:1);
      return [x+bulk*curve(u,keep?.783:.953)*(w+flute),
        y+slope*abs(u)-.017*v, curve(v,keep?.81:.979)*(radius+flute)]
   })),(i,k,h)=>{
      if(i===0||i>=14)return ink;
      if(i===1||i===13)return shade;
      if(i===2||i===12)return relief;
      if(i===3)return metal;
      if(i===4)return ink;
      if(h===13||h===8)return shade;
      if(h===0&&keep)return metal;
      return enamel
   });
   // Spear-shaped inlay runs almost from the poleyn to the ankle.
   const ridge=shin.slice(3,14).map(([y,x,w,d,r,b,f],j)=>{
      const curve=sin(PI*j/10);
      return [x,y-.017,d+f+(j===0||j===10?.006:.011),.006+curve*(keep?.12:.074),.012+.029*curve]
   });
   plume(greave,ridge,keep?ink:enamel,relief,shade);

   // The kneecap turns around the horizontal axle. Change its heraldic
   // point, frontal width and scallops to identify each frame at a glance.
   const poleyn=[
      [-.527,.066,.391,.014,.038,.004],
      [-.388,.061,.382,.126,.122,.061],
      [-.293,.057,.353,.213,.176,.077],
      [-.179,.049,.312,.277,.228,.076],
      [-.057,.044,.287,.318,.278,.023],
      [.035,.044,.295,.303,.259,-.013],
      [.118,.044,.337,.241,.199,-.052],
      [stalk*.73,wyrm?.129:.044,.397,keep?.215:.084,.094,-.057],
      [stalk*.906,wyrm?.166:.042,.423,keep?.174:.031,.046,-.018],
      [stalk,wyrm?.179:.042,.436,keep?.096:.006,.009,-.013]
   ];
   cast(greave,poleyn.map(([y,x,z,w,d,b],i)=>ring(20,(u,v,a)=>{
      const fold=max(v,0)**10*.034;
      return [x+curve(u,keep?.66:.96)*w*bulk,y+b*abs(u),
        z+d*curve(v,keep?.734:.95)*(1+fold+.053*cos(6*a))-.079*(w/.318)*abs(u)]
   })),(i,k,h)=>{
     if(i===8)return relief;
     if(h<1)return i===0?gold:shade;
     if(h===1)return relief;
     if(h<5)return enamel;
     if(h===5)return relief;
     return h>=8?ink:shade;
   });
   const gemX=wyrm?.064:.044;
   const gem=keep?.127:solar?.114:.084;
   cast(greave,[[.503,1.07],[.573,1.16],[.602,.94],[.591,.804],[.608,.699],[.652,.432]]
      .map(([z,r])=>ring(8,(u,v)=>[gemX+r*gem*v-.026*u,-.054+r*gem*(keep?1:1.92)*u,z-.029*u*u])),
      [ink,gold,rim,ink,jewel],[shade,glint]);

   // A spring blade curls past the outside of the joint. Each additional
   // leaf carries a distinct section rather than another parallel spike.
   const high=angel?.188:keep?-.274:wyrm?.319:.051;
   const span=keep?.149:wyrm?.334:solar?.264:.217;
   const rootX=.072+.236*bulk;
   plume(greave,[
     [rootX-.143,-1.508,-.164,.021,.032,-.25],
     [rootX-.071,-1.163,-.213,.067,.14,-.22],
     [rootX-.018,-.919,-.229,.103,.221,-.19],
     [rootX+.053,-.69,-.236,.122,.256,-.15],
     [rootX+.088,keep?-.469:-.418,-.23,.125,.213,-.24],
     [rootX+span*.646,keep?-.39:high*.48-.199,-.269,.093,.157,-.22],
     [rootX+span*.936,high-.077,-.318,keep?.069:.03,keep?.11:.075,-.18],
     [rootX+span,high,-.348,keep?.049:.004,keep?.08:.01,-.24]
   ]);
   const leaves=angel?2:keep?3:wyrm?1:2;
   for(let n=0;n<leaves;n++){
     const e=n/leaves,base=rootX+.077+e*.014;
     const start=-1.236+e*.502;
     const peak=keep?-.918+e*.591:wyrm?-.22:-.594+e*.47;
     const reach=base+(keep?.083:wyrm?.278:solar?.135:.191)-.033*e;
     plume(greave,[
       [base-.142,start,-.212,.02,.028],
       [base-.037,start+.28*(peak-start),-.34,.067,.128,-.19],
       [base+.039,start+.54*(peak-start),-.398,.081,.161,-.24],
       [reach-.043,start+.87*(peak-start),-.449,.048,.093,-.23],
       [reach,peak,-.48,keep?.049:.006,keep?.064:.012,-.22]
     ],keep?metal:enamel,n?rim:relief)
   }
   // A receding, shielded rear engine. The dark ceramic lining surrounds
   // the small illuminated aperture, separated by a metal ferrule.
   const aperture=keep?1.125:wyrm?.87:1;
   cast(greave,[[.252,.107],[.363,.166],[.448,.182],[.509,.161],[.535,.163],
     [.566,.144],[.567,.121],[.531,.103],[.552,.088],[.526,.068],[.538,.047]]
      .map(([z,r])=>ring(12,(u,v)=>[.074-aperture*r*v,-.848+1.572*r*u,-z-.247*r*u])),
      [shade,enamel,enamel,relief,metal,rim,ink,metal,ink,jewel],[ink,glint]);
   plume(greave,[
     [.073,-1.773,-.301,.006,.021],[.074,-1.596,-.326,.084,.046],
     [.074,-1.383,-.302,.123,.061],[.077,-1.231,-.329,.112,.044],
     [.079,-1.111,-.348,.027,.017]
   ],shade,relief);

   // Each order has a separate roll pattern. The low-relief arms take
   // their depth directly from the tibia cross section, even at the ankle.
   const tracery=angel?[.18,.31,.39,.45,.54,.72,1.02,1.29,1.48]:
     keep?[.44,.46,.48,.52,.52,.51,.47,.26,.24]:
     wyrm?[.39,.536,.719,.856,.834,.636,.334,.118,.092]:
          [.097,.168,.308,.455,.66,.737,.618,.418,.206];
   for(const sign of [-1,1]){
     cast(greave,shin.slice(5,14).map(([y,x,w,d,r,b,f],i)=>{
       const offset=sign*tracery[i],taper=i===0||i===8?.143:(keep?.859:.466+.529*sin(i*PI/8));
       const thick=(keep?.163:wyrm?.145:.107)*taper;
       return [[0,.034],[.26,.032],[1,.012],[1,-.028],[-1,-.028],[-1,.012],[-.26,.032]].map(([u,v])=>{
         const a=offset+u*thick,l=sin(a),c=cos(a);
         const flute=max(0,cos(a*7))**3*.014;
         const height=(v>.0?v*(i===0||i===8?.32:1):v)+flute;
         return [x+bulk*curve(l,keep?.783:.953)*(w+height),
           y+b*abs(l)-.017*c,curve(c,keep?.81:.979)*(d+pow(max(0,1-abs(l)),4)*f+height)]
       })
     }),(i,k)=>k===0||k===6?relief:k===1||k===5?(angel?enamel:shade):metal);
   }
   // A split bridge retains two polished vanes over the calf intake.
   for(const sign of [-1,1]){
     const end=keep?.104:.08;
     cast(greave,[
        [-1.296,.045,-.304,.011],[-1.208,.118,-.311,.022],[-1.007,.189,-.344,.029],
        [-.819,.229,-.352,.037],[-.619,.188,-.369,.029],[-.488,.158,-.356,.018],
        [-.334,end,-.32,.011]
     ].map(([y,x,z,w])=>ring(6,(u,v)=>[.083+bulk*sign*x+w*u,y,z+.044*v])),
       [shade,metal,gold,relief,metal,shade]);
   }

   // A high arch behind the load-bearing toe. The underside of the heel
   // and ball are on the same plane in knee space at -2.120 m.
   const foot=root.getObjectByName('ankle'+side);
   const shoe=keep?1.136:wyrm?.918:1;
   const sole=[
     [-.324,.107,.038,.217],[-.299,.181,0,.226],[-.184,.21,0,.219],
     [-.032,.204,0,.213],[-.021,.198,.081,.209],[.076,.188,.128,.221],
     [.181,.206,.102,.212],[.298,.232,.041,.177],[.391,.251,0,.156],
     [.573,.256,0,.143],[.713,.229,.036,.149],[.902,keep?.186:.123,.092,.172],
     [1.063,keep?.113:.018,.162,.208]
   ];
   const soleSection=[[-.841,0],[.841,0],[1,.256],[1,.582],[.97,.842],
     [.918,1],[-.918,1],[-.97,.842],[-1,.582],[-1,.256]];
   cast(foot,sole.map(([z,w,h,H])=>soleSection.map(([u,v])=>
     [.071+u*w*shoe,-2.12+h+v*(H-h),z*tip])),
     (i,k)=>[ink,metal,shade,i>9?gold:metal,relief,ink,relief,i>9?gold:metal,shade,metal][k]);
   // The boot rises to a drawn-out point and rolls over the instep in
   // three closely nested lames. Undercuts remain in shadow at full stride.
   const boot=[
     [-.305,.099,.171,.311],[-.217,.174,.147,.407],[-.087,.206,.15,.448],
     [.063,.213,.161,.476],[.242,.228,.15,.482],[.346,.24,.141,.405],
     [.358,.217,.142,.362],[.386,.252,.133,.384],[.466,.251,.115,.341],
     [.479,.232,.116,.308],[.516,.252,.112,.329],[.639,.239,.117,.298],
     [.648,.209,.12,.27],[.682,.232,.128,.294],[.838,keep?.221:.188,.132,.277],
     [.989,keep?.167:.096,.151,.244],[1.088,keep?.111:.04,.17,.222],
     [1.135,keep?.066:.006,.209,.235]
   ];
   const toe=[[-.883,0],[.883,0],[1,.221],[.962,.496],[.783,.764],
     [.506,.875],[.211,.889],[.069,.985],[0,1],[-.069,.985],
     [-.211,.889],[-.506,.875],[-.783,.764],[-.962,.496],[-1,.221]];
   cast(foot,boot.map(([z,w,h,H],i)=>toe.map(([u,v])=>
     [.071+u*w*shoe,-2.12+h+v*(H-h),z*tip-(i>4&&i<15?.062:.015)*abs(u)])),
     (i,k)=>{
       if(!k)return ink;
       if(i===5||i===8||i===11)return ink;
       if(i===6||i===9||i===12)return i===12?relief:rim;
       if(k===1||k===14)return shade;
       if(k===2||k===13)return i>=13?gold:metal;
       if((k===7||k===8)&&i>=3)return i>=13?gold:shade;
       return i===16?relief:enamel
     },[shade,gold]);
 }
}
