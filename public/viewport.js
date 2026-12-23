// Menus, launch sequence and combat all share a landscape coordinate system.
// A local rotation works before the first tap and in embedded browsers where
// the native fullscreen or orientation APIs may be unavailable.
const game=document.getElementById('game');
// Manifest fullscreen has no DOM fullscreenElement to request or release.
export const fullWindow=matchMedia('(display-mode: fullscreen)');
// Remember how this window opened. The display-mode changes during a DOM
// fullscreen session and must not transfer ownership back to a sortie.
const nav=globalThis.navigator;
const android=/Android/i.test(nav?.userAgent||'')||nav?.userAgentData?.platform==='Android';
const appWindow=android&&window.self===window.top&&(
 matchMedia('(display-mode: standalone)').matches||
 matchMedia('(display-mode: minimal-ui)').matches||fullWindow.matches
);
const isFull=()=>fullWindow.matches||!!document.fullscreenElement;
const canRequest=()=>document.fullscreenEnabled&&!!document.documentElement.requestFullscreen;
let firstTap=false,request=null;

function stopWaiting(){
 if(!firstTap)return;
 firstTap=false;
 game.classList.remove('tapFullscreen');
 window.removeEventListener('click',onAppTap);
}
function requestScreen(){
 if(request)return request;
 if(isFull())return Promise.resolve(true);
 if(!canRequest())return Promise.resolve(false);
 // Call synchronously inside the trusted tap, before any await, import or timer.
 const root=document.documentElement;
 let result;
 try{result=root.requestFullscreen({navigationUI:'hide'})}
 catch{return Promise.resolve(false)}
 request=Promise.resolve(result).then(isFull,()=>false).finally(()=>{request=null});
 return request;
}
function tryAppScreen(){
 if(request)return request;
 if(!firstTap||nav?.userActivation?.isActive===false)return;
 stopWaiting();
 return requestScreen().then(ok=>{
   if(!ok&&!isFull())game.classList.add('retryFullscreen');
 });
}
function onAppTap(event){
 if(document.hidden||!event.isTrusted||event.target?.closest?.('#full, #shareApp, input, textarea, a[href]'))return;
 tryAppScreen();
}
if(appWindow){
 // A phone may drop DOM fullscreen while another app is in front. Only
 // re-arm after a background loss, never after Back on a visible game.
 let restore=false;
 function waitForTap(){
   if(firstTap||isFull()||!canRequest())return;
   firstTap=true;
   game.classList.add('tapFullscreen');
   window.addEventListener('click',onAppTap);
 }
 function suspend(){restore ||= isFull()}
 function resume(){
   if(document.hidden)return;
   if(restore)waitForTap();
   restore=false;
   measure()
 }
 waitForTap();
 document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume());
 window.addEventListener('pagehide',suspend);
 window.addEventListener('pageshow',resume);
 document.addEventListener('fullscreenchange',()=>{
   if(isFull())stopWaiting();
   game.classList.remove('retryFullscreen');
 });
 fullWindow.addEventListener?.('change',()=>{if(isFull())stopWaiting()})
}
export async function toggleFullscreen(){
 stopWaiting();
 if(request)return request;
 game.classList.remove('retryFullscreen');
 if(document.fullscreenElement){
   try{await document.exitFullscreen();return true}catch{return false}
 }
 return requestScreen();
}
const tactile=matchMedia('(pointer:coarse)').matches||globalThis.navigator?.maxTouchPoints>0;
const phone=()=>!!tactile||Math.min(innerWidth,innerHeight)<570;
let entered=false,autoFull=false,locked=false,pending=0;
let reverse=false;
try{reverse=localStorage.getItem('rift-reverse')==='1'}catch{}
export function measure(){
 const small=phone(),turned=small&&innerHeight>innerWidth;
 const w=turned?innerHeight:innerWidth,h=turned?innerWidth:innerHeight;
 for(const [key,value] of Object.entries({playing:entered,handheld:entered&&small,turned,reversed:turned&&reverse,shortField:h<=425,smallField:w<=640}))game.classList.toggle(key,value);
 game.style.setProperty('--sw',w+'px');game.style.setProperty('--sh',h+'px');
 game.style.setProperty('--thumb',Math.round(Math.min(1.32,Math.max(.8,Math.min(w/748,h/367)))*100)/100+'px');
 return {w,h,turned,small}
}
export function pointerDelta(dx,dy){
 if(!phone()||innerHeight<=innerWidth)return {dx,dy};
 return reverse?{dx:-dy,dy:dx}:{dx:dy,dy:-dx}
}
export function reverseField(){
 reverse=!reverse;
 try{localStorage.setItem('rift-reverse',reverse?'1':'0')}catch{}
 measure()
}
export async function enterField(){
 entered=true;
 const ticket=++pending;
 measure();
 if(!phone()||!tactile)return;
 if(appWindow){
   // Never end an installed app's fullscreen session when a match ends.
   // After a manual exit only the explicit fullscreen button may re-enter.
   await tryAppScreen();
 }else if(!isFull()&&canRequest()&&!request){
   autoFull=await requestScreen();
 }
 if(!entered){releaseDisplay();return}
 if(ticket!==pending)return;
 try{
  if(screen.orientation?.lock){await screen.orientation.lock('landscape');locked=true}
 }catch{}
 if(!entered)releaseDisplay();else measure()
}
function releaseDisplay(){
 if(locked){try{screen.orientation.unlock()}catch{}locked=false}
 if(autoFull&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
 autoFull=false
}
export function exitField(){
 entered=false;pending++;releaseDisplay();measure()
}
