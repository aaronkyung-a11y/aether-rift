import {audio} from './audio.js';
import {spatialCue} from './acoustics.js';

export const RANGE=-5;
const directions=['정면','오른쪽','후방','왼쪽'];
const arrows=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'];
const offsets=[[0,-1],[1,0],[0,1],[-1,0]];
const effects=['enemy','jet','damage','land'];
const ears={x:0,y:0,z:0},right={x:1,z:0},forward={x:0,z:-1};
const pressed=(button,on)=>button.setAttribute?.('aria-pressed',String(on));

export function practiceRoom($,hooks){
 const drill=hooks.drill;
 let open=false,listening=false,close=false,held=false,remaining=0,shots=0,pointer=null;
 let effect=0,far=false,floor=0,correct=0,attempts=0,answer=-1,answered=false,request=0;
 const trigger=$('rangeFire'),play=$('hearCue'),caption=$('hearResult');
 const bearings=directions.map((_,i)=>$('earDir'+i));
 function release(){
   held=false;pointer=null;pressed(trigger,false)
 }
 function interrupt(){
   request++;remaining=0;release();audio.mode('range')
 }
 function resetTrial(){
   request++;answer=-1;answered=false;
   caption.textContent='소리를 듣고 방향을 고르세요';
   play.textContent='소리 듣기';
   bearings.forEach(b=>{b.disabled=true;b.classList.remove('match','miss')})
 }
 function tally(){
   $('hearScore').textContent=correct+' / '+attempts
 }
 function choose(sound,alerts=false){
   if(drill.active)drill.leave();
   interrupt();listening=sound;shots=0;hooks.reset(alerts);resetTrial();
   if(alerts)drill.enter();
   $('practiceGuns').hidden=sound||alerts;$('practiceEars').hidden=!sound;$('practiceAlerts').hidden=!alerts;
   pressed($('tabGuns'),!sound&&!alerts);pressed($('tabEars'),sound);pressed($('tabAlerts'),alerts);
   $('roundsFired').textContent='000';$('lastBarrel').textContent='사격 대기';
   if(!sound){hooks.camera(close);hooks.resume()}
 }
 function queue(n){
   if(!open||listening||drill.active)return;
   audio.start();release();remaining=n;hooks.resume()
 }
 function hold(){
   audio.start();held=true;remaining=1;pressed(trigger,true);hooks.resume()
 }
 $('rangeBurst').onclick=()=>queue(3);
 $('rangeAuto').onclick=()=>queue(15);
 trigger.addEventListener('pointerdown',event=>{
   if(event.button!==0||pointer!==null||!open||listening||drill.active)return;
   event.preventDefault();pointer=event.pointerId;trigger.setPointerCapture(pointer);hold()
 });
 for(const key of ['pointerup','pointercancel','lostpointercapture'])trigger.addEventListener(key,event=>{
   if(event.pointerId===pointer){release();if(key!=='pointerup')remaining=0}
 });
 trigger.onclick=e=>{if(!e.detail)queue(1)};
 $('rangeZoom').onclick=()=>{
   close=!close;hooks.camera(close);pressed($('rangeZoom'),close);
   $('rangeZoom').textContent=close?'기체 전체':'포신 확대'
 };
 $('tabGuns').onclick=()=>{if(listening||drill.active)choose(false)};
 $('tabAlerts').onclick=()=>{if(!drill.active)choose(false,true)};
 $('tabEars').onclick=()=>{if(!listening)choose(true)};
 $('practiceExit').onclick=hooks.exit;

 // Changing a preset starts a fresh, unscored trial. Replay always keeps
 // the same bearing, including if decoding finishes after a rapid tap.
 function preset(){
   interrupt();resetTrial();
   syncPresets()
 }
 function syncPresets(){
   effects.forEach((_,i)=>pressed($('earFx'+i),effect===i));
   pressed($('earNear'),!far);pressed($('earFar'),far);
   for(let i=0;i<3;i++)pressed($('earFloor'+i),floor===i)
 }
 effects.forEach((_,i)=>$('earFx'+i).onclick=()=>{effect=i;preset()});
 for(let i=0;i<3;i++)$('earFloor'+i).onclick=()=>{floor=i;preset()};
 $('earNear').onclick=()=>{far=false;preset()};
 $('earFar').onclick=()=>{far=true;preset()};
 $('hearReset').onclick=()=>{correct=attempts=0;tally();preset()};
 function playTrial(){
   if(!open||!listening)return;
   if(answered)resetTrial();
   for(const b of bearings)b.disabled=true;
   audio.start();audio.mode('range');
   const ticket=++request;
   caption.textContent='전투음 준비 중…';
   audio.whenReady(()=>{
     if(ticket!==request||!open||!listening||document.hidden)return;
     if(!audio.canPlay()){
       caption.textContent=$('practiceAudio').textContent==='소리 켜기'?'상단에서 소리를 켜세요':'소리를 불러오지 못했어요. 다시 눌러 보세요';
       return
     }
     if(answer<0)answer=Math.floor(Math.random()*4);
     const [x,z]=offsets[answer],d=far?32:6;
     const cue=spatialCue({x:x*d,y:0,z:z*d},ears,right,forward,floor);
     if(effect===3)audio.contact('land',1,2,floor,cue);
     else audio.sfx(effects[effect],cue);
     play.textContent='다시 듣기';caption.textContent='어느 쪽에서 들렸나요?';
     for(const b of bearings)b.disabled=false
   })
 }
 play.onclick=playTrial;
 function guess(i){
   if(!open||!listening||answered||answer<0||bearings[i].disabled)return;
   request++;answered=true;attempts++;if(i===answer)correct++;
   for(const b of bearings)b.disabled=true;
   bearings[answer].classList.add('match');
   if(i!==answer)bearings[i].classList.add('miss');
   caption.textContent=i===answer?'정답 · '+directions[i]:'정답은 '+directions[answer]+'입니다';
   play.textContent='다음 문제';tally()
 }
 bearings.forEach((b,i)=>b.onclick=()=>guess(i));
 return {
   enter(sound,alerts=false){
     open=true;close=false;correct=attempts=0;tally();
     syncPresets();
     $('practiceView').hidden=false;$('rangeZoom').textContent='포신 확대';
     pressed($('rangeZoom'),false);choose(sound,alerts);
     $(alerts?'alertStart':sound?'hearCue':'rangeBurst').focus({preventScroll:true})
   },
   leave(){open=false;interrupt();if(drill.active){drill.leave();hooks.reset(false)}$('practiceView').hidden=true},
   get running(){return open&&!listening&&!document.hidden&&!drill.paused},
   get firing(){return drill.active?drill.firing:held||remaining>0},
   get close(){return close},
   shot(left){
     if(remaining>0)remaining--;
     $('roundsFired').textContent=String(++shots).padStart(3,'0');
     $('lastBarrel').textContent=left?'좌측 포신':'우측 포신'
   },
   gauge(heat,hot){
     $('rangeHeat').style.transform='scaleX('+heat*.01+')';
     $('heatValue').textContent=(hot?'냉각 중 ':'열 ')+Math.ceil(heat)+'%'
   },
   keydown(e){
     if(e.repeat||e.altKey||e.metaKey||e.ctrlKey)return;
     if(drill.active){drill.keydown(e);return}
     if(e.code==='Escape')hooks.exit();
     else if(!listening&&e.code==='KeyJ')hold();
     else if(listening&&arrows.includes(e.code))guess(arrows.indexOf(e.code));
     else return;
     e.preventDefault()
   },
   release,
   blur(){interrupt();if(drill.active)drill.pause();if(listening&&!answered)resetTrial()}
 }
}
