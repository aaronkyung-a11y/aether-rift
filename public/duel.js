import {peer} from './peer.js';
const $=id=>document.getElementById(id);
import {zoneNames as maps} from './operations.js';
const errors={
 missing:'방을 찾을 수 없어요. 코드를 확인하세요.',full:'이미 두 명이 참가한 방입니다.',
 invalid:'방 코드 여섯 자리를 확인하세요.',expired:'대기 시간이 지났어요. 방을 다시 만들어 주세요.',
 denied:'이 방에 접속할 수 없어요. 새 방을 만들어 주세요.',
 offline:'인터넷에 연결한 뒤 다시 시도해 주세요.',network:'대전 서버와 연결하지 못했어요. 잠시 후 다시 시도하세요.',
 engine:'전투 준비에 실패했어요. 새로고침 후 다시 시도하세요.',left:'상대가 방을 나갔어요. 다시 대전을 시작해 주세요.'
};
const endpoint=new URL('./api/duel',location.href);
const cleanCode=value=>value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);
async function post(data,timeout=6000){
 if(!navigator.onLine)throw Error('offline');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{
   const res=await fetch(endpoint,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},
     body:JSON.stringify(data),signal:controller.signal});
   const info=await res.json();
   if(!res.ok||info.error)throw Error(info.error||'network');
   return info;
 }finally{clearTimeout(timer)}
}
function withdraw(auth){
 if(!auth)return;
 const body=JSON.stringify({action:'leave',...auth});
 fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true}).catch(()=>{});
}
export function lobby({pilots,preload,enterField,exitField}){
 const panel=document.createElement('section');
 panel.id='duelLobby';panel.hidden=true;panel.setAttribute('role','dialog');
 panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','duelTitle');
 panel.innerHTML=`
 <div class="briefing">
 <header><h2 id="duelTitle">1:1 대전</h2><span class="dvtag">ONLINE DUEL</span>
 <button id="duelClose" aria-label="방 나가기"><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m5 5 14 14M5 19 19 5"/></svg></button></header>
 <div class="dvplayers">
 <div class="dvcard"><i class="dvart"></i><div class="dvname"><small>YOU</small><b></b><span></span></div></div>
 <div class="dvcard"><i class="dvart"></i><div class="dvname"><small>RIVAL</small><b></b><span></span></div></div>
 </div>
 <div class="dvstatus"><b id="duelMap"></b><span>상대 기체를 격파하세요. 5분이 지나면 남은 체력 비율로 승부를 가립니다.</span></div>
 <footer id="duelSetup">
 <button class="dvprimary" id="duelHost">방 만들기</button>
 <form class="dvform" id="duelForm"><input type="text" id="duelInput" maxlength="6" aria-label="방 코드" placeholder="방 코드 6자리" autocapitalize="characters" autocomplete="off" spellcheck="false" enterkeyhint="join">
 <button id="duelJoin" type="submit">참가하기</button></form>
 </footer>
 <footer id="duelRoom" hidden><b id="duelCode"></b><span id="duelProgress" class="dvprogress" role="status"></span>
 <button id="duelCopy" class="dvprimary">코드 복사</button></footer>
 <p id="duelError" role="alert" hidden></p>
 </div>`;
 $('game').append(panel);
 const menu=$('menu'),input=$('duelInput'),copy=$('duelCopy'),progress=$('duelProgress');
 const controls=[$('duelHost'),$('duelJoin'),input];
 let pilot,map,current=null,attempt=0;
 function card(side,id){
   const el=panel.querySelectorAll('.dvcard')[side],p=pilots[id];
   el.classList.toggle('dvunknown',!p);
   el.querySelector('i').className='dvart '+(p?'face '+p.id:'');
   el.querySelector('i').textContent=p?'':'?';
   el.querySelector('b').textContent=p?.name||'상대 대기 중';
   el.querySelector('span').textContent=p?.frame||'미접속';
 }
 function message(code){
   $('duelError').hidden=!code;
   $('duelError').textContent=code?(errors[code]||errors.network):'';
 }
 function busy(on){controls.forEach(el=>el.disabled=on)}
 function setup(err){
   busy(false);card(0,pilot);card(1,null);
   $('duelSetup').hidden=false;$('duelRoom').hidden=true;
   $('duelMap').textContent='개설 전장 · '+maps[map];message(err);
   if(!panel.hidden)$('duelHost').focus({preventScroll:true});
 }
 function cancel(){
   attempt++;
   current?.stop(true);
   panel.hidden=true;menu.inert=false;$('duelOpen').focus({preventScroll:true});
 }
 $('duelClose').onclick=cancel;
 copy.onclick=async()=>{
   if(!current)return;
   try{await navigator.clipboard.writeText(current.auth.code);copy.textContent='복사 완료'}
   catch{const r=document.createRange();r.selectNodeContents($('duelCode'));const s=window.getSelection();s.removeAllRanges();s.addRange(r);copy.textContent='직접 복사'}
 };
 input.oninput=()=>{input.value=cleanCode(input.value);message()};
 window.addEventListener('keydown',ev=>{
   if(panel.hidden)return;
   ev.stopImmediatePropagation();
   if(ev.key==='Escape'){ev.preventDefault();cancel()}
   if(ev.key==='Tab'){
     ev.preventDefault();
     const focusable=[...panel.querySelectorAll('button,input')].filter(el=>!el.disabled&&el.getClientRects().length);
     const i=focusable.indexOf(document.activeElement);
     focusable[(i+(ev.shiftKey?-1:1)+focusable.length)%focusable.length]?.focus();
   }
 },true);
 window.addEventListener('pagehide',()=>{if(!panel.hidden)cancel();else current?.disconnect()});
 $('duelHost').onclick=()=>connect('create');
 $('duelForm').onsubmit=e=>{e.preventDefault();connect('join')};
 async function connect(action){
   if(current||input.disabled)return;
   const code=cleanCode(input.value);
   if(action==='join'&&code.length!==6){message('invalid');input.focus();return}
   input.blur();busy(true);message();const ticket=++attempt;
   try{
     const game=await preload();
     if(!game)throw Error('engine');
     await game.ready;
     if(ticket!==attempt)return;
     const before=performance.now();
     const info=await post(action==='create'?{action,pilot,map}:{action,pilot,code});
     if(ticket!==attempt){withdraw({token:info.token,code:info.code});return}
     current=channel(info,game);
     $('duelSetup').hidden=true;$('duelRoom').hidden=false;
     $('duelCode').textContent=info.code;
     copy.hidden=false;copy.textContent='코드 복사';progress.textContent='친구에게 코드를 알려 주세요';
     $('duelClose').focus({preventScroll:true});
     current.update(info,before);
   }catch(e){if(ticket===attempt){current?.stop(true);setup(e.message)}}
 }
 function channel(info,game){
   const {slot,code,token}=info,auth={code,token},other=1-slot;
   let running=false,stopped=false,rival=null,seq=0,pose=null,damage=0,pending=null,lastPose=null;
   let next,launchAt,countdown,packetTime=performance.now(),sentSignal=null,gotSignal=false;
   const link=peer(slot,applyPose);
   function applyPose(p){
     if(stopped||!p||!Number.isFinite(p.n)||(lastPose&&lastPose.n>=p.n))return;
     lastPose=p;if(running)game.receiveDuel(p);
   }
   function stop(notify=false){
     if(stopped)return;
     stopped=true;clearTimeout(next);clearTimeout(launchAt);clearInterval(countdown);link.close();current=null;
     if(notify)withdraw(auth);
   }
   function disconnect(){
     stop(true);
     if(running)game.healthDuel(1,1,'loss','network');
     else setup('network');
   }
   function start(){
     if(stopped)return;
     clearInterval(countdown);panel.hidden=true;menu.inert=false;
     document.activeElement?.blur?.();
     enterField();
     try{
       running=true;
       game.start(pilots[pilot],pilot,1,info.map,{
         slot,rival:pilots[rival],
         snapshot(value){if(!stopped){pose=value;link.send(value)}},
         hit(amount){if(!stopped&&Number.isFinite(amount))damage+=Math.max(0,Math.round(amount))},
         leave:()=>stop(true)
       });
       if(lastPose)game.receiveDuel(lastPose);
     }catch(e){
       console.error(e);stop(true);exitField();menu.hidden=false;menu.inert=true;
       panel.hidden=false;setup('engine');
     }
   }
   function update(data,before){
     if(stopped)return;
     packetTime=performance.now();message();
     if(data.winner!=null){
       stop();
       if(!running){setup(data.reason==='left'?'left':'expired');return}
       const result=data.winner===2?'draw':data.winner===slot?'win':'loss';
       game.healthDuel(data.hp[slot],data.hp[other],result,data.reason);return;
     }
     if(data.signal&&!gotSignal){gotSignal=true;link.accept(data.signal)}
     if(data.startAt&&rival===null){
       rival=data.pilots[other];card(1,rival);copy.hidden=true;
       $('duelMap').textContent='전장 · '+maps[data.map];
       const wait=Math.max(0,data.startAt-data.now-Math.min(900,(packetTime-before)/2));
       const at=performance.now()+wait;
       const tick=()=>{progress.textContent=Math.max(1,Math.ceil((at-performance.now())/1000))+'초 뒤 출격'};
       tick();countdown=setInterval(tick,100);launchAt=setTimeout(start,wait);
     }
     applyPose(data.pose);
     if(running)game.healthDuel(data.hp[slot],data.hp[other]);
     next=setTimeout(sync,rival===null?950:running?Math.max(15,157-(packetTime-before)):330);
   }
   async function sync(){
     if(stopped)return;
     if(!pending){
       const signal=link.signal;
       pending={action:'sync',...auth,seq:++seq,pose,damage,wantSignal:!gotSignal};
       if(signal&&signal!==sentSignal)pending.signal=signal;
       damage=0;
     }
     const before=performance.now();
     try{
       const data=await post(pending,3200);
       if(stopped)return;
       if(pending.signal)sentSignal=pending.signal;
       pending=null;update(data,before);
     }catch(e){
       if(stopped)return;
       const stale=performance.now()-packetTime;
       if(stale>12500||['denied','missing','invalid','expired'].includes(e.message)){
         stop(true);
         if(running)game.healthDuel(1,1,'loss','network');else setup(e.message);
         return;
       }
       if(!running)message(e.message);
       // Retry exactly the same sequence number to prevent duplicate damage.
       next=setTimeout(sync,480);
     }
   }
   return {auth,stop,update,disconnect};
 }
 return {open(id,region){
   pilot=id;map=region>=0?region:3;
   menu.inert=true;panel.hidden=false;input.value='';setup(navigator.onLine?'':'offline');
 }};
}
