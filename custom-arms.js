// Local +Z follows a gun bore. Hardpoint geometry is
// baked in the parent frame, just like the original moving rails and rotors.
export function customArms({type,root,bake,mat,glow,rib,fin,pin,bolt,halo,colors,P,S,A,L,M,metal,nickel,graphite,voidMetal}){
  if(![1,4,5].includes(type))return;
  const part=n=>root.getObjectByName(n);
  const tau=2*Math.PI,c=Math.cos,s=Math.sin;
  const pale=mat(0xd8d6c9,.44,.29),copper=mat(0xd5934d,.57,.29);
  const hot=glow([0xffe6a5,0xb1e4ff,0,0,0xffadab,0xadffe4][type],1.54);
  // Turned metal and chamfered housings share a section builder. An open
  // profile leaves the interior clear for the existing emissive cores.
  function section(g,x,y,n,rows,angle=0,closed=false){
    const count=n||8,co=c(angle),si=s(angle);
    const oct=[[1,.6],[.6,1],[-.6,1],[-1,.6],[-1,-.6],[-.6,-1],[.6,-1],[1,-.6]];
    let prior;
    for(const [m,z,w,h=w,dx=0,dy=0] of rows){
      const next=[];
      for(let j=0;j<count;j++){
        const [a,b]=n?[c(tau*j/n),s(tau*j/n)]:oct[j];
        const u=dx+a*w,v=dy+b*h;
        next.push([x+co*u-si*v,y+si*u+co*v,z]);
      }
      if(!prior&&closed){
        const ix=[];
        for(let j=2;j<count;j++)ix.push(0,j,j-1);
        bake(g,rows[1][0],next,ix);
      }
      if(prior){
        const ix=[];
        for(let j=0;j<count;j++){
          const k=(j+1)%count;
          ix.push(j,k,j+count,j+count,k,k+count);
        }
        bake(g,m,prior.concat(next),ix);
      }
      prior=next;
    }
    if(closed){
      const ix=[];
      for(let j=2;j<count;j++)ix.push(0,j-1,j);
      bake(g,rows.at(-1)[0],prior,ix);
    }
  }
  const both=[-1,1];
  const gun=part('weapon');
  if(type===1||type===5){
    const {enamel,shade,ink,gold,rim,jewel,glint}=colors;
    const axis=(m,z,r,w)=>pin(gun,m,0,-.018,z,r*2,w,r*2,Math.PI/2);
    axis(ink,0,.084,.698);
    for(const d of both){
      axis(gold,.297*d,.125,.056);
      axis(shade,.348*d,.109,.047);
      axis(rim,.373*d,.078,.019)
    }
    section(gun,0,-.018,8,[[null,-.51,.012],[gold,-.45,.084],[jewel,-.376,.075]],0,true);
    if(type===1){
      // Bastion's ignition key has a fluted cap and an inset blue lens.
      section(gun,0,-.018,12,[
        [null,.366,.084],[metal,.391,.134],[enamel,.419,.167],
        [gold,.444,.173],[shade,.566,.166],[rim,.589,.151],
        [ink,.595,.099],[jewel,.649,.078],[glint,.685,.012]
      ],0,true);
      for(let j=0;j<6;j++){
        const a=j*tau/6;
        rib(gun,gold,c(a)*.16,s(a)*.16-.018,.505,.038,.049,.134,0,0,a);
        rib(gun,jewel,c(a)*.162,s(a)*.162-.018,.507,.047,.017,.069,0,0,a)
      }
    }else{
      // Atlas directs the orbiting drones with a double gimbal.
      const z=.657;
      axis(gold,.412,.068,.132);
      halo(gun,gold,0,-.018,z,.226,.029,.36,Math.PI/2);
      halo(gun,rim,0,-.018,z,.181,.015,0,.55);
      section(gun,0,-.018,6,[[null,.498,.004],[jewel,.656,.089],[glint,.675,.079],[jewel,.817,.003]],.32,true);
      for(const d of both)fin(gun,gold,0,-.018+d*.196,z,.012,-.018+d*.259,.846,.088,.069,.41)
    }
  }
  for(const side of both){
    const g=part('hardware'+side);
    if(type===1){
      // Recoil slides. The raised split jaws frame the muzzle, never
      // crossing its aperture. Pale edges distinguish each rail from above.
      const x=.468*side,y=side===1?.925:.804,z=side===1?3.357:2.848;
      section(g,x,y,0,[
        [null,z-.409,.301,.209],[S,z-.253,.375,.26],
        [P,z+.048,.372,.27],[metal,z+.133,.354,.251],
        [S,z+.204,.322,.223],[A,z+.215,.27,.182],
        [voidMetal,z+.172,.18,.155]
      ]);
      for(const d of both){
        section(g,x+d*.207,y,0,[
          [null,.737,.148,.052,0,.221],
          [P,1.177,.159,.069,0,.238],
          [S,z-.732,.129,.044,0,.249],
          [M,z-.235,.071,.032,0,.241]
        ],0,true);
        rib(g,L,x+d*.19,y+.301,1.478,.039,.025,.913,.014);
        rib(g,hot,x+d*.229,y,z+.218,.023,.144,.016);
        for(const k of both)bolt(g,x+d*.292,y+.152*k,z+.201,.029,nickel,1);
        // Deep cooling vanes at the base read from the chase camera.
        fin(g,S,x+d*.224,y+.146,-1.189,x+d*.353,y+.497,.846,.269,.482,.45);
        fin(g,A,x+d*.227,y+.239,-1.257,x+d*.352,y+.517,.821,.115,.178,.4);
        rib(g,S,x+d*.247,y-.166,-1.287,.104,.081,.243,0,0,-d*.62);
        rib(g,L,x+d*.247,y-.166,-1.416,.067,.029,.02,0,0,-d*.62);
      }
      section(g,x,y,12,[
        [null,-1.421,.127],[A,-1.439,.165],[S,-1.416,.202],[metal,-1.37,.204]
      ]);
      for(let j=0;j<4;j++)rib(g,metal,x,y-.29,-.846+j*.174,.29,.041,.079,-.22);
    }else if(type===4){
      // Cerise five-barrel rotor. Ferrules and heat sinks share the rotating
      // spindle, while the fan, cowling and release latches stay on the wrist.
      const hand=part(side>0?'weapon':'weaponL'),x=.19*side,y=-.063;
      section(g,x,y,15,[
        [null,1.507,.328],[graphite,1.559,.369],[P,1.677,.376],
        [copper,1.703,.371],[S,1.789,.343],[metal,1.807,.311]
      ]);
      section(g,x,y,15,[
        [null,.828,.331],[graphite,.942,.367],[A,.979,.355],[S,1.029,.302]
      ]);
      for(let j=0;j<5;j++){
        const a=tau*j/5,dx=c(a),dy=s(a);
        section(g,x+dx*.201,y+dy*.201,8,[
          [null,1.797,.089],[metal,1.892,.107],
          [nickel,1.936,.092],[graphite,1.962,.071]
        ]);
        rib(g,P,x+dx*.328,y+dy*.328,1.329,.048,.076,.639,0,0,a);
        rib(g,L,x+dx*.366,y+dy*.366,1.626,.026,.087,.063,0,0,a);
        rib(hand,A,x+dx*.235,y+dy*.235,-.643,.051,.137,.149,0,0,a+.28);
      }
      section(hand,x,y,15,[
        [null,-.75,.095],[A,-.756,.146],[S,-.729,.194],
        [metal,-.671,.211]
      ]);
      section(hand,x,y,15,[
        [null,-.61,.318],[graphite,-.573,.39],[P,-.496,.394],
        [S,-.446,.355]
      ]);
      for(const d of both){
        fin(hand,P,x+side*.204,y+d*.21,-.472,x+side*.362,y+d*.275,.925,.242,.338,.51);
        fin(hand,nickel,x+side*.289,y+d*.267,-.492,x+side*.43,y+d*.297,.787,.071,.162,.39);
      }
    }else{
      // Seeker pod. The paired, recurved vanes keep clear space within
      // the launch ring. Both the sight and the rear iris move with the pod.
      const x=side*1.036,y=.556,z=-.658;
      for(const f of both){
        const front=f===1;
        const face=[
          [null,.256,.171],[S,.337,.207],[A,.374,.182],
          [graphite,.401,.15],[L,.407,.107],[voidMetal,.39,.079]
        ];
        const rows=face.map(([m,t,r])=>[m,z+t*f,r]);
        if(!front){
          rows.reverse();
          for(let i=1;i<rows.length;i++)rows[i][0]=face[face.length-i][0];
        }
        section(g,x,y,12,rows);
        pin(g,hot,x,y,z+f*.398,.099,.027,.099,Math.PI/2);
        for(const d of both){
          fin(g,P,x+d*.102,y-.281,z+f*.187,x+d*.295,y+.422,z+f*.129,.203,.232,.391,-d*.124);
          fin(g,A,x+d*.125,y-.197,z+f*.233,x+d*.296,y+.389,z+f*.187,.083,.153,.449,-d*.129);
          fin(g,L,x+d*.164,y-.097,z+f*.271,x+d*.29,y+.344,z+f*.2,.055,.089,.53,-d*.095);
        }
      }
      for(let j=0;j<6;j++){
        const a=j*tau/6,dx=c(a),dy=s(a);
        rib(g,P,x+.621*dx,y+.621*dy,z+.083,.153,.254,.059,0,0,a);
        rib(g,j%2===0?L:A,x+.62*dx,y+.62*dy,z+.116,.054,.177,.017,0,0,a);
      }
    }
  }
}
