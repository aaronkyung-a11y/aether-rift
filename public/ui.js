import {bindTouchControls} from './touch-controls.js';
import {missionBoard} from './mission-board.js';
import {makeWorkshop} from './workshop.js';
import {career,configure} from './career.js';
import {TRAINING,drills} from './chain.js';
import {audio} from './audio.js';
import {enterField,exitField,measure,reverseField,fullWindow,toggleFullscreen} from './viewport.js';
const $=id=>document.getElementById(id);
measure();
window.addEventListener('resize',()=>{if(!$('menu').hidden)measure()});
$('hangarFlip').onclick=()=>{reverseField();audio.sfx('ui')};
const pilots=[
 {id:'lyra',crit:42,name:'리라',frame:'세라프',role:'고속 근접형',type:0,hp:1060,speed:13.8,shot:32,interval:.15,sword:360,slash:3.2,missiles:5,reload:3.6,tint:'#ff9f45',special:'SOLAR EDGE',gun:'쌍검',skills:['쌍검','반격','교차베기','연속참'],specialty:'낙성참 · 추격베기',
  moves:['길게 눌러 연속 공격합니다. 싱글에서 두 번 연속 맞히면 세 번째에 낙성참을 씁니다. 빗나가면 처음부터 다시 이어 가세요.','공격을 막고 가까이서 공격한 적을 향해 반격합니다. 싱글에서 실탄이 닿기 직전에 쓰면 멀리 있는 적에게 탄환을 튕겨냅니다.','락온한 적에게 돌진합니다. 싱글에서 명중 후 2초 안에 한 번 더 누르면 추격베기를 씁니다. 다른 적으로 바꿔도 됩니다.','빠른 참격을 연달아 퍼붓습니다.']},
 {id:'kael',crit:22,name:'카엘',frame:'바스티온',role:'중장갑 포격형',type:1,hp:1490,speed:9.8,shot:106,interval:.42,sword:200,slash:8,missiles:6,reload:6.4,tint:'#5dc6ff',special:'RAIL BURST',gun:'레일건',skills:['레일건','중력장','요새화','열광선'],specialty:'고출력 충전 포격',
  moves:['길게 눌러 충전하고 손을 떼면 발사합니다. 완충 시 자동으로 발사합니다.','중력장으로 주변 적을 끌어모읍니다.','이동이 느려지는 대신 방어력이 높아지고 충전이 빨라집니다.','고출력 광선을 지속적으로 발사합니다.']},
 {id:'rhea',crit:14,name:'레아',frame:'베스퍼',role:'연사 돌격형',type:4,hp:985,speed:15.6,shot:21,interval:.083,sword:248,slash:4.1,missiles:5,reload:4.8,tint:'#ff4c88',special:'ROSE STORM',gun:'쌍열포',skills:['쌍열포','표식폭발','냉각회피','꽃폭풍'],specialty:'쌍열포 표식 폭발',
  moves:['연사로 적에게 표식을 남깁니다. 오래 쏘면 과열됩니다.','표식을 터뜨려 총열을 식힙니다. 10중첩 이상이면 짧게 무적이 됩니다.','옆으로 빠르게 피하며 총열을 식힙니다.','과열 없이 꽃잎처럼 탄환을 흩뿌립니다.']},
 {id:'sol',crit:10,name:'솔',frame:'아틀라스',role:'원거리 화력형',type:5,hp:1240,speed:11.7,shot:38,interval:.21,sword:420,slash:5.5,missiles:10,reload:5.6,tint:'#45ffd1',special:'JADE NOVA',gun:'드론',skills:['드론','유도탄','관통포','궤도폭격'],specialty:'관통 레이저와 유도탄',
  moves:['드론으로 적을 공격합니다.','유도탄 10발을 쏩니다. 목표가 격파되면 40m 안의 가까운 적을 다시 추적합니다.','락온한 적과 그 앞뒤의 적을 관통하는 레이저를 쏩니다. 2기 이상 맞히면 재사용 시간이 5.5초에서 3.5초로 줄어듭니다. 건물은 뚫지 못합니다.','궤도 위에서 전장에 폭격을 가합니다.']}
];
let muted=false, selected=0, difficulty=1, loading=false;
const levels=[...document.querySelectorAll('.levelSwitch button')];
const weapons=[...document.querySelectorAll('.weapon span')];
let showroom,audition=[],demo=[];
const keys=['J','E','Q','R'];
const skillViews=keys.map(key=>{
 const row=document.createElement('div'),label=document.createElement('b'),binding=document.createElement('kbd'),name=document.createElement('span'),detail=document.createElement('p');
 binding.textContent=key;label.append(binding,name);row.append(label,detail);$('skillList').append(row);
 return {name,detail};
});
function chooseLevel(i){
 difficulty=(i+levels.length)%levels.length;
 levels.forEach((b,j)=>b.setAttribute('aria-pressed',String(difficulty===j)));
 board.count();
 audio.sfx('ui');
}
levels.forEach((b,i)=>b.onclick=()=>chooseLevel(i));
const picks=[...document.querySelectorAll('.pick')], arts=[...document.querySelectorAll('.art')];
function select(i){
 if(demo.length)stopDemo();
 selected=(i+4)%4;
 const base=pilots[selected],tuned=configure(base,selected,career().frames[selected]);
 const p=region===-2?base:tuned;
 $('workshopLevel').textContent='LV.'+tuned.level;
 picks.forEach((b,j)=>{b.classList.toggle('chosen',selected===j);b.setAttribute('aria-pressed',String(selected===j));arts[j].classList.toggle('active',selected===j)});
 $('call').textContent=p.id.toUpperCase();$('frameName').textContent=p.frame;$('role').textContent=p.role;
 $('powerName').textContent=p.special;$('cutin').className=p.id;$('hudPortrait').className='hud-portrait face '+p.id;$('hudName').textContent=p.id.toUpperCase();$('game').style.setProperty('--pilotTint',p.tint);
 $('crest').setAttribute('href','#crest-'+p.id);$('specialName').textContent=p.special;$('specialty').textContent=p.specialty;$('critStat').textContent='치명타 '+p.crit+'%';
 if(p.alternate)$('specialty').textContent=p.gun+' 장착';
 $('signature').setAttribute('aria-label',p.name+' 전투 스킬 보기');
 $('signature').classList.toggle('newMove',p.id==='lyra');
 $('skillList').classList.toggle('newMove',p.id==='lyra');
 $('guidePilot').textContent=p.name;
 $('critHelp').textContent=p.name+' · 명중 시 '+p.crit+'% 확률로 치명타가 발생해 기본 피해의 2.6배를 줍니다.';
 p.skills.forEach((skill,j)=>{
   if(!j)skill=p.gun;
   weapons[j].textContent=skill;
   skillViews[j].name.textContent=skill;
   skillViews[j].detail.textContent=p.moves[j];
 });
}
picks.forEach((b,i)=>b.onclick=()=>{select(i);audio.sfx('ui')});
function toggleSound(){muted=!muted;if(muted&&demo.length)stopDemo();audio.mute(muted);$('sound').classList.toggle('muted',muted);$('sound2').textContent=$('sound').title=muted?'소리 켜기':'소리 끄기';$('sound').setAttribute('aria-label',$('sound').title);audio.sfx('ui')}
$('sound').onclick=$('sound2').onclick=toggleSound;
for(const name of ['fxVolume','musicVolume']){
 const el=$(name);
 try{el.value=localStorage.getItem('rift3-'+name)??el.value}catch{}
 const set=()=>audio.volume(name,Number(el.value)/100);
 set();
 el.oninput=()=>{set();try{localStorage.setItem('rift3-'+name,el.value)}catch{}};
}

function practiceAudioLabel(){
 $('practiceAudio').textContent=muted||Number($('fxVolume').value)===0?'소리 켜기':'소리 끄기'
}
$('practiceAudio').onclick=()=>{
 audio.start();
 const quiet=Number($('fxVolume').value)===0;
 if(quiet){$('fxVolume').value=65;$('fxVolume').oninput()}
 if(muted||!quiet)toggleSound();
 practiceAudioLabel()
};
function syncFullscreen(){
 const button=$('full'),active=!!document.fullscreenElement;
 button.hidden=!document.fullscreenEnabled||(fullWindow.matches&&!active);
 button.title=active?'전체 화면 종료':'전체 화면';
 button.setAttribute('aria-label',button.title);
}
$('full').onclick=async()=>{
 const ok=await toggleFullscreen();
 $('hint').textContent=ok?'':'전체 화면으로 전환하지 못했어요. 브라우저의 전체 화면 권한을 확인하세요.';
};
document.addEventListener('fullscreenchange',syncFullscreen);
fullWindow.addEventListener?.('change',syncFullscreen);
syncFullscreen();
bindTouchControls($,()=>audio.sfx('ui'));
const manual=$('guide').querySelector('.dialog');
let guideFrom;
function guideMode(touch){
 $('pcHelp').hidden=touch;$('touchHelp').hidden=!touch;
 $('touchMode').setAttribute('aria-pressed',String(touch));$('pcMode').setAttribute('aria-pressed',String(!touch));
 $('skillList').classList.toggle('touchMode',touch);
}
guideMode(matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0||Math.min(innerWidth,innerHeight)<570);
$('touchMode').onclick=()=>{
 guideMode(true);
 $('touchSettings').scrollIntoView({block:'nearest',inline:'nearest'})
};
$('pcMode').onclick=()=>guideMode(false);
function stopDemo(){
 showroom?.stopPreview();
 for(const timer of audition)clearTimeout(timer);
 for(const sound of new Set(demo.map(cue=>cue[1])))audio.stop(sound);
 $('baySoundLabel').textContent='무기음 듣기';$('bayHear').setAttribute('aria-pressed','false');
 audition=[];demo=[];$('hear').textContent=muted?'소리 켜고 듣기':'무기음 듣기';
}
$('bayHear').onclick=$('hear').onclick=()=>{
 if(demo.length){stopDemo();return}
 if(muted)toggleSound();
 showroom?.stopWalk();
 audio.start();$('hear').textContent='■ 정지';
 $('baySoundLabel').textContent='정지';$('bayHear').setAttribute('aria-pressed','true');
 // Give the frame time to shoulder both guns. Keep the report and its
 // visible recoil on the same cadence as the battle's alternating barrels.
 const period=pilots[2].interval,burst=[];
 function rounds(count,at){
   for(let i=0;i<count;i++){
     const pan=burst.length%2?.15:-.15;
     burst.push([at+Math.round(i*period*1000),'twin',pan,period])
   }
 }
 if(selected===2){
   rounds(15,220);
   rounds(8,burst[burst.length-1][0]+450)
 }
 demo=[
  [[0,'blade',-.31],[69,'cut',-.22],[338,'blade2',.31],[396,'cut',.22],[716,'combo'],[824,'shatter'],[1840,'deflect']],
  [[0,'charge'],[934,'rail'],[1645,'explode',-.36]],
  burst,
  [[0,'drone',-.34],[315,'drone',.34],[721,'swarm'],[1496,'rail'],[2230,'nova']]
 ][selected];
 const cues=demo;
 const play=()=>{
   if(cues!==demo)return; // cancelled, switched pilot or restarted during decode
   if(cues===burst)showroom?.startPreview(cues);
   if(cues!==burst||!audio.previewBurst(cues)){
     for(const [ms,name,pan,interval] of cues)audition.push(setTimeout(()=>audio.sfx(name,pan,interval),ms));
   }
   audition.push(setTimeout(stopDemo,[3020,4000,3300,3960][selected]))
 };
 audio.whenReady(play)
};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&demo.length)stopDemo()});
function guide(open,from){
 stopDemo();
 $('guide').hidden=!open;$('menu').inert=open;audio.sfx('ui');
 if(open){
   guideFrom=from;
   manual.focus({preventScroll:true});
   manual.scrollTop=0;
   if(from===$('signature')&&manual.scrollHeight>manual.clientHeight){
     const skillPanel=$('guidePilot').closest('.pilotManual');
     if(skillPanel.getBoundingClientRect().top>=$('pcHelp').parentElement.getBoundingClientRect().bottom-1)manual.scrollTop=manual.scrollHeight;
   }
 }else guideFrom.focus({preventScroll:true});
}
$('help').onclick=$('signature').onclick=e=>guide(true,e.currentTarget);
$('closeGuide').onclick=()=>guide(false);
$('guide').onclick=e=>{if(e.target===$('guide'))guide(false)};
let region=-1;
const timed=$('mapView').querySelector('.timed');
const regions=[...document.querySelectorAll('.mapOption')];
function showMap(open){
 $('mapView').hidden=!open;$('menu').inert=open;
 (open?regions.find(b=>b.getAttribute('aria-pressed')==='true'):$('mapOpen')).focus({preventScroll:true});audio.sfx('ui')
}
$('mapOpen').onclick=()=>showMap(true);$('mapClose').onclick=()=>showMap(false);
$('mapView').onclick=e=>{if(e.target===$('mapView'))showMap(false)};
const fields=regions.filter(node=>node!==timed);
function chooseMap(node){
 const sprint=node===timed;
 region=sprint?-2:fields.indexOf(node)-1;select(selected);
 $('mapChoice').textContent=node.querySelector('b').textContent;
 const action=sprint?'60초 격파전':region===9?'레이드 출격':region===8?'편대 출격':'출격하기';
 $('startLabel').textContent=action;
 $('start').setAttribute('aria-label',sprint?'60초 격파전 출격':action);
 $('start').classList.toggle('timed',sprint);
 regions.forEach(b=>b.setAttribute('aria-pressed',String(b===node)));
}
regions.forEach(node=>node.onclick=()=>{chooseMap(node);showMap(false)});
let bundle;function preload(){return bundle??=import('./game.js').catch(e=>{bundle=null;console.error(e);return null})}
async function launch(training=false,drill=1,special=null){
 if(loading||$('menu').hidden||!$('guide').hidden)return;
 stopDemo();loading=true;audio.start();enterField();$('hint').textContent='';$('menu').inert=true;$('start').style.filter='brightness(1.25)';
 const timer=setTimeout(()=>$('hint').textContent='전투 장갑 준비 중…',200);
 try{const mod=await preload();if(!mod)throw Error('3D initialization failed');await mod.ready;if(training==='breach')mod.startImpact(pilots[selected],selected,true);
 else if(training==='impact')mod.startImpact(pilots[selected],selected);
 else if(training==='cover')mod.startCover(pilots[2]);
 else if(['range','sound','alert'].includes(training)){practiceAudioLabel();mod.startRange(pilots[2],training==='alert'?'alert':training==='sound')}
 else mod.start(pilots[selected],selected,difficulty,training===true?TRAINING:(special??region),null,drill,true,special!==null);
 $('hint').textContent=''}catch(e){exitField();console.error(e);$('hint').textContent='불러오지 못했어요. 새로고침 후 다시 시도해 주세요.'}finally{loading=false;clearTimeout(timer);$('menu').inert=false;$('start').style.filter=''}
}
$('start').onclick=()=>launch();
function sortie(id){
 if(loading)return;
 if(!$('guide').hidden)guide(false);
 chooseMap($(id+'Choice'));launch()
}
$('raidGate').onclick=$('raidLaunch').onclick=()=>sortie('raid');
$('metroLaunch').onclick=()=>sortie('metro');
$('districtOpen').onclick=()=>{
 if(loading)return;
 guide(false);chooseMap($('mapView').querySelector('.mapOption.district'));launch()
};
$('coverOpen').onclick=()=>{
 if(loading)return;
 guide(false);select(2);launch('cover')
};
for(const mode of ['range','sound','alert'])$(mode+'Open').onclick=()=>{
 if(loading)return;
 guide(false);launch(mode)
};
$('breachOpen').onclick=()=>{
 if(loading)return;
 guide(false);launch('breach')
};
$('openImpact').onclick=()=>{
 if(loading)return;
 guide(false);launch('impact')
};
$('trainLyra').onclick=()=>{
 if(loading)return;
 guide(false);select(0);launch(true,switchRoute?drills.length:1)
};
addEventListener('pointerdown',()=>{audio.start()},{capture:true,once:true});addEventListener('keydown',e=>{
 if($('menu').hidden||loading||!$('bay').hidden)return;audio.start();
 if(!$('missions').hidden){if(e.code==='Escape')board.close();return}
 if(!$('workshop').hidden){if(e.code==='Escape')bench.close();return}
 if(!$('mapView').hidden){if(e.code==='Escape')showMap(false);return}
 if(!$('guide').hidden){if(e.code==='Escape')guide(false);return}
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
   e.preventDefault();
   const d=e.code==='ArrowRight'?1:-1;
   if(levels.includes(document.activeElement)){chooseLevel(difficulty+d);levels[difficulty].focus({preventScroll:true})}
   else{select(selected+d);audio.sfx('ui');picks[selected].focus({preventScroll:true})}
 }
 if(e.code==='Enter'&&(document.activeElement===document.body||picks.includes(document.activeElement)||levels[difficulty]===document.activeElement)){e.preventDefault();launch()}
});
for(let i=0;i<36;i++){const el=document.createElement('i');el.style.cssText='left:'+Math.random()*100+'%;top:'+(53+Math.random()*56)+'%;--dur:'+(4+Math.random()*6)+'s;--wait:-'+Math.random()*9+'s';$('embers').append(el)}
const board=missionBoard($,pilots,()=>({selected,difficulty}),select,chooseLevel,zone=>launch(false,1,zone),()=>audio.sfx('ui'));
$('missionsOpen').onclick=()=>{if(!loading)board.open()};
$('mapMissions').onclick=()=>{showMap(false);board.open()};
window.addEventListener('rift-missions',e=>{select(selected);board.open(e.detail)});
const bench=makeWorkshop($,pilots,select,()=>launch(),()=>audio.sfx('ui'));
$('workshopOpen').onclick=()=>{if(!loading)bench.open(selected,region===-2)};
window.addEventListener('rift-return',()=>select(selected));
select(0);setTimeout(preload,220);

async function openHangar(portrait=false,profile=false,walk=null,pose=false){
 if(!$('bay').hidden||$('menu').hidden)return;
 if(loading)return;
 stopDemo();loading=true;$('menu').inert=true;
 try{
   showroom??=(await import('./bay.js')).makeBay(pilots,select,launch,stopDemo);
   showroom.open(selected,portrait,profile,walk,pose)
 }catch(error){
   $('menu').inert=false;$('bay').hidden=true;
   $('hint').textContent='격납고를 열지 못했어요. 다시 시도해 주세요.';console.error(error)
 }finally{loading=false}
}

$('bayOpen').onclick=()=>{audio.sfx('ui');openHangar()};
$('poseOpen').onclick=()=>{if(!loading){guide(false);openHangar(false,false,null,true)}};
const walkRoute=/^#walk\/(lyra|kael|rhea|sol)\/(left|right|forward|back)$/.exec(window.location?.hash||'');
const viewRoute=/^#(pilot|frame|pose)(?:\/([a-z]+)(?:\/(side))?)?$/.exec(window.location?.hash||'');
const playRoute=/^#play\/(lyra|kael|rhea|sol)(?:\/(district))?$/.exec(window.location?.hash||'');
const sprintRoute=/^#sprint(?:\/(lyra|kael|rhea|sol))?$/.exec(window.location?.hash||'');
const switchRoute=window.location?.hash==='#training/lyra/switch';
const benchRoute=/^#workshop(?:\/(lyra|kael|rhea|sol))?$/.exec(window.location?.hash||'');
const missionRoute=/^#missions(?:\/([1-8]))?$/.exec(window.location?.hash||'');
const sortieRoute=/^#(raid|metro)(?:\/(lyra|kael|rhea|sol))?$/.exec(window.location?.hash||'');
if(sortieRoute){
 if(sortieRoute[2])select(pilots.findIndex(p=>p.id===sortieRoute[2]));
 chooseMap($(sortieRoute[1]+'Choice'))
}else if(missionRoute)board.open(missionRoute[1]?Number(missionRoute[1])-1:undefined);
else if(benchRoute){
 if(benchRoute[1])select(pilots.findIndex(p=>p.id===benchRoute[1]));
 bench.open(selected,false)
}else if(switchRoute||window.location?.hash==='#training/lyra'){
 if(switchRoute)$('trainLyra').textContent='4단계 바로 연습';
 select(0);guide(true,$('help'))
}else if(['#range','#sound','#alert','#cover','#breach'].includes(window.location?.hash)){
 guide(true,$('help'));
 const shortcut=$(window.location.hash.slice(1)+'Open');
 shortcut.classList.add('shortcut');shortcut.focus({preventScroll:true})
}else if(window.location?.hash==='#impact'){
 guide(true,$('help'))
}else if(playRoute){
 if(playRoute[2]==='district')chooseMap($('mapView').querySelector('.mapOption.district'));
 select(pilots.findIndex(p=>p.id===playRoute[1]));
}else if(sprintRoute){
 chooseMap(timed);
 if(sprintRoute[1])select(pilots.findIndex(p=>p.id===sprintRoute[1]));
}else if(window.location?.hash==='#maps')showMap(true);
else if(walkRoute){
 select(pilots.findIndex(p=>p.id===walkRoute[1]));
 openHangar(false,false,walkRoute[2])
}else if(viewRoute){
 const match=pilots.findIndex(p=>p.id===viewRoute[2]);
 if(match>=0)select(match);
 openHangar(viewRoute[1]==='pilot',viewRoute[3]==='side',null,viewRoute[1]==='pose')
}

// Do not start network activity until an explicit create/join gesture.
let duelPanel;
$('duelOpen').onclick=async()=>{
 if(loading||$('menu').hidden||$('menu').inert)return;
 if(document.documentElement.hasAttribute('data-static-pwa')){
   location.assign('https://aether-rift-mecha.yellowdonkey129.chatgpt.site/#duel/'+pilots[selected].id+'/'+(region>=0&&region<8?region:3));
   return
 }
 stopDemo();audio.start();audio.sfx('ui');loading=true;
 try{
  duelPanel??=(await import('./duel.js')).lobby({pilots,select,preload,enterField,exitField});
  duelPanel.open(selected,region<8?region:3);
 }catch{$('hint').textContent='대전실을 불러오지 못했어요. 연결을 확인하세요.'}
 finally{loading=false}
};

const duelRoute=/^#duel\/(lyra|kael|rhea|sol)\/([0-7])$/.exec(window.location?.hash||'');
if(duelRoute&&!document.documentElement.hasAttribute('data-static-pwa')){
 select(pilots.findIndex(p=>p.id===duelRoute[1]));
 chooseMap(fields[Number(duelRoute[2])+1]);
 $('duelOpen').click()
}else if(/^#invite\/[A-Z0-9]{6}$/.test(window.location?.hash||'')&&!document.documentElement.hasAttribute('data-static-pwa'))$('duelOpen').click();
