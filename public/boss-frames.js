// The three command frames reuse the Titan's joints, ejection points and gun.
// All parts below are stamped into existing plate buffers at fabrication time.
export function bossLivery(style,mat,glow){
 const [p,s,a,l]=[
  [0xb45b2c,0x3a2830,0xf4b248,0xff9615],
  [0xd5ecfa,0x163754,0x327faf,0x25eaff],
  [0x332347,0x171626,0xe7c485,0xb368ff]
 ][style-1];
 return {primary:mat(p,.42,.32),secondary:mat(s,.53,.38),trim:mat(a,.56,.31),light:glow(l,2.06)};
}

function bastion({s,joint,arm,el,wing,neck,rib,pin,shell,bolt,P,A,B,S,L,metal,nickel,voidMetal}){
 // Shoulder trunnions carry a forward-inclined, stepped siege tube.
 const x=s*.62,angle=.88,dy=Math.cos(angle),dz=Math.sin(angle);
 shell(wing,S,[-.32,.29,.41,s*.38,-.21],[.32,.94,1.02,s*.55,-.21],[.88,.82,.78,x,-.08]);
 rib(wing,P,x,.54,-.39,.94,.82,.89,angle);
 pin(wing,metal,s*1.057,.56,-.27,.48,.16,.48,0,0,Math.PI/2);
 pin(wing,A,s*1.15,.56,-.27,.26,.064,.26,0,0,Math.PI/2);
 for(const [m,t,d,h] of [[B,.42,.76,1.84],[P,.41,.89,.88],[A,.11,.924,.088],
   [metal,.88,.82,.12],[A,1.13,.884,.29],[S,1.34,.92,.17],[nickel,1.433,.811,.026],
   [voidMetal,1.454,.706,.036],[L,1.476,.51,.016],[B,1.491,.441,.019],[voidMetal,1.505,.347,.016]]){
   pin(wing,m,x,.62+t*dy,-.42+t*dz,d,h,d,angle);
 }
 joint(wing,'mortar'+s,x,.62+1.573*dy,-.42+1.573*dz);
 for(const [m,t,d] of [[metal,-.518,.57],[S,-.555,.46],[A,-.59,.31],[B,-.62,.21]]){
   pin(wing,m,x,.62+t*dy,-.42+t*dz,d,.044,d,angle);
 }
 for(let i=0;i<8;i++){
   const a=i*Math.PI/4,u=.435*Math.cos(a);
   rib(wing,i%2?S:metal,x+.435*Math.sin(a),.62+.643*dy-u*dz,-.42+.643*dz+u*dy,.145,.916,.086,angle,a);
 }
 // Deep layered skirting protects the elbow through the arm's entire sweep.
 shell(arm,S,[-.81,.34,.64,s*1.18],[-.29,.84,1.12,s*1.03],[.38,1.12,1.09,s*.88],[.68,.72,.85,s*.73]);
 shell(arm,P,[-.68,.28,.39,s*1.23,.25],[-.218,.87,1.08,s*1.09,.108],[.375,1.09,1.23,s*.94,.037],[.635,.83,.91,s*.793,.04]);
 shell(arm,A,[-.647,.073,.1,s*1.21,.432],[-.213,.149,.14,s*.906,.613],[.343,.187,.112,s*.722,.62],[.632,.12,.094,s*.537,.48]);
 rib(arm,B,s*1.15,.101,.653,.419,.438,.101);
 for(let i=0;i<4;i++)rib(arm,i===0?L:metal,s*1.15,.249-i*.096,.711,.357,.037,.052,.184);
 for(const h of [-1,1])bolt(arm,s*(1.128+h*.177),.395,.643,.045,nickel,1);
 for(let i=0;i<3;i++)rib(arm,i===0?A:S,s*(1.477+i*.017),.268-i*.098,.01,.062,.059,.531,0,0,s*.1);
 shell(el,S,[-.72,.41,.49,s*.118],[-.405,.68,.69,s*.149],[.063,.511,.62,s*.221]);
 rib(el,P,s*.208,-.31,.351,.41,.583,.16,.02,0,s*.128);
 for(let j=0;j<2;j++)rib(el,A,s*.206,-.364+j*.118,.439,.309,.057,.027,0,0,s*.128);
 shell(neck,A,[.281,.165,.36,s*.31,.052],[.573,.207,.31,s*.361,.021],[.729,.094,.17,s*.374,-.128]);
 rib(neck,P,s*.153,.416,.343,.338,.13,.134,.08,0,s*.093);
}

function railKnight({s,arm,el,wing,neck,fin,rib,pin,shell,P,A,B,S,L,nickel}){
 // A pair of splayed linear accelerators, split ceramic rails around a hot slot.
 shell(wing,A,[-.151,.48,.48,s*.23,-.129],[.733,.692,.676,s*.406,-.257],[1.048,.369,.457,s*.59,-.45]);
 for(const [x,y,z,theta,length,width] of [[.23,.437,-.18,.416,2.321,.57],[.392,.323,-.202,.986,2.16,.421]]){
   const dx=Math.sin(theta),dy=Math.cos(theta),tilt=-.49;
   const rail=(m,offset,depth,t,w,h,d)=>{
     const lateral=offset*dy+t*dx,vertical=t*dy-offset*dx;
     // Local rail sections use a common orthonormal basis, so the muzzle stays open.
     rib(wing,m,s*(x+lateral),y+vertical*Math.cos(tilt)-depth*Math.sin(tilt),
       z+vertical*Math.sin(tilt)+depth*Math.cos(tilt),w,h,d,tilt,0,-s*theta);
   };
   rail(S,0,0,length*.355,width,length*.779,.31);
   rail(B,0,.134,length*.46,width*.51,length*.855,.075);
   rail(L,0,.177,length*.522,.061,length*.843,.036);
   for(const sign of [-1,1]){
     const offset=sign*width*.309,reach=length*(sign<0?1:.903);
     rail(A,offset,.062,reach*.513,width*.309,reach,.253);
     rail(P,offset,.191,reach*.59,width*.275,reach*.817,.124);
     rail(nickel,offset,.112,reach*.943,width*.313,.079,.291);
     rail(L,offset,.267,reach*.839,.047,.267,.036);
   }
   rail(A,0,-.174,length*.411,width*.514,length*.516,.044);
   rail(L,0,-.201,length*.433,width*.132,length*.413,.029);
   for(let j=0;j<3;j++){
     rail(j===1?A:P,0,.25,.415+j*.128,width+.083,.081,.089);
     rail(j===0?A:P,0,-.214,.317+j*.134,width+.059,.064,.067);
   }
 }
 pin(wing,S,s*.357,.586,.087,.467,.17,.467,Math.PI/2);
 pin(wing,L,s*.357,.586,.185,.231,.063,.231,Math.PI/2);
 fin(neck,P,s*.266,.278,.139,s*.537,1.124,-.468,.218,.3,.368);
 fin(neck,L,s*.286,.339,.251,s*.534,1.116,-.443,.067,.136,.362);
 fin(arm,S,s*.141,.009,.053,s*1.442,.518,-.461,.671,.726,.56);
 fin(arm,P,s*.206,.082,.158,s*1.448,.556,-.456,.501,.703,.538);
 fin(arm,A,s*.47,.156,.389,s*1.438,.55,-.436,.174,.15,.38);
 fin(el,A,s*.17,-.681,.007,s*.88,.367,-.763,.487,.393,.415);
 fin(el,P,s*.186,-.693,.107,s*.883,.394,-.737,.293,.395,.377);
 fin(el,L,s*.21,-.579,.263,s*.769,.241,-.528,.064,.154,.369);
}

// A short hollow band with closed ends. Avoids a stack of full torus meshes.
// Four vertices per radial slice give the orbital rim a readable side profile.
function orbitalBand(bake,torso,m,a,b,r,w,z,d,n){
 const points=[],indices=[];
 for(let i=0;i<=n;i++){
   const angle=a+(b-a)*i/n,x=Math.cos(angle),y=Math.sin(angle),k=4*i;
   for(const [radius,depth] of [[r,z],[r+w,z],[r+w,z-d],[r,z-d]]){
     points.push([x*radius,.894+y*radius,depth]);
   }
   if(i)for(let j=0;j<4;j++){
     const u=k+j,v=k+(j+1)%4;
     indices.push(u-4,v-4,v,u-4,v,u);
   }
 }
 const last=4*n;
 indices.push(0,3,2,0,2,1,last,last+1,last+2,last,last+2,last+3);
 bake(torso,m,points,indices);
}

function seraph({s,arm,el,wing,neck,torso,fin,rib,shell,bake,P,A,S,L}){
 if(s>0){
   const arc=(...args)=>orbitalBand(bake,torso,...args);
   const step=Math.PI/10;
   arc(S,-4*step,14*step,1.29,.084,-1.812,.112,54);
   for(let i=-4;i<14;i++){
     const a=step*i;
     arc(A,a+.014,a+step-.014,1.393,.073,-1.792,.072,4);
     arc(L,a+.039,a+step-.039,1.256,.074,-1.761,.054,4);
     if(i%2===0)arc(A,a-.026,a+.026,1.218,.291,-1.726,.128,1);
   }
   fin(torso,A,0,2.197,-1.682,0,2.752,-1.682,.182,.162,.345);
   fin(torso,L,0,2.283,-1.594,0,2.611,-1.594,.092,.068,.36);
 }
 // Each mantle carries three articulated-looking tapered swords. Counter-swept
 // gold spines and two sections per blade leave visible gaps between the tips.
 shell(wing,S,[-.531,.321,.477,s*.424,-.428],[.232,.914,.88,s*.591,-.421],[.798,.528,.574,s*.552,-.517]);
 for(const [x,y,z,slant] of [[2.331,2.076,-1.32,.223],[3.103,.502,-1.43,.202],[2.766,-1.51,-1.18,.163]]){
   const bx=.432,by=.196,bz=-.417,dx=x-bx,dy=y-by,len=Math.hypot(dx,dy);
   const blade=(m,t,end,offset,depth,w,d,k,sweep)=>{
     const u=dy/len*offset,v=-dx/len*offset;
     fin(wing,m,s*(bx+t*dx+u),by+t*dy+v,bz+t*(z-bz)+depth,
       s*(bx+end*dx+u),by+end*dy+v,bz+end*(z-bz)+depth,w,d,k,-s*sweep);
   };
   blade(S,0,1,0,0,.764,.411,.469,slant);
   blade(A,.085,.811,-.074,-.156,.319,.181,.452,slant*.905);
   blade(P,.133,.716,-.039,-.201,.302,.146,.46,slant);
   blade(L,.168,.738,-.05,-.26,.088,.074,.472,slant*.874);
   blade(A,.095,1.02,-.091,.062,.503,.343,.489,slant+.032);
   blade(P,.104,.951,-.025,.115,.526,.326,.48,slant);
   blade(L,.203,.947,-.081,.254,.118,.091,.447,slant-.04);
   blade(A,.05,.572,.12,.24,.117,.143,.648,slant*.677);
   blade(P,.04,.548,.019,.288,.323,.203,.477,slant*.75);
   blade(L,.214,.474,.014,.396,.087,.058,.43,slant*.752);
 }
 fin(neck,A,s*.138,.379,.304,s*.517,1.054,-.067,.139,.181,.481);
 fin(neck,A,s*.311,.256,.067,s*.791,.811,-.412,.207,.193,.304);
 fin(neck,L,s*.175,.417,.332,s*.436,.887,.077,.053,.084,.442);
 fin(arm,A,s*.186,.02,.069,s*1.209,.846,-.289,.572,.677,.562);
 fin(arm,P,s*.202,.013,.164,s*1.153,.749,-.187,.506,.679,.549);
 fin(arm,L,s*.321,.06,.503,s*1.072,.694,-.102,.107,.123,.411);
 for(let j=0;j<3;j++)rib(arm,A,s*(.845+j*.057),.241-j*.087,.393-j*.023,.253,.046,.111,0,0,s*.487);
 fin(el,A,s*.223,-.676,.037,s*.647,.238,-.286,.436,.377,.399);
 fin(el,P,s*.239,-.706,.139,s*.601,.161,-.127,.39,.361,.399);
}

// The rifle's live firing socket is (0,-.025,1.574). Keep all collars
// and vanes behind that plane so the beam always clears the barrel.
export function bossWeapon({style,weapon,pin,fin,rib,P,S,A,B,L,metal}){
 if(style===1){
   for(const [m,z,d,h] of [[P,.855,.464,.644],[metal,1.15,.526,.153],[A,1.323,.479,.146],[B,1.43,.412,.106],[L,1.494,.284,.05],[S,1.529,.233,.03]]){
     pin(weapon,m,0,-.025,z,d,h,d,Math.PI/2);
   }
 }else for(const s of [-1,1]){
   if(style===2){
     rib(weapon,P,s*.179,.01,.897,.153,.335,1.183);
     rib(weapon,S,s*.259,.001,.902,.043,.138,1.053);
     rib(weapon,L,s*.282,.007,.993,.027,.05,.815);
     rib(weapon,A,s*.189,.027,1.33,.192,.393,.112);
   }else{
     fin(weapon,A,s*.128,.002,.371,s*.254,.513,1.511,.174,.446,.513);
     fin(weapon,P,s*.184,.021,.446,s*.278,.425,1.48,.204,.416,.44);
     fin(weapon,L,s*.25,.068,.588,s*.292,.364,1.448,.09,.251,.475);
     rib(weapon,A,s*.143,-.026,1.311,.07,.331,.309);
   }
 }
}

export function bossFrame(parts){
 if(parts.style===1)bastion(parts);
 else if(parts.style===2)railKnight(parts);
 else seraph(parts);
}
