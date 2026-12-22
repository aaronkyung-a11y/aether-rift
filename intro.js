import {measure} from './viewport.js';

const game=document.getElementById('game');
const intro=document.getElementById('intro');
const video=intro.querySelector('video');
const button=intro.querySelector('button');
const duration=4.5;
measure();
window.addEventListener('resize',measure);
intro.oncontextmenu=e=>e.preventDefault();

// Do not initialize any title hotkeys, deep links, game audio or 3D scene
// until the logo has actually played. Keep the page usable on codec errors.
async function reveal(){
  cancelAnimationFrame(frame);
  video.pause();
  try {
    await import('./ui.js');
    window.removeEventListener('resize',measure);
    document.removeEventListener('visibilitychange',visibility);
    game.classList.remove('booting');
    intro.remove();
  } catch(error) {
    console.error(error);
    button.className='play';
    button.textContent='다시 불러오기';
    button.removeAttribute('aria-label');
    button.hidden=false;
    button.onclick=()=>location.reload();
  }
}

let frame, last=performance.now(), progress=0, stalled=0;
let still=false, done=false, blocked=false, attempt=0;

function fallback(){
  if(done||still)return;
  still=true;
  button.hidden=true;
  video.pause();
  const image=new Image();
  image.alt='AaronK';
  image.src='aaronk.webp';
  video.replaceWith(image);
  progress=0;
  last=performance.now();
}

function watch(now){
  const dt=Math.max(0,(now-last)/1000);
  last=now;
  if(!document.hidden) {
    if(still) {
      progress+=Math.min(.1,dt);
    } else if(!blocked) {
      if(!video.seeking&&video.currentTime>progress){
        progress=video.currentTime;
        stalled=0;
      } else {
        stalled+=dt;
      }
      if(stalled>9) fallback();
    }
    if(still ? progress>=duration : video.ended && progress>=duration-.08) {
      done=true;
      reveal();
      return;
    }
  }
  frame=requestAnimationFrame(watch);
}

function controls(){
  button.hidden=!blocked&&!video.muted;
  button.classList.toggle('play',blocked);
  const label=blocked?'로고 재생':'로고 소리 켜기';
  button.setAttribute('aria-label',label);
  button.title=label;
  button.innerHTML=blocked?label:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5"/></svg>';
}
async function play(){
  if(done||still||document.hidden)return;
  const ticket=++attempt;
  try {
    await video.play();
  } catch(error){
    if(ticket!==attempt||done||still||document.hidden)return;
    if(video.error||error.name==='NotSupportedError'){fallback();return}
    if(!video.muted){video.muted=true;return play()}
    // Low-power mode and embedded browsers can require a physical tap.
    blocked=true;
    controls();
    return;
  }
  if(ticket!==attempt||done||still)return;
  blocked=false;
  controls();
}
button.onclick=()=>{
  video.muted=false;
  play();
};
video.onerror=fallback;
video.onseeking=()=>{
  if(!still&&!done&&video.currentTime>progress+.04)video.currentTime=progress;
};
video.onratechange=()=>{if(video.playbackRate!==1)video.playbackRate=1};
function visibility(){
  last=performance.now();
  if(still||done)return;
  if(document.hidden){attempt++;video.pause()}
  else if(!video.ended)play();
}
document.addEventListener('visibilitychange',visibility);
if(video.error)fallback();
else play();
frame=requestAnimationFrame(watch);
