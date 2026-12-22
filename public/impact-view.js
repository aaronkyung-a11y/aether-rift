// An isolated range. Both rounds go through the same hit, armour and wreck
// simulation as a sortie. Neither playback speed nor the viewer saves a score.
import {Vector3} from './three.module.js';
export const IMPACT=-4;
const shots={Left:[1,0,0],Front:[0,0,-1],Right:[-1,0,0],Back:[0,0,1]};
const times=[.47,1.53],duration=4.36;
const ease=f=>{const t=Math.min(1,Math.max(0,f));return t*t*(3-2*t)};

export function impactView($,camera,{spawn,fire,resume,exit}){
 const panel=$('impactView'),toggle=$('impactPause'),speed=$('impactSpeed');
 const status=$('impactPhase'),progress=$('impactProgress');
 let direction='Left',time=0,round=0,rate=1,running=false,subject;
 const impulse=new Vector3();
 function play(on){
   running=on;
   toggle.textContent=on?'일시 정지':'계속 보기';
   toggle.hidden=time>=duration;
   if(on)resume()
 }
 function start(side=direction){
   direction=side;time=round=0;
   impulse.set(...shots[side]);
   for(const key in shots)$('hit'+key).setAttribute?.('aria-pressed',String(side===key));
   subject=spawn();
   panel.hidden=false;
   display();play(true)
 }
 function display(){
   // Keep the boots in frame during the first transfer of weight. Lower
   // the lens with the chest after the armour has separated.
   const k=time-times[1],fall=ease((k-.08)/1.46),pan=ease(time/duration);
   const angle=.14+.38*pan,range=(14.8-2.2*fall)*Math.max(1,1.35/camera.aspect);
   const drift=.64*fall;
   camera.position.set(range*Math.sin(angle)+impulse.x*drift,4.35+1.44*fall,range*Math.cos(angle)+impulse.z*drift);
   camera.lookAt(impulse.x*drift,3.15-2.08*fall,impulse.z*drift);
   camera.updateMatrixWorld();
   const phase=!round?'조준':round===1?'자세 붕괴':k<.65?'장갑 분리':k<1.65?'지면 충돌':'격파 완료';
   if(status.textContent!==phase)status.textContent=phase;
   progress.style.transform='scaleX('+time/duration+')'
 }
 function update(dt,advance){
   // Split at impact times. A long frame must not advance debris or the
   // pilot for time before their release.
   const end=Math.min(duration,time+dt*rate);
   while(time<end){
     const t=Math.min(end,times[round]??duration,time+1/75);
     advance(subject,t-time);
     time=t;
     if(time===times[round])fire(subject,impulse,round++);
   }
   display();
   if(time>=duration)play(false)
 }
 function close(){running=false;panel.hidden=true;subject=null;exit()}
 for(const key in shots)$('hit'+key).onclick=()=>start(key);
 $('impactReplay').onclick=()=>start();
 $('impactExit').onclick=close;
 speed.onclick=()=>{
   rate=rate===1?.5:1;
   speed.textContent=rate===1?'1×':'0.5×';
   speed.setAttribute?.('aria-label',rate===1?'0.5배속으로 보기':'기본 속도로 보기');
   if(time>=duration)start()
 };
 toggle.onclick=()=>play(!running);
 function keydown(event){
   if(event.repeat||event.metaKey||event.altKey||event.ctrlKey)return;
   if(event.code==='Escape'){event.preventDefault();close();return}
   const dir={ArrowLeft:'Left',ArrowRight:'Right',ArrowUp:'Front',ArrowDown:'Back'}[event.code];
   if(dir){event.preventDefault();start(dir)}
 }
 return {start,update,display,keydown,pause(){if(running)play(false)},get running(){return running}}
}
