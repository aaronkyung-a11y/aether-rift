import {gauntlet} from './gauntlet.js';
// The suit is hung from a single dark yoke. The gorget, breast, cincture,
// lance pauldrons, vambraces and cuirass tails each stay on their own pivot.
export function cuirass10(f){
  const {type,root,bake,joint,movingParts,mat,glow,metal,nickel,graphite}=f;
  const {enamel,shade,gold,rim,ink,jewel,glint,cloth}=f.colors;
  const swan=type===0,ox=type===1,wyvern=type===4,sun=type===5;
  const get=n=>root.getObjectByName(n);
  const chest=get('torso'),base=get('body');
  const {PI,sin,cos,pow,abs,sign,max,min}=Math;
  const curve=(x,k)=>sign(x)*pow(abs(x),k),both=[-1,1];
  const darkGold=mat(ox?0x8c7251:0x78432a,.6,.32);
  const glass=mat([0x67041e,0x032658,0,0,0x410823,0x032829][type],.53,.18);
  const light=glow([0xff6b55,0x57faff,0,0,0xff4389,0x66ffb1][type],.51);
  const blood=mat([0x9e0219,0x055891,0,0,0x98104f,0x028e64][type],.31,.219);
  const bright=glow([0xd50c33,0x048dd4,0,0,0xd61854,0x06bb70][type],.22);
  const glimmer=glow(0xfff5dd,1.14);
  const bone=mat([0xeee4cf,0x99acc4,0,0,0xf2b38a,0xe9e5cf][type],.27,.31);
  // Use one index for adjacent stations of the same finish. The angle
  // weighted normal pass preserves both the turned fillets and the creases.
  function surface(node,s,rows,n,point,finish,loop=true){
    const groups=new Map(),stride=loop?n:n+1;
    const pts=rows.flatMap((r,i)=>Array.from({length:stride},(_,j)=>{
      const a=point(r,j/n,i,j);a[0]*=s;return a
    }));
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){
      const m=finish(i,j,rows[i],rows[i+1]);
      if(!m)continue;
      if(!groups.has(m))groups.set(m,{v:[],ix:[],keys:[]});
      const {v,ix,keys}=groups.get(m);
      const a=i*stride+j,b=i*stride+(j+1)%stride;
      for(const k of [a,b,b+stride,a,b+stride,a+stride]){
        if(keys[k]===undefined)keys[k]=v.push(pts[k])-1;
        ix.push(keys[k])
      }
    }
    for(const [m,{v,ix}] of groups)bake(node,m,v,s<0?ix.reverse():ix)
  }
  // Row convention: finish leading out, height, half widths, centre offsets.
  function turn(node,s,n,rows,h=.9){
    surface(node,s,rows,n,([,y,w,d=w,x=0,z=0,tilt=0],u)=>{
      const c=cos(2*PI*u),a=sin(2*PI*u);
      return [x+w*curve(a,h),y+tilt*c,z+d*curve(c,h)]
    },i=>rows[i][0])
  }
  function mount(node,s,x,y,z,n,rows,k=1){
    surface(node,s,rows,n,([,d,r,h=r],u)=>[x+k*r*sin(2*PI*u),y-h*cos(2*PI*u),z+d],
      i=>rows[i][0]);
  }
  // Raised fluted leaf, with a rolled edge that returns under the surface.
  // The cross-section is taken perpendicular to the local climb of the spine.
  function leaf(node,s,rows,palette){
    const profile=[[-1,0],[-.888,.353],[-.65,.537],[0,1],[.65,.537],[.888,.353],[1,0],[0,-.57]];
    surface(node,s,rows,profile.length,([x,y,z,w,d],u,i,j)=>{
      const a=rows[max(0,i-1)],b=rows[min(rows.length-1,i+1)];
      const dx=b[0]-a[0],dy=b[1]-a[1],inv=1/(Math.hypot(dx,dy)||1);
      const [r,h]=profile[j];
      return [x+r*w*dy*inv,y-r*w*dx*inv,z+h*d]
    },(_,j)=>palette[[0,1,2,2,1,0,3,3][j]]||palette[0])
  }
  function cameo(node,s,x,y,z,r){
    const n=r>.24?24:12;
    const stone=ox&&r<.22?metal:bright;
    mount(node,s,x,y,z,n,[
      [ink,-r*.44,r*.91],[darkGold,0,r*1.1],[gold,r*.088,r*1.1],
      [rim,r*.132,r*1.02],[gold,r*.128,r*.96],[ink,r*.091,r*.908],
      [glass,r*.118,r*.83],[null,r*.19,r*.793]
    ]);
    // Cut pavilion facets and a coloured table. Alternating sectors of the
    // lower hemisphere pick up caustics, leaving the top arc much darker.
    const cuts=[[.19,.793],[.328,.739],[.48,.586],[.564,.362],[.582,.003]];
    surface(node,s,cuts,n,([h,w],u,i)=>{
      const a=2*PI*(u+(i%2?.48:0)/n);
      return [x+r*w*sin(a),y-r*w*cos(a),z+h*r]
    },(i,j)=>{
      const k=min(j,n-1-j),l=k/n,q=(i*5+j*3)%7;
      if(i===0)return l>.31?ink:k%2?blood:bright;
      if(i===1)return l>.326?q<3?blood:glass:l<.161?(q<4?light:jewel):q<4?blood:bright;
      if(i===2)return l>.29?q<4?blood:glass:l<.072?light:q<3?bright:blood;
      return l>.39?blood:stone;
    });
    // The small bright facet travels with the jewel like a cut in the crystal.
    mount(node,s,x-r*.324,y+r*.366,z+r*.532,8,[[glimmer,0,r*.106,r*.076],[null,r*.03,.001]]);
    if(r>.227){
      mount(node,s,x-r*.185,y+r*.472,z+r*.532,7,[[glint,0,r*.043],[null,r*.014,.001]]);
      const cut=ox?.162:wyvern?.047:sun?.111:.067;
      leaf(node,s,[[x,y-.417*r,z+.559*r,.002,.002],
        [x,y-.062*r,z+.586*r,cut*r,.012],
        [x,y+.317*r,z+.57*r,.002,.002]],[bright,light,glint,glass]);
    }
  }
  const size=ox?1.09:wyvern?.933:sun?1.025:1;
  // The yoke tapers down to the exposed swivel between the two main shells.
  turn(chest,1,18,[
    [ink,-.546,.025,.025],[graphite,-.522,.343,.315],[metal,-.438,.456,.387],
    [ink,-.404,.468,.385],[shade,-.336,.543,.495],[shade,-.063,.704,.566],
    [shade,.181,.882,.591],[ink,.368,.872,.58],[metal,.519,.686,.503],
    [ink,.592,.466,.406],[ink,.694,.329,.313],[null,.722,.008,.008]
  ]);
  // The upper roll rises behind the nape, leaving the lower mandible clear.
  turn(chest,1,22,[
    [shade,.373,.548,.483,0,-.061,-.113],[enamel,.5,.61,.552,0,-.067,-.127],
    [enamel,.589,.624,.568,0,-.08,-.144],[gold,.686,.668,.622,0,-.122,-.198],
    [rim,.716,.68,.633,0,-.125,-.204],[ink,.721,.586,.547,0,-.115,-.203],
    [ink,.616,.486,.46,0,-.112,-.151],[null,.443,.336,.399,0,-.075]
  ]);
  // The plastron is a single convex Gothic arch. A pointed keel projects
  // below the lowest ribs. Each of its hammered flutes follows the arch.
  const ribs=[
    [ink,-.393,.373,.381,.202],[gold,-.335,.465,.424,.235],
    [rim,-.295,.487,.451,.249],[enamel,-.271,.499,.473,.24],
    [enamel,-.146,.649,.581,.202],[enamel,.014,.788,.646,.136],
    [enamel,.216,.901,.695,.067],[enamel,.342,.896,.664,.014],
    [enamel,.445,.847,.581,-.044],[gold,.496,.809,.554,-.089],
    [shade,.527,.779,.526,-.107],[null,.496,.697,.444,-.104]
  ];
  surface(chest,1,ribs,36,([,y,w,d,rise],t)=>{
    const a=2*PI*t,c=cos(a),u=sin(a),k=max(0,c);
    const flute=1+.028*pow(abs(cos(6*a)),3)+.072*pow(k,16);
    return [size*w*u,y-rise*pow(k,4)+.043*abs(u),d*curve(c,.77)*flute-.048+.046*k]
  },(i,j)=>ribs[i][0]);
  // Faceted collar pins and the lower pendant share the metal of the claws.
  leaf(chest,1,[
    [0,-.717,.53,.008,.014],[0,-.56,.665,.113,.074],
    [0,-.318,.754,.201,.115],[0,-.157,.792,.222,.134],
    [0,.048,.792,.21,.057]
  ],[gold,darkGold,enamel,shade]);
  leaf(chest,1,[
    [0,-.696,.574,.001,.012],[0,-.54,.749,.036,.024],
    [0,-.297,.875,.081,.048],[0,-.129,.928,.01,.016]
  ],[darkGold,gold,rim,ink]);
  for(const s of both){
    const climb=ox?-.09:wyvern?.14:sun?.014:0;
    leaf(chest,s,[
      [.051,-.09,.712,.113,.045],[.284,.012,.691,.199,.107],
      [.464,.117,.612,.228,.147],[.625,.213,.516,.207,.15],
      [.759,.331,.392,.152,.141],[.846,.463,.266,.102,.114],
      [.917,.581+climb*.669,.139,.06,.071],[.971,.764+climb,-.081,.006,.009]
    ],[darkGold,gold,enamel,shade]);
    leaf(chest,s,[
      [.204,.06,.798,.022,.022],[.362,.154,.734,.041,.046],
      [.558,.233,.642,.058,.04],[.692,.314,.536,.044,.043],
      [.806,.431,.401,.031,.034],[.89,.593+climb*.63,.215,.006,.015]
    ],[gold,gold,rim,gold]);
    leaf(chest,s,[
      [.123,-.287,.675,.013,.018],[.317,-.179,.657,.087,.063],
      [.532,-.086,.531,.101,.071],[.685,.017,.419,.075,.069],
      [.795,.175,.302,.01,.018]
    ],[shade,shade,ox?metal:enamel,ink]);
    leaf(chest,s,[
      [.489,.389,.549,.007,.014],[.409,.466,.558,.052,.057],
      [.303,.484,.566,.039,.049],[.221,.443,.587,.009,.01]
    ],[gold,gold,rim,ink]);
  }
  // Heraldry on the front of each cuirass is formed on the same yoke.
  // The siege knight carries a flat quatrefoil over a split silver harness,
  // the light lancer a swept fork, and the falcon a corona of inset rays.
  if(ox){
    mount(chest,1,0,.107,.642,8,[
      [shade,-.142,.496],[gold,.064,.502],[rim,.084,.484],
      [bone,.093,.453],[shade,.125,.374],[null,.137,.244]
    ]);
    for(const s of both){
      leaf(chest,s,[[.2,.101,.81,.123,.045],[.362,.1,.785,.168,.092],
        [.539,.101,.659,.146,.106],[.728,.139,.522,.133,.121],
        [.891,.166,.319,.098,.067],[.952,.179,.223,.009,.019]],
        [gold,shade,bone,ink]);
      leaf(chest,s,[[.214,-.463,.57,.004,.014],[.273,-.219,.694,.059,.066],
        [.296,-.083,.762,.084,.068],[.277,.107,.805,.042,.083],
        [.298,.356,.691,.049,.053],[.318,.553,.52,.009,.012]],[shade,rim,bone,shade])
    }
  }else if(wyvern){
    for(const s of both){
      for(let k=0;k<2;k++){
        const v=.131*k;
        leaf(chest,s,[[.112,-.204-v,.764,.018,.036],
          [.288,-.079-v,.757,.069,.084],[.523,.101-v,.674,.116,.111],
          [.697,.33-v,.534,.094,.106],[.771+.211*k,.564-v,.449,.046,.062],
          [.82+.298*k,.882-.332*k,.381,.006,.006]],
          [darkGold,gold,k?enamel:ink,shade])
      }
      leaf(chest,s,[[.148,-.444,.653,.008,.008],[.184,-.214,.753,.056,.069],
        [.262,.072,.804,.046,.061],[.212,.316,.806,.029,.041],
        [.092,.42,.764,.011,.012]], [gold,rim,bone,ink])
    }
  }else if(sun){
    for(let j=0;j<16;j++){
      const a=PI*2*j/16,ca=cos(a),sa=sin(a);
      const d=j%2?.409:.532;
      leaf(chest,1,[
        [.271*sa,.134+.271*ca,.803,.006,.009],
        [.345*sa,.134+.326*ca,.813,.053,.068],
        [d*sa,.134+d*.844*ca,.718,.007,.011]
      ],[darkGold,gold,bone,shade])
    }
    for(const s of both)leaf(chest,s,[[.117,-.327,.709,.013,.017],
      [.414,-.138,.726,.118,.099],[.668,.131,.627,.121,.111],
      [.787,.442,.421,.098,.071],[.77,.784,.226,.009,.019]],
      [gold,enamel,bone,ink])
  }else{
    for(const s of both){
      leaf(chest,s,[[.334,.112,.757,.006,.016],[.443,.059,.741,.046,.051],
        [.589,.086,.632,.036,.037],[.671,.151,.567,.009,.02]],
        [darkGold,gold,rim,shade]);
      leaf(chest,s,[[.302,.313,.749,.006,.011],[.421,.361,.669,.039,.049],
        [.545,.381,.602,.029,.037],[.691,.437,.412,.009,.009]],
        [darkGold,gold,rim,shade])
    }
  }
  const gemY=ox?.113:.13,r=ox?.292:wyvern?.254:sun?.31:.342;
  cameo(chest,1,0,gemY,.764,r);
  for(const s of both)for(const up of both){
    const a=(up>0?.757:1)*r/.342;
    leaf(chest,s,[
      [.478*a,gemY+up*.334,.562,.005,.012],[.326*a,gemY+up*.264,.743,.047,.076],
      [.265*a,gemY+up*.227,.833,.064,.059],[.209*a,gemY+up*.189,.908,.012,.018]
    ],[darkGold,gold,rim,gold])
  }
  leaf(chest,1,[[0,.354,.934,.009,.014],[0,.463,.805,.109,.046],
     [0,.548,.682,.068,.069],[0,.586,.526,.008,.011]],[ink,gold,rim,darkGold]);
  // Recessed back medallion and a spine of interlocked plates between the spars.
  for(let j=0;j<4;j++){
    const y=-.337+j*.216,z=-.453-j*.06;
    turn(chest,1,8,[[ink,y,.134,.095,0,z],[enamel,y+.049,.214,.178,0,z,.038],
      [gold,y+.187,.265,.179,0,z,.069],[shade,y+.221,.264,.161,0,z,.061],
      [null,y+.255,.156,.116,0,z,.047]],.64);
  }
  for(const s of both){
    leaf(chest,s,[[.09,-.36,-.548,.011,.01],[.254,-.232,-.603,.103,.054],
      [.46,.013,-.55,.182,.16],[.589,.352,-.462,.216,.21],
      [.631,.601,-.458,.127,.162],[.593,.888,-.398,.015,.02]],
      [gold,shade,enamel,enamel])
  }
  // Detachable bell pauldron. Stations run outward from the socket, with
  // the upper surface vaulting independently of the petalled lower rim.
  const arch=swan?[
    [-.317,-.06,.168,.09,-.113],[-.248,.146,.197,.22,-.062],
    [-.132,.312,.299,.378,-.037],[.011,.412,.354,.502,0],
    [.198,.467,.426,.604,.014],[.348,.487,.462,.609,.006],
    [.574,.503,.512,.568,-.049],[.722,.488,.532,.501,-.129],
    [.917,.437,.545,.402,-.253],[1.109,.302,.529,.302,-.392],
    [1.258,.167,.493,.198,-.51],[1.448,.023,.472,.077,-.657],
    [1.521,-.026,.443,.013,-.722]
  ]:ox?[
    [-.326,.006,.187,.099,-.052],[-.208,.165,.241,.361,-.063],
    [-.044,.231,.319,.515,-.03],[.12,.304,.404,.602,0],
    [.211,.333,.48,.637,.006],[.364,.358,.568,.683,0],
    [.548,.35,.604,.693,-.018],[.767,.313,.637,.684,-.041],
    [.954,.241,.674,.618,-.068],[1.093,.166,.704,.504,-.1],
    [1.185,.024,.726,.369,-.142],[1.219,-.185,.722,.213,-.174],
    [1.172,-.738,.752,.021,-.22]
  ]:wyvern?[
    [-.311,.074,.158,.067,-.04],[-.206,.168,.183,.271,-.02],
    [-.109,.299,.22,.372,-.015],[.016,.364,.31,.496,-.01],
    [.192,.403,.332,.55,0],[.286,.446,.394,.584,-.038],
    [.446,.489,.412,.523,-.11],[.564,.516,.415,.44,-.174],
    [.698,.592,.379,.332,-.278],[.853,.77,.217,.22,-.415],
    [.943,.943,.014,.152,-.544],[1.006,1.151,-.778,.073,-.627],
    [1.042,1.342,-1.332,.007,-.726]
  ]:[
    [-.288,.061,.021,.111,-.012],[-.21,.269,.152,.232,-.026],
    [-.041,.397,.283,.374,-.025],[.094,.482,.386,.51,-.013],
    [.229,.541,.482,.576,0],[.36,.566,.529,.616,.009],
    [.501,.564,.547,.604,-.011],[.653,.512,.532,.548,-.041],
    [.792,.424,.481,.494,-.09],[.897,.34,.395,.415,-.153],
    [.969,.26,.319,.327,-.237],[1.017,.191,.191,.173,-.332],
    [1.038,.082,-.068,.023,-.458]
  ];
  function pauldron(arm,s){
    // Lancet, siege mantle, thorn and solar dome have different swept spines.
    const n=32;
    surface(arm,s,arch,n,([x,top,under,w,z],u,i)=>{
      const c=cos(2*PI*u),a=sin(2*PI*u);
      const lobes=ox?.028:.045;
      const swell=1+lobes*cos((sun?10:8)*PI*u);
      const y=(top-under)/2+(top+under)*.5*curve(c,ox?.71:.843)*swell;
      return [x,y,z+w*curve(a,ox?.707:.831)*swell]
    },(i,j)=>{
      const k=min(j,n-1-j);
      return i===0?ink:i===1?gold:i===2?shade:i===11?gold:
        k===0&&i>=4?gold:k===10?rim:k===11?gold:k>=12?shade:
        ox&&i===6?rim:ox&&i===7?gold:enamel
    });
    // Chased lines run parallel to the changing radius of the vault.
    function stud(t,u,d){
      const i=min(arch.length-2,t|0),w=t-i;
      const [x,top,under,r,z]=arch[i].map((x,k)=>x*(1-w)+arch[i+1][k]*w);
      const c=cos(u),a=sin(u);
      const swell=1+(ox?.028:.045)*cos((sun?5:4)*u);
      const y=(top-under)/2+((top+under)*.5+d)*curve(c,ox?.71:.843)*swell;
      return [x,y,z+(r+d)*curve(a,ox?.707:.831)*swell]
    }
    for(const face of both){
      const count=16;
      surface(arm,s,Array.from({length:count+1},(_,i)=>i/count),6,(t,u,i,j)=>{
        const mark=face===1?u:1-u;
        const pos=3.23+7*t,di=.23-.14*t;
        const center=1.059-.47*sin(PI*t)+.321*pow(t,2.3);
        const height=[.004,.026,.032,.043,.028,.023,.004][j];
        return stud(pos,face*(center+di*(mark-.5)*2),height)
      },(_,j)=>[shade,gold,rim,rim,gold,shade][j],false);
      surface(arm,s,Array.from({length:15},(_,i)=>i/14),4,(t,u,i,j)=>{
        const mark=face===1?u:1-u;
        const pos=4.167+t*6.256;
        const center=1.494-.378*sin(PI*t)-.118*t;
        const width=.007+.079*sin(PI*t);
        return stud(pos,face*(center+width*(mark-.5)*2),j===2?.031:.013)
      },(_,j)=>[darkGold,gold,gold,darkGold][j],false)
    }
    // Boss of the heavy harness. The wide end of the bell is closed by a
    // radial escutcheon, with the spike seated directly in the metal socket.
    if(ox||sun){
      const x=ox?1.194:1.006,y=ox?-.265:-.013,z=ox?-.105:-.29,r=ox?.377:.232;
      const rings=[[1.058,-.228,ink],[1.051,-.021,gold],[.946,.073,rim],
        [.862,.073,ink],[.82,.072,shade],[.775,.151,enamel],
        [.43,.287,gold],[.378,.294,rim],[.31,.279,ink],[.245,.314,bone],
        [.01,.543,null]];
      surface(arm,s,rings,28,([w,h],u,i,j)=>{
        const spline=j%2||i<4?0:.038;
        return [x+r*(h+spline),y+r*w*cos(u*2*PI),z+r*w*sin(u*2*PI)]
      },i=>rings[i][2])
    }
    // Underslung overlapping lames are allowed to clear the arm as it lifts.
    for(let k=0;k<(ox?3:2);k++){
      const y=-.285-.144*k,h=1-k*.142;
      turn(arm,s,14,[
        [ink,y-.134,.309*h,.255*h,.36,.023,-.041],
        [gold,y-.097,.601*h,.521*h,.366,0,-.02],
        [rim,y-.051,.618*h,.536*h,.373,0,-.019],
        [k?shade:enamel,y-.029,.616*h,.519*h,.351,0,-.019],
        [shade,y+.108,.549*h,.514*h,.322,0,-.022],
        [null,y+.173,.425*h,.441*h,.272,0,-.039]
      ],ox?.738:.85)
    }
    // A central heraldic boss seats in the deepest part of the arch.
    const x=ox?.513:wyvern?.286:.346,y=wyvern?.035:.036,z=ox?.723:sun?.616:.592;
    const r=ox?.19:sun?.209:wyvern?.148:.159;
    mount(arm,s,x,y,z-.071,16,[
      [ink,-.183,r*1.427],[shade,.021,r*1.329],[gold,.059,r*1.29],
      [darkGold,.063,r*1.167],[null,.077,r*.803]
    ]);
    if(!ox) cameo(arm,s,x,y,z+.048,r*.688);
    else mount(arm,s,x,y,z+.052,10,[
      [ink,-.087,r],[gold,.04,r*.832],[nickel,.062,r*.707],
      [glass,.071,r*.562],[blood,.088,r*.371],[null,.104,.001]
    ]);
    leaf(arm,s,[
      [x,y-.387,z-.027,.006,.021],[x-.002,y-.246,z+.056,.089,.047],
      [x,y-.177,z+.107,.068,.039],[x,y-.125,z+.131,.008,.011]
    ],[darkGold,gold,rim,ink]);
    const end=swan?[1.426,.006,-.518]:[.986,.117,-.149];
    if(swan||sun)leaf(arm,s,[
      [x+r*.517,y,z+.13,.006,.012],
      [x+r*.978,y+.043,z+.066,.071,.055],
      [x+r*1.621,y+.059,z-.061,.074,.058],
      [x+r*2.143,y+.084,z-.213,.06,.067],
      end.concat([.005,.006])
    ],[darkGold,gold,rim,ink]);
    // Silhouettes are defined by the outer edges rather than colour swaps.
    if(swan){
      leaf(arm,s,[[.171,.055,.111,.034,.033],[.288,.327,.056,.179,.148],
        [.451,.473,.009,.149,.127],[.608,.694,-.051,.089,.081],
        [.688,.996,-.13,.009,.01]],[gold,rim,enamel,shade]);
      leaf(arm,s,[[.237,-.176,.117,.121,.106],[.49,-.317,.019,.189,.16],
        [.79,-.48,-.074,.143,.132],[1.013,-.663,-.217,.019,.021]],
        [shade,gold,enamel,shade])
    }else if(ox){
      for(let k=0;k<3;k++){
        const d=.167*k,e=.12*k;
        leaf(arm,s,[[.707+d,-.52+e,.501-.06*k,.003,.007],
          [.754+d,-.336+e,.602-.076*k,.083,.083],
          [.809+d,-.206+e,.623-.092*k,.069,.069],
          [.812+d,-.102+e,.619-.12*k,.01,.017]],
          [gold,shade,bone,shade])
      }
      leaf(arm,s,[[.882,-.412,-.097,.012,.017],[1.199,-.268,-.105,.078,.078],
        [1.356,-.267,-.105,.101,.095],[1.609,-.19,-.142,.004,.008]],
        [darkGold,gold,shade,shade])
    }else if(wyvern){
      for(let k=0;k<2;k++){
        const y=-k*.295;
        leaf(arm,s,[[.072,y-.23,.14,.116,.134],[.563,y-.114,.054,.209,.221],
          [.893,y-.053,-.082,.162,.159],[1.176,y+.018-k*.114,-.269,.091,.126],
          [1.622-k*.09,y+.354-k*.486,-.551,.008,.014]],
          [darkGold,gold,enamel,shade])
      }
    }else{
      for(let j=-1;j<=1;j++){
        const a=j*.413;
        const x=.324+sin(a)*.466,y=.026+cos(a)*.453;
        leaf(arm,s,[[x,.117,.261,.018,.045],[x+.061,y-.042,.245,.111,.087],
          [x+.094+sin(a)*.113,y+.119,.174,.073,.061],
          [x+.107+sin(a)*.346,y+.429-.179*abs(j),.066,.006,.011]],
          [darkGold,gold,bone,shade])
      }
    }
  }
  function armature(arm,el,s){
    // An unbroken dark load path joins the chest yoke to the elbow spindle.
    // The pale sleeves stop short of the clevis, leaving room for movement.
    const w=ox?1.095:wyvern?.937:1;
    const {pin}=f;
    const bearing=(node,x,y,z,width,r,m)=>{
      pin(node,m,x*s,y,z,r*2,width,r*2,0,0,PI/2)
    };
    bearing(arm,-.118,0,0,.453,.217,ink);
    bearing(arm,-.198,0,0,.052,.232,metal);
    turn(arm,s,16,[
      [metal,-1.222,.104,.128,.177,.037],
      [ink,-1.135,.171,.165,.177,.037],
      [nickel,-.986,.197,.173,.174,.017],
      [ink,-.952,.211,.182,.171,.014],
      [metal,-.89,.206,.185,.164,.012],
      [ink,-.643,.227,.222,.128,.01],
      [shade,-.462,.248,.253,.098,.011],
      [graphite,-.292,.275,.274,.078,.007],
      [ink,-.153,.311,.309,.058,0],
      [ink,.062,.327,.275,.018,0],[null,.206,.115,.119,0,0]
    ]);
    turn(arm,s,18,[
      [ink,-.958,.192,.171,.171,.031],
      [gold,-.903,.23*w,.227,.158,.016,.017],
      [rim,-.867,.241*w,.245,.151,.016,.018],
      [enamel,-.845,.237*w,.248,.144,.013,.019],
      [enamel,-.71,.256*w,.273,.131,.009,.013],
      [shade,-.55,.289*w,.293,.108,.014,.013],
      [darkGold,-.49,.279,.282,.095,.01,.006],
      [metal,-.46,.27,.282,.083,.011],[null,-.36,.231,.241,.067,0]
    ],ox?.733:.88);
    for(const d of both){
      const z=d*.231;
      leaf(arm,s,[[.161,-.909,.205*d,.011,.012],[.149,-.817,z,.079,.031],
        [.12,-.581,.294*d,.141,.062],[.089,-.382,.257*d,.117,.055],[.08,-.267,.197*d,.017,.014]],
        d===1?[gold,shade,enamel,graphite]:[metal,gold,shade,ink]);
      pin(arm,metal,s*(.176+d*.139),-.962,-.081,.073,.378,.073,-.083,0,.021*s);
      pin(arm,rim,s*(.171+d*.139),-.885,-.086,.097,.047,.097,-.083);
    }
    // Two cheek plates on the humerus, one bearing drum on the forearm.
    // They revolve around exactly the same line through the elbow origin.
    bearing(el,0,0,0,.43,.214,ink);
    bearing(el,.147,0,0,.157,.221,metal);
    for(const d of both){
      const x=.177+d*.197;
      bearing(arm,x,-1.156,.037,.067,.209,shade);
      bearing(arm,x+d*.037,-1.156,.037,.029,.166,gold);
      bearing(arm,x+d*.054,-1.156,.037,.019,.136,ink);
      bearing(arm,x+d*.07,-1.156,.037,.025,.095,nickel);
      bearing(arm,x+d*.087,-1.156,.037,.012,.061,glass);
    }
    turn(el,s,16,[
      [ink,-.936,.104,.121,.071,.21],
      [metal,-.871,.154,.156,.074,.204],
      [ink,-.819,.162,.155,.077,.198],
      [gold,-.772,.171,.154,.078,.196],
      [ink,-.739,.176,.16,.082,.184],
      [metal,-.633,.199,.201,.084,.169],
      [ink,-.353,.204,.222,.083,.108],
      [metal,-.155,.173,.178,.04,.046],
      [null,.049,.147,.157,0,0]
    ]);
    // Deep, tapering vambraces with a detached centre ridge and a return
    // lip. The roll never slides over the wrist, even under full flexion.
    turn(el,s,18,[
      [darkGold,-.76,.167,.164,.08,.191,.016],
      [rim,-.721,.212*w,.206,.084,.19,.021],
      [enamel,-.678,.218*w,.215,.089,.176,.03],
      [enamel,-.533,.258*w,.226,.093,.153,.048],
      [enamel,-.352,.295*w,.256,.099,.118,.058],
      [gold,-.272,.299*w,.261,.097,.105,.063],
      [rim,-.242,.308*w,.269,.089,.088,.071],
      [shade,-.218,.311*w,.275,.079,.08,.074],
      [metal,-.187,.275,.239,.068,.069,.071],
      [null,-.197,.177,.172,.058,.051,.064]
    ],ox?.709:.929);
    leaf(el,s,[[.084,-.709,.397,.009,.008],[.084,-.598,.391,.076,.057],
      [.105,-.312,.363,.105,.079],[.083,-.204,.337,.077,.049],
      [.041,-.126,.248,.01,.033]],[gold,shade,enamel,ink]);
    leaf(el,s,[[.183,-.677,.176,.035,.035],[.325,-.469,.099,.082,.139],
      [.377,-.302,-.017,.129,.178],[.385,-.211,-.164,.121,.11],
      [ox?.582:.468,wyvern?.157:.093,-.427,.009,.019]],
      [darkGold,gold,enamel,shade]);
    leaf(el,s,[[.074,-.754,.043,.014,.02],[.077,-.524,-.098,.137,.041],
      [.06,-.352,-.16,.161,.082],[.038,-.287,-.284,.099,.074],
      [.043,-.141,-.369,.006,.012]],[shade,metal,ink,graphite]);
    mount(el,s,.063,-.435,.401,10,[[gold,-.036,.068],[ink,.02,.061],
      [bright,.026,.039],[null,.036,.01]]);
    // A separate wrist pivot keeps the palm and the hilt on one axis.
    if(f.type===0){
      const wrist=joint(el,'wrist'+s,.071*s,-1.01,.21);
      movingParts.push([el,wrist]);
      gauntlet(f,wrist,s,true);
    }else gauntlet(f,el,s);
  }
  // The two halves of the armoured skirt hang on the pelvis. Three sliding
  // hoops protect the flexible spine without widening the waist.
  turn(base,1,16,[
    [ink,3.471,.17,.19],[shade,3.565,.353,.319],[ink,3.729,.597,.402],
    [shade,3.862,.546,.376],[metal,4.001,.351,.304],
    [ink,4.188,.321,.271],[ink,4.394,.376,.294],[null,4.529,.129,.189]
  ]);
  for(let j=0;j<3;j++){
    const y=3.922+j*.151,w=.388+.052*abs(1-j);
    turn(base,1,16,[
      [ink,y,w*.951,.329,0,0,-.084],[j===0?gold:nickel,y+.021,w,.337,0,0,-.101],
      [j?shade:enamel,y+.048,w,.355,0,0,-.099],
      [ink,y+.164,w+.026,.353,0,0,-.079],[null,y+.193,w-.014,.304,0,0,-.073]
    ]);
  }
  turn(base,1,18,[
    [shade,3.663,.58,.416,0,.02,-.041],[enamel,3.706,.721,.466,0,0,-.069],
    [gold,3.811,.705,.462,0,0,-.09],[rim,3.881,.681,.435,0,0,-.074],
    [enamel,3.905,.675,.411,0,0,-.061],[null,3.971,.468,.34,0,0,-.069]
  ]);
  leaf(base,1,[[0,3.206,.471,.006,.006],[0,3.467,.53,.128,.091],
    [0,3.636,.45,.237,.142],[0,3.779,.403,.201,.124],
    [0,3.912,.324,.079,.111]],[gold,shade,enamel,ink]);
  // Same star cut as the gorget, set into the lock of the skirt.
  mount(base,1,0,3.744,.529,8,[
    [ink,-.109,.151],[gold,.033,.145],[rim,.056,.129],[ink,.069,.103],[null,.068,.003]
  ]);
  leaf(base,1,[[0,3.633,.598,.008,.015],[0,3.744,.615,.068,.044],
    [0,3.865,.598,.004,.01]],[darkGold,gold,rim,ink]);
  for(const s of both){
    const arm=get('arm'+s),cap=joint(arm,'armCap'+s,0,0,0);
    movingParts.push([arm,cap]);
    pauldron(cap,s);
    const mesh=f.buffers.get(cap).pos;
    for(let n=0;n<mesh.length;n+=3){
      mesh[n]*=.935;
      mesh[n+1]=mesh[n+1]*.895+.077;
      mesh[n+2]*=.933
    }
    armature(get('arm'+s),get('elbow'+s),s);
    leaf(base,s,[[.326,3.051,.39,.018,.024],[.34,3.29,.436,.161,.102],
      [.382,3.585,.417,.216,.126],[.46,3.749,.332,.183,.089],
      [.529,3.936,.218,.05,.042]],[shade,gold,enamel,shade]);
    leaf(base,s,[[.31,3.104,.421,.003,.004],[.36,3.489,.554,.051,.032],
      [.427,3.677,.501,.009,.022]],[darkGold,gold,rim,ink]);
    // A long flared double scallop gives each silhouette its own mantle.
    const fauld=joint(base,'fauld'+s,s*.627,3.785,-.216);
    movingParts.push([base,fauld]);
    const hem=swan?1.59:ox?.902:wyvern?1.414:1.81;
    for(let k=0;k<2;k++){
      const points=[0,.036,.096,.165,.298,.44,.589,.724,.805,.863,.892,.934,.993];
      surface(fauld,s,points,24,(t,u)=>{
        const a=PI*2*u,dx=sin(a),dz=cos(a);
        const w=(ox?.417:.4)*(.283+.743*sin(PI*pow(t,.756)))*(.994-.132*t)*min(1,(1-t)*7);
        const q=w*(.366+.231*dz)*dz;
        const x=(k?.011:-.075)+(.773+(wyvern?.196:ox?-.379:0))*t+.132*sin(PI*t);
        const z=(k?.367:.051)-(.342+(k?.036:.337))*t-.117*sin(PI*t);
        const height=hem*(k?.692:1)*t;
        const flare=ox?.721:.869;
        return [x+q*flare-dx*w*.507,.072-height+.089*dx*sin(PI*t),
                z+dx*w*flare+q*.507]
      },(i,j)=>i===0?ink:i===1?gold:i===9?rim:i===10?gold:i===11?shade:
        j>=6&&j<18?(k?shade:cloth):
        j===5||j===18?gold:j===0||j===23?rim:k?enamel:shade)
    }
    leaf(fauld,s,[[ox?.304:.456,ox?-.667:-.966,.147,.005,.007],
      [.316,-.452,.303,.153,.114],[.184,-.217,.382,.216,.151],
      [.082,-.015,.36,.191,.136],[.033,.179,.195,.061,.054],
      [.004,.23,.109,.009,.012]],[gold,shade,enamel,ink]);
    leaf(fauld,s,[[.381,-.684,.291,.006,.011],[.227,-.299,.51,.048,.031],
      [.121,-.039,.493,.023,.014]],[darkGold,gold,rim,ink]);
    mount(fauld,s,.004,-.054,.482,14,
      [[ink,-.241,.144],[gold,.04,.166],[rim,.073,.147],[shade,.079,.099],[null,.09,.009]]);
  }
}
