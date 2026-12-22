import {eyelashes} from './eyelids.js';
// The original painted eyes, brows, lips and peripheral markings are sampled
// in the local anatomical coordinates of each face. Measurements are in the
// source artwork, relative to a common 800 x 655 region starting at x=640.
const anchors=[
 // eye midpoint, roll, half spacing, offsets of nose, mouth and chin, skin
 [358,268.5,-.227,69, -15,78,-8,134,-23,210,0xd19785],
 [427.5,280,-.203,89, -12,111,-7,177,-28,282,0x9e6a59],
 [418.5,368,-.149,87, -3,110,9,154,7,234,0xd58477],
 [444.5,257,-.246,82, -10,92,-8,152,-35,255,0xa65b34]
];
const {sin,cos,exp,abs,PI,min,max}=Math;
// Pinhole calibration of the painted head in its illustrated pose. Map a
// real point on the sculpt into the artwork, before the head is articulated.
export const gaze=[[.015,.233,.151],[.009,.272,.127],[.067,.26,.094],[-.021,.208,.142]];
const projectors=gaze.map(([nod,turn,roll],id)=>{
 const [x,y,,span]=anchors[id],yaw=turn-.456;
 const cr=cos(roll),sr=sin(roll),cp=cos(nod),sp=sin(nod),cy=cos(yaw),sy=sin(yaw);
 const size=span/[.097,.100,.102,.100][id];
 const a=anchors[id][2]+roll,b=cos(a),d=sin(a);
 function project(u,v,w){
   const rx=cr*u-sr*v,ry=sr*u+cr*v;
   const py=cp*ry-sp*w,pz=sp*ry+cp*w;
   const vx=cy*rx+sy*pz,vz=cy*pz-sy*rx;
   const L=9.15/(9.15-vz);
   const sx=(vx-.019*vz)*L,syy=(-py-.003*vz)*L;
   return [x+(sx*b-syy*d)*size,y+(sx*d+syy*b)*size]
 }
 return project
});
export function projectArt(index,x,y,z){
 return projectors[index](x,y-3.65,z-.289)
}
const ramp=(x,a,b)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
function sample(rows,t){
 let i=1;
 while(i<rows.length-1&&rows[i][0]<t)i++;
 const a=rows[i-1],b=rows[i],u=max(0,min(1,(t-a[0])/(b[0]-a[0])));
 return a.slice(1).map((v,j)=>v+(b[j+1]-v)*u)
}
const cheeks=[
 [[-165,-145,189],[-59,-154,178],[0,-156,170],[70,-147,166],[125,-132,156],[170,-115,150],[207,-91,136],[247,-61,64],[265,-51,25],[271,-41,6],[277,-27,-12]],
 [[-170,-146,176],[-65,-160,176],[0,-156,184],[54,-152,184],[119,-140,170],[167,-132,166],[196,-119,157],[243,-79,87],[275,-50,41],[282,-42,24],[289,-17,6]],
 [[-161,-158,181],[-48,-161,179],[0,-158,164],[70,-145,154],[115,-123,142],[144,-111,135],[171,-81,113],[208,-38,74],[232,-9,39],[241,6,21]],
 [[-161,-172,177],[-57,-169,188],[0,-168,178],[72,-150,171],[131,-142,159],[169,-132,151],[206,-114,139],[242,-84,80],[273,-60,37],[280,-49,23],[285,-18,3]]
];
const bell=(x,y=0)=>exp(-x*x-y*y);
function rgb(r,g,b){
 const ch=n=>max(0,min(255,Math.round(n)));
 return ch(r)<<16|ch(g)<<8|ch(b)
}
// A single surface continues from the under-suit into the throat, jaw,
// ears' attachment points and cranium. Stations in each row start at the
// centre line, follow the cheek around to the mastoid and end at the nape.
// Values are millimetres in the original head's coordinate frame.
const profile=[
 [[0,-443,146],[75,-443,125],[129,-443,66],[151,-443,-5],[132,-443,-87],[76,-443,-137],[0,-443,-151]],
 [[0,-362,124],[65,-362,109],[108,-360,57],[129,-354,-8],[113,-343,-81],[67,-338,-133],[0,-338,-148]],
 [[0,-298,116],[58,-298,104],[99,-298,58],[116,-292,-8],[108,-284,-79],[61,-278,-131],[0,-275,-148]],
 [[0,-259,119],[60,-260,104],[103,-255,65],[117,-247,0],[111,-232,-78],[70,-225,-128],[0,-219,-157]],
 [[0,-232,139],[61,-234,126],[110,-221,80],[125,-211,19],[122,-194,-67],[78,-187,-137],[0,-184,-167]],
 [[0,-236,188],[73,-228,156],[122,-204,101],[141,-185,33],[138,-171,-68],[92,-164,-143],[0,-161,-179]],
 [[0,-254,223],[78,-232,185],[143,-193,117],[165,-164,50],[154,-151,-67],[104,-142,-153],[0,-139,-188]],
 [[0,-257,246],[83,-231,205],[154,-189,131],[183,-151,58],[169,-134,-67],[112,-123,-163],[0,-119,-201]],
 [[0,-243,266],[89,-222,221],[159,-182,154],[191,-142,62],[182,-112,-72],[117,-100,-174],[0,-96,-213]],
 [[0,-222,278],[98,-208,239],[165,-167,171],[196,-125,60],[192,-90,-78],[122,-72,-185],[0,-69,-221]],
 [[0,-202,278],[110,-194,246],[171,-153,177],[201,-105,55],[199,-70,-84],[125,-55,-192],[0,-51,-225]],
 [[0,-178,287],[118,-176,252],[176,-141,182],[207,-86,53],[204,-50,-85],[125,-39,-192],[0,-34,-227]],
 [[0,-151,296],[122,-149,261],[182,-122,190],[214,-69,52],[207,-36,-86],[126,-25,-193],[0,-19,-229]],
 [[0,-115,306],[124,-114,269],[190,-93,195],[221,-51,52],[211,-20,-87],[127,-10,-193],[0,-5,-231]],
 [[0,-71,314],[124,-71,280],[197,-64,200],[228,-32,50],[215,-5,-86],[127,5,-193],[0,10,-232]],
 [[0,-34,319],[123,-34,283],[201,-32,201],[231,-13,49],[217,10,-86],[128,20,-193],[0,25,-234]],
 [[0,0,319],[122,0,282],[202,0,195],[233,10,47],[218,26,-86],[128,36,-193],[0,40,-236]],
 [[0,41,328],[123,41,293],[207,41,202],[234,45,46],[216,54,-89],[126,63,-194],[0,66,-236]],
 [[0,105,322],[126,105,284],[209,105,197],[239,105,46],[215,107,-93],[125,110,-192],[0,112,-236]],
 [[0,174,298],[124,174,264],[205,174,180],[236,174,40],[202,174,-94],[121,174,-186],[0,174,-221]],
 [[0,225,263],[116,225,238],[188,225,164],[225,225,46],[187,225,-80],[108,225,-152],[0,225,-182]],
 [[0,285,209],[86,285,187],[146,285,130],[171,285,43],[146,285,-46],[85,285,-106],[0,285,-139]],
 [[0,328,129],[45,328,112],[79,328,85],[90,328,37],[77,328,-7],[43,328,-37],[0,328,-50]],
 [[0,341,44],[.5,341,43.8],[.9,341,43.5],[1,341,43],[.9,341,42.5],[.5,341,42.2],[0,341,42]]
];
const spline=(a,b,c,d,u)=>b+.5*u*((c-a)+u*((2*a-5*b+4*c-d)+u*(3*(b-c)+d-a)));
function section(row,s){
 const k=min(5,Math.floor(s)),f=s-k;
 return row[k].map((v,i)=>{
   const a=k?row[k-1][i]:row[1][i]*(i?1:-1),b=row[k+1][i];
   const d=k<5?row[k+2][i]:row[5][i]*(i?1:-1);
   return spline(a,v,b,d,f)
 })
}
export function portrait({index,tri}){
 const [cx,cy,angle,span]=anchors[index],man=index%2===1,c=cos(angle),s=sin(angle);
 const surface=cheeks[index],scale=[1.126,1.205,1.048,1.188][index];
 const tone=[[203,144,134],[167,111,99],[209,130,127],[173,101,65]][index];
 // Bring the four distinct painted landmarks into the local frame.
 const eyeX=[.099,.102,.105,.103][index],lipY=[-.187,-.195,-.178,-.186][index];
 const noseY=[-.105,-.116,-.119,-.103][index];
 function vertex(pt,q,row){
   const side=abs(q),sg=q<0?-1:1;
   let [x,t,z]=pt.map(a=>a*.001);
   const neck=1-ramp(row,4.1,8.1),front=1-ramp(side,1.25,2.94);
   const taper=bell((row-8.2)/3.7);
   x*=([.948,1.001,.918,1.024][index]+[.002,.139,-.095,.146][index]*taper)*(1+neck*(man?.179:.024));
   z+=front*([.006,.002,-.004,.003][index]+.009*man*taper);
   let y=t*(1+(scale-1)*(1-ramp(t,-.02,.01))*ramp(row,1.5,7.7));
   const eye=x-eyeX;
   // The jugular notch, paired sternomastoid ridges and the laryngeal rise
   // run obliquely from below each ear to the hollow at the collar.
   const scm=side-(1.08+row*.31);
   const tendon=bell(scm/.32),valley=bell((scm+.53)/.31);
   if(neck){
     const offset=neck*(.013*tendon-.005*valley);
     x+=offset;z+=.58*offset+.008*bell(side/.43,(row-2)/1.24)*(man?1.65:.7);
   }
   if(row>=7&&side<2.95){
     const frontFace=ramp(row,7,8.9)*front;
     const h=y-.16*eye;
     // A convex cornea in a recessed socket, with upper/lower lid rims.
     const lid=Math.sqrt(max(.009,1-(eye/.062)**2)),socket=bell(eye/.079,h/.043);
     const orbital=.013*bell(eye/.08,(h-.046)/.025)-.022*socket
       +.018*bell(eye/.049,h/.023)+.007*bell(eye/.054,(h-.022*lid)/.006)
       +.005*bell(eye/.057,(h+.018*lid)/.006)-.005*bell(eye/.063,(h-.03*lid)/.006);
     const malar=.021*bell((eye-.025)/.068,(y+.061)/.055)-.011*bell((eye-.047)/.042,(y+.137)/.039);
     // Distinct nasal dorsum, tip, alar wings and recessed nostrils.
     const ny=y-noseY;
     const nose=(man?.939:.774)*(
       .036*bell(x/.028,(ny-.043)/.073)+.037*bell(x/.031,ny/.026)
       +.018*bell((x-.032)/.014,(ny+.009)/.014)-.010*bell((x-.023)/.009,(ny+.017)/.005)
       +.008*bell(x/.012,(ny+.018)/.01));
     const lip=y-lipY-(index===2||index===3?.013:.005)*min(1,(x/.077)**2);
     const lips=.005*bell((x-.012)/.008,(ny+.035)/.015)
       +.015*bell(x/.062,(lip-.01)/.012)-.002*bell(x/.066,lip/.0036)
       +.016*bell(x/.055,(lip+.012)/.012)-.005*bell(x/.042,(lip+.031)/.009)
       -.007*bell((x-.075)/.012,lip/.012);
     z+=frontFace*(orbital+malar+nose+lips+.008*bell(x/.058,(y-lipY+.062)/.025));
   }
   const p=[x*sg,3.65+y,z];
   const [U,V]=projectArt(index,...p);
   const ox=(U-cx)*c+(V-cy)*s,oy=-(U-cx)*s+(V-cy)*c;
   const xx=ox*90/span,yy=oy*90/span;
   const e=sample(surface,yy),border=min(xx-e[0],e[1]-xx);
   const safe=min(e[1]-4,max(e[0]+4,xx))*span/90;
   // Stop the painted features before the silhouette. Back-facing skin
   // has its own pigmentation and volume lighting throughout a full turn.
   const mask=(1-ramp(side,1.46,2.49))*ramp(row,7.14,8.77)*(1-ramp(y,.111,.204))*ramp(border,1,31);
   p.paint=[(cx+c*safe-s*oy)/800,(cy+s*safe+c*oy)/655,mask];
   const warm=bell((row-14.2)/2.56,(side-1.49)/.76),ear=bell((row-13.7)/3.11,(side-2.93)/.87);
   const edge=bell((row-7.2)/1.16),under=bell((row-4.6)/2.24);
   const cavity=(.51+.49*ramp(row,.49,2.81))*(1-.134*under-.105*neck-.145*ear+.037*edge);
   const tint=(1+.05*bell((row-14.3)/1.4,(side-1.93)/.53)-.082*bell((row-11)/1.41,(side-1.96)/.36)-.117*bell((side-2.47)/.57,(row-13.65)/1.02)+.021*bell((side-2.13)/.47,(row-11)/1.09))*cavity*(1+neck*(.068*tendon-.039*valley)+.053*warm-.116*ramp(side,3.01,4.55)
      -.095*ramp(-q,.15,2.16)+.025*bell((row-11)/1.45,(side-2.21)/.62));
   p.tone=rgb(tone[0]*tint+6*warm+5*ear,tone[1]*tint-8*warm-3*under,tone[2]*tint+5*neck-4*warm);
   p.flesh=true;
   return p
 }
 const count=120,orbitalFaces=[];
 const lines=Array.from({length:count},(_,j)=>{
   const a=(j/count-.5)*2,q=6*a*(.421+.579*a*a);
   return {q,path:profile.map(r=>section(r,abs(q)))}
 });
 let last;
 const steps=[2,3,3,3,3,3,3,3,3,4,6,7,7,6,7,7,7,5,3,3,3,3,2];
 for(let i=0;i<steps.length;i++){
   for(let l=0;l<steps[i]+(i===steps.length-1?1:0);l++){
     const u=l/steps[i];
     const next=lines.map(({q,path})=>{
       const a=path[max(0,i-1)],d=path[min(i+2,path.length-1)];
       return vertex(path[i].map((b,k)=>spline(a[k],b,path[i+1][k],d[k],u)),q,i+u)
     });
     if(last)for(let j=0;j<count;j++){
       const k=(j+1)%count;
       if(i>=13&&i<=18&&abs(lines[j].q)<1.94)
         orbitalFaces.push([last[j],last[k],next[j]],[next[j],last[k],next[k]]);
       tri(last[j],last[k],next[j]);tri(next[j],last[k],next[k])
     }
     last=next
   }
 }
 eyelashes(index,orbitalFaces,tri);
}
// Re-use the already decoded menu artwork. The canvas is just the texture
// backing store, sampled by WebGL and the software depth rasterizer alike.
export function bindPortrait(T,skin,index){
 const art=typeof document==='object'?document.querySelectorAll?.('.keyart .art')?.[index]:null;
 const map=new T.Texture();
 map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
 const ready={value:0};
 const load=()=>{
   if(!art?.width&&!art?.naturalWidth)return;
   const sheet=document.createElement('canvas');
   sheet.width=800;sheet.height=655;
   const ctx=sheet.getContext('2d',{willReadFrequently:true});
   ctx.drawImage(art,640,0,800,655,0,0,800,655);
   map.image=sheet;map.needsUpdate=true;ready.value=1;
   skin.fieldPortrait=sheet;
   if(typeof window==='object'&&window.dispatchEvent)window.dispatchEvent(new Event('portraitready'));
 };
 if(art?.complete||art?.width&&!art?.addEventListener)load();
 else art?.addEventListener?.('load',load,{once:true});
 const base=skin.onBeforeCompile;
 skin.customProgramCacheKey=()=> 'suit-portrait-11';
 skin.onBeforeCompile=shader=>{
   base(shader);
   shader.uniforms.faceSheet={value:map};shader.uniforms.hasSheet=ready;
   shader.vertexShader='attribute vec3 paintUV; varying vec3 vPaint; varying vec3 vSkinPos;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPaint=paintUV; vSkinPos=position;');
   shader.fragmentShader=`uniform sampler2D faceSheet; uniform float hasSheet;
    varying vec3 vPaint;
    varying vec3 vSkinPos;
    // A stationary, band-limited microtexture continues across UV seams.
    float dermalNoise(vec3 p) {
      vec3 a=fract(p*vec3(.1031,.1030,.0973));
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z)-.5;
    }
    `+shader.fragmentShader
    .replace('#include <tonemapping_fragment>',`
      #include <tonemapping_fragment>
      // Vertex pigments cover the complete anatomy, including ears and
      // throat. Diffuse wrap and a narrow secondary rim are evaluated on
      // the rotating surface, even where the source painting has ended.
      if (vSuit.y>.85) {
        vec3 n=normalize(normal);
        vec3 toEye=normalize(vViewPosition);
        float nv=clamp(dot(n,toEye),0.,1.);
        float key=dot(n,normalize(vec3(-.58,.51,.67)));
        float fill=dot(n,normalize(vec3(.81,.16,.39)));
        float sheen=pow(1.-nv,3.);
        float wrap=clamp(.5+.5*key,0.,1.);
        float soft=clamp(.52+.48*fill,0.,1.);
        float shape=.29+.674*wrap+.157*soft+.07*n.y;
        float k=vPaint.z*hasSheet;
        vec3 pig=vColor.rgb;
        if (k>.0001) pig=mix(pig,texture2D(faceSheet,vPaint.xy).rgb,k);
        vec3 lit=pig*mix(vec3(shape),vec3(.69+.386*shape),k);
        lit+=pig*vec3(.086,.018,.013)*(1.-soft);
        float glint=pow(max(0.,dot(n,normalize(toEye+vec3(-.54,.51,.67)))),26.);
        lit+=vec3(.021,.013,.011)*glint;
        lit+=vec3(.081,.043,.031)*sheen*(.37+.63*soft);
        lit+=vec3(.006,.004,.007)*(1.-k);
        float contact=vSuit.x*(1.-.66*k);
        lit*=exp(-contact*vec3(1.37,1.78,1.52));
        float grain=dermalNoise(floor(vSkinPos*538.));
        float detail=1.-smoothstep(.0014,.0056,length(fwidth(vSkinPos)));
        lit*=1.+grain*detail*(.066-.054*k);
        gl_FragColor.rgb=lit;
      } else if (vPaint.z*hasSheet>0.001) {
        vec3 albedo=texture2D(faceSheet,vPaint.xy).rgb;
        float turn=clamp(dot(normal,normalize(vec3(-.45,.46,.87))),-.6,1.);
        vec3 bounce=vec3(.942+.117*turn)+vec3(.026,.044,.063)*(1.-max(0.,dot(normal,normalize(vViewPosition))));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,albedo*bounce+.019*gl_FragColor.rgb,vPaint.z);
      }
    `);
 };
}
