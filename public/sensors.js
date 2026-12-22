// One bearing per target for the radar, the lock button and keyboard controls.
// Bearing zero = forward. Positive angles sweep clockwise towards the right.
const tau=2*Math.PI,normalScale=1.33;
export function contacts(enemies,origin,yaw,canSee){
 const c=Math.cos(yaw),s=Math.sin(yaw),rows=[];
 for(const unit of enemies){
  if(!unit.alive)continue;
  const p=unit.mesh.position,dx=p.x-origin.x,dz=p.z-origin.z;
  const range=Math.hypot(dx,dz),bearing=Math.atan2(c*dx+s*dz,s*dx-c*dz);
  rows.push({unit,bearing,range,clear:canSee(unit)})
 }
 return projectRadar(rows,normalScale)
}

// Use the same metres-to-pixels ratio for buildings, targets and touch input.
// If two contacts line up, spread the symbols in depth without rotating them.
export function projectRadar(rows,scale){
 const ordered=rows.slice().sort((a,b)=>a.range-b.range);
 for(let i=0;i<ordered.length;i++){
  const row=ordered[i],a=Math.sin(row.bearing),b=-Math.cos(row.bearing);
  let r=Math.max(16,row.range*scale);
  for(let j=0;j<i&&r<57;j++){
   const near=ordered[j];
   const side=a*near.y-b*near.x;
   if(Math.abs(side)<15){
    const along=a*near.x+b*near.y;
    r=Math.max(r,along+Math.sqrt(225-side*side))
   }
  }
  r=Math.min(r,57);
  row.x=a*r;row.y=b*r
 }
 return rows
}

export function nextScale(rows,scale,dt){
 let nearest=16;
 for(const row of rows)if(row.clear)nearest=Math.min(row.range,nearest);
 const t=Math.min(1,(16-nearest)/12),goal=normalScale+3.4*t*t*(3-2*t);
 return scale+(goal-scale)*(1-Math.exp(-Math.min(.1,Math.max(0,dt))*11))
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
 function reset(){rows=[];held=drag=null}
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
  if(clock<lastTime)scale=normalScale;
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
  c.save();c.rotate(-yaw);c.scale(scale,scale);
  c.fillStyle='#719fbc50';c.strokeStyle='#afd8eb96';c.lineWidth=.65;
  for(const {x,z,w,d} of buildings){
   const l=x-origin.x-w/2,t=z-origin.z-d/2;
   c.fillRect(l,t,w,d);c.strokeRect(l,t,w,d)
  }
  c.restore();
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
