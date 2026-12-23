// Convert displacement in game-space pixels to a unit movement vector.
// Ignore thumb jitter, then ease in without losing speed at the rim.
export function stickVector(x,y,radius){
 const distance=Math.hypot(x,y);
 if(radius<=0||distance<=radius*.14)return {x:0,y:0};
 const t=Math.min(1,(distance/radius-.14)/.86);
 const gain=t*(.63+.37*t)/distance;
 return {x:x*gain,y:y*gain}
}

const key='rift-touch-controls';
const options={attack:['right','left'],size:['normal','small','large'],aim:['normal','slow','fast']};
export let touchSensitivity=1;

export function bindTouchControls($,feedback){
 const panel=$('touchSettings'),game=$('game');
 let stored;
 try{stored=JSON.parse(localStorage.getItem(key))}catch{}
 const prefs={};
 for(const [name,values] of Object.entries(options)){
  prefs[name]=values.includes(stored?.[name])?stored[name]:values[0]
 }
 const buttons=panel.querySelectorAll('button[data-pref]');
 function apply(){
  const left=prefs.attack==='left';
  game.classList.toggle('leftFire',left);
  game.style.setProperty('--touchScale',({small:.9,normal:1,large:1.15})[prefs.size]);
  touchSensitivity=({slow:.72,normal:1,fast:1.32})[prefs.aim];
  $('stickSide').textContent=left?'오른쪽 조이스틱':'왼쪽 조이스틱';
  for(const button of buttons)button.setAttribute('aria-pressed',String(prefs[button.dataset.pref]===button.value))
 }
 for(const button of buttons)button.onclick=()=>{
  const name=button.dataset.pref;
  if(prefs[name]===button.value)return;
  prefs[name]=button.value;
  apply();
  try{
   localStorage.setItem(key,JSON.stringify(prefs));
   $('touchSaved').textContent='이 기기에 저장됨'
  }catch{$('touchSaved').textContent='이번 실행에만 적용됨'}
  feedback()
 };
 apply()
}
