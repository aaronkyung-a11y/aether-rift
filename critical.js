// Hit punctuation uses presentation time. During a mechanical hit stop the
// outlines and sparks expand around the same world point while the rigs pause.
const tau=Math.PI*2, sat=q=>Math.min(1,Math.max(0,q)),out=q=>1-(1-sat(q))**3;
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
export const critMultiplier=2.6;
export function createImpact(point,damage,pilot,tint,side,finisher,light){
  const rays=[];
  for(let i=0;i<32;i++){
    const a=tau*((i*.618034)%1)+.21*Math.random();
    rays.push({x:Math.cos(a),y:Math.sin(a),length:.48+.74*Math.random(),
      delay:i%4===0?0:.082*Math.random(),width:1.5+Math.random()*2.55});
  }
  return {point:point.clone(),damage,pilot,tint,side,finisher,light,rays,age:0,life:light?.49:.79};
}
function shard(c,x0,y0,x1,y1,width,col,alpha){
 if(alpha<.015)return;
 const dx=x1-x0,dy=y1-y0,mag=Math.hypot(dx,dy)||1;
 const u=-dy*width/mag,v=dx*width/mag;
 c.fillStyle=col;c.globalAlpha=sat(alpha);
 c.beginPath();c.moveTo(x0,y0);c.lineTo(x0+dx*.28+u,y0+dy*.28+v);
 c.lineTo(x1,y1);c.lineTo(x0+dx*.28-u*.52,y0+dy*.28-v*.52);c.closePath();c.fill()
}
function edge(c,x,y,r,a,tint,alpha){
 const X=Math.cos(a)*r,Y=Math.sin(a)*r;
 shard(c,x-X*.94,y-Y*.94,x+X,y+Y,4.7*r/110,tint,.68*alpha);
 shard(c,x-X*.85,y-Y*.85,x+X*.74,y+Y*.74,1.87*r/110,'#fff9d4',alpha)
}
export function drawImpact(c,camera,hit,project,showText=true){
 if(!hit||hit.age>=hit.life)return;
 const p=project(hit.point);if(!p)return;
 const {x,y}=p,w=c.canvas.width,h=c.canvas.height;
 if(x<0||x>w||y<0||y>h)return;
 const time=hit.age,sz=clamp(h/575,.62,1.91),base=h*.5*camera.projectionMatrix.elements[5]/Math.max(7,camera.position.distanceTo(hit.point));
 const r=clamp(base*3.7,h*.125,h*.24)*(hit.light?.69:1),t=hit.tint;
 const force=hit.light?.57:1,attack=hit.pilot===0,hot='#ffb53d',fade=1-out(time/.39);
 c.save();
 // A brief contrast shoulder is dark at the edges only, never a white overlay.
 if(!hit.light&&time<.41){
   const vig=c.createRadialGradient(x,y,r*.81,x,y,h*.98);
   vig.addColorStop(0,'#04081100');vig.addColorStop(.48,'#06081775');vig.addColorStop(1,'#030613');
   c.globalAlpha=(1-out(time/.41))*.34;c.fillStyle=vig;c.fillRect(0,0,w,h)
 }
 if(time<.47){
  c.lineCap='butt';
  // Two eccentric pressure fronts with staggered, broken edges.
  for(let n=0;n<2;n++){
    const k=(time+.028-n*.079)/.32;if(k<=0||k>=1)continue;
    const radius=(n?.86:1.16)*r*out(k);
    for(let i=0;i<7;i++){
      const a=i*tau/7+.38+n*1.35;
      c.strokeStyle=i%3?'#ffdb86':t;c.globalAlpha=force*(1-k)**2*(n?.58:.96);
      c.lineWidth=(1.1+4.4*(1-k))*sz;
      c.beginPath();c.ellipse(x,y,radius,radius*(attack?.65:.86),attack?-.55*hit.side:.13,a,a+.48+i*.031);c.stroke();
    }
  }
  const angle=attack?-.69*hit.side:hit.pilot===1?.09:-.2*hit.side;
  const len=r*(attack?1.83:1.42)*(.39+.61*out((time+.013)/.125));
  edge(c,x,y,len,angle,t,force*sat(1-time/.245));
  edge(c,x,y,len*(attack?.62:.31),angle+(attack?1.44:Math.PI/2),hot,force*sat(1-time/.19));
  for(let i=0;i<hit.rays.length;i++){
   const a=hit.rays[i],v=(time+.019-a.delay)/(.31+.045*(i%4));if(v<=0||v>=1)continue;
   const end=r*a.length*out(v),start=end*(.34+.64*sat(v*1.36)),fall=r*.17*v*v;
   const X=x+end*a.x,Y=y+end*a.y+fall,bx=x+start*a.x,by=y+start*a.y+fall*.68;
   shard(c,bx,by,X,Y,sz*a.width*(1-v),i%3===0?t:'#ff8e2a',force*(1-v));
   shard(c,bx,by,X,Y,sz*.86,'#ffecaa',force*sat(1-v*1.38))
  }
  if(fade>0){
   const m=r*(.31+.5*time);
   const g=c.createRadialGradient(x,y,0,x,y,m);
   g.addColorStop(0,'#fff8d2');g.addColorStop(.16,'#ffdd82');g.addColorStop(.43,hot+'98');g.addColorStop(1,t+'00');
   c.globalAlpha=fade*force;c.fillStyle=g;c.fillRect(x-m,y-m,m*2,m*2)
  }
 }
 if(showText){
   // Keep the damage just off the silhouette, clear of the boss strip and controls.
   const right=x<w*.66,zoom=1+.24*Math.exp(-time*22)-.055*Math.sin(time*31)*Math.exp(-time*7);
   const k=sz*zoom,shove=right?1:-1;
   const tx=clamp(x+shove*(Math.min(h*.21,r*.77)+34*sz+15*sz*out(time/.13)),81*k,w-81*k);
   const ty=clamp(y-(32+38*out(time/.68))*sz,h*.19+33*sz,h*.68);
   c.translate(tx,ty);c.scale(k,k);
   c.globalAlpha=sat((hit.life-time)/.21);c.textAlign='center';c.textBaseline='middle';
   c.shadowBlur=4*k;c.shadowColor='#100916';c.lineJoin='round';
   c.font='italic 900 16px Ar,Arial,sans-serif';
   c.strokeStyle='#251217';c.fillStyle='#ffb241';c.lineWidth=4;
   c.strokeText('CRITICAL',0,-25);c.fillText('CRITICAL',0,-25);
   const ink=c.createLinearGradient(0,-11,0,22);
   ink.addColorStop(0,'#fff9d6');ink.addColorStop(.47,'#ffdc80');ink.addColorStop(1,'#ff881f');
   c.font='italic 900 '+(hit.damage>=10000?37:46)+'px Ar,Arial,sans-serif';
   c.lineWidth=6;c.strokeStyle='#251016';c.strokeText(hit.damage,0,6);
   c.shadowBlur=0;c.fillStyle='#b04020';c.fillText(hit.damage,-.6,8.3);c.fillStyle=ink;c.fillText(hit.damage,0,6);
   const span=hit.damage>=1000?61:48;
   shard(c,-span-7,30,span,27,1.65,'#ff802a',c.globalAlpha)
 }
 c.restore()
}
