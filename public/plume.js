// Six independently contoured vanes on each moving wing carrier. The centre
// line, leading edge and cross-section turn together all the way to the tip.
export function flightBlades({wing,s,bake,mat,glow,P,A,B,S,M,nickel,graphite,metal}){
  const ivory=mat(0xf6f1e6,.29,.245),satin=mat(0xc3cbd2,.62,.27);
  const gold=mat(0xeab765,.59,.241),light=glow(0xffdb90,1.085);
  // local end position, full chord, bow and stagger of the rotating socket
  const plumes=[
    [1.834,2.092,-1.384,.537,-.217,.021],
    [2.564,1.462,-1.128,.571,-.192,.066],
    [2.232,.759,-.998,.369,-.136,.103],
    [1.931,.245,-.932,.293,-.056,.124],
    [2.053,-.534,-1.082,.389,.127,.16],
    [1.563,-1.396,-1.221,.478,.207,.183]
  ];
  // Profiles in chord and camber. Two titanium lips flank a recessed
  // gold light guide. The front has a wider ceramic face for the launch.
  const form=[
    [1,0,metal],[.952,.339,nickel],[.828,.607,ivory],[.446,.93,P],
    [.259,1.012,graphite],[.172,.872,gold],[.093,.886,light],
    [-.068,.894,A],[-.148,.911,S],[-.432,.754,satin],
    [-.679,.604,ivory],[-.89,.32,graphite],[-1,.022,M],
    [-.868,-.386,P],[-.379,-.753,S],[-.224,-.826,A],
    [-.132,-.854,light],[.028,-.884,ivory],[.711,-.537,satin]
  ];
  // Longitudinal stations carry taper, wall thickness and a smooth twist.
  // Closely-spaced stations at the hinge create a replaceable locking shoe.
  const knots=[
    [0,.227,.374],[.105,.586,.726],[.214,.879,.935],[.311,.987,1],
    [.359,1,1],[.377,.992,.916],[.396,.985,1.011],[.509,.918,.933],
    [.637,.743,.804],[.763,.497,.61],[.867,.281,.416],[.948,.116,.208],[1,.011,.041]
  ];
  function patch(m,vertices,indices){
    if(s<0)indices.reverse();
    bake(wing,m,vertices,indices)
  }
  plumes.forEach(([X,Y,Z,chord,bow,stagger],i)=>{
    const x=.181+i*.058,y=.264-i*.092,z=-.315-stagger;
    const dx=X-x,dy=Y-y,len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len;
    const depth=.091+.122*chord;
    function spine(t){
      const wave=Math.PI*t;
      const drift=bow*(Math.sin(wave)-.236*Math.sin(2*wave));
      const turn=bow*Math.PI*(Math.cos(wave)-.472*Math.cos(2*wave));
      const u=dx+turn*nx,v=dy+turn*ny,m=Math.hypot(u,v);
      return [x+t*dx+nx*drift,y+t*dy+ny*drift,z+t*(Z-z)-.174*Math.sin(wave),-v/m,u/m];
    }
    const stations=knots.map(([t,width,h])=>{
      const [cx,cy,cz,ux,uy]=spine(t);
      return form.map(([q,k])=>{
        const d=q*chord*.5*width;
        return [s*(cx+ux*d),cy+uy*d,cz-k*depth*h+d*(.04-.34*t)]
      });
    });
    const last=stations.length-1,N=form.length;
    for(let j=0;j<N;j++){
      const k=(j+1)%N;
      for(let a=0;a<last;a++){
        let color=form[j][2];
        if(a<2)color=j<4?metal:j<7?B:j<10?A:graphite;
        else if(a===4)color=graphite;
        else if(a===5)color=j<4?nickel:j<10?A:metal;
        else if(a===3&&j===6)color=gold;
        if(j===6&&a>10)color=gold;
        patch(color,[stations[a][j],stations[a][k],stations[a+1][j],stations[a+1][k]],
          [0,2,3,0,3,1]);
      }
    }
    const cap=[];
    for(let j=1;j<N-1;j++)cap.push(0,j,j+1);
    patch(B,stations[0],cap.slice());
    patch(nickel,stations[last],cap.reverse());

    // Flush diagonal registration marks follow the two actual triangles
    // of the shell instead of floating above a planar projection.
    function mark(m,k,j,u,du,v,V,slant,side){
      const a=stations[k][j],b=stations[k+1][j],c=stations[k+1][j+1],d=stations[k][j+1];
      function onPlate(t,q){
        const xy=Math.min(t,q),x=t-xy,y=q-xy;
        const point=a.map((v,i)=>v*(1-x-y-xy)+b[i]*x+c[i]*xy+d[i]*y);
        point[2]+=.007*side;
        return point
      }
      patch(m,[onPlate(u,v),onPlate(u+du,v),onPlate(u+du+slant,V),onPlate(u+slant,V)],
        [0,1,2,0,2,3])
    }
    mark(S,6,2,.164,.194,.071,.965,.139,-1);
    mark(gold,6,2,.391,.168,.071,.965,.139,-1);
    mark(S,6,2,.621,.065,.071,.965,.139,-1);
    mark(metal,7,10,.239,.058,.073,.952,.198,-1);
    mark(gold,7,10,.34,.109,.073,.952,.198,-1);
    mark(S,6,17,.259,.167,.026,.954,-.192,1);
    mark(gold,6,17,.519,.128,.026,.954,-.192,1);

    // Coined axle cap and captive brass nut. They are part of the same
    // draw as the blade bank and inherit its mirrored motion under boost.
    const [cx,cy,cz]=spine(.264);
    const r=.162*chord+.014;
    const faces=[[1,.13],[1,.91],[.841,1.12],[.592,1.12],[.452,1.24]];
    const loops=faces.map(([w,h])=>Array.from({length:9},(_,j)=>{
      const a=j*2*Math.PI/9+.238*i;
      return [s*(cx+r*w*Math.cos(a)),cy+r*w*Math.sin(a),cz-h*depth]
    }));
    for(let k=0;k<4;k++){
      const walls=[];
      for(let a=0;a<9;a++){
        const b=(a+1)%9;
        walls.push(a,a+9,b+9,a,b+9,b);
      }
      patch([graphite,metal,gold,B][k],loops[k].concat(loops[k+1]),walls)
    }
    const face=[];
    for(let j=1;j<8;j++)face.push(0,j+1,j);
    patch(i===0||i===5?light:nickel,loops[4],face);
  })
}
