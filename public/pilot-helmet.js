// All fittings are baked into the helmet section of the pressure suit. The
// lower edge rides inside the neck ring so it can nod as a single rigid part.
import {flightHelmet} from './flight-helmet.js';
export function addPilotHelmet(options) {
  if(options.index<4)return flightHelmet(options);
  // The compact hostile suit keeps the inexpensive short-range variant.
  const {T,ceramic,trim,tint,lamp,carbon,rubber,slate,steel,shell,detail,triangle,smoothTriangle}=options;
  const mix=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t).getHex();
  const gunmetal=mix(carbon,steel,.18);
  function quad(c,a,b,d,e) {
    triangle(c,a,b,d);triangle(c,a,d,e);
  }
  function strip(c,n,lo,hi,surface) {
    let [a,b]=surface(lo);
    for(let i=1;i<=n;i++) {
      const u=lo+(hi-lo)*i/n,[p,q]=surface(u);
      quad(c,a,p,q,b);
      a=p;b=q;
    }
  }
  shell(rubber,[[3.339,.134,.147,0,.034],[3.381,.185,.197,0,.019],
    [3.49,.215,.239],[3.628,.248,.258],[3.766,.258,.261],[3.856,.222,.224]],18);
  shell(slate,[[3.383,.183,.206,0,.003],[3.43,.22,.228,0,-.005],
    [3.533,.245,.259,0,-.013],[3.725,.264,.266,0,-.012]],16,1.05,4.1832);

  // Each crown tapers from a flared sunshade into narrower aft contours.
  const cap=[[3.724,.271,.276,0,-.009,-.067],[3.754,.273,.288,0,-.012,-.061],
    [3.802,.265,.288,0,-.015,-.049],[3.877,.243,.266,0,-.021,-.021],
    [3.935,.205,.221,0,-.023],[3.974,.15,.169,0,-.025],
    [3.995,.096,.106,0,-.027],[4.001,.039,.05,0,-.027]];
  shell(ceramic,cap,24);
  function crest(a,row,h) {
    const [y,w,d,,z,k=0]=cap[row];
    return [Math.sin(a)*(w+h),y-k*Math.cos(a)+h*row/7,z+Math.cos(a)*(d+h)];
  }
  // Recessed race stripes roll over the crown.
  for(const s of [-1,1]) {
    const lane=s*.355,width=.16;
    for(let j=1;j<4;j++) {
      for(const [c,a,b] of [[carbon,-width,width],[trim,-width*.48,width*.48]]) {
        const h=c===trim?.009:.005;
        quad(c,crest(lane+a,j,h),crest(lane+b,j,h),crest(lane+b,j+1,h),crest(lane+a,j+1,h));
      }
    }
    const aft=row=>Math.PI+s*(.401+row*(-.028));
    for(let j=0;j<7;j++) {
      const a=aft(j),b=aft(j+1);
      for(const [c,w,h] of [[carbon,.112,.005],[trim,.062,.01]]) {
        quad(c,crest(a-w,j,h),crest(a+w,j,h),crest(b+w,j+1,h),crest(b-w,j+1,h));
      }
    }
  }

  // Curved polarised shield. Both seals, the sky/ground divide and the
  // narrow reflections are sampled on this same surface, including the
  // peaked lower lip and the flattened brow of the interceptor.
  function lens(a,t,pad=0) {
    const u=Math.sin(a), v=Math.cos(a), r=Math.abs(u);
    const pitch=r;
    const low=3.475+.102+pitch*.072;
    const high=3.792+.076*pitch-.049;
    const bulge=4*t*(1-t);
    return [u*(.252+.011*t+.009*bulge+pad),low+(high-low)*t,
      .031+v*(.264+.045*bulge+pad)];
  }
  const deep=mix(rubber,tint,.025);
  const glass=mix(carbon,tint,.12);
  const bands=[
    [-.083,steel,.001],[-.046,rubber,.008],[0,deep,.003],[.12,glass,0],
    [.255,deep,0],[.412,rubber,0],[.482,lamp,0],
    [.525,trim,0],[.631,deep,0],
    [.847,deep,0],[.964,rubber,.003],[1,steel,.008],[1.043,ceramic,.013],[1.085]
  ];
  const sectors=26;
  // Adjacent facets share the very same sampled points. This lets the
  // suit builder average normals through the coating and the visor seam.
  const angle=i=>-1.428+2.856*i/sectors;
  const grid=bands.map(([t,,pad=.013])=>Array.from({length:sectors+1},(_,i)=>lens(angle(i),t,pad)));
  for(let j=0;j<bands.length-1;j++) {
    const base=bands[j][1],bottom=grid[j],top=grid[j+1];
    for(let i=0;i<sectors;i++) {
      smoothTriangle(base,bottom[i],bottom[i+1],top[i+1]);
      smoothTriangle(base,bottom[i],top[i+1],top[i]);
    }
  }
  shell(gunmetal,[[3.443,.107,.031,0,.251],[3.515,.134,.04,0,.231],
    [3.596,.119,.062,0,.217]],8);
  for(let j=0;j<2;j++)detail(steel,0,3.488+j*.026,.284,.082-j*.022,.011,.021);
  detail(carbon,0,3.855,.255,.164,.066,.063,0,0,-.504);
  detail(steel,0,3.859,.278,.123,.041,.038,0,0,-.504);
  detail(trim,0,3.865,.297,.094,.014,.012,0,0,-.504);
  // A gasketed respirator closes the gap under the face shield.
  shell(ceramic,[[3.361,.081,.077,0,.195],[3.401,.134,.081,0,.221],
    [3.466,.157,.063,0,.243],[3.5,.097,.037,0,.259]],12);
  shell(carbon,[[3.389,.053,.018,0,.287],[3.424,.097,.024,0,.292],
    [3.461,.107,.022,0,.292],[3.476,.087,.018,0,.289]],8);
  for(let i=0;i<3;i++)detail(i===2?trim:steel,0,3.408+i*.023,.315,.098+i*.021,.009,.007);

  for(const s of [-1,1]) {
    // A separate milled ear housing, stepped lock ring and illuminated hub.
    const ringRadius=.119;
    const rings=[[.218,.92,carbon],[.263,1,slate],[.283,.946,ceramic],[.304,.811,carbon],
      [.31,.67,trim],[.318,.542,gunmetal],[.319,.341,steel],[.322,.265,lamp],[.323,0]];
    const ear=(x,r,a)=>[s*x,3.665+Math.cos(a)*r*ringRadius,-.009+s*Math.sin(a)*r*ringRadius];
    const n=14;
    for(let j=0;j<rings.length-1;j++) {
      const [x,r,c]=rings[j],[X,R]=rings[j+1];
      if(R)strip(c,n,0,Math.PI*2,a=>[ear(x,r,a),ear(X,R,a)]);
      else for(let i=0;i<n;i++)triangle(c,ear(x,r,i*2*Math.PI/n),ear(x,r,(i+1)*2*Math.PI/n),ear(X,R,0));
    }
    // Split cheek rails follow the lower edge of the canopy.
    const cheek=[[.043,3.394,.231],[.146,3.44,.196],[.221,3.531,.147],[.263,3.643,.079]];
    const profile=[[-.058,-.067,carbon],[-.066,0,gunmetal],[-.049,.011,ceramic],
      [-.012,.018,trim],[.012,.018,ceramic],[.049,.011,gunmetal],[.066,0,carbon],[.058,-.067]];
    const rail=([x,y,z],[h,b])=>[s*(x+b-.27*h),y+h*Math.min(1,x*6.5),z+b+.51*h];
    for(let i=0;i<3;i++) {
      const a=cheek[i],p=cheek[i+1];
      for(let j=0;j<profile.length-1;j++) {
        const lo=profile[j],hi=profile[j+1];
        const q=[rail(a,lo),rail(p,lo),rail(p,hi),rail(a,hi)];
        quad(lo[2],...(s>0?q:q.reverse()));
      }
    }
    detail(slate,s*.243,3.609,.117,.055,.129,.057,-s*.402,s*.497);
    detail(lamp,s*.259,3.636,.148,.023,.053,.019,-s*.402,s*.497);
    detail(steel,s*.126,3.431,.263,.029,.038,.037,-s*.61,s*.718);
    detail(carbon,s*.202,3.506,-.057,.076,.095,.172,-s*.226,s*.213,-.267);
    for(let i=0;i<3;i++)detail(i===2?trim:steel,s*(.256-i*.009),3.52-i*.012,-.009-i*.04,.023,.06,.017,-s*.236,s*.213,-.36);

    // Swept vanes of the radio terminal.
    function vane(c,dx,y,z,dy,dz,r) {
      const dyz=Math.hypot(dy,dz);
      const rim=(v,k,o)=>[s*(dx+v*.031+o),y+v*dy-k*dz/dyz,z+v*dz+k*dy/dyz];
      const a=rim(0,-r*.45,0),b=rim(.34,-r,0),d=rim(1,0,0),e=rim(.28,r*.77,0);
      const p=rim(.36,0,.021),q=rim(.36,0,-.027),loop=[a,b,d,e];
      if(s<0)loop.reverse();
      for(let j=0;j<4;j++) {
        const u=loop[j],v=loop[(j+1)%4];
        triangle(c,u,v,p);triangle(gunmetal,v,u,q);
      }
    }
    vane(slate,.25,3.711,.057,.112,-.288,.073);
    vane(trim,.269,3.718,.048,.088,-.249,.024);
  }
  // The life-support connector remains visible in the rear follow camera.
  for(let j=0;j<3;j++)detail(j===2?gunmetal:carbon,0,3.489+.031*j,-.26-.005*j,.156+j*.012,.02,.039,0,0,-.146);
  detail(carbon,0,3.637,-.266,.216,.14,.051);
  detail(gunmetal,0,3.65,-.294,.163,.099,.021);
  for(let i=-1;i<=1;i++)detail(i===0?lamp:trim,.047*i,3.651,-.307,.028,.056,.012);
}
