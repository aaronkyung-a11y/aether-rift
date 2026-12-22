// The white outer spar is the fixed member. The lower bank fans clear of
// it about a real pin on the back plate when the thrusters vector.
export function flightBlades({wing,s,bake,joint,movingParts,mat,glow,B,S,nickel,graphite,metal}){
  const ivory=mat(0xfff8e6,.245,.26),frost=mat(0xe5ecf3,.266,.29);
  const azure=mat(0x344e72,.55,.321),steel=mat(0x9fb9cc,.57,.34);
  const gold=mat(0xe7ac4f,.59,.249),bronze=mat(0x915323,.54,.37);
  const light=glow(0xffc452,1.22),sun=glow(0xffecaf,1.085);
  const pivot=[.844,.546,-.641];
  const bank=joint(wing,'featherBank'+s,pivot[0]*s,pivot[1],pivot[2]);
  movingParts.push([wing,bank]);
  function facet(group,m,points,indices){
    if(s<0)indices.reverse();
    const [x,y,z]=group===bank?pivot:[0,0,0];
    bake(group,m,points.map(v=>[s*(v[0]-x),v[1]-y,v[2]-z]),indices)
  }
  const profile=[
    [1,0,nickel],[.939,.457,ivory],[.645,.778,frost],[.156,1,steel],
    [.043,.817,gold],[-.035,.763,bronze],[-.114,.85,ivory],
    [-.58,.598,frost],[-.871,.308,azure],[-1,.026,S],
    [-.84,-.35,steel],[-.267,-.807,ivory],[-.056,-.899,gold],
    [.042,-.956,frost],[.735,-.432,ivory]
  ];
  const station=[[0,.28],[.118,.636],[.272,.908],[.377,1],[.431,.975],[.54,.913],[.692,.735],[.826,.438],[.909,.218],[1,.009]];
  // A cubic centreline with a tapered airfoil and variable camber per
  // feather. The blade tips twist away from the leading edge in flight.
  function quill(group,p,q,r,u,w,thickness,kind=0){
    const rings=station.map(([t,c])=>{
      const f=1-t;
      const [x,y,z]=p.map((v,j)=>f*f*f*v+3*f*f*t*q[j]+3*f*t*t*r[j]+t*t*t*u[j]);
      const [dx,dy]=p.map((v,j)=>f*f*(q[j]-v)+2*f*t*(r[j]-q[j])+t*t*(u[j]-r[j]));
      const inv=1/Math.hypot(dx,dy);
      return profile.map(([a,b])=>{
        const sweep=a*.5*c*w;
        return [x-sweep*dy*inv,y+sweep*dx*inv,z-b*thickness*(c*.84+.16)+sweep*(.14-.503*t)]
      })
    });
    const N=profile.length;
    for(let i=0;i<N;i++){
      const k=(i+1)%N;
      for(let j=0;j<rings.length-1;j++){
        let m=profile[i][2];
        if(kind===1)m=[gold,ivory,frost,nickel,graphite,light,steel,azure,gold,S,azure,ivory,gold,ivory,gold][i];
        if(kind===2)m=[nickel,steel,azure,S,graphite,light,steel,azure,gold,S,metal,steel,gold,azure,steel][i];
        if(j===0)m=[gold,metal,graphite][i%3];
        if(j===1&&i===4)m=light;
        if(j===8)m=i===0||i===4||i===5?ivory:gold;
        if(j===7&&(i===0||i===8||i===9))m=bronze;
        if(kind&&j===3)m=i===4||i===5?light:i===1||i===11?gold:graphite;
        const a=rings[j],b=rings[j+1];
        facet(group,m,[a[i],a[k],b[k],b[i]],[0,3,2,0,2,1])
      }
    }
    const cap=[];
    for(let j=2;j<N;j++)cap.push(0,j-1,j);
    facet(group,graphite,rings[0],cap.slice());
    facet(group,gold,rings.at(-1),cap.reverse());
    function strip(m,i,j,t,d,k,side){
      const a=rings[j][i],b=rings[j+1][i],c=rings[j+1][i+1],h=rings[j][i+1];
      const surface=(u,v)=>{
        const f=Math.min(u,v);
        const p=a.map((x,l)=>x*(1-u-v+f)+b[l]*(u-f)+c[l]*f+h[l]*(v-f));
        p[2]+=side*.007;return p
      };
      facet(group,m,[surface(t,.05),surface(t+d,.05),surface(t+d+k,.95),surface(t+k,.95)],[0,1,2,0,2,3])
    }
    strip(azure,2,5,.13,.155,.144,-1);
    strip(gold,2,5,.363,.092,.154,-1);
    strip(S,2,5,.539,.057,.15,-1);
    strip(azure,13,5,.33,.178,-.202,1);
    strip(gold,13,5,.606,.086,-.201,1);
    strip(gold,6,7,.637,.11,-.172,-1)
  }

  // Primary flight leaves. Each socket is slightly aft of its neighbour.
  const blades=[
    [1.55,1.38,2.743,.813,3.255,1.815,.765],
    [1.69,1.021,2.916,.152,3.756,1.16,.721],
    [1.827,.861,2.981,-.354,3.871,.248,.752],
    [1.691,.737,2.863,-.767,3.661,-.63,.654],
    [1.735,.503,2.441,-1.198,3.142,-1.384,.733],
    [1.524,.419,1.757,-1.492,2.561,-1.957,.752],
    [1.259,.205,1.23,-1.581,1.79,-2.454,.642]
  ];
  blades.forEach(([x,y,X,Y,a,b,w],i)=>{
    const z=-.465-i*.068;
    quill(bank,[.781,.47,z],[x,y,z-.161],[X,Y,z-.62],[a,b,z-.93],w,.122)
  });
  // Outer arch and swept crown. Behind the forward blades shorter damper
  // plates overlap the long cantilevers rather than leaving bare shafts.
  quill(wing,[.178,.091,-.274],[.704,1.037,-.423],[1.325,1.014,-.782],[1.402,2.332,-.977],.539,.131,2);
  quill(wing,[.198,.019,-.356],[.596,1.251,-.48],[1.988,.986,-.749],[2.178,2.527,-1.086],.763,.184,1);
  quill(wing,[.321,.106,-.502],[.942,1.351,-.751],[2.41,1.221,-.937],[2.855,2.172,-1.104],.723,.157);
  quill(wing,[.307,.05,-.594],[.803,1.088,-.936],[1.837,1.093,-.981],[2.373,1.729,-1.299],.468,.134);
  quill(bank,[.719,.454,-.777],[1.418,1.114,-1.069],[2.112,.209,-1.064],[2.783,.802,-1.292],.473,.105,2);
  quill(bank,[.714,.492,-.916],[1.425,.63,-1.124],[1.934,.03,-1.171],[2.66,.268,-1.418],.491,.109);
  quill(bank,[.723,.554,-1.003],[1.612,.416,-1.131],[1.777,-.394,-1.152],[2.445,-.561,-1.454],.476,.121);
  quill(bank,[.789,.47,-.971],[1.346,.157,-1.191],[1.407,-.791,-1.301],[1.827,-1.52,-1.496],.416,.109,1);

  // Continuous pivot sleeve, castellated gold bezel and faceted light.
  const n=14,loops=[[.202,-.204],[.335,-.411],[.378,-.883],[.342,-1.048],[.282,-1.108],[.233,-1.133],[.206,-1.156],[.174,-1.159],[.139,-1.161],[.101,-1.184]];
  const colors=[gold,metal,azure,ivory,gold,bronze,graphite,azure,gold];
  const circles=loops.map(([r,z])=>Array.from({length:n},(_,j)=>{
    const a=2*Math.PI*j/n;
    return [pivot[0]+r*Math.cos(a),pivot[1]+r*Math.sin(a),z]
  }));
  for(let a=0;a<loops.length-1;a++){
    const u=circles[a],v=circles[a+1];
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      facet(bank,a===3&&j%2===1?gold:colors[a],[u[j],u[k],v[k],v[j]],[0,3,2,0,2,1])
    }
  }
  const face=[];
  for(let i=2;i<n;i++)face.push(0,i-1,i);
  facet(bank,metal,circles[0],face.slice());
  facet(bank,sun,circles.at(-1),face.reverse());
  // A gilded, four-pointed cross guard cups the ceramic pivot in flight.
  for(let j=0;j<4;j++){
    const a=j*Math.PI*.5;
    const pt=(x,y,z)=>[pivot[0]+x*Math.cos(a)-y*Math.sin(a),pivot[1]+x*Math.sin(a)+y*Math.cos(a),z];
    const long=j%2?.463:.427;
    const start=pt(.146,0,-1.195),end=pt(long,0,-1.073),ridge=pt(.249,0,-1.203);
    const right=pt(.238,.060,-1.121),left=pt(.238,-.060,-1.121);
    facet(bank,gold,[start,right,end,ridge],[0,1,3,1,2,3]);
    facet(bank,bronze,[start,left,end,ridge],[0,3,1,3,2,1]);
    facet(bank,light,[pt(.164,0,-1.199),pt(.241,.022,-1.179),pt(.333,0,-1.162),pt(.241,-.022,-1.179)],[0,1,2,0,2,3]);
  }
}
