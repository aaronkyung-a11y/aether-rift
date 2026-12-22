// Five live fire exercises. No timers outlive the room. Motion, signal,
// weapon cadence and scoring advance on the same fixed-size game substeps.
const total=5;
const ease=v=>{const t=Math.min(1,Math.max(0,v));return t*t*(3-2*t)};
const pressed=(el,value)=>el.setAttribute?.('aria-pressed',String(value));
export function alertDrill($,hooks){
 let phase='off',round=0,points=0,remaining=0,duration=0,choice='',kind='',motion=0;
 let sequence=[],paused=false,previousTitle,previousCaption;
 const start=$('alertStart'),status=$('alertStatus'),dodge=$('alertDodge'),rise=$('alertRise');
 const title=$('alertTitle'),caption=$('alertCaption');
 const running=()=>phase==='ready'||phase==='warn'||phase==='recover';
 function controls(){
   dodge.disabled=rise.disabled=phase!=='warn'||!!choice||paused;
   pressed(dodge,choice==='beam');pressed(rise,choice==='shock');
   start.textContent=paused?'계속하기':running()?'일시 정지':phase==='done'?'다시 도전':'훈련 시작';
   $('alertScore').textContent=points+' / '+total;
   $('alertRound').textContent='ROUND  '+String(round).padStart(2,'0')+'  /  05';
   status.classList.toggle('waiting',phase==='idle'||phase==='done');
   status.classList.toggle('live',phase==='warn'&&!paused)
 }
 function preview(on){
   pressed($('alertOld'),!on);pressed($('alertNew'),on);
   hooks.compare(on)
 }
 function prepare(){
   phase='ready';remaining=.76+Math.random()*.42;round++;kind=sequence[round-1];
   choice='';motion=0;
   title.textContent='연사 중';caption.textContent='경보를 기다리세요';
   controls()
 }
 function begin(){
   hooks.reset();
   sequence=['beam','shock','beam','shock',Math.random()<.5?'beam':'shock'];
   for(let i=sequence.length-1;i>0;i--){
     const j=Math.floor(Math.random()*(i+1));
     [sequence[i],sequence[j]]=[sequence[j],sequence[i]]
   }
   round=points=0;paused=false;prepare()
 }
 function pause(){
   if(!running()||paused)return;
   previousTitle=title.textContent;previousCaption=caption.textContent;
   title.textContent='훈련 일시 정지';caption.textContent='계속하기를 누르면 이어집니다';
   paused=true;hooks.quiet();controls()
 }
 function toggle(){
   if(phase==='off')return;
   if(!running())begin();
   else if(!paused){pause();return}
   else{
     paused=false;title.textContent=previousTitle;caption.textContent=previousCaption;
     controls();if(phase==='warn')hooks.sound()
   }
   hooks.resume()
 }
 function answer(action){
   if(phase!=='warn'||choice||paused)return;
   choice=action;
   if(choice===kind)hooks.boost(action);
   controls()
 }
 function warn(){
   phase='warn';duration=remaining=1.14-(round-1)*.075;
   hooks.signal(kind,duration);controls()
 }
 function resolve(){
   phase='recover';remaining=1.06;
   const hit=choice!==kind;
   if(!hit)points++;
   hooks.resolve(kind,hit);
   title.textContent=hit?choice?'대응 실패':'시간 초과':kind==='beam'?'회피 성공':'상승 성공';
   caption.textContent=hit?(kind==='beam'?'레이저는 옆으로 회피':'충격파는 위로 상승'):'방어 성공  '+points+'회';
   controls()
 }
 function finish(){
   phase='done';motion=0;choice='';
   title.textContent=points===total?'전부 피했습니다!':total+'회 중 '+points+'회 성공';
   caption.textContent='음향과 장갑을 바꿔 다시 도전해 보세요';
   controls()
 }
 function update(dt){
   if(paused||!running())return;
   remaining-=dt;
   if(phase==='warn'&&choice===kind)motion+=dt;
   if(remaining>0)return;
   if(phase==='ready')warn();
   else if(phase==='warn')resolve();
   else if(round===total)finish();
   else prepare()
 }
 start.onclick=toggle;
 dodge.onclick=()=>answer('beam');rise.onclick=()=>answer('shock');
 $('alertOld').onclick=()=>preview(false);$('alertNew').onclick=()=>preview(true);
 return {
   enter(){
     phase='idle';round=points=motion=0;paused=false;choice='';
     title.textContent='연사 속 경보 훈련';
     caption.textContent='레이저는 회피, 충격파는 상승으로 피하세요.';
     preview(true);controls()
   },
   leave(){
     phase='off';paused=false;hooks.quiet();hooks.restore()
   },
   keydown(e){
     if(e.code==='Escape'){hooks.exit();return}
     if(e.code==='KeyA'||e.code==='ArrowLeft')answer('beam');
     else if(e.code==='Space'||e.code==='ArrowUp')answer('shock');
     else if(e.code==='KeyP')toggle();
     else return;
     e.preventDefault()
   },
   pause,update,
   get active(){return phase!=='off'},
   get paused(){return paused},
   get firing(){return phase==='ready'||phase==='warn'&&remaining>duration-.52},
   get warning(){return phase==='warn'&&!paused?{kind,duration,remaining}:null},
   get offset(){
     // Keep a late input responsive, then settle with smooth acceleration.
     const recovery=phase==='recover'?1-ease((.89-remaining)/.55):1;
     const progress=phase==='recover'?motion+1.06-remaining:motion;
     const amount=choice===kind?ease(progress/.175)*recovery:0;
     return {x:kind==='beam'?amount*4.7:0,y:kind==='shock'?amount*3.05:0}
   }
 }
}
