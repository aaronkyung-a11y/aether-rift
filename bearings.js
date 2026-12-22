// Record the incoming direction at impact in the horizontal world plane.
// A projectile's path stays authoritative even if its shooter has moved.
const lifetime=.64;
export function noteHit(hits,clock,damage,player,origin,velocity){
 if(!Number.isFinite(damage)||damage<=0)return;
 let x=-velocity?.x,z=-velocity?.z;
 if(!(Math.hypot(x,z)>.001)){
   x=origin?.x-player.x;z=origin?.z-player.z
 }
 if(!Number.isFinite(x)||!Number.isFinite(z)||Math.hypot(x,z)<.001)return;
 const angle=Math.atan2(x,-z);
 // Refresh the same sector even across the -π/π seam. Keep crossfire.
 for(let i=hits.length-1;i>=0;i--){
   if(Math.cos(hits[i].angle-angle)>.86)hits.splice(i,1)
 }
 if(hits.length>=4)hits.shift();
 hits.push({clock,angle,weight:Math.min(1,damage/180)})
}

// A dark keyline separates each tier from bright terrain and weapon trails.
function band(ctx,r,start,end,width,color){
 ctx.beginPath();
 ctx.arc(0,0,r,-Math.PI/2+start,-Math.PI/2+end);
 if(start>0){
   ctx.moveTo(-r*Math.sin(start),-r*Math.cos(start));
   ctx.arc(0,0,r,-Math.PI/2-start,-Math.PI/2-end,true)
 }
 ctx.strokeStyle='#220e1bd9';ctx.lineWidth=width+2.5;ctx.stroke();
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
}

export function drawBearings(ctx,hits,clock,camera,softEffects){
 while(hits.length&&clock-hits[0].clock>=lifetime)hits.shift();
 if(!hits.length)return;
 const {width:w,height:h}=ctx.canvas;
 if(!w||!h)return;
 // The horizontal projection of the camera's -Z axis includes shoulder
 // toe-in and ignores pitch. Re-evaluate it on every frame during a turn.
 const m=camera.matrixWorld.elements,view=Math.atan2(-m[8],m[10]);
 const unit=Math.min(h/560,w/720,1.9);
 const vertical=Math.min(.216*h,.27*w),horizontal=Math.min(.313*h,.17*w);
 for(const hit of hits){
   const angle=hit.angle-view,side=Math.sin(angle);
   const t=Math.max(0,(clock-hit.clock-.08)/(lifetime-.08));
   const opacity=(1-t*t*(3-2*t))*(softEffects?.70:.98);
   // Leave room for the boss gauge and both thumb clusters. Extending
   // the lateral radius keeps side impacts clear of the player's chassis.
   const r=(vertical+(horizontal-vertical)*side*side)/unit;
   ctx.save();
   ctx.translate(w*.5,h*.49);ctx.rotate(angle);ctx.scale(unit,unit);
   ctx.lineCap='butt';ctx.lineJoin='round';
   const weight=hit.weight;
   if(!softEffects){
     ctx.globalAlpha=opacity*.57;
     band(ctx,r,.244,.303+weight*.035,2,'#ff734f')
   }
   ctx.globalAlpha=opacity*.85;
   band(ctx,r,.119,.218,3+weight,'#ff4b36');
   ctx.globalAlpha=opacity;
   band(ctx,r,-.095,.095,5+weight*2,'#ff5c42');
   ctx.beginPath();ctx.moveTo(-9,-r-5);ctx.lineTo(0,-r-14);
   ctx.lineTo(9,-r-5);ctx.lineTo(0,-r-8);ctx.closePath();
   ctx.strokeStyle='#441621';ctx.lineWidth=2.5;ctx.stroke();
   ctx.fillStyle=softEffects?'#ffb586':'#ffe4bb';ctx.fill();
   ctx.restore()
 }
}
