// Menus, launch sequence and combat all share a landscape coordinate system.
// A local rotation works before the first tap and in embedded browsers where
// the native fullscreen or orientation APIs may be unavailable.
const game=document.getElementById('game');
// Manifest fullscreen has no DOM fullscreenElement to request or release.
export const fullWindow=matchMedia('(display-mode: fullscreen)');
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
 const el=document.documentElement;
 if(!fullWindow.matches&&!document.fullscreenElement&&document.fullscreenEnabled&&el.requestFullscreen){
   try{await el.requestFullscreen({navigationUI:'hide'});autoFull=true}catch{}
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
