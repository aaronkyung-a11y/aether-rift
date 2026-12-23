// One instrument shared by combat and practice. The event clock always comes
// from the simulation, including during hit stop and time dilation.
const names={beam:'레이저',salvo:'포격',rush:'돌진',shock:'충격파',lava:'용암',storm:'낙뢰'};
const directions=['정면','우전방','오른쪽','우후방','후방','좌후방','왼쪽','좌전방'];
export function bearingOf(source,player,camera){
 const m=camera.matrixWorld.elements;
 const dx=source.x-player.x,dz=source.z-player.z;
 const angle=Math.atan2(dx,-dz)-Math.atan2(-m[8],m[10]);
 return {angle,label:directions[(Math.round(angle*4/Math.PI)+8)%8]}
}
export function cautionPanel($){
 const panel=$('threatPanel'),needle=$('threatNeedle'),progress=$('threatLife');
 let spoken=new WeakMap();
 function hide(){
   if(panel.hidden)return;
   panel.hidden=true;$('hud').classList.remove('caution')
 }
 function set(id,value){const el=$(id);if(el.textContent!==value)el.textContent=value}
 function show(event,player,camera,drill=false){
   if(!event){hide();return}
   const {source,kind,remaining,duration}=event;
   const pattern=kind==='signature'?event.owner?.pattern:null;
   const local=kind==='lava'||kind==='storm',jump=kind==='shock'||pattern?.action==='상승';
   const {angle,label}=bearingOf(source,player,camera);
   if(panel.hidden){
     panel.hidden=false;
     panel.classList.toggle('demo',drill);
     if(!drill)$('hud').classList.add('caution')
   }
   panel.classList.toggle('rise',jump);
   needle.hidden=local;
   if(!local)needle.style.transform='rotate('+angle.toFixed(3)+'rad)';
   set('threatType',pattern?pattern.name:(local?'지면':label)+(event.owner?.second?' 2차 ':' ')+names[kind]);
   set('threatAction',pattern?pattern.action:jump?'상승':local?'이탈':'회피');
   set('threatClock',(Math.ceil(remaining*10)/10).toFixed(1)+'초');
   progress.style.transform='scaleX('+Math.min(1,Math.max(0,remaining/duration)).toFixed(3)+')'
 }
 function firstCue(event){
   // A host can attack more than once. Reappearing from cover in the
   // same windup or following one wave from windup to impact is one cue.
   if(!event)return false;
   const {owner}=event;
   const key=owner.cycle??0;
   if(spoken.get(owner)===key)return false;
   spoken.set(owner,key);
   return !owner.prewarned
 }
 return {show,firstCue,hide,clear(){hide();spoken=new WeakMap()}}
}
