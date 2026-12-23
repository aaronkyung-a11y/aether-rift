import {flushPendingSaves} from './save-store.js';

// Explicit checks are available on the title screen. A background install
// can finish during combat, but must never reload a running game.
export function bindUpdates(){
  const $=id=>document.getElementById(id);
  const row=$('buildStatus'),text=$('updateReady'),button=$('checkUpdate');
  const badge=$('releaseTag'),help=$('help'),guide=$('guide'),sw=navigator.serviceWorker;
  const base=new URL('./',location.href);
  const label=help.title;
  let reg,observed,poll,applying=false,checking=false,timeout,broken=false;
  const activeTitle=()=>!$('menu').hidden&&!guide.hidden&&!$('game').classList.contains('playing');
  function show(state,description,action='업데이트 확인',enabled=true){
    row.hidden=false;row.dataset.state=state;
    text.textContent=description;
    $('updateAction').textContent=action;button.disabled=!enabled;
    const available=!!reg?.waiting;
    badge.classList.toggle('available',available);
    help.title=label+(available?' · 새 버전 준비됨':'');
    help.setAttribute('aria-label',help.title);
  }
  const online=()=>navigator.onLine!==false;
  function render(checked=false){
    if(applying)return;
    if(reg?.waiting){
      show('waiting','새 버전 준비 완료 · 적용하면 게임이 다시 열립니다.','지금 적용');
    }else if(reg?.installing){
      show('working',reg.active?'새 버전 다운로드 중':'오프라인 파일 저장 중','준비 중',false);
    }else if(!online()){
      show(reg?.active?'ready':'warning',reg?.active?'오프라인 · 싱글 플레이 가능':'오프라인 · 인터넷에 연결해 준비를 마치세요.','업데이트 확인',false);
    }else if(checking){
      show('working','새 버전 확인 중','확인 중',false);
    }else if(broken){
      show('warning',reg?.active?'업데이트 실패 · 현재 버전 유지 중':'오프라인 저장 실패 · 연결과 여유 공간을 확인하세요.','다시 시도');
    }else if(reg?.active){
      show('ready',(checked?'최신 버전 · ':'')+'오프라인 플레이 가능');
    }else show('working','오프라인 준비 중','준비 중',false);
  }
  function request(worker,type,ms){
    return new Promise((resolve,reject)=>{
      const {port1,port2}=new MessageChannel();
      const done=(value)=>{clearTimeout(timer);port1.close();value?resolve(value):reject(Error('worker unavailable'))};
      const timer=setTimeout(()=>done(),ms);
      port1.onmessage=e=>done(e.data);
      try{worker.postMessage({type},[port2])}catch{done()}
    });
  }
  async function progress(){
    const w=reg.installing;
    if(!w||reg.waiting||!activeTitle()||document.hidden||applying)return;
    try{
      const info=await request(w,'rift:progress',950);
      if(reg.installing===w&&!reg.waiting&&info.total&&!applying)
        text.textContent=(reg.active?'새 버전 다운로드 중':'오프라인 파일 저장 중')+'  ·  '+Math.floor(info.done*100/info.total)+'%';
    }catch{/* Earlier workers have no progress channel. */}
  }
  function watch(){
    const w=reg?.installing;
    if(w&&observed!==w){
      broken=false;observed=w;
      clearInterval(poll);poll=setInterval(progress,1200);
      w.addEventListener('statechange',()=>{
        if(w!==observed)return;
        if(w.state!=='installing')clearInterval(poll);
        if(w.state==='redundant'&&!reg.waiting)broken=true;
        render()
      });
    }
    render()
  }
  async function check(manual=false){
    if(checking||applying)return;
    checking=true;broken=false;render();
    try{
      if(!reg){
        reg=await sw.register(new URL('sw.js',base),{scope:base.href,updateViaCache:'none'});
        reg.addEventListener('updatefound',watch);
      }else if(!reg.installing&&!reg.waiting&&online())await reg.update();
      watch()
    }catch{broken=true}
    finally{checking=false;render(manual)}
  }
  function release(){
    applying=false;guide.inert=false;clearTimeout(timeout)
  }
  function changed(){
    if(!applying){render();return}
    release();
    if(activeTitle()&&flushPendingSaves())location.reload();
    else show('warning','새 버전이 준비됐습니다. 기록을 저장한 뒤 앱을 다시 여세요.','다시 확인');
  }
  async function apply(){
    if(applying||!activeTitle()||!reg.waiting)return;
    if(!flushPendingSaves()){
      show('warning','저장하지 못한 기록이 있습니다. 여유 공간을 확보하세요.','저장 후 적용');return
    }
    applying=true;guide.inert=true;
    show('working','새 버전 적용 중','적용 중',false);
    const retry=message=>{
      if(!applying)return;
      release();show('warning',message,'다시 시도')
    };
    try{
      const answer=await request(reg.waiting,'rift:apply',4000);
      if(!applying)return;
      if(answer.result==='busy')retry('다른 에테르 리프트 창을 닫고 다시 시도하세요.');
      else timeout=setTimeout(()=>retry('게임 창을 모두 닫고 다시 열면 새 버전이 적용됩니다.'),6500);
    }catch{retry('게임 창을 모두 닫고 다시 열면 새 버전이 적용됩니다.')}
  }
  if(!isSecureContext||!sw){
    show('warning','이 환경에서는 온라인으로만 플레이할 수 있습니다.','업데이트 확인',false);return
  }
  button.onclick=()=>reg?.waiting?apply():check(true);
  sw.addEventListener('controllerchange',changed);
  window.addEventListener('keydown',e=>{
    if(applying){e.preventDefault();e.stopImmediatePropagation()}
  },true);
  window.addEventListener('offline',()=>render());
  window.addEventListener('online',()=>check());
  window.addEventListener('pageshow',e=>{if(e.persisted)watch()});
  return check()
}

if(typeof window!=='undefined'){
  window.addEventListener('load',()=>bindUpdates(),{once:true});
  window.addEventListener('pagehide',flushPendingSaves);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flushPendingSaves()});
}
