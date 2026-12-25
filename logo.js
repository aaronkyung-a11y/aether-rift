import {measure} from './viewport.js';

const game=document.getElementById('game');
const intro=document.getElementById('intro');
const image=intro.querySelector('img');
const button=intro.querySelector('button');
measure();
window.addEventListener('resize',measure);
intro.oncontextmenu=e=>e.preventDefault();

// The fades are CSS animations (logo.css). Pause them while the page is hidden
// so the logo is actually seen once. No control on this screen skips it.
const fades=()=>intro.getAnimations?.({subtree:true})??[];
function visibility(){
  for(const fade of fades()){
    if(document.hidden)fade.pause();
    else if(fade.playState==='paused')fade.play();
  }
}
document.addEventListener('visibilitychange',visibility);
visibility();
const sleep=ms=>new Promise(done=>setTimeout(done,ms));

// Do not initialize any title hotkeys, deep links, game audio or 3D scene
// until the logo has actually played.
async function reveal(){
  await (image.getAnimations?.()[0]?.finished??sleep(3200));
  try {
    await import('./ui.js');
  } catch(error) {
    console.error(error);
    button.hidden=false;
    button.onclick=()=>location.reload();
    return;
  }
  window.removeEventListener('resize',measure);
  document.removeEventListener('visibilitychange',visibility);
  game.classList.remove('booting');
  intro.classList.add('lift');
  await sleep(450);
  intro.remove();
}
reveal();
