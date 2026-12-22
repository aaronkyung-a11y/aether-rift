// All fittings are baked into the existing plate meshes. The same pivots drive
// the telegraph, muzzle positions, boost banking and the pieces of each wreck.
export function enemyFrames({type,root,rib,pin,fin,shell,bolt,joint,P,A,B,D,M,S,W,L,metal,nickel,steel,graphite,voidMetal,glow,mat}){
 const part=n=>root.getObjectByName(n),torso=part('torso'),neck=part('neck');
 const sniper=type===7,heavy=type===8,scout=type===9,ace=type===6;
 const red=glow(0xff301e,2.45),warning=mat(0xf0b344,.32,.39),blueGlass=mat(0x113a4b,.48,.22);
 const tube=(g,m,x,y,z,diameter,depth)=>pin(g,m,x,y,z,diameter,depth,diameter,Math.PI/2);
 function eye(g,x,y,z,r,color,glass=voidMetal){
   tube(g,steel,x,y,z,r,.153);
   tube(g,glass,x,y,z+.086,r*.855,.069);
   tube(g,color,x,y,z+.123,r*.63,.029);
   tube(g,glass,x,y,z+.144,r*.413,.022);
   tube(g,color,x,y,z+.157,r*.215,.018);
 }
 function vents(g,x,y,z,w,h,n,face=-1){
   rib(g,voidMetal,x,y,z,w,h,.052);
   for(let i=0;i<n;i++)rib(g,i?metal:A,x,y+h*(.5-(i+.5)/n),z+.034*face,w*.89,.43*h/n,.053,-.28*face);
 }
 function stripe(g,x,y,z,count,sign){
   for(let k=0;k<count;k++)rib(g,k%2?B:warning,x+(k-(count-1)*.5)*.104,y,z,.105,.135,.032,0,0,.4*sign);
 }
 // The red sensor and broken V on the chest identify the opposing battalion,
 // even on variants that use colder paint and a different emitter wavelength.
 if(sniper){
   torso.scale.set(.82,1.026,.94);
   neck.scale.set(1.02,.902,.895);
   rib(neck,S,0,.29,.366,.67,.202,.125);
   eye(neck,.082,.31,.453,.307,red);
   rib(neck,A,-.207,.349,.468,.204,.063,.067);
   rib(neck,red,-.207,.26,.46,.167,.035,.041);
   fin(neck,S,-.238,.289,.104,-.446,1.021,-.314,.158,.128,.327);
   fin(neck,A,-.284,.362,.148,-.447,.996,-.266,.077,.09,.311);
 }else if(heavy){
   torso.scale.set(1.133,1.012,1.044);
   neck.scale.set(1.03,.88,1.03);
   shell(neck,B,[.07,.556,.436,0,.093],[.188,.88,.655,0,.05],[.494,.824,.712,0,.027]);
   shell(neck,P,[.364,.935,.751,0,.087],[.538,.893,.744,0,.046],[.624,.579,.493,0,-.079]);
   rib(neck,voidMetal,0,.291,.443,.669,.193,.123);
   rib(neck,red,0,.295,.518,.522,.068,.038);
   for(let i=-1;i<=1;i++)rib(neck,steel,i*.113,.148,.418,.067,.171,.108,.185);
   shell(torso,S,[-.431,.56,.424,0,.387],[.152,1.736,.58,0,.479],[.498,1.652,.35,0,.44]);
   shell(torso,P,[-.267,.77,.232,0,.581],[.101,1.69,.243,0,.707],[.392,1.61,.192,0,.651]);
   rib(torso,steel,0,.127,.878,.679,.328,.121);
   vents(torso,0,.132,.953,.553,.229,4,1);
   stripe(torso,0,-.086,.835,5,1);
 }else if(scout){
   torso.scale.set(.898,.965,.87);neck.scale.set(.932,.965,.922);
   shell(neck,S,[.016,.124,.283,0,.344],[.26,.71,.428,0,.281],[.487,.39,.419,0,.171]);
   shell(neck,P,[.31,.642,.511,0,.309],[.611,.312,.476,0,.021],[.887,.053,.157,0,-.423]);
   rib(neck,red,0,.256,.511,.122,.11,.067,0,0,Math.PI/4);
 }else if(ace){
   fin(neck,S,0,.245,.308,0,.956,-.475,.212,.191,.27);
   fin(neck,A,0,.347,.367,0,.92,-.403,.093,.14,.337);
   eye(torso,0,.109,.879,.196,L);
 }else{
   rib(neck,B,0,.285,.387,.594,.148,.088);
   rib(neck,red,0,.286,.439,.418,.055,.035);
   rib(neck,metal,0,.456,.312,.32,.047,.076,-.36);
   eye(part('weapon'),0,.252,.455,.197,red);
 }
 for(const s of [-1,1]){
   const wing=part('wing'+s),arm=part('arm'+s),el=part('elbow'+s),hip=part('hip'+s),knee=part('knee'+s);
   const outlet=s===1?'muzzle':'muzzleL';
   // Spine louvers and field-service latches, recessed against the armored pack.
   vents(wing,s*.067,.133,-.553,.258,.423,5);
   rib(wing,S,s*.063,-.245,-.528,.196,.217,.101,.06);
   rib(wing,red,s*.063,-.226,-.584,.097,.032,.025);
   rib(wing,M,s*.262,.371,-.429,.099,.164,.069,.17);
   bolt(wing,s*.262,.392,-.466,.032);
   for(let k=0;k<3;k++)rib(arm,k===0?A:metal,s*(.314+.097*k),.216,.426,.047,.086,.054,.14,0,s*.26);
   fin(torso,B,s*.037,.23,.787,s*.614,.543,.523,.13,.205,.38);
   fin(torso,heavy?A:steel,s*.042,.247,.818,s*.609,.572,.541,.086,.154,.396);
   rib(torso,red,s*.492,.212,.739,.206,.038,.043,0,0,s*.291);
   // Small split greaves and ankle shields remain attached when the legs separate.
   fin(knee,S,s*.198,-.742,.156,s*.389,-.148,.064,.209,.328,.641);
   fin(knee,P,s*.229,-.69,.245,s*.41,-.13,.143,.143,.259,.732);
   if(sniper){
     hip.position.x=s*.369;hip.scale.set(.824,1,.925);
     arm.scale.set(.828,.997,.83);
     fin(knee,A,s*.176,-.181,-.305,s*.407,-.906,-.529,.111,.112,.32);
     fin(arm,S,s*.362,.103,.217,s*1.011,.39,-.476,.284,.382,.426);
     fin(arm,A,s*.423,.154,.24,s*.982,.393,-.419,.13,.228,.521);
     // A long optical rail is cantilevered over the right shoulder. The opposite
     // side carries the rangefinder and a swept counterweight to clear its view.
     if(s===1){
       const x=.895,y=1.143;
       fin(wing,graphite,.038,.054,-.046,x,y,-.125,.756,.919,.738);
       fin(wing,P,.146,.049,-.199,x+.096,y+.087,-.438,.439,.548,.711);
       shell(wing,S,[y-.402,.632,1.813,x,-.122],[y-.221,.902,2.267,x,-.02],[y+.236,.913,2.31,x,-.033],[y+.375,.606,1.83,x,-.086]);
       rib(wing,P,x,y+.345,-.286,.63,.159,1.855);
       for(const d of [-1,1]){
         rib(wing,metal,x+d*.416,y,.115,.168,.425,1.876);
         rib(wing,A,x+d*.386,y+.23,.006,.095,.073,1.837);
         for(let j=0;j<6;j++)rib(wing,j?B:A,x+d*.499,y,-.614+j*.249,.092,.36,.121,-.258);
         rib(wing,S,x+d*.189,y,2.482,.211,.37,3.117);
         rib(wing,P,x+d*.197,y+.168,2.54,.242,.101,3.051);
         rib(wing,L,x+d*.298,y+.017,2.47,.036,.049,2.645);
         rib(wing,M,x+d*.153,y-.222,2.79,.086,.054,2.168);
       }
       for(const z of [1.17,2.117,3.731]){
         rib(wing,steel,x,y,z,.719,.559,.191);
         rib(wing,A,x,y+.274,z,.484,.061,.128);
       }
       tube(wing,graphite,x,y,4.087,.61,.551);
       tube(wing,nickel,x,y,4.336,.561,.132);
       tube(wing,voidMetal,x,y,4.428,.469,.117);
       tube(wing,L,x,y,4.492,.214,.046);
       joint(wing,'muzzle',x,y,4.555);
       // Artillery sight, anti-glare vanes and an illuminated elevation scale.
       const lens=y+.74;
       rib(wing,steel,x,lens-.246,.047,.411,.564,.707);
       tube(wing,S,x,lens,.211,.585,1.772);
       tube(wing,P,x,lens,.846,.816,.472);
       eye(wing,x,lens,1.151,.725,L,blueGlass);
       for(let k=0;k<4;k++){
         const a=k*Math.PI/2;
         rib(wing,A,x+.356*Math.cos(a),lens+.356*Math.sin(a),1.166,.215,.104,.276,0,0,a);
       }
       rib(wing,graphite,x,lens+.406,.977,.556,.084,.582);
       vents(wing,x,y,-1.186,.629,.425,4);
       tube(wing,steel,x,lens,-.667,.657,.211);
       tube(wing,blueGlass,x,lens,-.792,.47,.066);
       tube(wing,L,x,lens,-.835,.18,.031);
     }else{
       fin(wing,S,-.047,-.207,-.117,-1.183,1.461,-1.061,.585,.582,.491);
       fin(wing,P,-.142,-.099,-.268,-1.147,1.399,-1.117,.367,.398,.458);
       fin(wing,A,-.196,-.046,-.37,-1.017,1.172,-1.092,.091,.202,.432);
       fin(wing,S,-.279,.019,-.184,-.897,-1.402,-1.428,.402,.439,.322);
       rib(wing,S,-.489,.672,-.024,.481,.54,.794);
       eye(wing,-.489,.702,.387,.381,red);
       joint(wing,'muzzleL',-.489,.702,.573);
       rib(el,steel,-.118,-.285,.291,.178,.587,.174,.112);
       for(let j=0;j<3;j++)rib(el,j?P:A,-.114,-.158-j*.131,.396,.194,.077,.072,.051);
     }
   }else if(heavy){
     hip.position.x=s*.49;hip.scale.set(1.27,1,1.17);
     arm.position.x=s*1.123;arm.scale.set(1.07,1.03,1.105);
     // Six recessed launch tubes on each elevated shoulder magazine.
     const x=s*.906,y=1.014;
     fin(wing,graphite,s*.017,-.289,.094,x,y,.12,.914,.996,.627);
     shell(wing,B,[y-.614,1.063,1.226,x,.072],[y-.43,1.427,1.671,x,.087],[y+.405,1.427,1.671,x,.087],[y+.583,1.076,1.244,x,.012]);
     shell(wing,P,[y+.187,1.472,1.798,x,.057],[y+.456,1.475,1.722,x,.052],[y+.633,1.089,1.41,x,.036]);
     rib(wing,steel,x,y,.881,1.354,1.051,.272);
     rib(wing,voidMetal,x,y,1.037,1.24,.864,.052);
     for(let j=-1;j<=1;j++)for(const d of [-1,1]){
       const dx=x+j*.398,dy=y+d*.205;
       tube(wing,metal,dx,dy,1.071,.352,.098);
       tube(wing,B,dx,dy,1.141,.288,.061);
       tube(wing,j===0?red:warning,dx,dy,1.174,.164,.042);
       tube(wing,S,dx,dy,1.199,.086,.023);
     }
     joint(wing,outlet,x,y+.205,1.244);
     for(const d of [-1,1]){
       rib(wing,P,x+d*.677,y,.808,.104,.818,.528);
       rib(wing,A,x+d*.439,y+.494,1.052,.238,.092,.121);
       bolt(wing,x+d*.573,y-.471,1.024,.047,nickel,1);
     }
     stripe(wing,x,y-.484,1.064,7,s);
     vents(wing,x,y,-.781,1.088,.742,7);
     for(let j=0;j<4;j++)rib(wing,j%2?D:metal,x+s*.713,y+.264-j*.178,-.076,.099,.096,.967);
     shell(arm,P,[-.322,.29,.674,s*.664,.031],[.176,.819,.996,s*.696,.021],[.37,.572,.87,s*.433,-.072]);
     vents(arm,s*.714,.062,.539,.467,.276,3,1);
     shell(knee,steel,[-.918,.351,.349,s*.122,.224],[-.401,.527,.47,s*.139,.305],[.064,.407,.394,s*.124,.236]);
     shell(knee,P,[-.692,.378,.21,s*.114,.397],[-.129,.477,.256,s*.161,.457],[.169,.423,.173,s*.125,.312]);
     stripe(knee,s*.129,-.192,.598,3,s);
     if(s===-1){
       // A segmented slab shield with a replaceable impact face and inset viewport.
       shell(el,graphite,[-1.526,.527,.463,-.206,.291],[-1.153,1.196,.596,-.206,.298],[.384,1.264,.636,-.206,.315],[.667,.821,.474,-.181,.282]);
       shell(el,P,[-1.447,.52,.231,-.201,.467],[-1.087,1.075,.32,-.199,.561],[.376,1.117,.314,-.206,.572],[.596,.764,.252,-.206,.446]);
       for(const d of [-1,1]){
         rib(el,steel,-.206+d*.504,-.344,.689,.118,1.367,.15);
         for(let j=0;j<3;j++)bolt(el,-.204+d*.5,.187-.512*j,.765,.044,M,1);
       }
       vents(el,-.201,.121,.756,.766,.263,3,1);
       stripe(el,-.209,-.89,.735,7,1);
       rib(el,B,-.208,-.351,.731,.446,.436,.109,0,0,Math.PI/4);
       rib(el,A,-.208,-.351,.798,.315,.315,.061,0,0,Math.PI/4);
       rib(el,S,-.208,-.351,.845,.198,.193,.052,0,0,Math.PI/4);
     }else{
       tube(el,graphite,.207,-.459,.337,.642,1.022);
       tube(el,P,.207,-.459,.738,.717,.37);
       tube(el,B,.207,-.459,.948,.515,.138);
       tube(el,steel,.207,-.459,1.04,.313,.079);
       tube(el,L,.207,-.459,1.077,.174,.038);
     }
   }else if(scout){
     arm.scale.set(.834,.972,.837);hip.scale.set(.83,1,.831);
     hip.position.x=s*.363;
     fin(neck,A,s*.033,.27,.478,s*.512,.534,-.144,.093,.158,.388);
     fin(neck,P,s*.213,.237,.154,s*.727,.737,-.589,.164,.223,.472);
     fin(arm,S,s*.021,.295,-.118,s*1.073,.47,-.635,.358,.416,.312);
     fin(arm,A,s*.133,.364,-.122,s*.978,.476,-.648,.16,.181,.394);
     fin(el,S,s*.146,.125,-.11,s*.664,-.67,.947,.321,.368,.422);
     fin(el,A,s*.203,.052,.047,s*.538,-.465,.784,.154,.217,.375);
     fin(knee,P,s*.259,-.04,-.106,s*.483,-.297,-.891,.163,.277,.393);
     // Three swept, double-skinned wing spars with a gap under the top foil.
     for(const [x,y,z,w] of [[2.847,1.325,-1.197,.623],[2.915,.377,-1.689,.398],[2.279,-1.152,-1.318,.421]]){
       fin(wing,graphite,s*.138,.017,-.119,s*x,y,z,w*1.14,.345,.378);
       fin(wing,P,s*.147,.081,-.067,s*x*.998,y+.037,z+.014,w,.381,.411);
       fin(wing,A,s*.284,.061,.031,s*x*.968,y+.044,z+.114,w*.384,.261,.47);
       fin(wing,S,s*.238,.199,-.343,s*x*.983,y+.063,z-.153,w*.66,.281,.472);
       fin(wing,A,s*.388,.159,-.409,s*x*.899,y*.913,z-.224,w*.202,.209,.421);
     }
     const x=s*1.516,y=.008;
     fin(wing,steel,s*.123,.243,.04,x,y,-.165,.452,.562,.671);
     rib(wing,S,x,y+.327,-.052,.381,.583,.508,0,0,.23*s);
     tube(wing,S,x,y,-.054,.821,1.279);
     tube(wing,P,x,y,.286,.878,.382);
     tube(wing,A,x,y,.484,.781,.116);
     eye(wing,x,y,.581,.659,L);
     joint(wing,outlet,x,y,.79);
     tube(wing,metal,x,y,-.586,.876,.299);
     tube(wing,B,x,y,-.761,.694,.081);
     tube(wing,L,x,y,-.82,.49,.044);
     tube(wing,graphite,x,y,-.848,.308,.028);
     for(let j=0;j<8;j++){
       const a=j*Math.PI/4;
       rib(wing,j%2?steel:S,x+.412*Math.cos(a),y+.412*Math.sin(a),-.053,.079,.117,.819,.017,0,a);
     }
     fin(wing,A,x+s*.127,y-.199,-.372,x+s*.564,y-.918,-1.031,.124,.259,.467);
     fin(wing,P,x-s*.104,y-.177,-.181,x+s*.029,y-.974,-.892,.252,.29,.543);
   }else if(ace){
     fin(el,S,s*.162,.057,-.155,s*.536,-.896,.341,.438,.353,.537);
     fin(el,P,s*.175,.027,-.081,s*.562,-.91,.389,.253,.278,.551);
     for(let j=0;j<3;j++)rib(el,j===0?red:A,s*.318,-.285-j*.128,.302,.171,.043,.068,.181,0,-s*.331);
     fin(wing,steel,s*.143,.284,-.326,s*1.102,1.719,-.972,.293,.341,.498);
     fin(wing,A,s*.229,.359,-.471,s*1.063,1.674,-1.127,.094,.21,.473);
     fin(wing,A,s*.068,-.154,-.349,s*.613,-1.33,-1.077,.116,.172,.311);
   }else{
     vents(arm,s*.456,.114,.49,.358,.181,3,1);
     fin(el,S,s*.12,-.432,.119,s*.33,.037,.054,.273,.294,.567);
     rib(el,steel,s*.048,-.174,.283,.217,.087,.106,-.123);
     rib(el,P,s*.048,-.354,.26,.242,.227,.101,-.106);
     fin(wing,S,s*.113,.066,-.249,s*.877,.934,-.732,.297,.164,.436);
     fin(wing,P,s*.213,.199,-.348,s*.93,.986,-.769,.194,.15,.429);
   }
 }
}
