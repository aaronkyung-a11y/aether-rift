// Paired animation cels cut into the articulated 3D sequence on the two downbeats.
export function cinematic(ctx,panel,t,index,tint){
 const {width:w,height:h}=ctx.canvas,pi=Math.PI;
 const sat=x=>Math.max(0,Math.min(1,x)),smooth=x=>sat(x)**2*(3-2*sat(x));
 const action=t>3.6,u=action?(t-3.76)/.87:t/.60;
 ctx.save();
 const bars=.055*h*(1-smooth((t-5.28)/.8));
 ctx.fillStyle='#020407';ctx.fillRect(0,0,w,bars);ctx.fillRect(0,h-bars,w,bars);
 if(panel&&u>=0&&u<1){
  const k=smooth(u/.13)*(1-smooth((u-.77)/.23));
  const slope=[-.048,.022,-.088,.053][index]*(w>h?1:2),cy=h*(action?.464:.439);
  const bh=Math.min(h*(action?.68:.44),Math.max(w*.385,h*(action?.43:.296)))*k;
  const left=cy-w*slope/2,right=cy+w*slope/2;
  ctx.fillStyle='rgba(3,5,14,'+(.8*k)+')';ctx.fillRect(0,0,w,h);
  const row=action?[.507,.989]:[.01,index===3?.43:.493];
  const ih=(row[1]-row[0])*panel.height,iw=panel.width;
  const a=Math.max(w/iw,(bh+Math.abs(slope*w))/ih)*(1.03+(action?.14*(1-u)**3:.17*u));
  const view=w/(iw*a),eye=[.318,.74,.747,.282][index],subject=[.504,.455,.524,.482][index];
  const focus=action?subject:.5+(eye-.5)*(1-smooth((view-.31)/.49));
  const dx=Math.min(0,Math.max(w-iw*a,w/2-iw*a*focus+(index===0?-1:1)*(.39-u)*Math.min(.085*w,(iw*a-w)*.67)));
  ctx.save();ctx.beginPath();ctx.moveTo(0,left-bh/2);ctx.lineTo(w,right-bh/2);ctx.lineTo(w,right+bh/2);ctx.lineTo(0,left+bh/2);ctx.closePath();
  ctx.shadowColor=tint;ctx.shadowBlur=18;ctx.lineWidth=4;ctx.strokeStyle=tint;ctx.stroke();ctx.clip();ctx.shadowBlur=0;
  ctx.drawImage(panel,0,panel.height*row[0],iw,ih,dx,cy-ih*a/2,iw*a,ih*a);
  ctx.globalCompositeOperation='lighter';
  const lum=ctx.createLinearGradient(w*(u*1.6-.45),0,w*(u*1.6-.15),0);lum.addColorStop(0,tint+'00');lum.addColorStop(.63,tint+'4a');lum.addColorStop(.7,'#fffffc55');lum.addColorStop(1,tint+'00');
  ctx.fillStyle=lum;ctx.fillRect(0,0,w,h);ctx.restore();
 }
 if(t>=4.52&&t<5.8){
   const f=(t-4.52)/1.28,rad=Math.min(w,h),color=['#fff1ac','#76dfff','#ff3976','#76ffcf'][index];
   ctx.save();ctx.translate(w*.5,h*.45);
   const alpha=smooth(f*5)*smooth((1-f)*2.8);
   for(let j=0;j<42;j++){
    const theta=j*2.4+f*(index===0?.48:index===1?0:index===2?-1.3:.7),r=rad*(.14+(.33+j%11*.06)*f);
    ctx.save();ctx.translate(r*Math.cos(theta),r*Math.sin(theta)+rad*f*f*(index===1?.41:-.12));ctx.rotate(theta+(index===1?0:f*(j%5+1)));
    const size=rad*(.005+j%6*.002);ctx.scale(size,size);ctx.globalAlpha=alpha*(.36+j%5*.14);ctx.fillStyle=j%5===0?'white':color;ctx.strokeStyle=color;
    ctx.beginPath();if(index===0){ctx.moveTo(-1.7,0);ctx.quadraticCurveTo(-.18,-1.2,1.5,-.36);ctx.quadraticCurveTo(-.15,-.46,-1.7,0);ctx.fill()}
    if(index===1){ctx.fillRect(-1.55,-.065,3.3,.13)}
    if(index===2){ctx.ellipse(0,0,1,.39,.32,0,2*pi);ctx.fill()}
    if(index===3){ctx.lineWidth=.15;ctx.scale(.6,.6);for(let i=0;i<6;i++)ctx.lineTo(Math.cos(i*pi/3),Math.sin(i*pi/3));ctx.closePath();ctx.stroke()}
    ctx.restore()
   }
   ctx.restore()
 }
 if((u<1.24&&u>=0)||t>5.35){
  ctx.globalCompositeOperation='lighter';ctx.translate(w/2,h*.48);
  for(let j=0;j<106;j++){
   const a=j*2.4,noise=(j*.7387)%1,dist=.38+(noise+t*(j%4+1)*.48)%.41;
   const x=w*Math.cos(a),y=h*Math.sin(a);ctx.strokeStyle=j%4?tint:'#ffffff';
   ctx.globalAlpha=(.2+.45*noise)*(t>5.35?smooth((t-5.35)*2):1);
   ctx.lineWidth=.48+j%3*.47;ctx.beginPath();ctx.moveTo(x*dist,y*dist);ctx.lineTo(x*(dist+.05+.14*noise),y*(dist+.05+.14*noise));ctx.stroke()
  }
 }
 ctx.restore()
}
