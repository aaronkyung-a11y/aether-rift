// A sallet in three zones, the bevor below the optic, the
// oversailing brow, and a tail of overlapping lames on the nape. Coordinates
// are in the neck socket's own space. Every piece belongs to the same draw.
export function salet10({type,neck,bake,mat,glow,colors}){
 const seraph=type===0,bastion=type===1,vesper=type===4,atlas=type===5;
 const pick=(a,b,c,d)=>seraph?a:bastion?b:vesper?c:d;
 const {enamel,shade,gold,rim,ink,jewel}=colors;
 const {sin,cos,hypot,abs,pow,PI}=Math;
 const steel=mat(0x64768b,.62,.29),smoke=mat(0x243048,.57,.32),
  white=mat(0xf8f2dc,.35,.258),brass=mat(0x855322,.69,.34),
  silver=mat(0xc1ccdc,.62,.25),ebony=mat(0x080810,.48,.287),
  masker=pick(enamel,mat(0x4f627a,.48,.28),mat(0x37142a,.54,.28),white),
  hem=pick(gold,silver,mat(0xed8456,.47,.29),gold),
  glowEdge=glow(pick(0xf55e15,0x0684fe,0xf50828,0x0bb681),1.59),
  glint=glow(pick(0xffcd5f,0x60eaff,0xff5f2a,0x6df1a0),1.64),
  star=glow(pick(0xfff4cc,0xc0fdff,0xffed8f,0xe7ffdb),1.34);
 const step=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/n,i));
 const times=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i));
 const scale=(p,t)=>p.map(v=>v*t);
 const add=(a,b)=>a.map((v,i)=>v+b[i]);
 const sub=(a,b)=>a.map((v,i)=>v-b[i]);
 const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 const normalize=a=>scale(a,1/(hypot(...a)||1));
 const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
 const signs=[-1,1],tau=PI*2;
 function draw(s,m,pts,ix){
   bake(neck,m,s===1?pts:pts.map(([x,y,z])=>[-x,y,z]),s===1?ix:ix.slice().reverse())
 }
 function patch(s,m,rows,closed=false){
   const width=rows[0].length,ix=[];
   for(let j=0;j<rows.length-1;j++)for(let i=0;i<width-(closed?0:1);i++){
     const a=j*width+i,b=a-i+(i+1)%width;
     ix.push(a,b,b+width,a,b+width,a+width)
   }
   draw(s,m,rows.flat(),ix)
 }
 function cap(s,m,pts,reverse=false){
   const ix=[];
   for(let i=1;i<pts.length-1;i++)ix.push(0,i,i+1);
   draw(s,m,pts,reverse?ix.reverse():ix)
 }
 // The ridges follow the curve's tangent rather than a single fixed axis.
 // An oval flute, sharpened by exponent, produces a lancet cross-section.
 function sweep(s,palette,path,n=10,axis=[0,0,1],sharp=1,twist=0){
   const rings=path.map((p,i)=>{
     const forward=normalize(sub(path[Math.min(i+1,path.length-1)].slice(0,3),path[Math.max(0,i-1)]));
     const lateral=normalize(cross(forward,axis)),outer=cross(lateral,forward);
     return step(n,t=>{
       const a=t*tau+twist*i/(path.length-1),x=sin(a),z=cos(a);
       return add(add(p.slice(0,3),scale(lateral,x*p[3])),scale(outer,Math.sign(z)*pow(abs(z),sharp)*(p[4]??p[3])))
     })
   });
   if(Array.isArray(palette)){
     for(let j=0;j<n;j++){
       const k=(j+1)%n;
       patch(s,palette[j%palette.length],rings.map(r=>[r[j],r[k]]))
     }
     cap(s,palette[0],rings[0],true);cap(s,palette[0],rings.at(-1))
   }else{
     patch(s,palette,rings,true);
     cap(s,palette,rings[0],true);cap(s,palette,rings.at(-1))
   }
 }
 function curve(n,p,q,r,u){
   return times(n,t=>{
     const a=1-t;
     return p.map((v,j)=>a*a*a*v+3*a*a*t*q[j]+3*a*t*t*r[j]+t*t*t*u[j])
   })
 }
 function ring(m,rows,count=24){
   patch(1,m,rows.map(([y,x,z=x,off=0])=>step(count,t=>[x*sin(t*tau),y,off+z*cos(t*tau)])),true)
 }
 // The neck bearing and shaded inner helm are visible through the slits.
 ring(ink,[[-.17,.19],[-.11,.24],[.083,.237],[.175,.193]]);
 for(const [m,y,w] of [[steel,-.116,.237],[brass,-.067,.229],[smoke,-.018,.243]]){
   ring(m,[[y-.022,w-.027],[y-.014,w],[y+.011,w],[y+.019,w-.033]],16)
 }
 const fw=pick(.364,.393,.353,.371);
 ring(ink,[[-.012,.185,.208],[.073,.252,.263],[.21,fw*.92,.368],[.335,fw,.427],[.459,fw*.997,.398],
   [.591,fw*.862,.306],[.736,.146,.199],[.768,.003,.005]],28);
 // Rounded crown and the sweeping rear point are formed over a common profile.
 // The peak is pitched down in front and drops low behind the ears.
 for(const s of signs){
   const columns=times(15,t=>{
     const u=t*PI,ct=cos(u),st=sin(u),aft=Math.max(0,-ct),fore=Math.max(0,ct);
     const x=st*fw,z=fore*.561-aft*.51,foot=.32+.152*st-.147*aft*(.46+.54*aft);
     const ridge=pow(abs(ct),13);
     return [[x*.936,foot+.066,z*.842],[x*1.052,foot+.018,z*.948],
       [x*1.065,foot+.047,z*1.005],[x*1.063,foot+.064,z*.998],[x*1.025,.58+.016*fore-.179*aft,z*.918],
       [x*.94,.672+.015*fore-.107*aft+.015*ridge,z*.781-.021],
       [x*.767,.744-.061*aft+.017*ridge,z*.625-.048],
       [x*.528,.792-.037*aft+.017*ridge,z*.421-.068],
       [x*.26,.822-.016*aft+.009*ridge,z*.207-.077],
       [x*.002,.835,z*.002-.08]]
   });
   patch(s,shade,columns[0].slice(0,2).map((_,j)=>columns.map(c=>c[j])));
   patch(s,hem,[columns.map(c=>c[1]),columns.map(c=>c[2])]);
   patch(s,rim,[columns.map(c=>c[2]),columns.map(c=>c[3])]);
   patch(s,enamel,columns[0].slice(3).map((_,j)=>columns.map(c=>c[j+3])));
   for(const i of [4,9,12]){
      const a=columns[i],b=columns[i+1];
      patch(s,shade,times(6,(_,j)=>{
         const p=a[j+3],r=lerp(p,b[j+3],.054);
         return [p,r].map(([x,y,z])=>[x*1.004,y+.001,z*1.004])
      }))
   }
   // Thin gilded edging of the rear lobes. The lames are separate from
   // the crown so that the profile steps under the edge at the temples.
   for(let j=0;j<3;j++){
     const arc=times(10,t=>{
       const a=(.462+.538*t)*PI,x=sin(a),z=cos(a),q=pow(t,1.27);
       const low=.262-.095*j+.03*t-.121*q,off=.429+.028*j;
       const v=(scale,h,d)=>[x*fw*scale,low+h,z*(off*scale+d)-.056*q];
       return [v(.902,.032,0),v(1.102,0,.028),v(1.115,.013,.039),v(1.104,.028,.033),
          v(1.008,.118,.009),v(.902,.18,0)]
     });
     for(const [j,m] of [ink,hem,shade,enamel,enamel].entries())
       patch(s,m,[arc.map(c=>c[j]),arc.map(c=>c[j+1])])
   }
   // Wrapped optic with a tapered cornea floating in a dark cavity.
   const section=t=>{
     const a=t*1.424;
     const y=.321+pick(.131,.076,.165,.128)*pow(t,1.43)-.007*sin(t*PI);
     const h=.002+pick(.031,.024,.032,.026)*pow(Math.max(0,sin(PI*t)),.921)*(1.13-.36*t);
     const z=.519*cos(a)+.024,x=fw*1.017*sin(a);
     const v=(dy,dz)=>[x+sin(a)*dz,y+dy,z+cos(a)*dz];
     return [v(-h-.083,-.024),v(-h-.052,.008),v(-h-.009,.011),v(-h,.012),v(-.32*h,.016),
       v(.22*h,.017),v(.75*h,.016),v(h,.014),v(h+.045,.009),v(h+.104,-.027)]
   };
   const eye=times(16,section);
   for(const [i,m] of [ink,ebony,ink,glowEdge,bastion?star:glint,glint,glowEdge,ebony,ink].entries())
     patch(s,m,[eye.map(e=>e[i]),eye.map(e=>e[i+1])]);
   if(!bastion){
     // The lens is tangent to the optic. Draw successively smaller
     // ellipses against its local normal, keeping the glint inside the slit.
     const q=seraph?.339:.373;
     const iris=(material,r,dy,dz)=>{
       const ring=step(14,t=>{
         const u=q+r*.057*cos(t*tau),slice=section(u);
         const [x,y,z]=lerp(slice[3],slice[7],.5+dy+r*.481*sin(t*tau));
         return [x+dz*.39,y,z+dz]
       });
       cap(s,material,ring)
     };
     iris(ink,1,0,.011);
     iris(glint,.837,0,.014);
     iris(star,.55,.068,.016)
   }
   // Folded nasal, flared cheek and slender ventilation slots.
   const lanes=bastion?[0,.044,.086,.142,.192,.242,.295,.353,.411,.492,.71,1]:
     atlas?[0,.089,.11,.155,.188,.263,.285,.386,.446,.598,.831,1]:
     [0,.044,.138,.277,.313,.4,.448,.535,.58,.764,.893,1];
   const jaw=lanes.map((u,j)=>{
     const theta=u*1.526,ct=cos(theta),st=sin(theta);
     const cut=pow(1-u,bastion?1.7:3.45);
     const y=.254+pick(.13,.081,.168,.129)*u*u+.039*cut;
     const x=fw*1.07*pow(st,pick(1,.861,.983,1)),z=.516*ct+.051;
     const chin=pick(.034,.11,.016,.009),push=pick(.084,.031,.104,.078);
     const flute=j===4||j===6||j===8?-.012:0;
     const p=(tx,ty,tz,d=0)=>[x*tx+d*st,ty,z*tz+d*ct];
     return [p(.42,-.029+.122*u,.641,-.041),
       p(.332+chin,-.057+.143*u+chin*.15,.854,.007+cut*push*.64),
       p(.396+chin,-.039+.143*u+chin*.15,.873,.014+cut*push*.72),
       p(.578+chin,.029+.107*u,.912,.009+push*.86*cut+flute),
       p(.795+chin,.109+.106*u,.971,.014+push*cut+flute),
       p(.956+chin*.32,y-.062,.996,.016+push*cut+flute),
       p(1,y-.026,1,.022+.068*cut),p(1,y-.014,1,.022+.062*cut),
       p(.973,y,1,.014+.055*cut),p(.884,y+.018,.854)]
   });
   for(let i=0;i<lanes.length-1;i++){
     const segment=(a,b,m)=>patch(s,m,jaw[i].slice(a,b+1).map((p,k)=>[p,jaw[i+1][k+a]]));
     segment(0,1,ink);
     segment(1,2,hem);
     const air=i===3||i===5||i===7;
     segment(2,3,i===0?hem:masker);
     segment(3,5,air?ebony:i===0?hem:i>8?shade:masker);
     segment(5,6,i===0?rim:masker);segment(6,7,hem);
     segment(7,8,shade);segment(8,9,ink)
   }
   // Front ridges are mounted directly to the rolled lower lip, keeping
   // the glints aligned as the width of each bevor changes.
   const crease=(a,b,m)=>{
     const rows=jaw[a].slice(1,7).map((p,k)=>{
       const r=jaw[b][k+1];
       const v=lerp(p,r,.5),rise=.022*sin((k+.13)*PI/5.3);
       return [[p[0],p[1],p[2]+.002],[v[0],v[1],v[2]+rise],[r[0],r[1],r[2]+.002]]
     });
     patch(s,m,rows.map(row=>row.slice(0,2)));
     patch(s,hem,rows.map(row=>row.slice(1)))
   };
   if(!bastion)crease(0,1,atlas?enamel:rim);
   if(atlas)crease(1,2,shade);
   if(vesper){
     crease(2,3,enamel);
     sweep(s,[rim,hem,ink,shade,enamel,enamel,gold,rim],
       curve(9,[.048,.004,.542,.003,.003],[.372,.084,.391,.041,.019],
          [.364,.25,.234,.062,.038],[.493,.476,.171,.003,.004]),8);
   }
   if(bastion){
     // Two cheek bolsters and a triple grille make the heavy frame
     // identifiable even when its horns are foreshortened.
     sweep(s,[steel,silver,enamel,shade,ink,shade,brass,gold],
       [[.257,.031,.323,.016,.01],[.29,.117,.357,.091,.052],[.34,.242,.307,.123,.073],
         [.381,.318,.255,.078,.037],[.41,.414,.18,.01,.009]],8);
     sweep(s,[steel,enamel,shade,ink,ink,smoke,shade,hem],curve(8,[.003,.01,.546,.012,.021],
       [.149,-.004,.499,.057,.052],[.217,.056,.458,.042,.032],[.286,.214,.341,.019,.018]),8);
   }
   // Winged eyebrow. At the temple it sweeps up into the dial.
   const brow=times(12,t=>{
     const a=t*1.547,x=fw*1.158*sin(a),z=.561*cos(a)+.052;
     const y=.354+pick(.163,.127,.195,.167)*t-.006*sin(PI*t);
     const amp=.052+.041*sin(t*PI);
     const v=(dx,dy,dz)=>[x*dx,y+dy,z*dz];
     return [v(.846,-.009,.826),v(1,0,1),v(1.008,.016,1.004),
      v(.989,amp*.707,.984),v(.963,amp*.809,.974),v(.903,amp*1.117,.919),v(.84,amp*1.193,.79)]
   });
   for(const [j,m] of [ink,hem,enamel,rim,gold,shade].entries())
     patch(s,m,[brow.map(c=>c[j]),brow.map(c=>c[j+1])]);
   // A fine rolled cord covers the join at the inboard brow.
   sweep(s,[rim,gold,brass,rim,gold,hem],curve(7,[.034,.417,.595,.006,.008],
      [.153,.512,.536,.018,.01],[.267,.486,.475,.014,.008],[.384,.556,.236,.003,.004]),6);
   // The hinges have an outer enamel rim, gold boss, faceted pivot and
   // flaring lower flange that clears the turning gorget.
   const axis=[0,0,1];
   const dial=(m,x,r,dx,dr)=>sweep(s,m,[[x,.337,.003,r],[x+dx,.337,.003,r+dr]],14,axis);
   dial(ink,fw*.87,.181,.066,.019);
   dial(shade,fw*.99,.197,.027,-.009);
   dial(hem,fw+.017,.183,.018,-.017);
   dial(enamel,fw+.03,.163,.021,-.026);
   dial(ink,fw+.048,.098,.017,-.001);
   dial(gold,fw+.062,.086,.021,-.018);
   dial(jewel,fw+.073,.059,.038,-.047);
   const fang=curve(8,[fw*.766,.438,.18,.04,.028],[fw*1.32,.297,.14,.142,.104],
     [.319,.023,.269,.094,.071],[.202,-.047,.417,.003,.003]);
   sweep(s,[hem,enamel,enamel,shade,ink,shade,shade,shade,enamel,rim],fang,10,[1,0,0],1.6);
 }
 const crest=[rim,enamel,enamel,shade,gold,brass,ink,smoke,hem,hem];
 const aurum=[rim,gold,gold,brass,gold,rim,brass,brass,gold,rim];
 const edge=[gold,rim,hem,ink,shade,enamel,enamel,hem];
 const center=[rim,gold,hem,brass,brass,brass,hem,gold];
 const glaze=[colors.glint,jewel,jewel,brass,brass,jewel,jewel,jewel];
 // The central comb continues into the extended tail of the sallet.
 const comb=[[0,.429,.49,.02,.033],[0,.571,.48,.058,.061],[0,.695,.375,.081,.064],
   [0,.796,.216,.074,.073],[0,.842,.026,.068,.071],[0,.85,-.137,.071,.077],
   [0,.817,-.293,.074,.083],[0,.72,-.428,.07,.078],[0,.593,-.513,.063,.072],
   [0,.406,-.558,.037,.066],[0,.276,-.596,.009,.017]];
 sweep(1,[hem,enamel,shade,ink,ink,shade,enamel,hem],comb,8,[0,1,1],1.84);
 // At the nape, a pair of folded blades form a golden bracket around an
 // inlaid stone. The same small light is visible from the player's camera.
 for(const s of signs){
   sweep(s,[brass,hem,gold,hem,rim,gold],curve(8,
      [.319,.54,-.298,.011,.012],[.239,.497,-.496,.049,.021],
      [.066,.326,-.543,.041,.026],[.002,.157,-.604,.003,.003]),6,[0,0,-1]);
   const scroll=curve(7,[.37,.479,.096,.018,.026],[.324,.669,.094,.046,.011],
      [.097,.826,-.008,.015,.033],[.013,.774,-.436,.001,.002]);
   sweep(s,center,scroll,8,[1,0,.22]);
 }
 sweep(1,center,[[0,.212,-.566,.003],[0,.46,-.549,.107,.037],[0,.673,-.46,.004]],8,[0,0,-1]);
 sweep(1,glaze,[[0,.321,-.596,.002],[0,.434,-.59,.049,.026],[0,.534,-.569,.001]],8,[0,0,-1]);
 // A gilded keystone wraps under the left and right eyebrows.
 sweep(1,center,[[0,.251,.611,.003,.004],[0,.349,.599,.028,.047],[0,.423,.58,.072,.052],
   [0,.562,.51,.103,.064],[0,.737,.319,.002,.002]],8);
 sweep(1,glaze,[[0,.41,.632,.002],[0,.562,.561,.064,.062],[0,.66,.494,.002]],8);
 const feather=(s,scheme,path)=>{
   // Twin knife edges with a contrasting shallow flute down each side.
   const rails=curve(12,...path);
   sweep(s,scheme,rails,10,[.39,0,1],1.76);
 };
 if(seraph){
   // A single flammard rises above the forehead between two folded wings.
   const pearl=[gold,white,enamel,hem,shade,shade,hem,white,white,rim];
   const blade=curve(14,[0,.469,.467,.126,.092],[0,.783,.443,.158,.123],
     [0,1.083,.488,.024,.018],[0,1.338,.717,.001,.001]);
   sweep(1,[rim,white,gold,shade,brass,enamel,enamel,brass,shade,gold,white,rim],blade,12,[0,0,1],1.75);
   for(const s of signs){
     feather(s,pearl,[[.374,.351,-.015,.041,.037],[.443,.743,-.195,.189,.09],[.674,.656,-.406,.137,.082],[.759,1.146,-.587,.001,.001]]);
     feather(s,pearl,[[.398,.343,-.081,.047,.051],[.53,.653,-.137,.147,.087],[.698,.56,-.425,.138,.066],[.868,.857,-.663,.001,.001]]);
     feather(s,pearl,[[.388,.283,-.067,.049,.041],[.533,.509,-.142,.125,.078],[.727,.386,-.416,.107,.063],[.892,.59,-.692,.001,.001]]);
     const plume=curve(12,[.404,.211,-.02,.041,.051],[.517,.349,-.269,.104,.06],
       [.701,.236,-.584,.126,.072],[.819,.354,-.813,.001,.001]);
     sweep(s,pearl,plume,10,[1,0,0],1.75);
     sweep(s,aurum,curve(11,[.159,.452,.516,.007,.009],[.287,.691,.361,.039,.034],[.421,.789,.243,.051,.028],[.54,.963,.131,.002,.001]),10);
     sweep(s,center,curve(11,[.055,.461,.55,.011,.017],[.215,.575,.469,.033,.034],[.268,.645,.38,.035,.029],[.339,.865,.348,.001,.001]),8);
   }
 }else if(bastion){
   // Castellated comb and ringed aurochs horns with gold cuffs.
   sweep(1,[hem,steel,enamel,ink,shade,ink,shade,ink,enamel,steel,hem,rim],
     [[0,.566,.463,.089,.049],[0,.79,.361,.091,.108],[0,.929,.333,.109,.163],
      [0,.975,.021,.112,.17],[0,.974,-.214,.095,.15],[0,.89,-.442,.08,.146],
      [0,.697,-.643,.057,.087],[0,.513,-.756,.005,.004]],12,[0,1,1],1.3);
   for(const s of signs){
     const path=times(26,t=>{
       const a=.063+4.83*t;
       const w=.147*(1-.5*t)*Math.min(1,3.2*(1-t))+.001;
       return [.36+.34*Math.sin(t*2.03),.531+.326*sin(a),-.029+.395*cos(a)-.02*t,w,w*.902]
     });
     sweep(s,[ink,steel,enamel,enamel,gold,enamel,shade,shade,steel,gold],path,10,[1,0,0],1.15,1.46);
     for(const k of [3,7,11,15,18,21]){
       const r=k>14?.011:.017;
       const cuff=[lerp(path[k-1],path[k],.788),path[k],lerp(path[k],path[k+1],.248)].map(([x,y,z,w,h],j)=>
           [x,y,z,w+(j===1?r:.006),h+(j===1?r:.006)]);
       sweep(s,k===3||k===15?rim:gold,cuff,10,[1,0,0]);
     }
     sweep(s,edge,curve(7,[.212,.473,.434,.011,.013],[.272,.602,.389,.077,.063],[.303,.754,.396,.059,.043],[.36,.91,.374,.003,.001]),8);
   }
 }else if(vesper){
   // Wasp-like red and black inverted antlers. The inner pair forks
   // forward, while the outer pair folds back into the silhouette.
   for(const s of signs){
     const fire=[hem,enamel,enamel,shade,ink,ink,enamel,shade,gold,enamel];
     sweep(s,fire,curve(15,[.236,.488,.216,.082,.063],[.479,.863,.258,.197,.17],
       [.628,.897,.332,.073,.066],[.501,1.303,.663,.001,.001]),10,[0,0,1],1.08,-1.57);
     sweep(s,fire,curve(12,[.341,.337,.003,.07,.059],[.586,.539,.001,.186,.137],
       [.679,.634,-.239,.096,.052],[.883,1.011,-.531,.001,.001]),10,[.25,0,1],1.5);
     sweep(s,crest,curve(11,[.344,.341,-.027,.041,.036],[.51,.37,-.281,.131,.083],
       [.731,.395,-.404,.128,.052],[.929,.642,-.769,.001,.001]),10,[1,0,0]);
     sweep(s,edge,curve(9,[.399,.304,.089,.048,.039],[.452,.221,-.082,.128,.075],
       [.553,.156,-.296,.059,.042],[.704,.146,-.449,.001,.001]),8,[1,0,0]);
     sweep(s,aurum,curve(8,[.053,.36,.59,.008],[.118,.574,.533,.043],
       [.262,.586,.427,.043],[.312,.747,.41,.002]),10);
   }
   sweep(1,[gold,enamel,shade,ink,shade,enamel,hem,rim],curve(11,[0,.471,.493,.093,.037],
      [0,.846,.322,.133,.131],[0,.91,.161,.076,.116],[0,1.173,-.348,.002,.002]),8);
 }else if(atlas){
   // An enamel mitre seated between two openwork crescents. Its tall
   // quillons and inset pearls echo the navigation instrument on the back.
   const regalia=[rim,gold,enamel,white,gold,rim,shade,enamel,gold,rim];
   sweep(1,regalia,curve(14,[0,.486,.446,.135,.114],
      [0,.72,.423,.258,.141],[0,1.025,.228,.112,.062],[0,1.351,.057,.001,.001]),10,[0,0,1],1.487);
   for(const s of signs){
     sweep(s,regalia,curve(14,[.365,.289,-.033,.042,.036],[.831,.663,-.142,.168,.116],
       [.639,.958,-.238,.089,.057],[.5,1.2,-.238,.001,.001]),10);
     sweep(s,aurum,curve(12,[.356,.35,.053,.023,.024],[.501,.613,.062,.047,.052],
       [.361,.905,.101,.053,.047],[.489,1.19,-.196,.001,.001]),10);
     sweep(s,regalia,curve(11,[.354,.307,-.013,.014,.039],[.627,.333,-.258,.149,.077],
       [.811,.627,-.516,.066,.079],[.764,.832,-.779,.001,.001]),10,[1,0,.432],1.28);
     sweep(s,aurum,curve(12,[.058,.503,.551,.014],[.26,.588,.421,.046],
       [.317,.738,.407,.039],[.337,1.02,.368,.002]),10);
     sweep(s,center,curve(12,[.051,.486,.555,.009],[.229,.725,.437,.021],
       [.157,.912,.317,.045],[.061,1.155,.251,.001]),8);
   }
 }
}
