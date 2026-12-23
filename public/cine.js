// Paired animation cels cut into the articulated 3D sequence on the two downbeats.
export function cinematic(ctx,panel,t,index,tint,soft=false){
 const {width:w,height:h}=ctx.canvas;
 const sat=x=>Math.max(0,Math.min(1,x)),smooth=x=>sat(x)**2*(3-2*sat(x));
 const action=t>3.6,u=action?(t-3.76)/.87:t/.60;
 ctx.save();
 const bars=.055*h*(1-smooth((t-5.12)/.73));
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
 // Keep the center clear for the silhouette. Let the edge streaks die
 // away as the nozzles cut out, before the cockpit HUD takes over.
 const ink=smooth(u*6)*(1-smooth((u-.77)/.38));
 const descent=smooth((t-5.05)/.47)*(1-smooth((t-5.52)/.32));
 const motion=Math.max(ink,descent);
 if(motion>0&&!soft){
  ctx.globalCompositeOperation='lighter';ctx.translate(w/2,h*.48);
  for(let j=0;j<54;j++){
   const a=j*2.4,noise=(j*.7387)%1,dist=.39+(noise+t*(j%4+1)*.33)%.37;
   const x=w*Math.cos(a),y=h*Math.sin(a);ctx.strokeStyle=j%4?tint:'#ffffff';
   ctx.globalAlpha=(.14+.34*noise)*motion;
   ctx.lineWidth=.48+j%3*.47;ctx.beginPath();ctx.moveTo(x*dist,y*dist);ctx.lineTo(x*(dist+.05+.14*noise),y*(dist+.05+.14*noise));ctx.stroke()
  }
 }
 ctx.restore()
}
