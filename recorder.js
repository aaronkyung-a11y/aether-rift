// The flight recorder lives only for this sortie. Sprint times use the
// existing active countdown. Other missions use the game's wave clock.
const fields=['hp','en','od'],labels=['장갑','부스트','궁극기 충전'];
const pad=n=>String(Math.floor(n)).padStart(2,'0');
function stamp(t,precise=false){
 const n=Math.round(t*10);
 return pad(n/600)+':'+pad(n/10%60)+(precise?'.'+n%10:'')
}
export function sampleRun(log,t,s,stage,force=false){
 const prev=log.at(-1);
 const notes=[];
 if(prev){
   if(prev.hp>s.hp)notes.push('피격 −'+(prev.hp-s.hp));
   if(prev.hp<s.hp)notes.push('장갑 수리 +'+(s.hp-prev.hp));
   if(prev.finishes<s.finishes)notes.push('낙성참 명중');
   if(prev.pursuitHits<s.pursuitHits)notes.push('추격베기 명중');
   if(prev.breaks<s.breaks)notes.push('자세 붕괴');
   if(prev.kills<s.kills)notes.push(s.kills+'기 격파');
   if(s.ult>0&&!prev.ult)notes.push('궁극기 발동');
   if(!prev.exhausted&&s.exhausted)notes.push('부스트 소진');
   if(!force&&!notes.length&&stage===prev.stage&&t-prev.t<.245)return;
 }
 // Multiple simulation steps can share one sprint frame.
 if(prev?.t===t){
   if(prev.note)notes.unshift(prev.note);
   log.pop()
 }
 log.push({t,hp:s.hp,en:s.en,od:s.od,ult:s.ult>0,exhausted:s.exhausted,
   kills:s.kills,breaks:s.breaks,finishes:s.finishes||0,pursuitHits:s.pursuitHits||0,stage,note:notes.join(' · ')});
 while(log.length>1&&(log[0].t<t-120||log.length>2048))log.shift()
}
export function nearestSample(log,t){
 let lo=0,hi=log.length-1;
 while(lo<hi){
   const mid=(lo+hi)>>1;
   if(log[mid].t<t)lo=mid+1;else hi=mid
 }
 return lo&&t-log[lo-1].t<log[lo].t-t?lo-1:lo
}
export function recorder($){
 const panel=$('recorder'),open=$('recOpen'),plot=$('recPlot'),halt=$('halt');
 const buttons=[$('recHP'),$('recEN'),$('recOD')];
 const lines=fields.map((_,i)=>$('recLine'+i));
 let rows=[],pilot,sprint,chosen=0,cursor=0,events=[],paths=[],drag=null;
 const x=row=>1000*(row.t-rows[0].t)/(rows.at(-1).t-rows[0].t||1);
 const pct=(r,i)=>i?r[fields[i]]:100*r.hp/pilot.hp;
 function read(idx){
   cursor=idx;
   const row=rows[cursor],v=Math.round(pct(row,chosen));
   $('recHull').textContent=row.hp+' / '+pilot.hp;
   $('recBoost').textContent=Math.ceil(row.en)+'%';
   $('recPower').textContent=row.ult?'발동 중':Math.floor(row.od)+'%';
   $('recTime').textContent=stamp(row.t,true);
   $('recTotal').textContent='격파 '+row.kills+' · 붕괴 '+row.breaks;
   $('recMoment').textContent=row.note||(sprint?'60초 격파전':'웨이브 '+pad(row.stage));
   $('recCursor').style.left=x(row)/10+'%';
   $('recCursor').style.setProperty('--value',pct(row,chosen)+'%');
   plot.setAttribute('aria-valuenow',String(cursor));
   plot.setAttribute('aria-valuetext',stamp(row.t,true)+' '+labels[chosen]+' '+v+'% '+row.note);
   $('recPrev').disabled=!events.some(i=>i<cursor);
   $('recNext').disabled=!events.some(i=>i>cursor);
   $('recLatest').disabled=cursor===rows.length-1
 }
 function highlight(i){
   chosen=i;
   panel.dataset.signal=String(i);
   buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
   // If two meters are full, the active trace must be on top.
   $('recEvents').before?.(lines[i]);
   $('recArea').setAttribute('d',paths[i]+' L'+x(rows.at(-1))+' 200 H0 Z');
   read(cursor)
 }
 function show(){
   if(!rows.length)return;
   panel.hidden=false;halt.hidden=true;
   $('recFace').className='face '+pilot.id;
   $('recUnit').textContent=pilot.name+'  /  '+pilot.frame+'  ·  '+(sprint?'60초 격파전':'싱글 작전');
   plot.setAttribute('aria-valuemax',String(rows.length-1));
   $('recFrom').textContent=stamp(rows[0].t,true);
   $('recTo').textContent=stamp(rows.at(-1).t,true);
   $('recWindow').textContent=(rows[0].t>0?'최근 120초  ·  ':'')+'그래프를 밀어 시점 선택';
   events=rows.flatMap((r,i)=>r.note?[i]:[]);
   paths=fields.map((_,i)=>{
     const path=rows.map((row,n)=>{
       const px=x(row).toFixed(2),py=(200-2*pct(row,i)).toFixed(2);
       return !n?'M0 '+py:i===0?'H'+px+'V'+py:'L'+px+' '+py
     }).join(' ');
     lines[i].setAttribute('d',path);
     return path
   });
   $('recEvents').setAttribute('d',events.map(i=>'M'+x(rows[i]).toFixed(2)+' 193v7').join(' '));
   cursor=rows.length-1;
   highlight(0);plot.focus({preventScroll:true})
 }
 function close(){
   panel.hidden=true;halt.hidden=false;drag=null;open.focus()
 }
 function selectAt(e){
   const rect=plot.getBoundingClientRect(),cls=$('game').classList;
   const ratio=cls.contains('turned')?(cls.contains('reversed')?rect.bottom-e.clientY:e.clientY-rect.top)/rect.height:(e.clientX-rect.left)/rect.width;
   read(nearestSample(rows,rows[0].t+ratio*(rows.at(-1).t-rows[0].t)))
 }
 plot.onpointerdown=e=>{
   if(e.button!==0||drag!==null)return;
   drag=e.pointerId;plot.setPointerCapture(drag);plot.focus({preventScroll:true});selectAt(e)
 };
 plot.onpointermove=e=>{if(e.pointerId===drag)selectAt(e)};
 plot.onlostpointercapture=plot.onpointercancel=plot.onpointerup=e=>{if(drag===e.pointerId)drag=null};
 plot.onkeydown=e=>{
   const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1,Home:-rows.length,End:rows.length}[e.key];
   if(!step)return;
   e.preventDefault();read(Math.max(0,Math.min(rows.length-1,cursor+step)))
 };
 buttons.forEach((b,i)=>b.onclick=()=>highlight(i));
 $('recPrev').onclick=()=>read(events.findLast(n=>n<cursor)??cursor);
 $('recNext').onclick=()=>read(events.find(n=>n>cursor)??cursor);
 $('recLatest').onclick=()=>read(rows.length-1);
 $('recClose').onclick=close;open.onclick=show;
 return {
   bind(log,spec,timed){
     panel.hidden=true;halt.hidden=false;open.hidden=!log;
     rows=log||[];pilot=spec;sprint=timed;paths=[];events=[];drag=null
   },
   back(){if(panel.hidden)return false;close();return true}
 }
}
