// One bearing per target for the radar, the lock button and keyboard controls.
// Bearing zero = forward. Positive angles sweep clockwise towards the right.
import {FIELD_RADIUS,metropolis} from './field.js';
const tau=2*Math.PI,normalScale=1.33,inner=16,outer=57;
export function contacts(enemies,origin,yaw,canSee){
 const c=Math.cos(yaw),s=Math.sin(yaw),rows=[];
 for(const unit of enemies){
  if(!unit.alive)continue;
  const p=unit.mesh.position,dx=p.x-origin.x,dz=p.z-origin.z;
  const range=Math.hypot(dx,dz),bearing=Math.atan2(c*dx+s*dz,s*dx-c*dz);
  rows.push({unit,bearing,range,clear:canSee(unit)})
 }
 return projectRadar(rows,overview(rows))
}

// Use the same metres-to-pixels ratio for buildings, targets and touch input.
// If two contacts line up, spread the symbols in depth without rotating them.
export function projectRadar(rows,scale){
 const ordered=rows.slice().sort((a,b)=>a.range-b.range);
 // Place the nearest contacts first. If several run up against the outer
 // bezel, work back from it instead of stacking untappable markers there.
 // Reduce spacing only when a line of targets exceeds the usable radial span.
 function fit(gap){
   let overflow=false;
   for(let i=0;i<ordered.length;i++){
     const row=ordered[i],a=Math.sin(row.bearing),b=-Math.cos(row.bearing);
     let r=Math.max(inner,Math.min(outer,row.range*scale));
     for(let j=0;j<i;j++){
       const near=ordered[j],side=a*near.y-b*near.x;
       if(Math.abs(side)<gap){
         const along=a*near.x+b*near.y;
         r=Math.max(r,along+Math.sqrt(gap*gap-side*side))
       }
     }
     if(r>outer){r=outer;overflow=true}
     row.x=a*r;row.y=b*r
   }
   if(!overflow)return true;
   for(let i=ordered.length-2;i>=0;i--){
     const row=ordered[i],a=Math.sin(row.bearing),b=-Math.cos(row.bearing);
     let r=row.x*a+row.y*b;
     for(let j=i+1;j<ordered.length;j++){
       const far=ordered[j],side=a*far.y-b*far.x,along=a*far.x+b*far.y;
       if(along>0&&Math.abs(side)<gap){
         const bound=Math.sqrt(gap*gap-side*side);
         r=Math.min(r,along-bound)
       }
     }
     if(r<inner-1e-5)return false;
     row.x=a*r;row.y=b*r
   }
   return true
 }
 if(!fit(15)){
   for(let n=3;n<ordered.length;n++)if(fit((outer-inner)/n))return rows;
   // In a tightly packed fan the inward and outward constraints can
   // conflict. Equal radial intervals guarantee distinct touch centres.
   for(let i=0;i<ordered.length;i++){
     const row=ordered[i],r=inner+(outer-inner)*i/(ordered.length-1);
     row.x=Math.sin(row.bearing)*r;row.y=-Math.cos(row.bearing)*r
   }
 }
 return rows
}

// The most distant contact can now be a full field diameter away. Keep
// the same linear map for roads and units, zooming in for close combat.
function overview(rows){
 let far=0;
 for(const row of rows)far=Math.max(far,row.range);
 return Math.min(normalScale,54/Math.max(1,far))
}
export function nextScale(rows,scale,dt){
 let nearest=16;
 for(const row of rows)if(row.clear)nearest=Math.min(row.range,nearest);
 const t=Math.min(1,(16-nearest)/12),wide=overview(rows);
 const goal=wide+(normalScale+3.4-wide)*t*t*(3-2*t);
 return scale+(goal-scale)*(1-Math.exp(-Math.min(.1,Math.max(0,dt))*11))
}

// This path uses the same rotation and scale as the buildings. Shade
// just the unreachable side of the boundary, with a warmer lip up close.
function fieldEdge(c,origin,scale){
 const d=Math.hypot(origin.x,origin.z),left=FIELD_RADIUS-d;
 if(left*scale>=65)return;
 const x=-origin.x*scale,y=-origin.z*scale,r=FIELD_RADIUS*scale;
 const near=Math.max(0,Math.min(1,(18-left)/12));
 c.save();
 const opacity=Math.min(1,(65-left*scale)/8);c.globalAlpha=opacity;
 c.beginPath();c.rect(-66,-66,132,132);c.moveTo(x+r,y);c.arc(x,y,r,0,tau);
 c.fillStyle='#020b18a8';c.fill('evenodd');
 c.beginPath();c.arc(x,y,r,0,tau);
 c.lineWidth=3.8;c.strokeStyle='#051426ad';c.stroke();
 c.lineWidth=1.65;c.strokeStyle='#9de9ffac';c.stroke();
 if(near>0){
   const at=Math.atan2(-y,-x),half=24/r;
   c.globalAlpha=opacity*near;c.beginPath();c.arc(x,y,r,at-half,at+half);
   c.strokeStyle='#ffbe6d';c.lineWidth=2.35;c.stroke()
 }
 c.restore()
}

export function cycle(rows,selected,dir){
 const available=rows.filter(r=>r.clear);
 if(!available.length)return null;
 // Stable tie break for units in a straight line. The order remains cyclic
 // while the camera pans between selections, even across the +/- pi seam.
 available.sort((a,b)=>a.bearing-b.bearing||a.range-b.range);
 const i=available.findIndex(r=>r.unit===selected),n=available.length;
 if(i>=0)return available[(i+dir+n)%n].unit;
 const next=dir>0?available.find(r=>r.bearing>=0):available.slice().reverse().find(r=>r.bearing<=0);
 return (next||available[dir>0?0:n-1]).unit
}
export function pickContact(rows,x,y,slop){
 let best=null,limit=slop*slop;
 for(const row of rows){
   const d=(row.x-x)**2+(row.y-y)**2;
   if(d<limit||d===limit&&row.clear&&(!best?.clear||best.range>row.range)){limit=d;best=row}
 }
 return best
}

export function tacticalRadar(el,lockButton,delta,active,choose,rotate,toggle){
 const ctx=el.getContext('2d');
 let rows=[],held=null,drag=null,scale=normalScale,lastTime=0;
 function reset(){rows=[];held=drag=null;scale=normalScale;lastTime=0}
 function point(e){
  const b=el.getBoundingClientRect(),size=Math.min(b.width,b.height);
  if(!size)return null;
  const {dx,dy}=delta(e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2);
  const x=dx*140/size,y=dy*140/size;
  if(Math.hypot(x,y)>73)return null;
  return pickContact(rows,x,y,e.pointerType==='mouse'?12:24)
 }
 // Resolve a contact on press so that rotation between press and release
 // cannot accidentally choose a different unit. Dragging updates the preview.
 el.addEventListener('pointerdown',e=>{
   if(!active()||held||e.button>0)return;
   e.preventDefault();el.setPointerCapture(e.pointerId);
   held={id:e.pointerId,unit:point(e)?.unit,x:e.clientX,y:e.clientY}
 });
 el.addEventListener('pointermove',e=>{
   if(e.pointerId!==held?.id||Math.hypot(e.clientX-held.x,e.clientY-held.y)<4)return;
   held.unit=point(e)?.unit
 });
 el.addEventListener('pointerup',e=>{
   if(e.pointerId!==held?.id)return;
   const unit=held.unit;held=null;
   if(active()&&unit?.alive)choose(unit)
 });
 lockButton.addEventListener('pointerdown',e=>{
   if(!active()||drag||e.button>0)return;
   e.preventDefault();lockButton.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,x:e.clientX,y:e.clientY}
 });
 lockButton.addEventListener('pointerup',e=>{
   if(e.pointerId!==drag?.id)return;
   const {dx,dy}=delta(e.clientX-drag.x,e.clientY-drag.y);drag=null;
   if(!active())return;
   if(Math.abs(dx)>=18&&Math.abs(dx)>Math.abs(dy)*1.12)rotate(Math.sign(dx));
   else if(Math.hypot(dx,dy)<18)toggle()
 });
 for(const name of ['pointercancel','lostpointercapture']){
   el.addEventListener(name,e=>{if(e.pointerId===held?.id)held=null});
   lockButton.addEventListener(name,e=>{if(e.pointerId===drag?.id)drag=null})
 }
 // Enter/Space and screen reader activation do not generate pointerup.
 lockButton.onclick=e=>{if((!e||e.detail===0)&&active())toggle()};
 el.addEventListener('keydown',e=>{
   if(!active()||!['Space','Enter'].includes(e.code))return;
   e.preventDefault();e.stopPropagation();
   if(!e.repeat)rotate(1)
 });
 el.onclick=e=>{if(e.detail===0&&active())rotate(1)};
 function paint(list,selected,origin,yaw,buildings,clock,pursuit){
  if(!held&&(clock<lastTime||!lastTime))scale=overview(list);
  if(!held)scale=nextScale(list,scale,clock-lastTime);
  lastTime=clock;
  rows=projectRadar(list,scale);
  const c=ctx;
  c.save();c.clearRect(0,0,el.width,el.height);
  c.scale(el.width/140,el.height/140);c.translate(70,70);
  function disk(x,y,r){c.beginPath();c.arc(x,y,r,0,tau)}
  disk(0,0,65);
  c.fillStyle='#031222ce';c.strokeStyle='#afdbe9bb';c.lineWidth=1.4;c.fill();c.stroke();c.clip();
  c.strokeStyle='#85c4e03e';c.lineWidth=1;
  for(const r of [21,42]){disk(0,0,r);c.stroke()}
  c.fillStyle='#8cdcff21';c.beginPath();c.moveTo(0,0);c.arc(0,0,66,-2.22,-.92);c.closePath();c.fill();
  c.beginPath();c.moveTo(-65,0);c.lineTo(65,0);c.moveTo(0,-65);c.lineTo(0,65);c.stroke();
  c.save();c.rotate(-yaw);c.save();c.scale(scale,scale);
  c.fillStyle='#719fbc50';c.strokeStyle='#afd8eb96';c.lineWidth=.65;
  if(metropolis){
   // Full-height boulevard and southern expressway on the same rotating
   // grid as the touch targets. Split the deck when its supports fail.
   c.save();
   c.fillStyle='#68cbef33';c.fillRect(-origin.x-5,-origin.z-FIELD_RADIUS,10,2*FIELD_RADIUS);
   c.fillStyle='#d985485c';
   for(const b of buildings)if(b.kind==='flyover'||b.kind==='causeway'){
     c.fillRect(b.x-origin.x-b.w/2,b.z-origin.z-b.d/2,b.w,b.d)
   }
   c.restore()
  }
  for(const {x,z,w,d,bottom} of buildings){
   if(bottom)continue;
   const l=x-origin.x-w/2,t=z-origin.z-d/2;
   c.fillRect(l,t,w,d);c.strokeRect(l,t,w,d)
  }
  c.restore();fieldEdge(c,origin,scale);c.restore();
  c.save();
  for(let i=0;i<36;i++){
   c.fillStyle=i%9?'#9dc5d982':'#cff6ff';c.fillRect(-.77,-65,1.54,i%9?2.6:5.5);c.rotate(tau/36)
  }
  c.restore();
  for(const r of rows){
   const {x,y,unit,clear}=r;
   const on=unit===selected,preview=unit===held?.unit,color=on?(pursuit?'#72eaff':'#ffcc76'):'#ff655e';
   const size=unit.big?6.5:on?5:4.3;
   if(!clear){
    c.strokeStyle='#a1b0bf';c.lineWidth=1.65;disk(x,y,3.6);c.stroke()
   }else{
    if(unit.tele>0||unit.rush>0){
     c.strokeStyle='#ff9959';c.lineWidth=1.9;disk(x,y,size+3+1.5*Math.cos(clock*13));c.stroke()
    }
    c.save();c.translate(x,y);c.rotate(Math.PI/4);c.fillStyle=color;
    c.strokeStyle='#200f19';c.lineWidth=1.35;c.fillRect(-size,-size,2*size,2*size);c.strokeRect(-size,-size,2*size,2*size);c.restore()
   }
   if(on||preview){
    c.strokeStyle=preview?'#ffffff':color;c.lineWidth=2;
    c.strokeRect(x-8.5,y-8.5,17,17)
   }
  }
  c.fillStyle='#c0f8ff';c.beginPath();c.moveTo(0,-7.7);c.lineTo(-5.6,5);c.lineTo(0,2.5);c.lineTo(5.6,5);c.closePath();c.fill();
  c.restore()
 }
 return {paint,reset}
}
