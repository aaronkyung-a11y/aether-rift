// One movable thermal shroud per wing. All vanes share the same hinge as
// their air brake. The rotor and the vectoring nozzle remain independent.
export function drive({type,root,bake,joint,movingParts,mat,glow,P,S,A,L,M,B,metal,nickel,graphite,voidMetal}){
 const gold=mat(0xefaf48,.53,.265),bone=mat(0xe7e6e2,.32,.24);
 const enamel=[bone,mat(0x5086b7,.33,.29),,,mat(0xd62240,.28,.303),mat(0x1ba88e,.35,.29)][type];
 const trim=type===1?nickel:type===4?bone:gold;
 const flux=glow([0xffe9a1,0xabe7ff,,,0xff8d72,0xacffe9][type],.93);
 const ring=type===5,iron=type===1,bird=type===0;
 const {cos,sin,PI}=Math;
 for(const s of [-1,1]){
   const wing=root.getObjectByName('wing'+s),rotor=root.getObjectByName('compressor'+s);
   const jointPos=[s*.08,-.028,-.686];
   const vane=joint(wing,'brake'+s,...jointPos);movingParts.push([wing,vane]);
   function skin(g,m,v,ix){
     if(s<0)ix.reverse();
     bake(g,m,v,ix)
   }
   // Each transverse profile has a return, a folded lip and a dipped channel.
   // Stations run from the inlet to the tip along the local up axis.
   function fair(g,rows,face=enamel,fillet=trim,insert=L){
     const lip=[[-1,0,metal],[-.94,.46,face],[-.68,.83,face],[-.11,1,S],[.025,.85,fillet],[.148,.89,insert],[.29,.941,metal],[.393,.982,face],[.8,.63,face],[1,.085,graphite],[.78,-.57,S],[-.66,-.81,graphite]];
     const sections=rows.map(([x,y,z,w,h,r=0])=>lip.map(([u,v])=>{
       const a=[s*(x+u*w),y+r*u*w,z-h*v];
       return g===vane?a.map((q,k)=>q-jointPos[k]):a
     }));
     for(let i=0;i<lip.length;i++){
       let k=(i+1)%lip.length;
       for(let j=1;j<rows.length;j++){
         const a=sections[j-1],b=sections[j],t=j===2&&rows.length>=6;
         const color=t?(i===5?flux:i<3||i>6?graphite:fillet):lip[i][2];
         skin(g,color,[a[i],a[k],b[k],b[i]],[0,2,1,0,3,2])
       }
     }
     // Map relief marks to the exact triangles of the shell, so they
     // stay stamped to the curved surface at every deployment angle.
     function patch(i,j,x0,y0,x1,y1,slope,c,d=.005){
       const a=sections[j][i],b=sections[j][i+1],e=sections[j+1][i],f=sections[j+1][i+1];
       function point(u,v){
         const k=Math.min(u,v);
         return a.map((q,n)=>q*(1-u-v+k)+b[n]*(u-k)+e[n]*(v-k)+f[n]*k-(n===2?d:0))
       }
       skin(g,c,[point(x0,y0),point(x1,y0+slope),point(x1,y1+slope),point(x0,y1)],[0,2,1,0,3,2])
     }
     // High-contrast heat slots on the widest metal panel and a painted
     // rescue flash on the opposite lip. The two flanks stay asymmetric.
     const j=g===vane?2:3;
     patch(2,j,.08,.095,.86,.656,.087,graphite);
     for(let t=0;t<3;t++){
       const y=.14+t*.16;
       patch(2,j,.126,y,.78,y+.081,.094,t===0?trim:metal,.011);
       patch(2,j,.14,y+.072,.78,y+.102,.094,t===0?flux:nickel,.014)
     }
     patch(7,j,.126,.206,.822,.293,-.079,graphite);
     patch(7,j,.126,.336,.822,.405,-.079,trim);
     patch(7,j,.126,.44,.822,.46,-.079,metal);
     patch(2,j+1,.066,.166,.877,.195,.161,metal);
     patch(7,j+1,.04,.324,.93,.389,-.074,S);
     let cap=[];
     for(let j=2;j<lip.length;j++)cap.push(0,j-1,j);
     skin(g,graphite,sections[0],cap.slice());
     skin(g,nickel,sections.at(-1),cap.reverse())
   }
   // Distinct silhouettes leave open channels between the covers and the
   // spinning assemblies. The outer fairing also guards the jet's gimbal.
   if(bird){
     fair(vane,[[.07,-.06,-.786,.156,.053],[.071,.123,-.824,.306,.108,.16],
       [.076,.145,-.829,.308,.117,.16],[.115,.425,-.775,.271,.175,.26],
       [.18,.638,-.70,.203,.137,.41],[.28,.842,-.656,.127,.098,.56],
       [.405,1.113,-.773,.014,.027]],bone);
     fair(wing,[[.843,-1.664,-1.357,.011,.014],[.621,-1.19,-1.043,.123,.074,.37],
       [.606,-1.145,-1.026,.129,.076,.38],[.498,-.678,-.893,.152,.127,.19],
       [.447,-.284,-.778,.115,.117,-.23],[.375,.041,-.561,.043,.094]],P,gold,flux);
   }else if(iron){
     // Shielded, boxy blast deflectors under the rail breeches.
     fair(vane,[[.072,-.053,-.781,.24,.11],[.081,.027,-.861,.331,.125],
       [.082,.07,-.874,.333,.142],[.068,.379,-.853,.341,.147],
       [.069,.48,-.81,.327,.135],[.07,.614,-.573,.271,.115]],P,enamel,flux);
     fair(wing,[[.632,-.861,-.968,.137,.134],[.662,-.73,-1.019,.212,.182],
       [.66,-.682,-1.038,.221,.192],[.636,-.198,-.98,.235,.237],
       [.605,.016,-.762,.174,.194],[.512,.194,-.576,.098,.124]],P,enamel,metal);
   }else if(ring){
     fair(vane,[[.068,-.072,-.816,.062,.068],[.053,.022,-.853,.149,.107],
       [.052,.054,-.86,.163,.13],[.072,.316,-.867,.29,.174,.02],
       [.073,.484,-.785,.213,.137],[.09,.797,-.619,.03,.026]],P,gold,flux);
     fair(wing,[[.338,-1.255,-1.193,.02,.019],[.583,-.917,-1.04,.183,.072],
       [.594,-.871,-1.021,.19,.081],[.585,-.674,-.971,.126,.095],
       [.46,-.407,-.84,.059,.069],[.353,-.249,-.628,.081,.108]],enamel,gold,flux);
   }else{
     fair(vane,[[.122,-.093,-.809,.106,.072],[.055,.067,-.879,.237,.109],
       [.052,.088,-.878,.237,.117],[-.017,.327,-.856,.203,.112,-.23],
       [-.054,.613,-.747,.117,.09,-.35],[-.107,.932,-.791,.013,.025]],enamel,S,L);
     fair(wing,[[1.087,-1.099,-1.094,.018,.017],[.704,-.801,-.96,.135,.093,-.05],
       [.672,-.756,-.94,.145,.096,-.07],[.543,-.512,-.902,.163,.112,-.25],
       [.473,-.322,-.838,.131,.102],[.364,-.128,-.67,.069,.079]],enamel,graphite,nickel);
   }
   // Variable geometry petals: ceramic outside, nickel rim, dark fence,
   // illuminated throat. Gaps expose the turbine underneath at oblique angles.
   const n=iron?6:bird?9:ring?5:7,step=2*PI/n;
   for(let j=0;j<n;j++){
     const a=step*j;
     const row=(angle,r,z,drift)=>{
       let q=a+angle*step+drift;
       return [s*r*cos(q),r*sin(q),z]
     };
     const loops=[[.33,.05,.46,0],[.385,-.138,.481,.067],[ring?.41:.374,-.21,.447,.12],
       [.349,iron?-.298:-.244,.366,.128],[.299,-.237,.375,.149],[.294,-.202,.398,.118],[.26,-.181,.367,.074]];
     const stations=loops.map(([r,z,k,d])=>[-1,0,1].map(q=>row(q*k,r+(q===0?.013:0),z+(q===0?-.017:0),s*d)));
     for(let h=1;h<stations.length;h++){
       const col=[null,graphite,metal,(j%3===1?trim:enamel),nickel,voidMetal,L][h];
       skin(rotor,col,stations[h-1].concat(stations[h]),[0,3,1,1,3,4,1,4,2,2,4,5]);
     }
     for(const k of [0,2]){
       const pts=stations.map(r=>r[k]);const ix=[];
       for(let p=2;p<pts.length;p++)ix.push(0,p-1,p);
       skin(rotor,metal,pts,k===0?ix:ix.reverse())
     }
   }
 }
}
