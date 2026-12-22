// A single deterministic, metre-scaled albedo per field. The software renderer
// uses the same artwork and mip chain as the ground underneath the PBR shader.
const { PI, sin, cos } = Math, TAU = PI * 2;
export function zoneGround(zone,size,canvas) {
  const surface=canvas||document.createElement('canvas');
  surface.width=surface.height=size;
  const c=surface.getContext('2d',{alpha:false});
  c.translate(size/2,size/2);
  c.scale(size/100,size/100);
  c.lineJoin='round';
  let seed=3187*zone;
  function r(a=0,b=1){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return a+(b-a)*seed/4294967296;
  }
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function path(p){
    c.beginPath();c.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  }
  function stroke(color,width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
  function line(p,color,width){path(p);stroke(color,width)}
  function plate(p,color,border,w=.075){
    path(p);c.closePath();c.fillStyle=color;c.fill();
    if(border)stroke(border,w);
  }
  function arc(rad,width,color,a=0,b=TAU,x=0,y=0){
    c.beginPath();c.arc(x,y,rad,a,b);stroke(color,width);
  }
  function soft(x,y,w,h,color,angle=0){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    rect(-1,-1,2,2,g);c.restore();
  }
  function polar(n,draw){
    c.save();
    for(let i=0;i<n;i++){draw(i);c.rotate(TAU/n)}
    c.restore();
  }
  // Reuse a tiny noise tile at three scales. This keeps detail on sloping
  // surfaces without generating a full-resolution ImageData per octave.
  const tile=document.createElement('canvas');
  tile.width=tile.height=256;
  const paper=tile.getContext('2d'),pixels=paper.createImageData(256,256);
  for(let i=0;i<pixels.data.length;i+=4){
    const v=r()<.59?0:255;
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;
    pixels.data[i+3]=r(0,v?62:110);
  }
  paper.putImageData(pixels,0,0);
  function noise(repeat,alpha){
    const step=100/repeat;
    c.globalAlpha=alpha;
    for(let i=0;i<repeat;i++)for(let j=0;j<repeat;j++)c.drawImage(tile,i*step-50,j*step-50,step,step);
    c.globalAlpha=1;
  }
  function scatter(n,color,w,h){
    c.fillStyle=color;
    for(let i=0;i<n;i++)c.fillRect(r(-49,49),r(-49,49),r(.035,w),r(.025,h));
  }
  // Parallel tread impressions are laid along a warped spine. The upper
  // ridge catches sunlight on one side; the central cleats stay unlit.
  function tracks(cx,angle,span,moon=false){
    c.save();c.translate(cx,0);c.rotate(angle);
    const bend=y=>4.3*sin(y*.074)+1.9*cos(y*.119);
    const pitch=moon?.26:.47,width=moon?.44:1.05;
    for(const sign of [-1,1]){
      const p=[];
      for(let y=-65;y<=65;y+=.5)p.push(bend(y)+sign*span,y);
      line(p,moon?'#0a152340':'#421d2259',width*1.28);
      line(p,moon?'#788192b0':'#dda47570',width*.78);
      const ridges=[];
      c.beginPath();
      for(let y=-65;y<65;y+=pitch){
        if(r()<.076)continue;
        const x=bend(y)+sign*span,w=width*.5;
        const slope=bend(y+.5)-bend(y-.5);
        ridges.push([x-w,y+slope*w,x,y+.28*pitch,x+w,y-slope*w]);
        c.moveTo(x-w,y+slope*w);c.lineTo(x,y+.28*pitch);c.lineTo(x+w,y-slope*w);
      }
      stroke(moon?'#1d263cbf':'#45242bc0',pitch*.44);
      c.save();c.translate(0,-pitch*.26);c.beginPath();
      for(const [a,b,d,e,f,g] of ridges){c.moveTo(a,b);c.lineTo(d,e);c.lineTo(f,g)}
      stroke(moon?'#b0b8ca98':'#f9bf797e',pitch*.185);c.restore();
    }
    c.restore();
  }
  function rubble(moon){
    // Chip clusters with offset contact shadows on the lee side.
    const dark=moon?'#171928':'#53303a',mid=moon?'#444657':'#955440',top=moon?'#a1adbf':'#d89865';
    for(let i=0;i<120;i++){
      const x=r(-45,45),y=r(-45,45);
      for(let j=0;j<7;j++){
        const k=r(.04,j===0?.56:.23),u=x+r(-2,2),v=y+r(-1,1);
        rect(u+.1*k,v+.24*k,1.8*k,.79*k,dark+'96');
        plate([u-k,v,u-.72*k,v-.58*k,u+.03*k,v-.74*k,u+k,v,u+.4*k,v+.81*k,u-.6*k,v+.54*k],mid,dark,.06);
        line([u-k,v,u-.72*k,v-.58*k,u+.03*k,v-.74*k,u+k,v],top+'cf',.08);
      }
    }
  }
  function canyon(){
    rect(-50,-50,100,100,'#a35e40');
    for(let j=0;j<310;j++)soft(r(-49,49),r(-48,48),r(2,18),r(.4,5),j%3?'#ffd09256':'#402536ae',r(-.42,.26));
    // Fine aeolian ridges follow wind rather than the map axes.
    c.save();c.rotate(-.21);
    for(let j=0;j<132;j++){
      const x=r(-56,56),y=r(-56,56),length=r(4,18);
      for(let v=0;v<9;v++){
        const p=[],offset=r(-3,2);
        for(let k=0;k<=18;k++){
          const u=x+offset+length*k/18;
          p.push(u,y+v*.36+.44*sin(.46*u+y*.54+v*.09)+.14*cos(.79*u+v*.16));
        }
        line(p,'#40203130',.15);
        c.translate(0,-.105);line(p,'#fed29647',.087);c.translate(0,.105);
      }
    }
    c.restore();
    // Dry washes with receding terraces of exposed red clay.
    for(let j=0;j<2;j++){
      const p=[];
      for(let v=-54;v<=54;v+=.58){
        const y=v+j*8;
        p.push(31*j-19+6.6*sin(y*.084)+1.14*cos(y*.46)+r(-.66,.66),v);
      }
      for(const [w,color] of [[12,'#3b213337'],[10,'#d18d6299'],[9.5,'#42253550'],[7.9,'#6e4344ac'],[7.4,'#4f3440b0'],[6.7,'#9d5942'],[4,'#b1704e'],[2.3,'#d5966159']])line(p,color,w);
    }
    noise(1,.38);tracks(-3,-.49,1.44);tracks(21,.85,1.49);
    // Wrecks sit partly under sand. Torn sheet metal retains cooling slots,
    // recessed bolts and remnants of the former hazard paint.
    for(let j=0;j<14;j++){
      c.save();c.rotate(j*2.4);c.translate(0,r(j%3?29:10,43));c.rotate(r(-.97,.92));
      soft(0,.6,9,4,'#302231cb');
      for(let k=0;k<(j%3?3:1);k++){
        const w=r(1.4,3.9),h=r(2.6,6.3);
        c.rotate(r(-.17,.17));
        const edge=[0,.24,.29,0,w,0,w,h*.69,w*.7,h,w*.4,h-.4,0,h];
        plate(edge,'#5b4642','#302936',.14);
        line([0,h,0,.28,.34,.05,w,.05],'#c29c7b',.13);
        rect(.29,.28,w-.48,h*.58,'#3f3840');
        for(let q=1;q<=6;q++)rect(.45,.26+q*h*.078,w-.84,.11,q===1?'#997560':'#211e27');
        rect(.21,.35,.12,h*.62,'#a8795b');
        for(let t=0;t<4;t++)rect(.5+t*.2,.65*h,.12,.2,'#c7834b');
        soft(w*.54,h,4.1,2.1,'#bc7852');c.translate(-w,0);
      }
      c.restore();
    }
    for(let j=0;j<235;j++)soft(r(-49,49),r(-48,48),r(1,11),r(.4,3.1),j%3?'#ebb16b7f':'#5333379e',r(-.48,.15));
    rubble(false);scatter(2700,'#33162360',.17,.12);
    scatter(1900,'#f9c9886d',.22,.066);
    noise(3,.23);noise(size<=1024?4:8,.5);
    arc(44,.21,'#5633339d');
    polar(60,i=>{
      rect(-.12,43.25,.24,.85,'#ffddaa');
      if(i%3===0)rect(-.5,44.17,1,.32,'#4a3331');
    });
  }
  function carrier(){
    const dark='#081823',teal='#3b6772',lamp='#7ef9fc',paint='#adcad0',orange='#ef9b47';
    rect(-50,-50,100,100,dark);
    const colors=['#234150','#325564','#294b57','#354e5e','#243e4d'];
    for(let j=-8;j<8;j++)for(let i=-9;i<9;i++){
      const x=i*6+(j&1?3:0),z=j*7;
      if(x*x+z*z>55*55)continue;
      c.save();c.translate(x,z);
      rect(.04,.04,5.93,6.93,colors[Math.floor(r(0,5))]);
      line([.11,6.93,.11,.14,5.96,.14],'#8ba1ab83',.073);
      line([5.85,.25,5.85,6.86,.22,6.86],'#0e1c2aaf',.12);
      for(const u of [.48,5.46])for(const v of [.47,6.5]){
        rect(u-.15,v-.15,.3,.3,'#4a6876');rect(u-.12,v-.11,.24,.24,dark);
        rect(u-.08,v-.07,.16,.088,'#7f979d');
      }
      if((i+j)%3===0){
        rect(1.3,.41,2.8,.71,'#152533');
        for(let k=0;k<8;k++)rect(1.45+k*.32,.53,.18,.51,'#4a6674');
        rect(1.3,1.11,2.8,.07,'#7898a0');
      }
      c.restore();
    }
    // Launch rails, taxiway and arresting wires.
    for(const sign of [-1,1]){
      const x=sign*9;
      rect(x-1,-50,2,100,dark);
      for(const side of [-1,1]){
        rect(x+.72*side-.08,-50,.16,100,'#5f7881');
        rect(x+1.55*side-.1,-50,.2,100,paint);
      }
      rect(x-.44,-50,.88,100,'#344852');rect(x-.18,-50,.36,100,dark);
      for(let j=-48;j<49;j+=3){
        rect(x-.74,j,1.48,.12,'#839f9f');
        rect(x-.11,j+.27,.22,1.72,lamp);
        soft(x,j+.83,1.38,3.61,'#2af7ff85');
      }
      for(let j=-4;j<=4;j++){
        const z=8*j;
        rect(sign*13-.6,z,1.2,.27,orange);
        rect(sign*13-.33,z+.6,.66,.12,orange);
        rect(sign*13-.33,z+.92,.66,.12,orange);
        if(j%2)line([x-2,z+.1,x,z-1,x+2,z+.1],paint,.24);
      }
    }
    for(let j=-8;j<=8;j++)rect(-.28,j*6-1.45,.56,2.9,paint);
    for(let j=0;j<3;j++){
      const z=25+j*2.35;
      rect(-12,z,24,.31,dark);rect(-12,z+.22,24,.095,'#6c8691');
      for(const sign of [-1,1])rect(sign*11.66-.32,z-.38,.64,1.16,'#b8783c');
    }
    for(const side of [-1,1]){
      c.save();c.translate(side*25,side*8);c.rotate(.2);
      arc(10.21,.28,paint);arc(9.66,.1,dark);
      arc(11.02,.48,dark);arc(11.1,.1,'#799da7');
      polar(36,i=>{
        if(i%3===0){
          rect(-.58,10.85,1.16,.27,i%6?lamp:orange);
          soft(0,10.94,1.4,2.1,i%6?'#17eafa84':'#f7a7337e');
        }
        rect(-.077,9.63,.15,i%9?.44:1.31,paint);
      });
      // Stencilled recovery-pad H with deliberate gaps.
      for(const s of [-1,1]){
        rect(3*s-.61,-4.4,1.22,8.8,orange);
        rect(s===1?.12:-2.3,-.51,2.18,1.02,orange);
      }
      c.restore();
    }
    // Rubber skid deposits break up the clean stripes.
    for(let i=0;i<29;i++){
      c.save();c.translate(r(-12,12),r(-46,37));c.rotate(r(-.066,.07));
      rect(0,0,r(.1,.49),r(3,19),'#0713218e');rect(.46,0,.12,r(2,6),'#05132167');
      c.restore();
    }
    noise(1,.19);noise(3,.21);
    // Broken reflections under water films; directional glints are baked
    // into the colour texture so they survive software rendering.
    for(let i=0;i<275;i++){
      const x=r(-45,45),y=r(-45,45),w=r(.5,5.1);
      soft(x,y,w,r(.5,7),i%2?'#0220348f':'#569ba750');
      if(i%3===0)arc(r(.16,.62),.05,'#9dbed575',r(0,1.9),r(2.6,5.7),x,y);
    }
    for(const x of [-9,9,27,-24]){
      soft(x,3,5.3,48,'#54d4ed3e');
      for(let j=0;j<155;j++){
        const u=x+(r()+r()-1)*3,v=r(-47,47);
        rect(u,v,r(.08,1.5),r(.042,.13),'#77cff062');
      }
    }
    for(const ink of ['#07131f55','#adc5cf35']){
      c.beginPath();
      for(let i=0;i<1750;i++){
        const x=r(-49,49),y=r(-49,49);c.moveTo(x,y);c.lineTo(x+r(.11,2.7),y+r(-.056,.056));
      }
      stroke(ink,.054);
    }
    arc(43.4,.22,orange);arc(45.4,2.8,'#122736');arc(46.93,.085,'#6d95a1');
    arc(48.32,1.45,'#122736');
    polar(180,i=>{
      rect(-.57,44.21,1.14,2.36,teal);
      rect(-.56,44.37,1.12,1.74,'#1a3544');
      rect(-.42,45.41,.84,.32,i%5===0?orange:lamp);
      if(i%5===0)soft(0,45.55,1.25,2.2,'#ffc7758a');
      rect(-.31,43,.62,.29,paint);
    });
    noise(size<=1024?4:8,.27);
  }
  function moon(){
    rect(-50,-50,100,100,'#5c6173');
    for(let i=0;i<230;i++)soft(r(-47,47),r(-47,47),r(1.8,15),r(2,13),i%2?'#9c9ba77d':'#1c233cb5');
    noise(1,.47);noise(2,.28);
    function crater(x,y,k){
      c.save();c.translate(x,y);c.scale(k,k);
      if(k>1.3){
        c.beginPath();
        for(let j=0;j<84;j++){
          const a=r(0,TAU),near=r(.85,1.2),far=r(1.35,2.27);
          c.moveTo(near*sin(a),near*cos(a));c.lineTo(far*sin(a),far*cos(a));
        }
        stroke('#c8ceda34',.027);
      }
      // Inverted shading on the inner bowl sets it below the ejecta rim.
      soft(0,0,1.52,1.52,'#c2c5ce70');
      for(const [radius,offset,stops] of [
        [1.1,-.46,['#c0c4ca','#858795','#323446']],
        [.927,.48,['#a9abb8','#464b5a','#141b2b']]
      ]){
        const g=c.createLinearGradient(-.58,-.85,.58,.85);
        for(let j=0;j<3;j++)g.addColorStop(j===1?.5+offset*.66:j*.5,stops[j]);
        const p=[];
        for(let i=0;i<23;i++){
          const a=i*TAU/23,d=radius*r(.954,1.046);p.push(d*sin(a),d*cos(a));
        }
        plate(p,g);
      }
      soft(-.21,-.24,.89,.69,'#080f22b3',-.36);
      arc(.99,.041,'#d8e5eea6',3.16,4.93);
      arc(.818,.051,'#e7e9fa73',.23,1.79);
      c.restore();
    }
    for(const p of [[-21,-17,7.6],[19,-25,4.2],[3,15,5],[1.5,27,2.9],[-30,19,3.1],[33,9,8.8],[37,-6,3],[-7,-35,5.4],[-15,29,4.4],[9,-12,2.53]])crater(...p);
    for(let i=0;i<145;i++)crater(r(-47,47),r(-47,47),r(.18,1.35));
    tracks(5,.69,.9,true);tracks(-22,-.36,.93,true);
    rubble(true);
    scatter(3200,'#1016296e',.17,.14);scatter(2100,'#efeeef95',.146,.075);
    // Three foundations and an underground power conduit route back
    // toward the observatory. Amber datum marks line each junction.
    polar(3,()=>{
      c.save();c.rotate(.23);
      const amber='#f3af50',ice='#ddeaf4';
      for(const sign of [-1,1]){
        const x=sign*1.14;
        rect(x-.33,7,.66,39,'#14192ad6');rect(x-.22,7,.44,39,'#6a778a');rect(x-.08,7,.16,39,'#231f2e');
        rect(x-.19,8,.074,37,ice);
        for(let i=9;i<45;i+=3.1){
          rect(x-.42,i,.84,.47,'#343a50');
          rect(x-.28,i+.074,.56,.17,amber);
        }
      }
      c.translate(0,27);
      const pad=[];
      for(let i=0;i<8;i++)pad.push(5.4*sin((i+.5)*TAU/8),5.4*cos((i+.5)*TAU/8));
      plate(pad,'#414756','#222739',.6);plate(pad,'#262d3e','#888d9b',.16);
      arc(4.43,.16,'#606c81');arc(4.05,.071,amber);
      arc(2.84,1.6,'#4b5264');arc(1.9,.083,ice);
      polar(16,i=>{
        rect(-.095,2,.19,1.72,'#191f32');
        rect(-.25,4.46,.5,.32,i%2?ice:amber);
        if(i%4===0){rect(-.36,2.32,.72,.31,amber);soft(0,3,.89,1.28,'#fbb14e7c')}
      });
      c.restore();
    });
    arc(5.6,.19,'#dfbf86');arc(6.53,.09,'#e6eeffd4');
    arc(43.55,.11,'#bcc4cc99');
    polar(72,i=>{
      rect(-.08,4.8,.16,i%6?.51:1.46,i%6?'#d7d8de': '#f7b850');
      if(i%3===0){
        rect(-.47,42.67,.94,1.88,'#1a2136');rect(-.34,42.82,.68,1.63,'#667484');
        rect(-.31,43.02,.62,.42,'#ffc265');soft(0,43.2,.96,1.61,'#ffb1478a');
      }
    });
    noise(size<=1024?4:8,.51);
  }
  function rift(){
    const black='#100f21',gold='#c39764',pale='#ead3a8',light='#c79bff',violet='#7043bd';
    rect(-50,-50,100,100,black);
    // The mosaic is cut into offset annular wedges with a gold bevel only
    // on the narrow lip facing inward. Very fine streaks run across slabs.
    const stone=['#2c2547','#302944','#211f36','#261f3a','#36284d'];
    for(let j=0;j<10;j++){
      const n=8+j*4,d=TAU/n,rad=5*j;
      c.rotate(d*.5);
      polar(n,()=>{
        c.beginPath();c.arc(0,0,rad+4.94,.003,d-.003);
        c.arc(0,0,rad+.045,d-.003,.003,true);c.closePath();
        c.fillStyle=stone[Math.floor(r(0,stone.length))];c.fill();
        arc(rad+.17,.057,'#8a769654',.006,d-.006);
      });
    }
    for(let i=0;i<165;i++)soft(r(-49,49),r(-48,48),r(1,14),r(.4,4),i%2?'#1a0b2aae':'#80639648',-.52);
    for(let i=0;i<120;i++){
      const p=[];let x=r(-53,43),y=r(-50,50);
      for(let k=0;k<24;k++){p.push(x,y);x+=r(.09,.86);y+=r(-.65,.17)}
      line(p,'#130d2988',.12);line(p,'#987bb03d',.055);
    }
    noise(1,.14);
    // A break in each polished channel reveals the light below the stone.
    for(const rad of [8.45,17.28,31.65,42.78,47.83]){
      arc(rad,.95,black);arc(rad+.49,.094,gold);arc(rad-.49,.089,gold);
      arc(rad,.56,'#55339c');arc(rad,.23,'#9660ed');
      arc(rad,.105,light);
    }
    for(const rad of [11.6,22.5,34.6,39.48]){
      arc(rad,.28,black);arc(rad,.074,gold);
    }
    polar(12,i=>{
      // Meridian needles and faceted crown settings.
      plate([0,3,-1,8.3,0,15.94,1,8.3],black,gold,.142);
      plate([0,4.2,-.52,8.3,0,14.2,.52,8.3],violet,light,.08);
      plate([0,4.2,-.52,8.3,0,9.32],'#dacaff');
      soft(0,8.3,1.8,5.5,'#ac6bff84');
      for(const s of [-1,1]){
        line([s*.3,15,s*2.75,20,s*1.57,24.3,s*.14,26.75],gold,.105);
        line([s*1.32,21.5,s*3.1,24.7,s*.24,30.1],'#a28966',.086);
        line([s*.5,39.51,s*1.2,37.12,s*1.96,36.88,s*2.1,34.68],pale,.09);
      }
      plate([0,18,-1.3,20.4,0,24,1.3,20.4],black,gold,.15);
      plate([0,19,-.64,20.4,0,22.69,.64,20.4],violet,light,.082);
      soft(0,20.53,1.56,2.81,'#d184ffd8');
      arc(1.57,.22,black,0,TAU,0,31.62);arc(1.62,.102,gold,0,TAU,0,31.62);
      arc(1.05,.16,light,0,TAU,0,31.62);soft(0,31.62,3.3,3.3,'#9344ff7e');
      plate([0,30.47,-.68,31.62,0,32.8,.68,31.62],i%3?gold:pale,black,.064);
    });
    polar(144,i=>{
      rect(-.054,11.67,.108,i%3?.41:.94,gold);
      rect(-.06,39.63,.12,i%6?.54:1.5,pale);
      if(i%2===0){
        rect(-.64,43.22,1.28,.2,gold);
        rect(-.54,44.51,1.08,.086,'#887359');
        c.save();c.translate(0,36.9);
        if(i%3===0)line([-.8,-.9,.72,0,-.8,.93,-.8,-.91],gold,.14);
        else line([-.92,-.86,0,.93,.85,-.86,0,0,-.92,-.86],gold,.13);
        c.restore();
      }
    });
    // Star field inlaid in black opal. Central rosette and seven deep
    // radial faults connect it to the outer spires.
    for(let j=0;j<1350;j++){
      const a=r(0,TAU),d=r(4,45),w=r(.036,.153);
      rect(d*sin(a),d*cos(a),w,w,j%4?'#ddd4ff81':'#efd695');
    }
    arc(3.67,1.67,black);arc(3,.19,gold);arc(3.95,.068,pale);
    polar(8,()=>plate([0,.34,-.55,1.71,0,3.81,.55,1.71],'#493584',gold,.092));
    soft(0,0,4,4,'#bd7affb4');arc(1.13,.123,light);
    polar(7,()=>{
      c.save();c.rotate(r(-.2,.24));
      const p=[];
      for(let j=0;j<43;j++){
        const v=46.7-.63*j,u=2.14*sin(v*.53)+.68*sin(v*1.34)+r(-.62,.62);
        p.push(u,v);
        if(j%4===0)soft(u,v,1.45,1.39,'#984ced8a');
      }
      line(p,black,.53);line(p,'#6730be',.32);line(p,'#ce9cff',.118);
      c.restore();
    });
    noise(size<=1024?4:8,.19);
  }
  if(zone===4)canyon();
  else if(zone===5)carrier();
  else if(zone===6)moon();
  else rift();
  c.resetTransform();return surface;
}
