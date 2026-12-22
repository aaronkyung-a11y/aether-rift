// Track connected primary swings separately from the animation cycle and
// from the HIT tally, where one swing can hit several bodies.
export const TRAINING=-3, CHAIN_WINDOW=.94, FINISH_DAMAGE=429, FINISH_COLOR='#ffc864';
export const drills=[
 {name:'지상',start:[0,0,13],goal:[0,0,8.8]},
 {name:'공중',start:[0,0,13],goal:[0,2.6,8.8]},
 {name:'옥상',start:[8.5,5.02,-31.83],goal:[8.5,2.7,-27.55]},
 {name:'표적 전환',start:[0,0,13],goal:[0,0,8.8],other:[-3.1,0,16.1]}
];

export function resetChain(s){
 s.pivot=s.secondTarget=null;s.links=0;s.chainTime=0;s.chain=0;s.buffer=0
}
export function beginLink(s,cut){
 cut.ordinal=s.chain;
 cut.linked=s.links===cut.ordinal-1;
 cut.finisher=cut.linked&&cut.ordinal===3;
 if(cut.finisher)cut.base=FINISH_DAMAGE;
 s.buffer=0;s.finishFlash=0;
}
export function connect(s,cut,enemy){
 if(!cut?.ordinal||cut.scored||!cut.linked||s.chain!==cut.ordinal)return false;
 cut.scored=true;
 s.links=cut.ordinal;
 if(s.links===2)s.secondTarget=enemy;
 if(!cut.finisher)return false;
 s.finishes++;s.finishFlash=.56;
 s.en=Math.min(100,s.en+12);
 if(s.en>25)s.exhausted=false;
 return true
}
export function expireCut(s,cut){
 if(!cut?.ordinal)return;
 // A whiff breaks the chain. The next input can start on either wrist.
 if(!cut.scored||cut.ordinal===3){s.chainTime=s.links=0;s.pivot=s.secondTarget=null}
}
export function trainingGoal(s,touch,waiting,switching){
 if(waiting)return '낙성참 성공';
 if(switching)return touch?'전환 버튼을 누르세요':'F 또는 X로 표적 전환';
 if(s.links===2)return '한 번 더 · 낙성참';
 if(s.links===1)return '1타 명중 · 계속 공격';
 return touch?'쌍검을 길게 누르세요':'J를 길게 누르세요'
}

// The three notches sit on the existing button. Their colour follows
// actual contact, independently of how many targets a swing reached.
export function showLinks($,s,active){
 const el=$('chainPips'),btn=$('shootBtn');
 const stage=active?(s.finishFlash>0?3:s.links):0;
 el.hidden=!active;
 btn.classList.toggle('finalReady',stage>=2);
 if(!active)return;
 el.className='step'+stage;
 $('gunName').textContent=stage>=2?'낙성참':'쌍검';
 el.style.setProperty('--left',Math.max(0,Math.min(1,s.chainTime/CHAIN_WINDOW)))
}
