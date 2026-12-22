// One painted, camera-independent texture for both the GL and CPU flight decks.
// Coordinates are metres, positive Z toward the initial camera.
export function makeDeck(size = 2048, canvas) {
  const surface = canvas || document.createElement('canvas');
  surface.width = surface.height = size;
  const c = surface.getContext('2d',{alpha:false});
  const PI = Math.PI, turn = 2 * PI;
  let seed = 584713;
  function random(a=0,b=1) {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return a + (b-a)*seed/4294967296;
  }
  const fill=(x,z,w,d,ink)=>{c.fillStyle=ink;c.fillRect(x,z,w,d)};
  function stroke(ink,width) {c.lineWidth=width;c.strokeStyle=ink;c.stroke()}
  function path(coords) {
    c.beginPath();c.moveTo(coords[0],coords[1]);
    for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
  }
  function line(coords,ink,width=.06){path(coords);stroke(ink,width)}
  function poly(coords,ink){path(coords);c.closePath();c.fillStyle=ink;c.fill()}
  function ring(r,w,ink,gaps=[]){
    c.beginPath();c.arc(0,0,r,0,turn);c.setLineDash(gaps);stroke(ink,w);c.setLineDash([]);
  }
  function pool(x,z,w,h,color) {
    c.save();c.translate(x,z);c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);g.addColorStop(1,'transparent');
    fill(-1,-1,2,2,g);c.restore();
  }
  const ink='#0c141e',rust='#cd7839',white='#a0b2b9',aqua='#7cd7e4',edge='#657a83';
  c.translate(size*.5,size*.5);c.scale(size/100,size/100);
  fill(-50,-50,100,100,ink);
  // Large interlocking milled panels with recessed gaskets and bevels.
  const plates=['#394956','#334251','#293847','#364454','#314251','#404e59','#2d3a47','#344555'];
  // A contact shadow beneath each plate lip and a soft north-facing highlight.
  // These gradients use local metre coordinates and are reused for every panel.
  const lip=c.createLinearGradient(0,0,0,5);
  lip.addColorStop(0,'#02091668');lip.addColorStop(.039,'#02091600');
  lip.addColorStop(.085,'#b0c4ca0e');lip.addColorStop(.51,'#b0c4ca00');
  lip.addColorStop(.84,'#0c182300');lip.addColorStop(.96,'#040e2224');
  lip.addColorStop(1,'#01040c89');
  const side=c.createLinearGradient(0,0,8,0);
  side.addColorStop(0,'#06091474');side.addColorStop(.041,'#06091400');
  side.addColorStop(.95,'#06091400');side.addColorStop(1,'#06091465');
  for(let j=-10;j<10;j++)for(let i=-7;i<7;i++){
    let x=i*8+(j&1)*4, z=j*5;
    if((x+4)**2+(z+2.5)**2>54*54)continue;
    const tone=plates[Math.floor(random(0,plates.length))];
    c.save();c.translate(x,z);
    const b=random(.18,.45);
    poly([b,.04,5.04,.04,5.43,.41,7.46,.41,7.82,.04,7.96,.04,7.96,4.96,3.8,4.96,3.42,5.33,1.42,5.33,1.03,4.96,.04,4.96,.04,b],tone);
    c.fillStyle=lip;c.fill();c.fillStyle=side;c.fill();
    line([.087,4.91,.087,b,b,.087,5.04,.087,5.43,.45,7.46,.45],'#70828f',.071);
    line([5.37,.59,7.48,.59,7.65,.46],'#10192796',.15);
    fill(5.5,.52,1.76,.074,'#748591b8');
    line([1.04,4.925,1.42,5.295,3.42,5.295,3.8,4.925,7.92,4.925,7.92,.06],'#1c2936',.077);
    fill(.16,.53,.15,.36,ink);fill(7.65,4.07,.17,.36,ink);
    fill(.16,.88,.15,.075,edge);fill(7.65,4.42,.17,.075,edge);
    if((i+j)%3===0){
      // Oval access locks and a recessed service latch.
      fill(5.66,3.7,1.83,.45,'#0f1c28');
      fill(5.75,3.78,1.65,.33,'#485b68');
      fill(6.04,3.82,1.11,.18,'#1b2a39');
      fill(5.9,3.86,.09,.09,'#718494');fill(7.2,3.86,.09,.09,'#718494');
      fill(5.66,4.15,1.83,.061,'#647989');
    }
    fill(.29,4.68,.2,.106,'#1a2530');fill(4.64,.23,.2,.1,'#1a2530');
    if(random()<.32){
      fill(.55,.32,1.91,.52,'#2a3b4a');
      for(let q=0;q<8;q++)fill(.66+q*.212,.37,.124,.36,'#141d26');
      fill(.55,.84,1.91,.04,edge);
    } else if(random()<.45) {
      fill(.51,.43,1.43,.086,'#647586');fill(.51,.65,.39,.072,'#77848d');
    }
    if(random()<.62){
      const l=random(2.1,4.62);
      line([7.6,4.37,l+.41,4.37,l,3.95,l,3.7],'#25323f',.046);
      for(let q=0;q<3;q++)fill(6.58+q*.36,4.55,.2,.058,'#93a1a2');
    }
    c.restore();
  }
  // Soft low frequency grain, machine oil, and patches of discoloration.
  const grain=document.createElement('canvas');grain.width=grain.height=256;
  const g=grain.getContext('2d');const dust=g.createImageData(256,256);
  for(let i=0;i<dust.data.length;i+=4){
    const v=random()<.49?255:0;
    dust.data[i]=dust.data[i+1]=dust.data[i+2]=v;
    dust.data[i+3]=random(0,v?30:105);
  }
  g.putImageData(dust,0,0);
  c.globalAlpha=.48;c.drawImage(grain,-50,-50,100,100);c.globalAlpha=1;
  for(let i=0;i<60;i++)pool(random(-45,45),random(-45,45),random(1,7),random(2,11),'#050f1b44');
  // Inlaid cable channel. Narrow core and broader bounced light remain readable far downrange.
  function channel(x,z,len,hot) {
    const beam=hot?'#efbe7b':aqua;
    fill(x-.55,z,1.1,len,'#07142473');
    fill(x-.38,z,.76,len,'#0c1923');fill(x-.42,z,.045,len,edge);fill(x+.4,z,.05,len,'#738594');
    fill(x-.24,z,.48,len,'#213340');
    const g=c.createLinearGradient(x-1.34,0,x+1.34,0);
    const tint=hot?'#cd793d':'#259bbd';
    g.addColorStop(0,tint+'00');g.addColorStop(.41,tint+'4b');g.addColorStop(.5,tint+'83');g.addColorStop(.59,tint+'46');g.addColorStop(1,tint+'00');
    const n=Math.floor(len/3.5),step=len/n;
    for(let i=0;i<n;i++){
      const top=z+i*step;
      fill(x-.35,top+.08,.7,.23,'#556373');fill(x-.19,top+.1,.32,.14,'#1b2736');
      if(i%4===3){
        for(let j=0;j<11;j++)fill(x-.24,top+.63+j*.222,.48,.089,ink);
      } else {
        fill(x-1.34,top+.62,2.68,step-.89,g);
        fill(x-.105,top+.67,.21,step-1.01,tint);
        fill(x-.062,top+.73,.124,step-1.13,beam);
      }
    }
  }
  for(let k=0;k<4;k++){
    c.rotate(PI/2);
    for(let s of [-1,1]){
      c.save();c.scale(s,1);
      channel(5.78,10.15,29.3,false);
      channel(21.43,10.25,23.37,true);
      line([4.85,10.6,4.85,38],white,.11);
      line([7.04,13,7.04,33.4,10.38,36.75,14.65,36.75],rust,.19);
      line([7.36,12.95,7.36,33.27,10.53,36.43,14.75,36.43],white,.05);
      for(let j=0;j<6;j++){
        const z=16.2+j*3.1;fill(4.44,z,.42,.095,white);
        fill(6.26,z,.5,.24,'#172331');
      }
      for(let j=0;j<4;j++)poly([7.67,13.7+.65*j,8.5,14.53+.65*j,8.5,14.92+.65*j,7.67,14.09+.65*j],rust);
      for(let j=0;j<3;j++)line([0,34.2+j,2.72,32.6+j],rust,.22);
      c.restore();
    }
    for(let z=17;z<32;z+=3.6)fill(-.055,z,.11,2.06,'#c2c3b3a9');
    c.save();c.translate(0,15.93);c.rotate(PI);c.scale(.82,1);
    c.font='900 3px Arial,sans-serif';c.textAlign='center';c.fillStyle='#a2afaebd';c.fillText('0'+(k+1),0,2.92);
    fill(-2.19,1.95,4.38,.083,'#334353');
    c.restore();
    for(let i=0;i<4;i++){
      const y=12+i*.2;
      line([11,y,11,y+3.8,14.44,y+7.24,18.9,y+7.24],i===0?ink:edge,i===0?.21:.047);
    }
  }
  // Recessed turntable and the protective sill around the perimeter.
  ring(9.7,2.28,ink);ring(9.68,2.09,'#4a5b68');ring(9.79,1.79,'#1a2735');
  ring(9.79,1.59,'#394655',[1.48,.16]);
  ring(9.94,.38,'#133d50');ring(9.94,.173,'#30afc7',[2.29,.3123]);ring(9.94,.093,'#7ce6f3',[2.29,.3123]);
  ring(8.27,.15,white,[1.74,.425]);ring(7.98,.059,white);
  ring(3,.083,'#bbc8c1ab');ring(2.84,.06,'#909ba5ce');
  ring(31,.09,'#99acb8',[1.72,.34]);ring(39.82,.08,'#ffb05c');ring(40,.15,rust);
  ring(41.2,1.1,'#111d29');ring(41.2,1,'#d58f47',[.46,.48]);ring(42.12,.24,white);
  ring(45,2.1,'#121e2a');ring(45,1.8,'#475869',[3.55,.38]);ring(45,.37,'#0a263c');
  ring(45,.12,aqua,[2.59,1.337]);ring(48,1.22,'#485661');
  for(let i=0;i<144;i++){
    c.rotate(turn/144);
    fill(-.048,38.72,.096,i%6?.36:.87,'#819bac');
    if(i%3===0)fill(-.048,8.89,.096,.56,'#f8bc73');
    if(i%6===0)fill(-.52,10.31,1.04,.19,'#192533');
    if(i%24===0)pool(0,44,3.6,3.3,'#70edff59');
  }
  // Flush cargo anchors, captive bolts and high-visibility service marks.
  // A single repeating stamping gives the bays consistent hardware scale.
  function anchor(){
    poly([-.69,-.54,.69,-.54,.84,-.39,.84,.4,.69,.55,-.69,.55,-.84,.4,-.84,-.39],'#111b26');
    line([-.69,.58,.68,.58,.88,.36,.88,-.39],'#688091',.086);
    fill(-.64,-.39,1.28,.74,'#2a3540');
    fill(-.49,-.31,.98,.53,'#10161f');
    fill(-.48,-.15,.96,.24,'#526572');fill(-.48,-.15,.96,.076,'#9ca9ad');
    for(const x of [-.64,.54])for(const z of [-.37,.22]){
      fill(x,z,.112,.125,'#121921');fill(x,z+.09,.112,.057,'#8b9699');
    }
  }
  for(let i=0;i<4;i++){
    c.rotate(PI/2);
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      for(let z=12;z<38;z+=6){
        c.save();c.translate(3.46,z);c.rotate(PI/2);anchor();c.restore();
        fill(3.08,z+1.12,.7,.09,'#8ca5af99');
        fill(3.08,z+1.32,.37,.09,'#769ba987');
      }
      c.save();c.translate(14,21);
      fill(-3,-1.44,6,2.88,'#101925');fill(-2.87,-1.31,5.74,2.62,'#3c4d60');
      fill(-2.58,-1.14,5.16,2.28,'#0a1420');
      for(let k=0;k<13;k++){
        const x=-2.54+k*.393;
        fill(x,-1.03,.2,2.06,'#344254');fill(x,-1.03,.066,2.06,'#798892');
      }
      for(let k=0;k<8;k++){
        const x=-2.85+k*.72;
        poly([x,1.6,x+.47,1.6,x+.79,1.96,x+.32,1.96],'#b67737');
      }
      c.restore();c.restore();
    }
  }
  for(let i=0;i<12;i++){
    c.rotate(turn/12);
    c.save();c.translate(0,6.88);anchor();c.restore();
    fill(-.072,3.1,.144,i%3===0?1.22:.46,'#a8b6bc9f');
    for(let k=0;k<6;k++)fill(-.57+k*.2,5.91,.096,.17,k===0?'#efad5b':'#94acb57d');
    line([-.81,7.42,-.81,7.6,.81,7.6,.81,7.42],'#8497a4',.075);
  }
  // Scorched clusters and torn paint at impact sites.
  for(let j=0;j<14;j++){
    const a=random(0,turn),r=random(8,36);
    c.save();c.rotate(a);c.translate(r,0);
    const k=random(.55,1.8);c.scale(k,k);
    pool(0,0,2.89,2.4,'#0f141eaf');pool(0,0,1.33,.99,'#070916d9');
    c.beginPath();for(let i=0;i<37;i++){
      const a=random(0,turn),x=Math.cos(a),z=Math.sin(a),r=random(.42,2.25);
      c.moveTo(x*.2,z*.2);c.lineTo(r*x,r*z);
    }stroke('#131e2b77',.072);
    for(let i=0;i<6;i++)fill(random(-.55,.55),random(-.55,.55),.081,.072,'#ff985d87');
    c.restore();
  }
  // Brushed highlights and longitudinal grooves.
  for(const ink of ['#c1dae023','#090f183b','#19233452']){
    c.beginPath();
    for(let i=0,n=size<=1024?970:1800;i<n;i++){
      const x=random(-49,49),y=random(-49,49),len=random(.09,2.4);
      c.moveTo(x,y);c.lineTo(x+len,y+random(-.062,.06));
    }
    stroke(ink,size<=1024?.057:.042);
  }
  // Narrow paired scuffs left by heavy landings, with irregular breaks.
  for(let sign of [-1,1]){
    c.save();c.scale(sign,1);
    for(let j=0;j<3;j++){
      c.setLineDash([.4, .12, 2.32, .09, 1.5, .63]);
      c.lineDashOffset=random(.03,3.1);
      line([2.42+j*.16,-29.6,2.17+j*.16,-19.4,2.12+j*.16,6.33,1.87+j*.16,21.3],'#0a152252',.134);
    }
    c.restore();
  }
  // A bounded diffuse reflection retains panel relief under the warm key light.
  c.save();c.translate(-5.72,-12.5);c.rotate(-.21);
  pool(0,-9,11.4,42,'#cb76512b');pool(0,-4,3.9,36,'#eba1712c');
  for(const ink of ['#dc83441c','#f6b88624','#be6d4226']){
    c.beginPath();
    for(let i=0;i<370;i++){
      const offset=(random()+random()+random()-1.5),x=offset*7.35,y=random(-33,31);
      const len=random(.44,3.5);
      c.moveTo(x-len*.5,y);c.lineTo(x+len*.5,y+len*.21);
    }
    stroke(ink,.083);
  }
  c.restore();
  const slices=size<=1024?4:8, tile=100/slices;
  c.globalAlpha=.44;
  for(let i=0;i<slices;i++)for(let j=0;j<slices;j++)c.drawImage(grain,i*tile-50,j*tile-50,tile,tile);
  c.globalAlpha=1;c.resetTransform();
  return surface;
}
