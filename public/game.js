import {METRO,RAID,title as expeditionTitle,expedition,formation as wingFormation} from './expedition.js';
import {metroWeather} from './metro-weather.js';
import {escapeFrame} from './leviathan-skin.js';
import {leviathan} from './leviathan.js';
import {makeSquad} from './squad.js';
import {scar,heatHaze} from './scars.js';
import {chosen,points,markPart,intact,pierceCore} from './target-parts.js';
import {stickVector,touchSensitivity} from './touch-controls.js';
import {newMission,bindTarget,missionStatus,advanceMission,saveMission,starGoal,missionBest} from './missions.js';
import {drawBeacons} from './beacons.js';
import {duelSpec,duelPower} from './duel-rules.js';
import {beginSortie,payout} from './career.js';
import {bound,DECK_RADIUS,ENEMY_RADIUS,SPAWN_RADIUS,SHOT_REACH} from './field.js';
import {TRAINING,CHAIN_WINDOW,FINISH_COLOR,drills,resetChain,beginLink,connect,expireCut,showLinks,trainingGoal} from './chain.js';
import {COVER,stations,coverLesson,barrelMask,shotPath} from './cover-drill.js';
import {RANGE,practiceRoom} from './practice.js';
import {alertDrill} from './alert-drill.js';
import {cautionPanel} from './caution.js';
import {nextThreat} from './threats.js';
import {setArmorLight} from './armor-light.js';
import {spatialCue} from './acoustics.js';
import {makeCasings} from './casings.js';
import {damagePart,makePartDebris} from './subsystems.js';
import {districtDamage,streetMark} from './breach.js';
import {crashSite} from './cover.js';
import {ignition,followWreck} from './finale.js';
import {IMPACT,impactView} from './impact-view.js';
import {contacts,cycle,tacticalRadar} from './sensors.js';
import {noteHit,drawBearings} from './bearings.js';
import {foldArmor,prepareArmor} from './clearance.js';
import {rememberFlight,ROCKET_SPEED,ROCKET_LIFE,ROUND_SPEED} from './tracers.js';
import {traceLaser,emitLaser} from './laser.js';
import {recorder,sampleRun} from './recorder.js';
import {staggerPose,staggerWall,staggerHit} from './stagger.js';
import {hullOffset,postureFor,advancePosture,strain,drawPosture,OPEN_BONUS} from './posture.js';
import {decideHunter} from './hunters.js';
import {coordinatePatrol} from './tactics.js';
import {TIMED,LIMIT,entryPoint,saveRun} from './sprint.js';
import {zoneNames,zoneColors,makeOperation} from './operations.js';
import {SIGNATURE,bossPattern,drawPattern,patternContact,burstPattern} from './boss-patterns.js';
import {makeDuel,snapshot,acceptPose,stepRival,armorFactor,resetRival} from './duel-motion.js';
import {makeShards} from './critical-debris.js';
import {critMultiplier,createImpact,drawImpact} from './critical.js';
import {beginCut,sweep} from './blades.js';
import {createCity,blocks} from './city.js';
import {moveSuit,suitFloor,wallReaction,setCity,blocked,wallImpact,repel,freeSpawn,steer,groundAt} from './cover.js';
import {makeWrecks} from './destruction.js';
import {combatMotion,strike,podLaunch,enemyMotion,impactMotion,groundEvents} from './combat-motion.js';
import * as T from './three.module.js';
import {scene,createMech} from './mech.js';
import {createPilot} from './human.js';
import {buildArena} from './arena.js';
import {paintArena} from './cpu-arena.js';
import {paintModels} from './cpu-models.js';
import {makeFX} from './vfx.js';
import {audio} from './audio.js';
const $=id=>document.getElementById(id), V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=T.MathUtils.clamp,
  sin=Math.sin,cos=Math.cos, PI=Math.PI, rand=(a,b)=>a+(b-a)*Math.random(),ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)},
  addY=(v,y)=>v.clone().add(V(0,y,0)),wrap=a=>Math.atan2(sin(a),cos(a)),pad=n=>String(Math.floor(n)).padStart(2,'0'),timeLabel=t=>pad(t/60)+':'+pad(t%60);
const review=recorder($),caution=cautionPanel($);
function updateCaution(){
 const incoming=duel||waitWave||trip===TRAINING||trip===COVER?null:nextThreat(hostiles,vents,shocks,zone,here(),playerCenter(),center,salvo,blocked);
 caution.show(incoming,here(),camera);
 if(caution.firstCue(incoming)){
   const ground=incoming.kind==='lava'||incoming.kind==='storm';
   audio.sfx('alarm',ground?0:stereo(incoming.source));
   if(incoming.kind==='shock'&&incoming.owner.mesh)incoming.owner.warnedCycle=incoming.owner.cycle
 }
}
const PURSUIT_WINDOW=2, PURSUIT_DAMAGE=310, PURSUIT_COLOR='#72eaff';
function recordFrame(force=false){
 if(!s?.log)return;
 sampleRun(s.log,trip===TIMED?LIMIT-s.remaining:clock,s,stage,force)
}
const canvas=$('scene'), overlay=$('fx'),ctx=overlay.getContext('2d'),fx=makeFX(T,scene),camera=new T.PerspectiveCamera(53,1,.08,600),
 coarse=matchMedia('(pointer:coarse)').matches;
import {choreography,TOUCHDOWN} from './assembly.js';
import {makeSignatures} from './signature.js';
import {measure,pointerDelta,exitField,reverseField} from './viewport.js';
import {cinematic} from './cine.js';
const shards=makeShards(T,scene),partDebris=makePartDebris(scene);
const casings=makeCasings(T,scene,point=>audio.sfx('casing',stereo(point)));
const wrecks=makeWrecks(T,scene,fx,(cue,p)=>audio.sfx(cue,stereo(p)));
const sig=makeSignatures(T),fireLight=new T.PointLight(0xff752a,0,8,.55);
let skies=[],panels=[],difficulty=1,drag=null,pitch=.18,shocks=[],trip=-1,zone=0,landscapes=[],vents=[],zoneClock=0,eruption=0,warp=0;
const retY=.43,levels=['일반','베테랑','에이스'];
let operation=makeOperation(-1),wave=operation[0],firstRound=1,firstDrill=1;
let district,ruins,squad=null,fort=null;
const districts=new Map();
const wide=()=>!duel&&(trip===METRO||trip===RAID);
const locationName=()=>expeditionTitle(trip)||zoneNames[zone];
const loadImage=async url=>{try{const pic=new Image();pic.src=url;await pic.decode();return pic}catch{return null}};
export const ready=Promise.all(['sky1.webp','sky2.webp','frost1.webp','frost2.webp','lava1.webp','lava2.webp','lyra-link.webp','kael-link.webp','rhea-link.webp','sol-link.webp','district.webp','dunes.webp','squall.webp','luna.webp','rift.webp'].map(loadImage)).then(list=>{
 landscapes=[0,1,2].map(i=>Object.assign(list.slice(i*2,i*2+2),{zone:i}));panels=list.slice(6,10);
 landscapes[3]=Object.assign([list[10]||list[0],list[1]],{zone:0,city:true});
 for(let i=4;i<8;i++)landscapes[i]=Object.assign([list[i+7],list[i+7]],{zone:i})
});
function battlefield(round){
 wave=operation[round-1];zone=wave.zone;
 setCity(zone===3,wide());
 if(district)district.root.visible=false;
 if(zone===3){
   if(!districts.has(wide())){
     const city=createCity();scene.add(city.root);
     districts.set(wide(),{district:city,ruins:districtDamage(city,fx,(cue,p)=>audio.sfx(cue,stereo(p)))})
   }
   ;({district,ruins}=districts.get(wide()));district.root.visible=true
 }
 skies=landscapes[zone]||Object.assign([],{zone:zone===3?0:zone,city:zone===3});zoneClock=0;eruption=4.1;vents=[];
 $('zoneName').textContent=locationName();$('zoneName').style.color=zoneColors[zone]
}
function mapRules(dt){
 zoneClock+=dt;
 if(zone===0&&Math.hypot(here().x,here().z)<8&&here().y<.15&&!boosting){
  s.en=Math.min(100,s.en+dt*23);if(s.en>25)s.exhausted=false;
 }
 // Vents are local random events; only the other pilot can damage us online.
 const storm=zone===5;
 if(duel||(!storm&&zone!==2)||waitWave)return;
 if(zoneClock>=eruption){
  eruption=zoneClock+rand(5.9,7.5)-.35*difficulty;
  const base=here().clone().addScaledVector(s.v,.21).setY(.145);bound(base);
  const others=hostiles.filter(e=>e.alive);
  const second=others.length?others[Math.floor(rand(0,others.length))].mesh.position.clone().setY(.145):null;
  vents.push({at:base,time:1.48,r:storm?4.2:5.15});
  if(second&&flatDist(base,second)>11)vents.push({at:second,time:1.48,r:4.75});
  if(hintTime<=0)announce(storm?'낙뢰 · 원 밖으로 회피':'용암 분출 · 원 밖으로 회피',.85)
 }
 for(const v of vents){
  const prev=v.time;v.time-=dt;
  if(prev>0&&v.time<=0){
   if(storm){
    // A forked bolt stays in the world, with no full-screen flash.
    let foot=v.at;
    for(let k=1;k<=6;k++){
     const next=addY(v.at,k*4.25);next.x+=rand(-1.6,1.6);next.z+=rand(-1,1);
     fx.beam(foot,next,'#79e5ff',1.42,.21);foot=next
    }
   }
   fx.burst(v.at,'explode',storm?'#68e7ff':'#ff6120',storm?.93:1.42);pulse(.134,.085);audio.sfx('quake',stereo(v.at));
   if(flatDist(v.at,here())<v.r&&(storm||here().y<4.5))take(136);
   if(mode!=='fight')return;
   for(const e of hostiles)if(e.alive&&flatDist(v.at,e.mesh.position)<v.r&&(storm||e.mesh.position.y<4.5))hurt(e,e.big?157:243,true,'environment',null,center(e).sub(v.at).setY(.5))
  }
 }
 vents=vents.filter(v=>v.time>-.67)
}
function groundRing(at,r,fill){
 // Never close paths across the camera's near plane.
 ctx.beginPath();let start=true,whole=true;
 for(let j=0;j<=48;j++){
   const a=j*PI/24,p=project(V(at.x+cos(a)*r,.14,at.z+sin(a)*r));
   if(!p||Math.abs(p.x)>overlay.width*4||Math.abs(p.y)>overlay.height*4){start=true;whole=false;continue}
   if(start)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);
   start=false
 }
 if(whole&&fill){ctx.closePath();ctx.fill()}
 ctx.stroke()
}
function environmentHud(){
 const w=overlay.width,h=overlay.height;
 ctx.save();
 if((zone===1||zone===2)&&!softEffects&&!cpu){
  const snow=zone===1;
  ctx.fillStyle=snow?'#efffff':'#ffad4a';
  for(let j=1;j<19;j++){
   const r=j%5+1,pace=worldTime*(.41+r*.17);
   const x=((j*.672+pace*(snow?.074:.035)+sin(worldTime*1.13+j)*.015)%1)*w;
   const y=((j*.71841+pace*.22)%1)*h;
   ctx.globalAlpha=.21+(j%3)*.105;
   ctx.fillRect(x,snow?y:h-y,.44*r,snow?.4*r:.7*r)
  }
  ctx.globalAlpha=1;
 }
 for(const v of vents){
  const f=clamp(1-v.time/1.48,0,1);
  const storm=zone===5;
  ctx.save();ctx.shadowColor=storm?'#00aaff':'#ff4921';ctx.shadowBlur=3;ctx.lineWidth=1.7;
  ctx.strokeStyle=storm?'#88faff':'#ffe77e';ctx.fillStyle=(storm?'rgba(0,177,255,':'rgba(255,63,0,')+(.062+.088*f)+')';
  groundRing(v.at,v.r,true);
  if(v.time>0)groundRing(v.at,v.r*f,false);
  if(v.time<=0){
   const q=-v.time/.67;
   ctx.globalCompositeOperation='source-over';ctx.globalAlpha=.49*(1-q)**.8;
   for(let j=0;j<28;j++){
    const a=j*2.4,base=V(v.at.x+sin(a)*(1+j%4),.16,v.at.z+cos(a)*(1+j%4)),b=project(base);
    const high=project(addY(base,(3+j%9)*Math.sin(PI*q**.65)));if(!b||!high)continue;
    ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(high.x,high.y);
    ctx.lineWidth=storm?1.65:1.8+j%6;ctx.strokeStyle=storm?'#80deff':j%3?'#ff530e':'#ffe172';ctx.stroke()
   }
  }
  ctx.restore()
 }
 ctx.restore()
}
const lockBtn=document.createElement('button');lockBtn.id='lockBtn';lockBtn.type='button';lockBtn.innerHTML='<svg viewBox="0 0 24 24"><path d="M12 0v6m0 12v6M0 12h6m12 0h6"/><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/></svg><span id="lockText">락온</span><kbd>F</kbd>';
$('hud').append(lockBtn);
const promptEl=document.createElement('div');promptEl.id='aimGuide';$('hud').append(promptEl);
let render,updateArena,cpu,ratio=1,worldTime=0,quality=1,slow=0,fast=0;
const reserve=$('scenefallback'),particles=$('particles'),film=particles.getContext('2d');
const probe=document.createElement('canvas');probe.width=26;probe.height=16;
const meter=probe.getContext('2d',{willReadFrequently:true});
let usingTouch=coarse,checkAt=0,hasGL=false,software=false,lastLayout='',preference='auto',softEffects=false;
function keep(name,value){try{localStorage.setItem('rift3-'+name,value)}catch{}}
function pref(name,fallback){try{return localStorage.getItem('rift3-'+name)||fallback}catch{return fallback}}
let assisted=true,triggerDrag=null,aimGrace=0,releaseHold=false,refineAim=false;
$('aimMode').onchange=e=>{
 assisted=e.target.value==='assist';keep('aim',e.target.value);
 if(mode==='paused')pauseHelp()
};
let alertAudio=true,armorReflection=true;
function applyReadability(){
 audio.alertMix(alertAudio);setArmorLight(armorReflection)
}
$('alertMode').onchange=e=>{
 alertAudio=e.target.value!=='classic';keep('alarm',e.target.value);applyReadability()
};
$('armorMode').onchange=e=>{
 armorReflection=e.target.value!=='classic';keep('armor',e.target.value);applyReadability();
 if(mode==='paused')draw(0)
};
function restorePrefs(){
 alertAudio=pref('alarm','enhanced')!=='classic';armorReflection=pref('armor','enhanced')!=='classic';
 $('alertMode').value=alertAudio?'enhanced':'classic';$('armorMode').value=armorReflection?'enhanced':'classic';
 applyReadability();
 assisted=pref('aim','assist')!=='manual';$('aimMode').value=assisted?'assist':'manual';
 preference=pref('video','auto');softEffects=pref('effects','normal')==='light';
 $('qualityMode').value=preference;
 $('effectMode').value=softEffects?'light':'normal';$('game').classList.toggle('soft',softEffects);
}
$('effectMode').onchange=e=>{softEffects=e.target.value==='light';$('game').classList.toggle('soft',softEffects);keep('effects',e.target.value)};
$('qualityMode').onchange=e=>{
 preference=e.target.value;keep('video',preference);checkAt=0;
 selectOutput(preference==='compat'||!hasGL);
 if(mode==='paused')draw(0)
};
function selectOutput(safe){
 software=!!safe;cpu=software?reserve.getContext('2d',{alpha:false}):null;
 reserve.hidden=!software;
 $('qualityMode').value=software?'compat':preference;
 $('qualityMode').disabled=!hasGL;
 quality=1;slow=fast=0;
 resize()
}
function fallback(){
 if(software||!render)return;
 selectOutput(true);
 if(mode==='fight')announce('화면 보호 · 호환 모드 전환',1.35)
}
function overexposed(){
 // Inspect the untouched 3D image, excluding hits, transformations, and UI.
 if(!meter||worldTime<checkAt||mode==='sync'&&progress<.65)return false;
 checkAt=worldTime+.48;
 try{
  meter.drawImage(canvas,0,0,26,16);
  const bytes=meter.getImageData(0,0,26,16).data;
  let blow=0,bright=0;
  for(let i=0;i<bytes.length;i+=4){
   const floor=Math.min(bytes[i],bytes[i+1],bytes[i+2]);
   if(floor>=232)blow++;if(floor>=205)bright++;
  }
  return blow>114||bright>225;
 }catch{checkAt=Infinity;return false}
}
function init(){
 restorePrefs();
 try{
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
  if(gl){
   render=new T.WebGLRenderer({canvas,context:gl,antialias:true,alpha:false,precision:'highp'});
   render.shadowMap.enabled=!coarse;render.shadowMap.type=T.PCFShadowMap;
   render.toneMapping=T.ACESFilmicToneMapping;render.toneMappingExposure=.90;
   render.outputColorSpace=T.SRGBColorSpace;
   scene.add(fireLight);updateArena=buildArena(T,scene,render,skies);
   hasGL=true;
   canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();hasGL=false;fallback();$('qualityMode').disabled=true});
   canvas.addEventListener('webglcontextrestored',()=>{hasGL=true;$('qualityMode').disabled=false});
  }
 }catch(error){console.warn('3D compatibility mode',error);hasGL=false}
 selectOutput(preference==='compat'||!hasGL)
}
function resize(){
 const {w,h,turned,small}=measure();
 usingTouch=small;
 if(!w||!h)return;
 const layout=[w,h,turned].join('/');
 if(lastLayout!==layout){
   if(lastLayout)clearInput();lastLayout=layout;checkAt=0;
 }
 camera.aspect=w/h;camera.updateProjectionMatrix();
 ratio=Math.min(devicePixelRatio||1,Math.sqrt((cpu?900000:preference==='high'?3000000:preference==='fast'?985000:1860000)/(w*h)),coarse?1.87:1.62)*quality;
 if(!cpu&&render){render.setPixelRatio(ratio);render.setSize(w,h,false)}
 else if(cpu){reserve.width=Math.round(w*ratio);reserve.height=Math.round(h*ratio)}
 const u=Math.min(1.5,devicePixelRatio||1,cpu?1:1.5);
 for(const plane of [particles,overlay]){
  plane.width=Math.round(w*u);plane.height=Math.round(h*u);plane.style.width=w+'px';plane.style.height=h+'px';
 }
}
const keys=new Set(),keyboard=new Set(),touch={x:0,y:0},pressEvents=new Map(),down=k=>keys.has(k),camForward=()=>V(sin(yaw),0,-cos(yaw)),camRight=()=>V(cos(yaw),0,sin(yaw));
let duel=null;
let mode='menu',pilot,index,hero,body,hostiles=[],missiles=[],danger=[],labels=[],target,s,progress,stage=0,clock=0,lastTick=0,scheduled=false,shake=0,freeze=0,flash=0,yaw=0,waitWave=0,hintTime=0,phase=0,boss,finishTime=0,boosting=false,pilotModels=[];
const here=()=>hero.position,playerCenter=()=>addY(here(),3.99);
// Keep the camera anchored while the reticle and weapon follow the falling chest.
const cameraAnchor=e=>addY(e.mesh.position,4.17*e.size);
function center(e){
 const point=cameraAnchor(e);
 point.y+=hullOffset(e);
 return point
}
function cancelCharge(){
 if(index===1&&s?.charge){s.charge=0;audio.stop('charge')}
}
function clearInput(){scope.reset();if(s)s.buffer=0;cancelCharge();drag=triggerDrag=null;aimGrace=0;releaseHold=refineAim=false;keys.clear();keyboard.clear();pressEvents.clear();resetStick();document.querySelectorAll('.down').forEach(b=>b.classList.remove('down'))}
function clean(){
 squad?.clear();squad=null;fort?.clear();fort=null;
 $('wingInfo').hidden=true;
 $('parts').hidden=$('orders').hidden=$('partOpen').hidden=$('squadOpen').hidden=true;
 caution.clear();
 wrecks.clear();shards.clear();casings.clear();partDebris.clear();ruins?.clear();
 for(const unit of [hero,body,...hostiles.map(e=>e.mesh)])if(unit)scene.remove(unit);
 hostiles=[];missiles=[];danger=[];labels=[];target=boss=null;fx.clear();sig.clear();shocks=[];clearInput();
 $('cutin').classList.remove('run');$('announcer').classList.remove('show');$('damage').style.opacity=0;
}
function announce(message,time=1.5){hintTime=time;$('announcer').textContent=message;$('announcer').classList.add('show')}
function pulse(a,b=0){
 if(mode==='sync')shake=Math.max(shake,Math.min(a,.14)*(softEffects?.23:.51));
 if(mode==='sync')flash=Math.max(flash,Math.min(.155,b)*.74)
}
function project(pt,w=overlay.width,h=overlay.height){const q=pt.clone().project(camera);if(q.z>1||q.z< -1)return null;return {x:(1+q.x)*w/2,y:(1-q.y)*h/2,z:q.z}}
function active(){return mode==='range'?practice.running:mode==='impact'?showcase.running:mode==='fight'||mode==='sync'||mode==='ending'}
function schedule(){
 // A background tab can keep the old frame queued through a pause. Rebase
 // its clock on every explicit start or resume without adding a second loop.
 lastTick=performance.now();
 if(!scheduled){scheduled=true;requestAnimationFrame(frame)}
}
export function start(spec,id,level=1,map=-1,link=null,from=1,careerEnabled=false,special=false){
 duel=link?makeDuel(link):null;
 if(duel){spec=duelSpec(spec);spec.hp*=6;duel.rival=duelSpec(duel.rival);level=1}
 $('restart').hidden=!!duel;
 $('pause').textContent=duel?'☰':'Ⅱ';
 $('pause').setAttribute?.('aria-label',duel?'대전 메뉴':'일시 정지');
 trip=(map===TRAINING&&(duel||id!==0))||(map===COVER&&(duel||id!==2))?-1:map;
 const job=special===true&&!duel?newMission(trip):null;
 operation=wide()?expedition(trip):job?[job.wave]:makeOperation(trip===TRAINING||trip===COVER||trip===IMPACT&&from===2?3:trip===TIMED||trip===IMPACT||trip===RANGE?0:trip);
 const run=careerEnabled?beginSortie(spec,id,wide()?3:trip,duel,level):null;
 if(run)spec=run.pilot;
 firstRound=trip===-1&&[4,7,10].includes(from)?from:1;
 $('restart').textContent='다시 도전';
 firstDrill=trip===TRAINING&&from===drills.length?from:1;
 clean();battlefield(firstRound);warp=0;
 difficulty=level;checkAt=0;
 if(!render&&!cpu)init();else resize();
 pitch=camera.aspect<.92?.202:.18;
 pilot=spec;index=id;hero=createMech(spec.type);
 if(!duel&&zone===3)prepareArmor(hero);
 body=pilotModels[id]??=createPilot(T,id);scene.add(body);body.visible=true;body.scale.setScalar(1);
 hero.position.set(0,1.55,13);hero.rotation.y=Math.PI;hero.userData.assemble(0);body.rotation.y=Math.PI;
 s={links:0,buffer:0,finishFlash:0,finishes:0,bearings:[],environmentHit:0,vy:0,breaks:0,guards:0,pursuit:0,pursuitHits:0,pursuitQueued:false,evades:0,reflect:[],remaining:map===TIMED?LIMIT:0,strafe:0,warning:0,hp:spec.hp,en:100,od:0,ult:0,gcd:0,blade:0,missile:0,inv:0,thrust:0,slash:0,friction:0,dmg:0,score:0,kills:0,v:V(),lock:0,exhausted:false,perfect:0};
  Object.assign(s,{aimPoint:V(),firing:false,boostKick:0,dashing:false,kick:V(),bladeHits:0,hitWindow:0,critCount:0,impact:null,cinema:0,critLock:0,chain:0,chainTime:0,swing:0,parry:0,hot:0,heat:0,side:0,charge:0,fort:0,dodge:0,evade:0,well:0,cadence:1,duration:1});
 s.run=run;s.job=job;
 if(trip===RAID&&!duel)buildLeviathan();
 $('home').textContent=job?'임무 목록':'격납고로 복귀';
 $('gunName').textContent=pilot.gun;
 $('hudName').textContent=pilot.id.toUpperCase()+(run?' · LV.'+pilot.level:'');
 s.log=duel||trip===IMPACT||trip===RANGE||trip===COVER?null:[];
 review.bind(s.log,pilot,map===TIMED);
 $('coverHud').hidden=trip!==COVER;
 $('trainingHelp').textContent=trip===COVER?'A / D  이동　　　Space  상승　　　J  쌍열포　　　Esc  일시 정지':'J 길게  ·  쌍검 연격　　　F  ·  락온 / 전환　　　Esc  ·  일시 정지';
 $('game').style.setProperty('--unit',pilot.tint);
 $('cutin').style.setProperty('--cel','url('+pilot.id+'-link.webp)');
 stage=0;clock=progress=phase=shake=flash=freeze=yaw=waitWave=hintTime=0;boosting=false;mode='sync';
 $('overlay').hidden=$('hud').hidden=$('menu').hidden=true;$('sync').hidden=false;
 $('linkName').textContent=pilot.id.toUpperCase()+'  /  '+pilot.frame;$('linkState').textContent='신경 연결 중';$('progress').style.width='0%';
 $('bossHud').hidden=true;audio.start();
 if(trip===RANGE){
   mode='range';$('sync').hidden=true;body.visible=false;
   stage=1;s.explained=true;
   hero.position.set(0,0,0);hero.userData.assemble(1);
   s.aimPoint.set(0,4.2,55);
   practice.enter(from===2,from===3)
 }else if(trip===IMPACT){
   mode='impact';$('sync').hidden=true;hero.visible=body.visible=false;
   camera.fov=40;camera.updateProjectionMatrix();
   s.breach=from===2;s.explained=true;audio.mode('battle');showcase.start('Left',s.breach)
 }else if(duel||trip===TRAINING||trip===COVER)engage();
 else {audio.mode('sync');audio.sfx('deploy')}
 schedule();
}
function touchdown(){
 // Emit at the two points of contact, after solving the legs. Leave the
 // dust alive through the change of camera ownership.
 fx.clear();
 for(const foot of hero.userData.ankles)fx.burst(foot.getWorldPosition(V()).setY(.03),'land','#ffba76',index===1?1.25:.94);
 audio.sfx('landing');pulse(.14,.053);
}
function sync(dt){
 const old=progress;progress+=dt;
 choreography(T,camera,hero,body,index,progress);
 const landing=ease((progress-5.64)/(TOUCHDOWN-5.64));
 hero.userData.actuate?.(worldTime,ease((progress-4.2)/.8)*(1-landing),0,landing<.96);
 if(progress>4.54&&progress<5.78&&Math.floor(old*30)!==Math.floor(progress*30)){
   // Draw short wakes in the nozzle's own direction as each wing folds.
   for(const jet of hero.userData.thrusters){
     const at=jet.localToWorld(V(0,-.5,0)),axis=V(0,1,0).transformDirection(jet.matrixWorld);
     fx.exhaust(at,axis.multiplyScalar(10*jet.scale.y),pilot.tint)
   }
 }
 if(old<2.58&&progress>=2.58)audio.sfx('servo',index%2?-.32:.32);
 const titles=[['세라프 기동','광익 전개','쌍검 해방'],['바스티온 기동','포격 모드 전환','레일건 장전'],['베스퍼 기동','쌍열포 결합','추진기 점화'],['아틀라스 기동','드론 동기화','궤도 연결']][index];
 for(const [at,word,lev,sound] of [[.78,titles[0],3.15,'servo'],[1.65,'하체 장갑 결합',1.94,'boots'],[2.4,'코어 접속',4.72,'chest'],[3.1,titles[1],5.02,'arms'],[3.65,'바이저 활성화',5.88,'visor'],[3.95,titles[2],4.92,['blade','charge','vent','drone'][index]],[4.62,'동기화 완료',4.42,'wings'],[5.4,'전투 구역 진입',1,'boost']]){
   if(old<at&&progress>=at){$('linkState').textContent=word;audio.sfx(sound);pulse(at>4?.16:.053,at===4.62?.39:.083);fx.burst(addY(here(),lev),'sync',pilot.tint,at===4.62?1.12:.42)}
 }
 if(old<TOUCHDOWN&&progress>=TOUCHDOWN){
   $('linkState').textContent='착지 완료';touchdown()
 }
 $('progress').style.width=Math.min(100,progress*100/6.2)+'%';
 if(fort&&progress>=4.65&&progress<6.2){
   const t=ease((progress-4.65)/1.55);
   camera.position.set(22-12*t,9+4*t,-7-9*t);camera.fov=45;
   camera.updateProjectionMatrix();camera.lookAt(0,20,-95);camera.updateMatrixWorld();
   $('linkState').textContent='레비아탄 포착 · 호위기부터 격파'
 }
 if(progress>=6.2)engage();
}
function engage(){
 if(mode!=='sync')return;
 choreography(T,camera,hero,body,index,6.2);hero.userData.assemble(1);hero.userData.actuate?.(worldTime,0,0,false);hero.position.y=0;body.visible=false;mode='fight';
 if(duel){
  here().set(0,0,duel.link.slot?-13:13);yaw=duel.link.slot?PI:0;hero.rotation.y=PI-yaw;
 }
 flash=0;$('sync').hidden=true;$('hud').hidden=false;audio.mode('battle');
 if(progress<TOUCHDOWN)touchdown();
 camera.fov=54;
 if(duel)spawnRival();
 else if(trip===COVER){s.exposures=0;startCoverStation(1)}
 else if(trip===TRAINING)spawnDrill(firstDrill);
 else if(trip===TIMED){spawnHunter();s.timedAt=performance.now()}
 else {
   if(wide())here().set(0,0,trip===RAID?-27:107);
   spawn(firstRound);
   if(wide()){
     squad=makeSquad({hero,index,fx,sig,center,hurt,sound:(cue,p)=>audio.sfx(cue,stereo(p)),announce});
     $('squadOpen').hidden=$('wingInfo').hidden=false;
     announce(trip===RAID?'01   /   호위 편대 돌파':'광역도시   /   고가도로 탈환',2)
   }
 }
 recordFrame(true);track(1,true);hud()
}
function spawnRival(){
 stage=1;
 const rival=duel.rival,hp=rival.hp*6,mesh=createMech(rival.type);
 mesh.position.set(0,0,-here().z);mesh.rotation.y=yaw;mesh.userData.assemble(1);
 duel.unit={mesh,type:rival.type,size:1,radius:1.28,hp,max:hp,label:rival.id.toUpperCase(),
    alive:true,marks:0,recoil:V(),hit:0,stun:0};
 hostiles.push(duel.unit);
 $('waveTitle').textContent='DUEL  /  '+rival.id.toUpperCase();
 announce('1대1 대전',1.25);
 duel.started=duel.link.started??performance.now();snapshot(duel,hero,s,target);
}
export function receiveDuel(p){
 if(duel&&mode==='fight')acceptPose(duel,p);
}
// Keep the room, health and cooldowns. Drop commands, projectiles and
// forces that belonged to the old sample timeline.
export function interruptDuel(){
 if(!duel||mode!=='fight')return;
 resetRival(duel);clearInput();duel.blocked=true;
 missiles=[];danger=[];shocks=[];target=null;sig.clear();fx.clear();caution.clear();
 boosting=false;audio.thrust?.(false);
 s.reflect=[];s.bearings=[];s.cut=s.slashGoal=s.bladeTarget=null;
 s.firing=s.dashing=s.pursuitQueued=false;
 for(const k of ['well','slash','swing','chain','ult','inv','parry','fort','thrust','boostKick','charge','side','evade','pursuit','strafe'])s[k]=0;
 s.v.set(0,0,0);s.kick.set(0,0,0);
 $('cutin').classList.remove('run');$('announcer').classList.remove('show');
 $('damage').style.opacity=0
}
export function healthDuel(myHpRatio,otherHpRatio,outcome,reason){
 if(!duel||mode!=='fight'||![myHpRatio,otherHpRatio].every(Number.isFinite))return;
 const e=duel.unit,prev=s.hp;
 // Ratios may repeat across polls. Never award a second hit or resurrect a
 // machine in response to a delayed update.
 s.hp=Math.min(s.hp,Math.ceil(clamp(myHpRatio,0,1)*pilot.hp-1e-7));
 e.hp=Math.min(e.hp,Math.ceil(clamp(otherHpRatio,0,1)*e.max-1e-7));
 const lost=prev-s.hp;
 if(lost>0){
   noteHit(s.bearings,clock,lost,here(),e.mesh.position);
   const shove=playerCenter().sub(center(e)).normalize();
   if(s.dmg<.14||lost>=220){
    if(!duel&&trip>=-1&&preference!=='fast')scar(hero,pos||playerCenter(),shove,1,n>100,clock);
 impactMotion(hero,shove,clamp(lost/410,.19,1),lost>=420);
    fx.burst(playerCenter(),'hit','#ff5645',lost>=420?.85:.53);
    audio.sfx('damage',stereo(e.mesh.position));s.dmg=lost>=220?.32:.21;
   }
   s.kick.addScaledVector(shove.setY(0),Math.min(9,lost*.027)).clampLength(0,9);
   s.od=Math.min(100,s.od+lost/64);
 }
 if(!outcome&&s.hp&&e.hp)return;
 duel.outcome=outcome||(!s.hp&&!e.hp?'draw':s.hp?'win':'loss');duel.reason=reason||'ko';
 const won=duel.outcome==='win';
 $('overlay').hidden=true;
 if(duel.reason==='ko'&&duel.outcome!=='draw'){
  if(won){e.alive=false;s.kills++;s.bossDeath=e.mesh.position.clone()}
  const fallen=won?e.mesh:hero;
  const impulse=won?center(e).sub(playerCenter()):playerCenter().sub(center(e));
  s.lastWreck=wrecks.begin(fallen,impulse,false,true);audio.sfx('explode');
 }
 finish(won);
 if(!s.lastWreck)result()
}
function attackCue(kind,side=1,weight=1){
 if(duel){
  // Cumulative counters preserve short attacks even when samples are dropped.
  const out=duel.out;
  out[{primary:'b',volley:'e',skill:'g',counter:'i'}[kind]]++;
  if(kind==='primary')out.c=Math.round(weight*100);
 }
 strike(hero,kind,side,weight)
}
function buildLeviathan(){
 fort=leviathan({scene,fx,sig,level:difficulty,soft:softEffects||preference==='fast',announce,
  sound:(cue,p)=>audio.sfx(cue,stereo(p)),take:(n,p,e)=>take(n,null,e,null,p),
  onTargets:targets=>{
    hostiles.push(...targets);stage=fort.stage;wave=operation[stage-1];target=null;
    s.cut=null;s.slash=s.pursuit=0;
    s.hp=Math.min(pilot.hp,s.hp+Math.round(pilot.hp*.13));
    $('bossHud').hidden=false;$('bossLabel').textContent='LEVIATHAN   /   이동요새';
    $('bossHp').style.background='#fc863a';audio.mode('boss')
  },
  onCrush:p=>{
    // Collapse the nearest load-bearing structure in the direction of the roll.
    const dir=V(p.x<0?-1:1,0,.12).normalize();
    const hit=crashSite(p,dir,34,1.2);
    if(hit)ruins.shatter(hit,softEffects)
  },
  onRelease:p=>{
    stage=4;wave=operation[3];phase=0;s.en=100;s.inv=1.25;
    s.hp=Math.min(pilot.hp,s.hp+Math.round(pilot.hp*.35));s.od=Math.max(65,s.od);
    const core=enemy(p,true,0);
    escapeFrame(core.mesh);core.coreBoss=true;core.cd=2.5;core.reboost=1.5;
    $('bossLabel').textContent='LEVIATHAN   /   CORE';
    $('bossHp').style.background=wave.boss.color;
    announce('04   /   코어 기체 이탈 · 최종 격파',2);
    if(!blocked(playerCenter(),center(core)))lock(core)
  }
 })
}
function advanceRaid(){
 if(!fort||fort.stage===4)return false;
 if(fort.stage===1&&!hostiles.length){
   s.run?.clear(1,false);danger=[];missiles=[];s.reflect=[];s.en=100;
   fort.arm()
 }
 return true
}
function spawn(round){
 stage=round;waitWave=0;phase=0;battlefield(round);
 const jumped=round!==firstRound&&trip===-1;
 if(jumped){
  wrecks.clear();shards.clear();casings.clear();partDebris.clear();ruins?.clear();sig.clear();fx.clear();labels=[];
  s.reflect=[];s.bearings=[];s.environmentHit=0;s.vy=0;s.bossDeath=s.lastWreck=s.finale=s.slashGoal=s.impact=null;s.lock=s.slash=s.boostKick=s.chain=0;
  s.v.set(0,0,0);s.kick.set(0,0,0);s.inv=.75;
  here().set(0,0,13);hero.rotation.y=PI;yaw=0;pitch=camera.aspect<.92?.202:.18;
 }
 if(round!==firstRound){
  const repair=round%3===1?1:[.28,.17,.11][difficulty];
  s.hp=Math.min(pilot.hp,s.hp+Math.round(repair*pilot.hp));
  s.en=100;s.exhausted=false;s.blade=s.missile=0;
 }
 // Keep the lead unit in immediate reach. Wings can use the new lanes
 // without moving the entire first encounter out of sight.
 const formation=wave.boss?[[0,28]]:[[0,24],[-.72,34],[.72,32],[-1.21,44],[1.22,43],[.32,48]].slice(0,wave.types.length);
 const toward=Math.hypot(here().x,here().z)>14?Math.atan2(-here().x,here().z):yaw;
 for(const [j,[a,d]] of formation.entries()){
  const anchor=wide()?wingFormation(trip,round)[j]:null;
  const pos=anchor?V(anchor[0],0,anchor[1]):here().clone().addScaledVector(V(sin(toward+a),0,-cos(toward+a)),d);
  pos.y=0;bound(pos,SPAWN_RADIUS);if(flatDist(pos,here())<9)wide()?pos.z+=16:pos.lerp(V(),.58);
  const e=enemy(pos,!!wave.boss,j);
  // Let pilots acquire the field before the first evasive boost or
  // wind-up, even on a checkpoint restart or after a sector transfer.
  if(round===firstRound||jumped){
    e.cd=Math.max(e.cd,2.35+.49*j);
    e.reboost=Math.max(e.reboost,1.35+.51*j)
  }
 }
 target=null;$('waveTitle').textContent='WAVE  '+pad(round)+'  /  '+pad(operation.length);
 $('bossHud').hidden=!wave.boss;
 if(wave.boss){
  $('bossLabel').textContent='BOSS  //  '+wave.boss.name;
  $('bossHp').style.background=wave.boss.color;
  audio.mode('boss');audio.sfx('boss');announce(wave.boss.name,1.67)
 }else{
  if(round%3===1&&jumped)audio.mode('battle');
  announce((round===firstRound?'조작 시작':'WAVE  '+pad(round))+'  ·  '+locationName(),round===firstRound?1.12:1.4)
 }
 if(s.job){
   bindTarget(s.job,hostiles[0]);
   $('waveTitle').textContent=s.job.def.name;
   announce(s.job.def.name+'  ·  '+s.job.def.limit+'초',1.55)
 }
 if(jumped)track(1,true)
}
export function startRange(spec,sound=false){
 start(spec,2,1,RANGE,null,sound==='alert'?3:sound?2:1)
}
// Keep both silhouettes clear of the controls and face the deck's setting sun.
let sentinel=null;
const padTarget=V(4,0,-12),padCenter=V(0,4,0);
function resetRange(){
 caution.hide();fx.clear();sig.clear();casings.clear();
 s.gcd=s.thrust=s.hot=s.heat=s.strafe=s.boostKick=s.side=hintTime=0;
 s.firing=s.dashing=s.left=false;s.v.set(0,0,0);
 here().set(0,0,0);hero.rotation.y=PI;s.aimPoint.set(0,4.2,55);
 jets(hero,false,0);
 $('announcer').classList.remove('show');
 if(sentinel){sentinel.tele=sentinel.hit=0;sentinel.mesh.position.copy(padTarget)}
}
const drill=alertDrill($,{
 exit:()=>$('home').onclick(),
 resume(){audio.start();schedule()},
 compare(enhanced){
   audio.alertMix(enhanced);setArmorLight(enhanced);
   if(drill.paused)draw(0)
 },
 restore:applyReadability,
 reset(){audio.mode('range');resetRange()},
 quiet(){caution.hide();audio.mode('range')},
 sound(){audio.sfx('alarm',stereo(center(sentinel)))},
 signal(kind,duration){
   const e=sentinel;
   e.attack=kind==='beam'?1:4;e.wait=e.tele=duration;e.aim=padCenter.clone();
   audio.sfx('alarm',stereo(center(e)));
   if(kind==='shock'){
     const origin=addY(e.mesh.position,.1);
     // The training wave reaches the pad as the response window closes.
     sig.emit('shock',center(e),origin,'#ff6038',padTarget.length()*1.3/(18*duration))
   }
 },
 boost(){
   s.boostKick=1;audio.sfx('boost');fx.burst(playerCenter(),'boost',pilot.tint,.64)
 },
 resolve(kind,hit){
   const e=sentinel;e.tele=0;
   const from=e.mesh.userData.muzzle.getWorldPosition(V());
   if(kind==='beam'){
     const end=padCenter.clone().sub(from).setLength(from.distanceTo(padCenter)+8).add(from);
     sig.emit('laser',from,end,'#ff5430',1.18);audio.sfx('crack',stereo(from))
   }else audio.sfx('quake',stereo(e.mesh.position));
   if(hit){
     const dir=padCenter.clone().sub(from).normalize();
     impactMotion(hero,dir,.63,false);
     fx.burst(playerCenter(),'hit','#ff7249',.83);
     audio.sfx('damage',stereo(playerCenter().addScaledVector(dir,-4)))
   }
   caution.hide()
 }
});
function frameGuns(close){
 if(drill.active){
   camera.fov=46;camera.updateProjectionMatrix();
   const scale=Math.max(1,1.53/camera.aspect);
   camera.position.set(7.3*scale,6.05,11.7*scale);
   camera.lookAt(1.6,3.68,-5.8);camera.updateMatrixWorld();return
 }
 const scale=Math.max(1,1.46/camera.aspect);
 camera.fov=close?27:40;camera.updateProjectionMatrix();
 camera.position.set((close?9.2:12.55)*scale,close?4.62:5.14,(close?.86:5.6)*scale);
 camera.lookAt(0,close?4.04:3.27,close?-2.9:-3.37);camera.updateMatrixWorld()
}
const practice=practiceRoom($,{
 drill,exit:()=>$('home').onclick(),
 reset(alerts){
   if(sentinel){
     scene.remove(sentinel.mesh);sentinel=null;hostiles=[]
   }
   if(alerts){
     sentinel=enemy(padTarget.clone(),false,0);
     sentinel.mesh.userData.assemble(1);
     sentinel.mesh.rotation.y=Math.atan2(-padTarget.x,-padTarget.z)
   }
   resetRange()
 },
 camera:frameGuns,resume:schedule
});
function rangeStep(dt){
 const previous=here().clone();
 if(drill.active){
   drill.update(dt);
   const move=drill.offset;
   here().set(move.x,move.y,0);s.v.copy(here()).sub(previous).divideScalar(dt);
   s.dashing=s.v.length()>3;s.strafe=clamp(s.v.x/14,-1,1);s.boostKick=Math.max(0,s.boostKick-dt*4);
   const e=sentinel,signal=drill.warning;
   e.tele=signal?.remaining||0;
   e.mesh.rotation.y=Math.atan2(-padTarget.x,-padTarget.z);
   e.hit=Math.max(0,e.hit-dt*6);
   poseEnemy(e,dt,padTarget,false,0);
   const aim=s.aimPoint.copy(center(e)).sub(here());
   hero.rotation.y=Math.atan2(aim.x,aim.z);
   aim.set(0,aim.y,Math.hypot(aim.x,aim.z));
   jets(hero,here().y>0,s.dashing?1:0)
 }
 const shooting=practice.firing;
 const elapsed=shooting&&s.gcd>0&&s.gcd<=dt&&!s.hot?dt-s.gcd:0;
 s.thrust=Math.max(0,s.thrust-dt*7);s.hot=Math.max(0,s.hot-dt);s.gcd=Math.max(0,s.gcd-dt);
 s.firing=shooting&&!s.hot;
 const stance=combatMotion(hero,index,s,dt,previous);
 hero.userData.actuate?.(worldTime,s.dashing?1:0,stance,here().y>0);
 if(drill.active)groundContact(hero,index,true);
 if(s.firing)fire(elapsed);
 coolBarrels(dt,shooting)
}
export function startImpact(spec,id,city=false){
 start({...spec,crit:0},id,1,IMPACT,null,city?2:1)
}
const showcase=impactView($,camera,{
 spawn(dir){
   clean();freeze=clock=0;
   s.lastWreck=s.finale=null;
   s.score=s.kills=s.breaks=s.partBreaks=0;
   const mark=s.breach?streetMark(dir):V();
   here().copy(mark).addScaledVector(s.breach?dir:V(0,0,-1),-14);
   const e=enemy(V(),false,0);
   e.mesh.position.copy(mark);e.mesh.rotation.y=0;
   e.hp=e.max=850;e.cd=e.reboost=Infinity;
   fx.clear();poseEnemy(e,1/75,mark,false,0);
   return e
 },
 fire(e,dir,round){
   const point=center(e).addScaledVector(dir,-1.02*e.size);
   point.x+=dir.z*.55;point.y+=round?.28:-.16;
   const from=point.clone().addScaledVector(dir,-12);
   sig.emit('rail',from,point,'#8be8ff',round?1.18:.86);
   fx.beam(from,point,'#b2faff',round?1.86:1.15,.16);
   audio.sfx('rail',stereo(from));
   hurt(e,round?480:420,true,'charged',point,dir)
 },
 collapsed:()=>ruins?.count,
 resume:schedule,
 exit:()=>$('home').onclick()
});
function updateEffects(dt){
 fx.update(dt);sig.update(dt);wrecks.update(dt);shards.update(dt);casings.update(dt);
 partDebris.update(dt);ruins?.update(dt);
 if(s.finale?.())s.finale=null
}
function advanceShowcase(e,dt){
 clock+=dt;worldTime+=dt;
 updateEffects(dt);
 if(!e.alive)return;
 if(e.breakTime>0)stepEnemies(dt);
 else poseEnemy(e,dt,e.mesh.position.clone(),false,0)
}
// A moving, playable range. Use actual weapon bearings and trace the reply
// on the last tick, so moving back into the open too soon is a real miss.
export function startCover(spec){
 start(spec,2,1,COVER)
}
function startCoverStation(n){
 stage=n;waitWave=0;
 if(hostiles.length)for(const e of hostiles)scene.remove(e.mesh);
 hostiles=[];labels=[];target=null;releaseHold=refineAim=false;aimGrace=0;
 fx.clear();sig.clear();shards.clear();casings.clear();
 s.lesson=coverLesson(n);
 const {name,start,goal}=s.lesson.station;
 here().set(...start);hero.rotation.y=PI;yaw=0;pitch=.18;
 s.v.set(0,0,0);s.kick.set(0,0,0);s.aimPoint.set(0,4.2,24);
 s.vy=s.heat=s.hot=s.gcd=s.thrust=s.od=s.boostKick=s.levelTime=s.dmg=0;
 s.exhausted=false;s.en=100;s.left=false;s.explained=true;
 const e=enemy(V(...goal),false,0);
 e.mesh.position.set(...goal);e.mesh.rotation.y=0;e.cd=e.reboost=Infinity;
 e.hp=e.max=75;e.label='훈련 표적';e.dummy=true;
 fx.clear();track(1,true);
 $('waveTitle').textContent='엄폐 사격  '+n+' / '+stations.length+'  ·  '+name;
 $('bossHud').hidden=true
}
function coverFrame(dt){
 const e=hostiles[0],lesson=s.lesson;
 if(waitWave>0){
   waitWave-=dt;
   if(waitWave<=0){
     if(stage===stations.length)finish(true);
     else startCoverStation(stage+1)
   }
   return
 }
 const p=e.mesh.position,eye=playerCenter(),enemyEye=center(e);
 e.hit=Math.max(0,e.hit-6*dt);
 e.mesh.rotation.y=Math.atan2(here().x-p.x,here().z-p.z);
 poseEnemy(e,dt,p,false,0);
 const reply=lesson.step(dt,eye,enemyEye);
 if(!reply)return;
 fx.beam(enemyEye,reply.point,'#ff7042',1.22,.21);
 sig.emit('rail',enemyEye,reply.point,'#ff7545',1);
 fx.burst(reply.point,'explode','#ff9653',.79);
 audio.sfx('rail',stereo(enemyEye));
 if(reply.protected){
   waitWave=1.28;target=null;s.score+=100;
   announce('반격 차단  ·  '+stage+' / '+stations.length,1.03)
 }else{
   s.exposures++;e.hp=e.max;s.heat=s.hot=0;
   s.environmentHit=.29;s.gcd=.55;
   announce('피격  ·  세 발을 맞히고 다시 숨으세요',1.16)
 }
}
function coverHUD(){
 const lesson=s.lesson,e=hostiles[0];
 const eye=playerCenter(),point=center(e),safe=blocked(eye,point);
 const hint=lesson.hint(here(),eye,point,usingTouch);
 $('objective').textContent=hint;
 const reply=lesson.remaining>0,wall=wallImpact(eye,point);
 const state=wall?'엄폐 중  ·  '+wall.distanceTo(eye).toFixed(1)+' m':reply?'사선 노출':'사격 가능';
 $('coverState').textContent=state;
 $('coverHud').classList.toggle('shield',safe);
 $('coverHud').classList.toggle('reply',reply);
 $('coverReadout').textContent=reply?'반격까지  '+(Math.ceil(lesson.remaining*10)/10).toFixed(1)+'초':'명중  '+lesson.hits+' / 3';
 $('coverFill').style.transform='scaleX('+(reply?lesson.remaining/lesson.station.timer:lesson.hits/3)+')'
}
function spawnDrill(n){
 const drill=drills[n-1];
 stage=n;waitWave=0;resetChain(s);
 s.cut=null;s.gcd=s.slash=s.swing=s.finishFlash=s.hitWindow=s.vy=s.ult=s.pursuit=s.blade=s.missile=0;
 s.v.set(0,0,0);s.kick.set(0,0,0);s.en=100;s.exhausted=false;
 s.slashGoal=null;s.pursuitQueued=false;s.explained=true;
 s.bladeTarget=null;releaseHold=refineAim=false;aimGrace=0;
 labels=[];fx.clear();sig.clear();shards.clear();casings.clear();wrecks.clear();
 here().set(...drill.start);
 const targets=drill.other?[drill.goal,drill.other]:[drill.goal];
 for(const [i,goal] of targets.entries()){
   const pos=V(...goal);
   const e=enemy(pos.clone(),false,0);
   e.mesh.position.copy(pos);e.mesh.rotation.y=Math.atan2(here().x-pos.x,here().z-pos.z);
   e.label=drill.other?'TARGET '+(i?'B':'A'):'TRAINING';e.drill=true;e.hp=e.max=3000;
   e.reboost=e.cd=Infinity;e.hit=0;
   fx.burst(addY(pos,2),'sync',PURSUIT_COLOR,.63)
 }
 yaw=n===3?PI:0;pitch=.18;hero.rotation.y=PI-yaw;
 lock(hostiles[0]);track(1,true);
 $('waveTitle').textContent='연격 훈련  '+n+' / '+drills.length+'  ·  '+drill.name;
 $('bossHud').hidden=true;
}
function switchDrill(){return trip===TRAINING&&!!drills[stage-1]?.other}
function awaitSwitch(){
 return switchDrill()&&s.links===2&&!s.cut?.finisher&&(!target||s.secondTarget===target)
}
function train(dt){
 const drill=drills[stage-1],air=drill.goal[1]>0;
 for(const e of hostiles){
   if(!e.alive)continue;
   const p=e.mesh.position,prior=p.clone();
   advancePosture(e,dt);
   e.hit=Math.max(0,e.hit-dt*6);e.breakTime=Math.max(0,(e.breakTime||0)-dt);
   e.afterTime=Math.max(0,(e.afterTime||0)-dt);e.afterHp=Math.max(e.hp,(e.afterHp||e.hp)-e.max*dt*1.74);
   e.recoil.set(0,0,0);
   if(air)p.y=drill.goal[1]+.19*sin(clock*2.85);
   e.mesh.rotation.y=Math.atan2(here().x-p.x,here().z-p.z);
   poseEnemy(e,dt,prior,air,air?.21:0)
 }
}
function spawnHunter(){
 const {point,spec}=entryPoint(here(),yaw,s.kills);
 const e=enemy(point,false,0,spec);
 stage=s.kills+1;waitWave=0;
 $('waveTitle').textContent='60초 격파전';
 $('bossHud').hidden=true;
 // On repeat encounters pilots start earlier and can absorb more impact.
 // Do not shorten visible warnings or change the perfect-counter window.
 const pressure=clamp((s.kills-3)/7,0,1)*[.55,1,1.21][difficulty];
 e.posture.capacity*=1+1.42*pressure;
 e.cd=stage===1?.76:.53-.31*pressure;
 e.reboost=1.31-.58*pressure;
 if(stage===1)announce('한 기씩 격파하세요',1.19);
 else{
  announce(e.label+' 접근',.7);
  if(heldFire())assistAttack()
 }
}
function enemy(pos,big,j,hunter){
 const type=hunter?hunter.type:big?3:wave.types[j];
 const ace=type===6,sniper=type===7,heavy=type===8,scout=type===9;
 const size=big?2.48:ace?1.17:sniper?.96:heavy?1.29:scout?.86:1.07;
 const label=big?wave.boss.tag:ace?'ACE':sniper?'RAIL':heavy?'SIEGE':scout?'WASP':'STRIKER';
 const radius=big?2.27:heavy?1.56:scout?.95:1.17,mesh=createMech(type,size,big?wave.style:0);
 freeSpawn(pos,here(),radius,hostiles);
 mesh.position.copy(pos);
 const hp=Math.round((big?wave.bossHP:wave.hp)*(ace?1.14:heavy?1.34:scout?.72:sniper?.8:1)*[.81,1,1.2][difficulty]);
 const e={mesh,type,size,radius,label,style:big?wave.style:-1,hp,max:hp,big,sniper,heavy,scout,recoil:V(),jet:0,bank:0,hover:0,hop:null,boostCount:0,
   reboost:big?.98:.82+.51*j+(stage===2?.08:0),alive:true,ace,stun:0,rush:0,offset:j*2,marks:0,cd:(stage===1?2.14:1.28)+.49*j,tele:0,attack:0,side:j%2?-1:1,cycle:0,hit:0,dodge:0};
 if(hunter){
   e.hunter=true;e.label=hunter.name;
   e.hp=e.max=Math.round(hunter.hp*[.81,1,1.2][difficulty]);
 }
 e.posture=postureFor(e);
 mesh.rotation.y=Math.atan2(here().x-pos.x,here().z-pos.z);hostiles.push(e);if(big)boss=e;
 fx.burst(pos,'land','#ff8058',size*.8);return e
}
function flatDist(a,b){return Math.hypot(a.x-b.x,a.z-b.z)}
// Avoid covering the pilot with the wings of a unit that is behind them.
// Retain collision, radar and a directional warning, including during a boost.
function inRearView(e){
 const delta=e.mesh.position.clone().sub(here());
 const along=delta.dot(camForward());
 if(along> -1.65)return false;
 const pos=center(e).applyMatrix4(camera.matrixWorldInverse);
 const depth=-pos.z;
 if(depth<.1)return true;
 if(depth>14)return false;
 const rad=3.63*e.size;
 return Math.abs(pos.x)<rad+.31*depth&&Math.abs(pos.y)<rad+.30*depth
}
function crosshair(max=1){
 let best=null,err=Infinity;
 const w=overlay.width,h=overlay.height;
 for(const e of hostiles)if(e.alive){
   const point=center(e),p=project(point);if(inRearView(e)||blocked(playerCenter(),point)||!p||p.x<0||p.x>w||p.y<0||p.y>h)continue;
   const dist=point.distanceTo(camera.position),r=h*camera.projectionMatrix.elements[5]*.5*e.size/dist;
   const dx=p.x-w*.5,dy=p.y-h*retY;
   const a=Math.hypot(dx/(1.28*r+h*.006),dy/(2.46*r+h*.006));
   const b=Math.hypot(dx,dy);
   if((a<1||max>1&&b<Math.min(w*.198,h*.114)*max/2)&&b<err){best=e;err=b}
 }
 return best
}
// Only acquire a target following an explicit attack or aim input. A target
// remains sticky when strafing, but never resists a deliberate camera turn.
function pickTarget(focused=false){
 const w=overlay.width,h=overlay.height;
 let best=null,score=Infinity;
 for(const e of hostiles){
   if(!e.alive||inRearView(e)||blocked(playerCenter(),center(e)))continue;
   const p=project(center(e));if(!p||p.x<0||p.x>w||p.y<0||p.y>h)continue;
   const range=flatDist(e.mesh.position,here());
   const dx=(p.x-w*.5)/h,dy=(p.y-retY*h)/h;
   const error=Math.hypot(dx,dy*1.14);
   if(focused&&error>Math.max(.215,Math.min(.31,2.3*e.size/(range+7))))continue;
   const scoreHere=error+.0028*range+(index===0&&range>5.05+e.size?.29+.011*range:0);
   if(scoreHere<score){score=scoreHere;best=e}
 }
 return best
}
function heldFire(){return down('KeyJ')||down('Pointer')}
function assistAttack(force=false){
 if(trip===COVER||!assisted||target||releaseHold||mode!=='fight'||aimGrace>0||waitWave>0)return;
 if(!force&&!heldFire())return;
 if(down('ArrowRight')||down('ArrowLeft')||down('ArrowUp')||down('ArrowDown'))return;
 const candidate=pickTarget(refineAim&&!force);
 if(candidate&&!force&&refineAim&&triggerDrag?.moved&&clock-(triggerDrag.lastPan||0)<.27)return;
 if(candidate)lock(candidate)
}
function lock(e){
 if(!e?.alive)return;
 if(e===target)return;
 s.part=-1;s.focusUnit=null;
 if(s.links===2&&!s.cut?.finisher)s.pivot={yaw:hero.rotation.y,age:0};
 target=e;releaseHold=refineAim=false;s.levelTime=0;s.lock=.55;audio.sfx('lock');
}
// At the edge of the deck the next hunter can enter behind the pilot.
// Only the dedicated lock action can bring it into view, via normal camera damping.
function locateHunter(){
 if(trip!==TIMED||!assisted||waitWave>0)return null;
 const e=hostiles[0];
 return e?.alive&&!blocked(playerCenter(),center(e))?e:null
}
function radarContacts(){
 const eye=playerCenter();
 return contacts(hostiles,here(),yaw,e=>!blocked(eye,center(e)))
}
function selectContact(unit){
 if(!unit?.alive||!hostiles.includes(unit))return;
 if(blocked(playerCenter(),center(unit))){
   if(hintTime<=0)announce('건물 뒤의 적입니다',.58);
   return
 }
 if(triggerDrag)triggerDrag.edge=0;
 // In the guided drill the switch itself queues the final attack. A
 // phone player can lift their thumb from the swords to tap the lock.
 if(awaitSwitch()&&unit!==s.secondTarget)s.buffer=.32;
 lock(unit)
}
function switchContact(dir){
 const next=cycle(radarContacts(),target,dir);
 if(next)selectContact(next);
 else if(hintTime<=0)announce('조준 가능한 적이 없습니다',.58)
}
function toggleLock(){
 if(mode!=='fight')return;
 if(awaitSwitch()){selectContact(hostiles.find(e=>e.alive&&e!==s.secondTarget));return}
 if(target){target=null;releaseHold=heldFire();refineAim=true;audio.sfx('unlock');return}
 const candidate=crosshair(2)||(assisted&&pickTarget())||locateHunter();if(candidate)lock(candidate);else announce('적 쪽으로 시점을 돌리세요',.72)
}
// A precision sight is owned by one locked target. It cannot follow
// a target swap, a stray shot, a squad member or an area attack.
function precise(){return !duel&&trip>=-1&&mode==='fight'&&target?.alive&&!target.hardpoint}
function selection(e){
 if(!e||e!==target||s.focusUnit!==e||!precise())return null;
 return chosen(e,s.part)
}
function sightPoint(e){return selection(e)?.point||center(e)}
const commands=['focus','split','cover','rescue','link'];
function commandPanel(){
 if(mode!=='fight'||!squad)return;
 $('parts').hidden=true;$('orders').hidden=!$('orders').hidden
}
$('squadOpen').onclick=commandPanel;
for(const cmd of commands)$('order-'+cmd).onclick=()=>{
 if(mode==='fight'&&squad)squad.order(cmd,target);
 $('orders').hidden=true
};
function openSight(){
 if(!precise())return;
 $('orders').hidden=true;
 $('parts').hidden=!$('parts').hidden;
 s.focusUnit=target
}
function setPart(i){
 if(!precise()||i>=0&&!intact(target,i))return;
 s.focusUnit=target;s.part=i;
 $('parts').hidden=true;audio.sfx('lock')
}
function pointUnit(d){
 const q=pointerDelta(d.x-innerWidth/2,d.y-innerHeight/2);
 const w=overlay.width,h=overlay.height;
 const x=(.5+q.dx/Math.max(innerWidth,innerHeight))*w;
 const y=(.5+q.dy/Math.min(innerWidth,innerHeight))*h;
 let choice=null,best=Infinity;
 for(const e of hostiles)if(e.alive&&!e.hardpoint&&!inRearView(e)&&!blocked(playerCenter(),center(e))){
   const at=center(e),p=project(at);if(!p)continue;
   const unit=h*camera.projectionMatrix.elements[5]*.5*e.size/camera.position.distanceTo(at);
   const dist=Math.hypot((x-p.x)/Math.max(1.95*unit,h*.061),(y-p.y)/Math.max(3.7*unit,h*.069));
   if(dist<1&&dist<best){best=dist;choice=e}
 }
 return choice
}
function combatMenus(){
 const ok=precise();
 $('partOpen').hidden=!ok;
 if(!ok||s.focusUnit!==target){$('parts').hidden=true;s.part=-1;s.focusUnit=null}
 if(ok){
   const pick=selection(target);
   $('partOpen').textContent=pick?pick.part==='core'&&target.exposedCore?'코어 ×1.65':pick.label:'정밀 조준';
   if(!$('parts').hidden)for(let i=0;i<points.length;i++){
     const item=$('part'+i);item.disabled=!intact(target,i);item.textContent=item.disabled?'파손':i===5?(target.exposedCore?'코어 노출':'흉부 장갑'):points[i][2]
   }
   if(pick)markPart(ctx,project(pick.point),clock,'#ffaf56')
 }
}
$('partOpen').onclick=openSight;
for(let i=0;i<points.length;i++)$('part'+i).onclick=()=>setPart(i);
$('partOff').onclick=()=>setPart(-1);
function freeAim(){return V(0,1-2*retY,.8).unproject(camera).sub(camera.position).setLength(SHOT_REACH+18).add(camera.position)}
function guideTarget(){if(target&&blocked(playerCenter(),center(target)))target=null;assistAttack(true);if(target?.alive)return true;if(hintTime<=.1)announce('먼저 락온하세요',.72);return false}
function muzzle(left=false){const u=hero.userData;return (left?u.muzzleL:u.muzzle).getWorldPosition(V())}
// The motion rig owns every bone. Set the exhaust before it adds the
// action-specific thrust, then let the armour follow the finished pose.
function jets(unit,air,boost){
 for(const jet of unit.userData.thrusters){
  jet.visible=air||boost>.1;
  jet.scale.y=(.73+boost*1.75)*(.85+Math.random()*.3)
 }
}
// Signals come from the same simulation step as the ankle pose. Only the
// player's individual footfalls are audible. Nearby rivals land more quietly.
function groundContact(unit,id,local=false){
 const g=groundEvents(unit);
 if(!g||!(g.landing||g.brake||local&&g.step))return;
 const origin=unit.position;
 const distance=local?0:flatDist(origin,here());
 if(distance>26||!local&&(!g.landing||blocked(playerCenter(),addY(origin,1))))return;
 const dir=V(g.vx,0,g.vz),speed=dir.length();
 if(speed<.1)dir.set(sin(unit.rotation.y),0,cos(unit.rotation.y));else dir.divideScalar(speed);
 const power=g.landing||g.brake;
 if(power){
   const kind=g.landing?'land':'brake';
   fx.contact(kind,origin,dir,local?power:power*.68,zone);
   if(local||distance<16)audio.contact(kind,local?.4+.6*power:power*.32*(1-distance/23),id,zone,local?0:stereo(origin))
 }else if(speed>1.25){
   const boot=unit.userData.ankles[g.step>0?1:0].getWorldPosition(V());
   boot.y=origin.y;
   const effort=clamp(speed/pilot.speed,.1,1);
   if(effort>.25)fx.contact('step',boot,dir,effort*.73,zone);
   audio.contact('step',.33+.53*effort,id,zone,stereo(boot))
 }
}
function poseEnemy(e,dt,previous,air,boost){
 jets(e.mesh,air,boost);
 enemyMotion(e,dt,previous);
 const balance=e.posture;
 if(balance?.remaining>0)staggerPose(e.mesh,balance.duration-balance.remaining,balance.duration);
 else groundContact(e.mesh,e.heavy||e.big?1:e.scout?2:0);
 e.mesh.userData.actuate?.(worldTime,boost,e.hit,air);
 if(!duel&&zone===3)foldArmor(e.mesh,dt);
}
// Keep the same lens throughout combat. The boom, vertical pivot and shoulder
// toe-in have independent springs. Losing lock never resets their transforms.
function dampRig(r,key,requested,dt,omega,maxRate=Infinity){
 const value=r[key],speed=key+'Rate',v=r[speed]||0;
 const x=value-requested,m=v+omega*x,e=Math.exp(-omega*dt);
 const nx=(x+m*dt)*e,step=nx-x;
 const next=clamp(step,-maxRate*dt,maxRate*dt);
 r[speed]=clamp((v-omega*m*dt)*e,-maxRate,maxRate);
 return r[key]=value+next
}
function track(dt,snap=false){
 const tall=camera.aspect<.92,base=tall?.202:.18,baseArm=tall?14.7:13.2;
 const height=tall?8.2:8.15,side=tall?Math.min(2.8,5.2*camera.aspect):clamp(3*camera.aspect,3.84,4.84);
 const rest=tall?.097:Math.atan2(side,baseArm+23);
 if(snap||!s.rig){
  s.rig={arm:baseArm,lift:height,side,toe:rest,pan:yaw,slope:pitch,y:here().y,orbit:0,drift:0,lag:0};
 }
 const r=s.rig;
 const turn=+down('ArrowRight')-down('ArrowLeft'),up=+down('ArrowDown')-down('ArrowUp');
 if(turn||up){target=null;refineAim=true;aimGrace=.17;s.levelTime=0;yaw+=dt*turn*2.25;pitch=clamp(pitch+up*dt*1.18,-.21,.825)}
 const aim=target?.alive,dist=aim?flatDist(here(),target.mesh.position):23;
 const close=aim?1-ease((dist-3)/12):0;
 const follow=dampRig(r,'arm',baseArm+(boosting?.74:0)+s.boostKick*.28+close*.58,dt,13,5);
 const shoulder=dampRig(r,'side',side+close*(tall?.38:1.16),dt,10,4);
 const liftGoal=height+(aim?close*1.63+here().y*.075:clamp((sin(pitch)-sin(base))*baseArm,-3.8,6.3));
 const lift=dampRig(r,'lift',liftGoal,dt,12,7);
 const previousView=yaw-r.toe-r.orbit;
 const toe=dampRig(r,'toe',aim?Math.atan2(shoulder,dist+follow):rest,dt,12,.47);
 const boostLens=duel||softEffects||aim||!boosting?0:clamp((s.v.length()-16)/25,0,1)*5;
 r.widen=(r.widen||0)+(boostLens-(r.widen||0))*(1-Math.exp(-7.4*dt));
 const lens=(tall?59:54)+(r.widen>.02?r.widen:0);
 if(camera.fov!==lens){camera.fov=lens;camera.updateProjectionMatrix()}
 if(aim){
   const d=cameraAnchor(target).sub(here());
   let delta=wrap(Math.atan2(d.x,-d.z)-yaw);
   if(Math.abs(delta)>2.95&&Math.abs(r.panRate)>.25)delta=Math.sign(r.panRate)*Math.abs(delta);
   r.pan=yaw;
   yaw=dampRig(r,'pan',yaw+delta,dt,17,2.25);
   const pitchGoal=Math.atan2(lift-d.y,Math.max(1,dist+follow))+Math.atan((1-2*retY)/camera.projectionMatrix.elements[5]);
   r.slope=pitch;pitch=dampRig(r,'slope',clamp(pitchGoal,-.13,.72),dt,12,1.12);
 }else{
   r.pan=yaw;r.panRate=0;
   if(s.levelTime>0&&!drag&&!up&&!turn&&!triggerDrag?.moved){
    r.slope=pitch;pitch=dampRig(r,'slope',base,dt,6,.48);s.levelTime-=dt
   }else{r.slope=pitch;r.slopeRate=0;s.levelTime=0}
 }
 // Rotate the boom and lens together about the pilot. This opens a side
 // view without changing the yaw used by steering, radar and melee.
 // Start as a rush commits so the wings clear the first blade contact.
 const rushing=aim&&s.slash>0&&s.slashGoal===target&&!s.obstructed;
 const angle=.86*(rushing?1:close);
 // Share the turn rate with lock-on when both rotations add up.
 const rate=(angle-r.orbit)*r.panRate<0?2.7-Math.abs(r.panRate):3.1;
 const boom=dampRig(r,'orbit',angle,dt,rushing?17:10,rushing?rate:Math.min(rate,1.52));
 // A retarget can reverse the pan and shoulder springs on the same frame.
 // Ease their combined heading over 29 ms, integrating a linear turn within
 // the frame. Manual turns have already been applied to previousView.
 if(dt>0&&!snap){
   const t=34*dt,decay=Math.exp(-t);
   r.lag=r.lag*decay+(yaw-toe-boom-previousView)*(1-decay)/t
 }
 const orbit=boom+r.lag;
 const back=follow*cos(orbit)-shoulder*sin(orbit),right=shoulder*cos(orbit)+follow*sin(orbit);
 const dest=here().clone().addScaledVector(camForward(),-back).addScaledVector(camRight(),right);
 // When a dash outruns the pan, slide both fighters away from the right
 // thumb controls. Only horizontal separation matters during a stagger.
 const view=yaw-toe-orbit,across=V(cos(view),0,sin(view));
 const offset=aim?target.mesh.position.clone().sub(dest).dot(across):0;
 const drift=ease(orbit/.43)*clamp((offset-2.4)*.77,0,5);
 dest.addScaledVector(across,dampRig(r,'drift',drift,dt,27,21));
 // Filter the change of footing at a roof edge without delaying lateral input.
 dest.y=dampRig(r,'y',here().y,dt,27,16)+lift;
 camera.position.copy(dest);
 camera.rotation.set(-pitch,-view,0,'YXZ');camera.updateMatrixWorld()
}
function stereo(point){
 // Use the actual camera axes, including a side-on view or an orbit.
 const listener=mode==='impact'?camera.position:playerCenter();
 const forward=camera.getWorldDirection(V()),right=V(-forward.z,0,forward.x);
 const covered=zone===3&&blocked(listener,addY(point,.06));
 return spatialCue(point,listener,right,forward,zone,covered)
}
// Each pilot has a fixed chance per connected hit. Slow time
// has its own refractory period, independent of actual critical damage rolls.
// Direction of travel is independent of lock-on. Never normalize a live
// velocity or the shared direction of a penetrating shot in place.
function incomingVector(travel,fallback){
 if(travel?.lengthSq?.()>1e-7)return travel.clone().normalize();
 return fallback.lengthSq()>1e-7?fallback.normalize():V(0,0,-1)
}
function awaitingPose(){
 return !!duel&&(duel.link.waitForRival&&!duel.input||duel.recovering||duel.link.connection?.().blocked)
}
function hurt(e,n,extra=false,kind='normal',contact=null,travel=null,pick=null){
 if(!e?.alive)return;
 if(e.dummy){
   if(!s.lesson.hit(here(),playerCenter(),center(e)))return;
   e.hp=25*(3-s.lesson.hits);e.hit=1;
   fx.burst(contact||center(e),'hit',pilot.tint,.63);
   impactMotion(e.mesh,travel,.3,false);audio.sfx('ricochet',stereo(center(e)));
   if(s.lesson.hits===3){audio.sfx('alarm',stereo(center(e)));target=null}
   return
 }
 if(awaitingPose())return;
 const armor=duel?armorFactor(duel):kind==='environment'?1:(e.parts?.armor??1);
 const destructible=!duel&&kind!=='environment'&&(trip>=-1||s.breach);
 if(!armor){fx.burst(center(e),'sync',duel.rival.tint,.4);audio.sfx('deflect',stereo(e.mesh.position));return}
 const melee=kind==='blade',strong=melee||kind==='perfect'||kind==='charged';
 const allied=kind==='squad'||kind==='link';
 const critical=!allied&&!duel&&!e.drill&&kind!=='environment'&&Math.random()<pilot.crit/100;
 const chest=center(e),bearing=chest.clone().sub(playerCenter()).normalize();
 const dir=duel?bearing:incomingVector(travel,bearing);
 // Place untracked hits on the incoming face, rather than in the core.
 const impact=pick?pick.point.clone():contact?contact.clone():chest.addScaledVector(dir,-.94*e.size).add(V(rand(-.36,.36),rand(-.16,.34),rand(-.28,.28)));
 const front=e.heavy&&bearing.dot(V(sin(e.mesh.rotation.y),0,cos(e.mesh.rotation.y)))<-.63;
 const exposed=kind!=='environment'&&e.posture?.remaining>0;
 const sealed=pick?.part==='core'&&!e.exposedCore;
 const damage=Math.round(pierceCore(e,pick,n)*armor*(duel?duelPower(pilot.crit,critMultiplier):critical?critMultiplier:1)*(exposed?OPEN_BONUS:front&&!critical&&!strong?.73:1));
 if(e.hardpoint){
   const before=e.hp;fort.hit(e,damage,impact);
   s.score+=Math.round(Math.min(damage,before)*.26);
   if(!allied)s.od=Math.min(100,s.od+damage/40);
   if(!e.alive){s.partBreaks=(s.partBreaks||0)+1;if(e===target){target=null;s.lock=0}}
   if(!allied&&labels.length<23)labels.push({enemy:e,p:impact,life:.44,damage,extra,critical});
   return
 }
 if(e.execution&&kind!=='link')return;
 if(e.coreBoss&&!e.execution&&damage>=e.hp&&squad?.finisher(e)){
   e.execution=true;e.hp=1;s.inv=1.3;e.tele=e.rush=0;s.ult=0;
   announce('최종 연계 · 전 화력 집중',.8);return
 }
 const featured=critical&&s.critLock<=0;
 e.afterHp=Math.max(e.afterHp||0,e.hp);e.afterTime=critical?.22:.106;
 if(duel)duel.link.hit(damage,kind);
 else if(e.drill){
   // The last section of training armour opens only on the linked finisher.
   e.hp=s.cut?.finisher&&kind==='blade'?0:Math.max(1,e.hp-damage);
 }else e.hp-=damage;
 if(travel&&!melee&&kind!=='environment'){
   const glance=armor<1||front&&!exposed&&!critical&&!strong;
   if(glance||kind==='charged'||kind==='perfect'||kind==='round'&&(critical||exposed))
     sig.armor(impact,dir,glance?'glance':'pierce',e.size,softEffects,glance?V(sin(e.mesh.rotation.y),0,cos(e.mesh.rotation.y)):null)
 }
 if(destructible&&e.hp>0){
   if(preference!=='fast'&&(!allied||extra))scar(e.mesh,impact,dir,e.size,strong||critical,clock);
   if(sealed&&e.exposedCore){
     e.loss='흉부 장갑 파손 · 코어 피해 +65%';e.lossUntil=clock+1.6;
     fx.contact('break',impact,dir,.9,zone);audio.sfx('rupture',stereo(impact))
   }
   const hit=damagePart(e,impact,dir,damage,kind,critical,extra,pick);
   if(hit){
     if(!softEffects&&hit.shell)partDebris.release(hit,dir);
     fx.contact('break',hit.point,dir,e.big?1:.65,zone);
     audio.sfx('rupture',stereo(hit.point));
     s.partBreaks=(s.partBreaks||0)+1;
     if(hit.part==='arm'&&hit.side>0)e.disabledGun=true;
     if(hit.part==='arm'&&hit.side<0)e.parts.armor+=e.big?.045:.09;
     e.loss=hit.label+' 파손 · '+(hit.part==='arm'?(hit.side>0?'주포 약화':'방어 저하'):hit.effect);e.lossUntil=clock+1.65
   }
 }
 // Let a string of light rounds push the same mass. Never restart a
 // full-body stagger every 83 ms or interrupt a critical reaction.
 const sustained=kind==='round'&&!featured&&clock<(e.flinchUntil||0);
 if(!sustained){
   e.hit=1;
   e.flinchUntil=clock+(featured?.55:kind==='round'?.33:.22);
 }
 s.score+=Math.round(Math.min(damage,Math.max(0,e.hp+(duel?0:damage)))*.36);if(s.ult<=0)s.od=Math.min(100,s.od+damage/(duel?47:zone===7?24:36));
 const weight=clamp(.18+n/465+(melee?.18:0),.23,1);
 if(!sustained)impactMotion(e.mesh,dir,featured?1:weight,critical);
 const power=(featured?(melee?18.8:21):critical?9:0)+weight*(strong?6.2:2.68);
 e.recoil.addScaledVector(dir.clone().setY(0),power*(e.big?.19:e.heavy?.59:1)).clampLength(0,featured?26:16);
 const pan=stereo(impact);
 if(critical){
   s.critCount++;
   fx.burst(impact,'crit',pilot.tint,featured?(extra?1.17:1):.69);
   audio.sfx(featured?'shatter':'crit',pan);
   if(featured){
     const lethal=e.hp<=0;
     s.critLock=softEffects?1.24:1.46;freeze=Math.max(freeze,softEffects?.071:.145);
     s.cinema=s.slowDuration=softEffects?.165:lethal?.48:.415;
     s.impact=createImpact(impact,damage,index,pilot.tint,s.left?-1:1,lethal,softEffects);
     shards.strike(impact,dir,e.size,pilot.tint,lethal,softEffects?'soft':undefined);
     if(!e.big&&!lethal&&!exposed){
       e.breakTime=e.heavy?.14:.235;
       e.rush=0;e.hop=null;e.jet=e.bank=e.hover=0;
       e.reboost=Math.max(e.reboost,.58)
     }
   }
 }else{
   fx.burst(impact,'hit',melee?'#ffcc74':extra?'#ff9a38':pilot.tint,extra?1.06:melee?.94:.49);
   audio.sfx(melee?'cut':kind==='round'?'ricochet':'hit',pan);
   if(strong){freeze=Math.max(freeze,extra?.043:.024);pulse(extra?.16:.089)}
 }
 if(melee&&extra&&!softEffects)fx.contact('break',impact,dir,.61,zone);
 if(melee&&extra)fx.burst(impact,'blade',pilot.tint,.51);
 const broken=strain(e,n,kind,critical);
 if(!duel&&!featured&&(broken||e.hp<=0)){
   shards.strike(impact,dir,e.size,pilot.tint,e.hp<=0,softEffects?'soft':broken?'break':'kill')
 }
 if(broken){
   staggerHit(e.mesh,dir);
   s.breaks++;
   freeze=Math.max(freeze,softEffects?.035:.081);
   fx.contact('break',impact,dir,e.big?1:.78,zone);
   if(!featured)audio.sfx('rupture',pan);
   if(!s.explained&&(e===target||trip===TIMED)){
     s.explained=true;announce('자세 붕괴 · 추가 피해 35%',1.08)
   }
 }
 if(!featured){
   const last=labels.find(a=>a.enemy===e&&a.life>(critical?.37:.22)&&a.critical===critical);
   if(last){
    last.damage+=damage;last.extra||=extra;last.life=critical?.58:.45;last.p.lerp(impact,.45)
   }else{
    if(labels.length>=7)labels.shift();
    for(const prev of labels)if(prev.enemy===e){
     prev.rise=(prev.rise||0)+(critical?37:24);prev.life=Math.min(prev.life,.27)
    }
    labels.push({enemy:e,p:impact,life:critical?.58:.46,damage,extra,critical})
   }
 }
 if(!duel&&e.hp<=0){
  if(!softEffects&&preference!=='fast'){
    fx.burst(impact,'smolder','#6a5b56',e.big?1.38:.81);
    fx.burst(impact,'explode','#ff803b',e.big?1.05:.58)
  }
  e.alive=false;
  if(e.big)s.bossDeath=e.mesh.position.clone();
  const casualty=wrecks.begin(e.mesh,dir,e.big,false,critical,impact);
  if(casualty&&zone===3&&destructible)
    ruins.launch(casualty,e,dir,s.breach?8:e.big?7.6:strong||critical?6.4:3.8,softEffects);
  if(e.big||s.breach){
    s.lastWreck=casualty;
    if(casualty&&destructible&&!softEffects)s.finale=ignition(casualty,fx,shards,pilot.tint,(cue,p)=>audio.sfx(cue,stereo(p)))
  }
  s.kills++;s.score+=e.big?5500:700;
  fx.burst(center(e),'hit','#ff962e',e.big?1.36:.85);audio.sfx('explode',stereo(e.mesh.position));pulse(e.big?.48:.17,e.big?.42:.1);freeze=Math.max(freeze,e.big?.123:.049);
  if(e===target){target=null;refineAim=false;s.lock=0;aimGrace=.19;s.levelTime=.82}if(e.big){$('bossHud').hidden=true;boss=null;for(const a of hostiles)if(a.alive){a.alive=false;wrecks.begin(a.mesh,center(a).sub(center(e)),false,false);s.kills++}target=null}
 }
}
function take(n,pos,source,projectile=null,origin=source?.mesh?.position){
 if(mode!=='fight')return;
 if(s.parry>0){
  const e=source?.alive?source:target;
  const dir=e?center(e).sub(playerCenter()).setY(0).normalize():camForward();
  const hit=projectile&&pos?pos.clone():playerCenter().addScaledVector(dir,1.52);
  const tight=s.parry>=.46;
  const canCounter=e&&flatDist(here(),e.mesh.position)<=4.65+e.size&&Math.abs(e.mesh.position.y-here().y)<4.35&&!blocked(playerCenter(),center(e));
  s.guards++;s.cut=null;if(!duel&&index===0)resetChain(s);
  let text='방어 성공';
  if(canCounter){
   s.cut=beginCut('double');s.cut.base=535;s.gcd=.38;s.cadence=.38;s.chain=3;
   // Turn the chassis toward the actual attacker without moving the camera lock.
   if(!duel){
     s.cut.counterTarget=e;s.cut.startYaw=hero.rotation.y;
     s.slash=0;s.slashGoal=null;s.pursuitQueued=false;
   }
   text='반격 성공';
   if(!duel&&e.rush>0){e.rush=0;e.struck=true;e.cd=Math.max(.68,e.cd)}
  }else if(tight&&projectile&&!duel&&source?.alive&&!blocked(hit,center(source))){
   // Redirect only an incoming physical round. It must still reach the
   // firing unit. A moving target can sidestep it or get behind cover.
   const to=center(source).sub(hit);
   s.reflect.push({p:hit.clone(),v:to.normalize().multiplyScalar(64),age:0,source,n:Math.min(285,2.1*n)});
   text='탄환 반사';
  }
  attackCue('counter');s.parry=0;s.inv=.48;s.missile=.9;s.od=Math.min(100,s.od+15);s.perfect=.84;
  if(projectile?.v)sig.armor(hit,projectile.v,'glance',1,softEffects);
  fx.contact('parry',hit,dir,tight?1:.78,zone);
  audio.contact('parry',tight?1:.82,index,zone,stereo(hit));
  if(!duel)freeze=Math.max(freeze,softEffects?.027:tight?.083:.052);
  announce(text,.68);return
 }
 if(s.inv>0){
  if(s.evade>0&&s.perfect<=0){s.evades++;s.od=Math.min(100,s.od+12);s.perfect=.75;announce('저스트 회피',.66);audio.sfx('ui')}
  return
 }
 if(s.dmg>.175)return;
 n=Math.round(n*[.75,1,1.32][difficulty]*(s.fort>0?.34:s.ult>0?.65:1));
 const bearing=source?.mesh?playerCenter().sub(center(source)):camForward().negate();
 const radial=origin&&origin!==source?.mesh?.position?here().clone().sub(origin).setY(0):null;
 const shove=incomingVector(projectile?.v||radial,bearing);
 // A hit is heard at our armor, on the side the shot arrived from.
 const hitSound=source||origin||projectile?stereo(playerCenter().addScaledVector(shove,-4)):0;
 if(!duel&&trip>=-1&&preference!=='fast')scar(hero,pos||playerCenter(),shove,1,n>100,clock);
 impactMotion(hero,shove,clamp(n/157,.34,1),n>=145);
 s.kick.addScaledVector(shove.setY(0),Math.min(10,n*.063));
 if(origin||projectile)noteHit(s.bearings,clock,Math.min(s.hp,n),here(),origin,projectile?.v);
 else if(n>0)s.environmentHit=.32;
 s.hp=Math.max(0,s.hp-n);s.dmg=.32;s.od=Math.min(100,s.od+n/23);
 pulse(.22);fx.burst(pos||playerCenter(),'hit','#ff5645',.82);audio.sfx('damage',hitSound);
 if(s.hp<=0){
   const hit=pos&&pos.distanceToSquared(playerCenter())>.15?pos:playerCenter().addScaledVector(shove,-1.06);
   shards.strike(hit,shove,1,pilot.tint,true,softEffects?'soft':'kill');
   s.lastWreck=wrecks.begin(hero,shove,false,true,false,hit);audio.sfx('explode');finish(false)
 }
}
function clearShot(from,to,kind){
 // Only a shot leaving the suit needs to test the mount. A missile
 // already in flight must use the segment travelled on this tick.
 if(kind&&zone===3){
   const shot=shotPath(playerCenter(),from,to);
   sig.tracer(shot.from,shot.end,kind);
   if(!shot.clear)fx.burst(shot.end,'hit','#ffb461',.48);
   return shot.clear
 }
 const wall=wallImpact(from,to);
 if(kind)sig.tracer(from,wall||to,kind);
 if(wall)fx.burst(wall,'hit','#ffb461',.48);
 return !wall
}
function ray(from,to,dmg,width,scale){
 const dir=to.clone().sub(from).normalize(),far=from.clone().addScaledVector(dir,SHOT_REACH);
 const shot=shotPath(playerCenter(),from,far),end=shot.end;
 if(!shot.clear)fx.burst(end,'hit','#ffb868',.83);
 sig.emit('rail',shot.from,end,pilot.tint,scale);fx.beam(shot.from,end,pilot.tint,2*scale,.16);
 if(shot.from!==from)return;
 for(const e of hostiles)if(e.alive){
  const aim=sightPoint(e),v=aim.clone().sub(from),t=v.dot(dir);
  if(t>0&&t<=from.distanceTo(end)&&!blocked(from,aim)&&v.addScaledVector(dir,-t).length()<e.size*1.3+width)hurt(e,dmg*(t>22?1.18:1),scale>=1,scale>=1.23?'charged':'normal',from.clone().addScaledVector(dir,Math.max(0,t-e.size)),dir,selection(e))
 }
}
function rail(){
 if(awaitingPose())return;
 if(s.charge<=0||s.gcd>0)return;
 const e=target||crosshair(assisted?2:1),to=e?sightPoint(e):freeAim(),q=s.charge;
 attackCue('primary',1,q);const from=muzzle();fx.burst(from,'muzzle',pilot.tint,.6+q*.8);
 const damage=58+415*q*q,width=.36+q,scale=.55+q*.88;
 if(pilot.alternate){
   const line=to.clone().sub(from);
   for(const side of [0,-1,1]){
     const end=line.clone().applyAxisAngle(V(0,1,0),side*.11).add(from);
     ray(from,end,damage*(side?.38:.56),width*.5,scale)
   }
 }else ray(from,to,damage,width,scale);
 audio.stop('charge');audio.sfx('rail');pulse(.06+.14*q,.036*q);s.gcd=.24;s.cadence=.24;s.charge=0;s.thrust=1;
}
function coolBarrels(dt,shooting){
 if(s.hot>0)s.heat=Math.min(s.heat,100*s.hot/1.86);
 else if(!shooting||s.ult>0)s.heat=Math.max(0,s.heat-43*dt)
}
function fire(elapsed=0){
 if(awaitingPose())return;
 if(waitWave>0||s.lesson?.remaining||s.gcd>0||awaitSwitch()||s.slash>.075||s.hot>0||s.ult>0&&index<=1)return;
 if(trip===COVER&&!target&&!blocked(playerCenter(),center(hostiles[0])))lock(hostiles[0]);
 if(index===1){if(!s.charge){s.charge=.015;audio.sfx('charge')}return}
 const e=trip===RANGE?null:target||crosshair(assisted?2:1),to=e?sightPoint(e):trip===RANGE?(sentinel?center(sentinel):V(0,4.2,-55)):freeAim(),t=pilot.tint;
 const u=hero.userData;
 s.left=!s.left;attackCue('primary',s.left?-1:1);const from=muzzle(s.left);
 if(index===0){
  if(!duel&&(!s.chainTime||s.links!==s.chain))resetChain(s);
  s.chain=s.chainTime>0?s.chain%3+1:1;s.chainTime=CHAIN_WINDOW;
  const last=s.chain===3; s.swing=.32;s.gcd=last?.48:.315;
  // Damage follows the moving blade during the contact window.
  s.cut=beginCut(last?'double':'slash',s.left);
  if(!duel)beginLink(s,s.cut);
  if(pilot.alternate)s.cut.base*=.88;
 }else if(index===2){
  // Carry fractional cooldown across ticks instead of rounding each
  // shot up to the next whole frame on lower refresh-rate displays.
  const period=s.ult>0?(pilot.alternate?.118:.059):pilot.interval;
  s.gcd=period-elapsed;
  audio.sfx('twin',stereo(from).pan*.42,period);
  casings.eject(hero,s.left?-1:1,s.v,softEffects);
  if(trip===RANGE){
   if(sentinel){
     sentinel.hit=.16;
     if(!softEffects&&s.left)fx.burst(to,'hit',pilot.tint,.24)
   }else practice.shot(s.left)
  }
  const clear=clearShot(from,to,'twin');fx.burst(from,'muzzle',t,.44);
  if(e&&clear){
    if(!e.dummy)e.marks=Math.min(12,e.marks+1);
    const direct=pilot.alternate?(s.ult>0?63:44):(s.ult>0?36:25);
    hurt(e,direct,false,'round',null,to.clone().sub(from),selection(e));
    if(pilot.alternate){
      fx.burst(to,'explode','#ff9952',softEffects?.4:.73);
      for(const other of hostiles)if(other!==e&&other.alive){
        const there=center(other);
        if(to.distanceToSquared(there)<=36&&!blocked(to,there))hurt(other,s.ult>0?35:25,false,'normal',null,there.sub(to))
      }
    }
  }
  if(!s.ult){s.heat=Math.min(100,s.heat+(pilot.alternate?6.4:3.64));if(s.heat>=100){s.hot=1.86;audio.sfx('vent');if(trip!==RANGE)announce('과열 · Q로 냉각',.88)}}
  pulse(.024)
 }else{
  s.gcd=.325;audio.sfx('drone',s.left?-.28:.28);
  let second=null;
  if(pilot.alternate&&e){
    const port=u.podR.getWorldPosition(V());
    let nearest=24*24;
    for(const other of hostiles)if(other.alive&&other!==e){
      const point=center(other),d=point.distanceToSquared(to);
      if(d<=nearest&&!blocked(playerCenter(),point)&&!blocked(port,point)){second=other;nearest=d}
    }
  }
  const damage=pilot.alternate?(second?54:37):42;
  for(const hook of [u.podL,u.podR]){
    const p=hook.getWorldPosition(V()),unit=second&&hook===u.podR?second:e;
    const aim=unit===e?to:center(unit);
    const clear=clearShot(p,aim,'drone');fx.burst(p,'muzzle',t,.55);
    if(unit&&clear)hurt(unit,damage,false,'normal',null,aim.clone().sub(p))
  }
  pulse(.035)
 }
 s.cadence=s.gcd;s.thrust=1
}
function bladeHit(e,amount,kind,point,contact){
 if(switchDrill()&&s.cut.finisher&&e===s.secondTarget)return;
 s.bladeHits=s.hitWindow>0?s.bladeHits+1:1;s.hitWindow=.88;
 const strong=kind==='rush'||kind==='double'||kind==='finish';
 const cut=s.cut;
 if(cut.ordinal===2&&!cut.scored)cut.aim=target;
 // Resolve part of the impulse along the contacted face of the blade.
 // The attacker's advance still dominates a thrust or a glancing cut.
 const drive=center(e).sub(playerCenter()).normalize();
 if(contact?.normal)drive.addScaledVector(contact.normal,kind==='rush'?-.28:-.74);
 const strikeAt=selection(e);
 hurt(e,amount,strong,'blade',point,drive,strikeAt&&point&&strikeAt.point.distanceTo(point)<2.35*e.size?strikeAt:null);
 if(duel)return;
 if(connect(s,cut,e)){
   const switched=s.secondTarget&&s.secondTarget!==e;
   if(switchDrill()){
     // Dissolve the spare simulator without awarding another kill.
     for(const other of hostiles)if(other.alive){other.alive=false;scene.remove(other.mesh)}
   }
   fx.burst(point,'blade',FINISH_COLOR,softEffects?.46:.96);
   if(!softEffects&&contact)fx.contact('break',point,contact.normal,.72,zone);
   audio.sfx('rupture',stereo(point));freeze=Math.max(freeze,softEffects?.042:.078);
   const repair=pilot.alternate?Math.min(pilot.hp-s.hp,Math.round(pilot.hp*.05)):0;
   if(repair>0){s.hp+=repair;fx.burst(playerCenter(),'sync','#74ffdf',.7)}
   if(!e.drill)announce((switched?'전환 낙성참':'낙성참')+(repair?'  ·  장갑 +'+repair:'  ·  부스트 +12'),.61)
 }
 if(kind==='rush'&&!cut.connected){
   cut.connected=true;
   if(cut.followUp){
     s.pursuitHits++;
     announce('추격베기 명중',.58);
   }else if(!s.ult&&hostiles.some(unit=>unit.alive)){
     s.pursuit=PURSUIT_WINDOW;
     if(!s.pursuitShown){
       s.pursuitShown=true;
       announce(usingTouch?'교차베기를 한 번 더 누르세요':'Q 한 번 더 · 추격베기',.95)
     }
   }
 }
 // A crossed flare marks the point of actual armour contact, never a predicted hit.
 if(strong&&!softEffects)sig.emit('cross',playerCenter(),point,cut.finisher?FINISH_COLOR:cut.followUp?PURSUIT_COLOR:pilot.tint,cut.finisher?1.3:cut.followUp?1.16:.81);
}
function volley(){
 if(awaitingPose())return;
 if(trip===TRAINING||trip===COVER)return;
 if(s.missile>0)return;
 if(index===0){
   s.parry=.68;fx.burst(playerCenter(),'sync',pilot.tint,.55);audio.sfx('deflect');
 }else if(index===1){
   if(!guideTarget())return;
   s.gravity=center(target);s.well=1.25;sig.emit('vortex',muzzle(),s.gravity,pilot.tint);audio.sfx('gravity');
 }else if(index===2){
   const marked=hostiles.filter(e=>e.alive&&e.marks&&!blocked(playerCenter(),center(e)));
   if(!marked.length){if(hintTime<=0)announce('쌍열포로 표식을 남기세요',.8);return}
   for(const e of marked){
     sig.emit('inferno',muzzle(),center(e),pilot.tint);const d=85+e.marks*42;if(e.marks>=10){s.inv=Math.max(s.inv,.26);s.od=Math.min(100,s.od+6)}e.marks=0;
     for(const a of hostiles)if(a.alive&&center(a).distanceTo(center(e))<7&&!blocked(center(a),center(e)))hurt(a,a===e?d:d*.49,true,'normal',null,center(a).sub(center(e)).setY(0))
   }
   audio.sfx('explode');pulse(.15,.1);s.heat=Math.max(0,s.heat-43);if(s.hot>0)s.hot*=.5
 }else{
   if(!guideTarget())return;
   const alive=hostiles.filter(e=>{const p=project(center(e));return p&&p.x>=0&&p.x<=overlay.width&&p.y>=0&&p.y<=overlay.height&&e.alive&&!blocked(playerCenter(),center(e))});
   for(let j=0;j<pilot.missiles;j++){
     const sign=j%2?1:-1,goal=j<4?target:alive[j%alive.length]||target;
     const start=(sign>0?hero.userData.podL:hero.userData.podR).getWorldPosition(V());
     missiles.push({p:start,v:camRight().multiplyScalar(sign*rand(9,20)).add(V(0,rand(8,16),0)).addScaledVector(camForward(),rand(4,13)),goal,side:-sign,age:-.06*j})
   }
 }
 attackCue('volley');s.missile=pilot.reload;
}
function laserPreview(){
 if(index!==3||s.blade>0||!target?.alive)return 0;
 return traceLaser(playerCenter(),sightPoint(target),hostiles,sightPoint).hits.length
}
function sword(){
 if(awaitingPose())return;
 if(trip===TRAINING||trip===COVER)return;
 const followUp=index===0&&!duel&&s.pursuit>0&&s.blade>0&&!waitWave;
 if(s.blade>0&&!followUp)return;
 let cooldown=pilot.slash;
 if(index===0){
  // Buffer a second tap during recovery, without cancelling this cut's remaining hits.
  if(followUp&&s.slash>0){s.pursuitQueued=true;return}
  if(followUp&&!target&&assisted&&!refineAim&&!releaseHold){
    const next=pickTarget();
    if(next)lock(next)
  }
  if(!guideTarget())return;
  // Keep the committed unit for the whole crossing, independently of any
  // camera drag. The blade sweep still has to physically meet its hull.
  if(!duel)resetChain(s);
  s.cut=beginCut('rush');s.slash=.46;
  s.cut.followUp=followUp;
  if(followUp){
    s.cut.base=PURSUIT_DAMAGE;
    s.pursuit=0;s.pursuitQueued=false;
  }
  s.inv=Math.max(s.inv,followUp?.19:.37);
  s.v.set(0,0,0);s.slashGoal=target;s.boostKick=1;
  s.approach=here().clone().sub(target.mesh.position).setY(0).normalize();
  if(!s.approach.lengthSq())s.approach.copy(camForward()).negate();
  s.strikeDistance=Math.min(flatDist(here(),target.mesh.position),2.14+1.09*target.size);
  s.obstructed=false;
  audio.sfx('boost');fx.burst(playerCenter(),'boost',followUp?PURSUIT_COLOR:pilot.tint,1);pulse(.08)
 }else if(index===1){
  s.fort=3.1;fx.burst(here(),'sync',pilot.tint,.97);audio.sfx('heavy');pulse(.12);
 }else if(index===2){
  s.heat=s.hot=0;s.inv=s.evade=.32;s.side=.24;s.sideDir=camRight().multiplyScalar(s.strafe<0?-1:1);audio.sfx('vent');fx.burst(here(),'boost',pilot.tint,.95)
 }else{
  if(!guideTarget())return;
  const shot=traceLaser(playerCenter(),sightPoint(target),hostiles,sightPoint);
  if(!shot.hits.length)return;
  emitLaser(hero,shot,pilot.tint,fx,sig);
  audio.sfx('rail');pulse(.14,.056);
  for(const {enemy,point} of shot.hits)hurt(enemy,pilot.sword,true,'charged',point,shot.dir,selection(enemy));
  if(shot.hits.length>=2){
   cooldown-=2;
   announce(shot.hits.length+'기 관통 · 재사용 2초 단축',.93)
  }
 }
 attackCue('skill');s.blade=s.bladePeriod=cooldown;
}
function power(){
 if(awaitingPose())return;
 if(trip===TRAINING||trip===COVER)return;
 if(s.ult>0||s.od<100||!guideTarget())return;
 if(index===0&&!duel)resetChain(s);
 audio.stop('charge');if(!s.slash)s.cut=null;s.od=0;s.ult=s.duration=[2.3,2.7,4.4,3.1][index];s.en=100;s.exhausted=false;s.blade=s.missile=s.heat=s.hot=s.charge=0;
 s.pursuit=0;s.pursuitQueued=false;
 if(duel)duel.out.k++;
 s.inv=.72;s.ultTick=.32;s.hits=0;s.lastAim=center(target);
 $('cutin').classList.remove('run');void $('cutin').offsetWidth;$('cutin').classList.add('run');
 audio.sfx('ult');fx.burst(here(),'ult',pilot.tint,.88);pulse(.24,.21);
}
function specials(dt){
 if(s.well>0){
  s.well=Math.max(0,s.well-dt);
  for(const e of hostiles)if(e.alive&&center(e).distanceTo(s.gravity)<15&&!blocked(center(e),s.gravity)){
   if(!e.big&&!duel&&!e.hardpoint){
    const p=e.mesh.position,old=p.clone();
    p.lerp(s.gravity.clone().setY(p.y),1-Math.exp(-dt*4));
    repel(p,e.radius,old)
   }
   if(!s.well)hurt(e,413,true,'normal',null,center(e).sub(s.gravity).setY(0))
  }
 }
 if(s.ult<=0)return;
 if(index===0&&s.slash>.08)return;
 s.ultTick-=dt;
 if(s.ultTick>0)return;
 const t=pilot.tint;
 s.ultTick=[.22,.16,.68,.83][index];s.hits++;if(index!==2)attackCue('primary',s.hits%2?-1:1,1);
 if(target?.alive)s.lastAim=center(target);
 const aim=s.lastAim;
 if(index===0){
   const final=s.hits>=9;
   s.cut=beginCut(final?'finish':'fury',s.hits%2===1);s.swing=.25;s.chain=final?3:1+(s.hits%2)
 }else if(index===1){
   const from=muzzle(s.hits%2);ray(from,target?aim:freeAim(),131,3.1,1.42);pulse(.084);audio.sfx('salvo',stereo(from).pan*.42,.16)
 }else if(index===2){
   audio.sfx('swarm');for(const e of hostiles)if(e.alive&&!blocked(playerCenter(),center(e))&&(e===target||e.marks||center(e).distanceTo(aim)<12)){sig.emit('inferno',playerCenter(),center(e),t,.81);hurt(e,185,true)}
 }else{
  audio.sfx('nova');pulse(.19,.11);sig.emit('nova',addY(aim,21),aim,t,1.17);
  for(const e of hostiles)if(e.alive&&center(e).distanceTo(aim)<16&&!blocked(center(e),aim))hurt(e,561,true,'normal',null,center(e).sub(aim).setY(0))
 }
}
// End the approach before the wrists cross at 270 ms. Blending the
// remaining distance, rather than targeting a fixed speed, lets a boosted
// opponent move during the approach without a final teleport.
function intercept(p,dt){
 const e=s.slashGoal,age=.46-s.slash;
 if(s.obstructed||age>.326||s.cut?.hit.has(e))return;
 const now=e.mesh.position;
 const goal=now.clone().addScaledVector(s.approach,s.strikeDistance);
 goal.y=clamp(now.y+clamp((e.size-1)*2.8,0,1.2),0,8.5);
 const a=ease(age/.241),b=ease((age+dt)/.241);
 const w=a>.99999?1:clamp((b-a)/(1-a),0,1);
 const delta=goal.sub(p).multiplyScalar(w);
 if(age>.231)delta.clampLength(0,dt*105);
 // Sweep the chassis through the city in sub-metre increments, including
 // during slow frames. A narrow line of sight need not fit the shoulders.
 const n=zone===3?Math.max(1,Math.ceil(delta.length()/.54)):1;
 delta.multiplyScalar(1/n);
 const prev=V();
 for(let i=0;i<n;i++){
   prev.copy(p);p.add(delta);bound(p);
   if(zone===3&&(fort?.repel(p)||moveSuit(p,prev))){
     if(p.y>=prev.y-.001&&Math.abs(p.x-prev.x-delta.x)+Math.abs(p.z-prev.z-delta.z)<.001)continue;
     s.obstructed=true;s.v.set(0,0,0);
     fx.burst(addY(p,1.7),'hit','#efa45d',.52);
     break;
   }
 }
 s.v.set(0,0,0);
}
function stepPlayer(dt,elapsed=0){
 const x=clamp(+down('KeyD')-down('KeyA')+touch.x,-1,1),z=clamp(+down('KeyW')-down('KeyS')-touch.y,-1,1);
 const flight=down('Space')&&!s.exhausted,dash=(down('ShiftLeft')||down('ShiftRight'))&&!s.exhausted;
 const dir=camRight().multiplyScalar(x).addScaledVector(camForward(),z||(!x&&dash?1:0));if(dir.lengthSq()>1)dir.normalize();
 s.strafe=x;
 s.boostKick=Math.max(0,s.boostKick-dt/.38);s.dashing=dash;
 if(dash&&!boosting){
  s.boostKick=1;s.v.lerp(dir.clone().multiplyScalar(pilot.speed*2.7),.81);pulse(.121);
  audio.sfx('boost');if(s.dodge<=0&&s.en>=14){s.inv=s.evade=.23;s.dodge=.84;s.en-=14}fx.burst(here(),'boost',pilot.tint,.9)}
 if(dash&&!duel&&!softEffects&&here().y<.3&&clock>=(s.dustAt||0)){
   s.dustAt=clock+.19;fx.burst(here().clone().addScaledVector(s.v,-.036),'land','#907966',.48)
 }
 const cruise=wide()&&dash&&!heldFire()&&!target&&!hostiles.some(e=>e.alive&&flatDist(e.mesh.position,here())<22);
 s.cruise=cruise?Math.min(1,(s.cruise||0)+dt*1.5):0;
 boosting=dash;audio.thrust?.(dash);
 if(dash||flight){s.en=Math.max(0,s.en-dt*((dash?(zone===4?24:33-17*s.cruise):0)+(flight?(zone===6?10:17):0)));s.friction=.44;if(!s.en)s.exhausted=true}
 else if(s.friction<=0){s.en=Math.min(100,s.en+dt*24);if(s.en>25)s.exhausted=false}
 const speed=pilot.speed*(1+.64*s.cruise)*(dash?(zone===4?3.12:2.79)+.98*s.boostKick:1)*(s.fort>0?.47:1)*(s.charge>0?.77:1);
 const chasing=index===0&&target?.alive&&(s.ult>0||assisted&&heldFire())&&!dash&&!flight&&!x&&!z&&!refineAim&&!s.slash&&!blocked(playerCenter(),center(target));
 if(chasing){
   const towards=target.mesh.position.clone().sub(here()).setY(0);
   const amount=clamp((towards.length()-3.33-.43*target.size)/1.45,0,1);
   dir.copy(towards.normalize()).multiplyScalar(amount*(s.ult>0?2.8:1.21));
 }
 const traction=zone===1&&here().y<=.04&&!dash?(dir.lengthSq()<.01?2.75:5.4):dash?28:chasing?20:10;
 s.v.lerp(dir.multiplyScalar(speed),1-Math.exp(-dt*traction));
 const p=here(),previous=p.clone();
 if(s.slash>0&&s.slashGoal?.alive){
   s.vy=0;intercept(p,dt);
   if(s.slash<=dt)s.v.set(0,0,0);
 }else{
   if(s.side>0){const prev=playerCenter();p.addScaledVector(s.sideDir,dt*43);fx.beam(prev,playerCenter(),pilot.tint,1.45,.23)}
   else p.addScaledVector(s.v,dt);
   if(chasing&&trip!==TRAINING){p.y+=clamp(target.mesh.position.y-p.y,-12*dt,12*dt);s.vy=0}
   else if(duel){p.y=clamp(p.y+dt*(flight?13:zone===6?-5.1:-11),0,8.5)}
   else{
     // Cut the lift jets, coast through the apex and accelerate into the
     // ground. A short input still clears a shockwave without input lag.
     if(flight)s.vy=13;
     else s.vy=Math.max(zone===6?-6:-16,Math.min(s.vy,3.2)-dt*(zone===6?16:42));
     p.y=clamp(p.y+s.vy*dt,0,8.5);
     if(p.y===0||p.y===8.5)s.vy=0;
   }
 }
 s.slash=Math.max(0,s.slash-dt);
 for(const e of hostiles)if(e.alive){
   const delta=p.clone().sub(e.mesh.position);
   // Project only overlapping bodies onto the ground plane. Passing above a
   // street opponent should not push the pilot sideways off a roof.
   const overlap=delta.y>0?5.58*e.size+hullOffset(e)-delta.y:5.58+delta.y;
   if(!duel&&overlap<=0)continue;
   const r=(1.58+e.size*1.18)*(duel?1:ease(overlap/1.4));
   delta.y=0;
   if(delta.lengthSq()<r*r){
     if(!delta.lengthSq())delta.set(0,0,1);
     p.copy(delta.setLength(r).add(e.mesh.position).setY(p.y))
   }
 }
 if(duel?.drag>0){
  duel.drag-=dt;
  if(!s.inv&&p.distanceTo(duel.anchor)<15&&!blocked(playerCenter(),duel.anchor))
    p.lerp(duel.anchor.clone().setY(p.y),1-Math.exp(-dt*3.4))
 }
 p.addScaledVector(s.kick,dt);s.kick.multiplyScalar(Math.exp(-10*dt));
 bound(p);fort?.repel(p);moveSuit(p,previous,s.v);
 const floor=suitFloor(p);
 if(zone===3&&p.y>0&&s.vy<0&&p.y<=floor+.001)s.vy=0;
 // Keep the committed second swing on its original heading while the
 // camera acquires the next lock. Turn the rig during recovery.
 const follow=s.cut?.ordinal===2&&s.cut.scored&&s.cut.age<s.cut.close?s.cut.aim:null;
 const facing=s.slash>0&&s.slashGoal?.alive?s.slashGoal:follow||target;
 hero.rotation.y=facing?Math.atan2(facing.mesh.position.x-p.x,facing.mesh.position.z-p.z):PI-yaw;
 if(s.pivot&&!follow){
   // A late switch has one wind-up to finish turning. The third cut
   // opens at 112 ms, after both wrists have reached the new heading.
   const turn=s.pivot;
   turn.age+=dt;
   hero.rotation.y=turn.yaw+wrap(hero.rotation.y-turn.yaw)*ease(turn.age/.09);
   if(turn.age>=.09||s.links!==2||!facing)s.pivot=null
 }
 const reply=s.cut?.counterTarget;
 if(reply){
   const age=s.cut.age+dt;
   const intended=hero.rotation.y;
   if(reply.alive)s.cut.replyYaw=Math.atan2(reply.mesh.position.x-p.x,reply.mesh.position.z-p.z);
   const turn=s.cut.startYaw+wrap((s.cut.replyYaw??intended)-s.cut.startYaw)*ease(age/.105);
   hero.rotation.y=turn+wrap(intended-turn)*ease((age-s.cut.close)/(s.cut.total-s.cut.close))
 }
 const air=p.y>floor+.05||dash||s.slash>0||s.side>0;
 const u=hero.userData;
 const boost=dash||s.ult>0?1:0;
 jets(hero,air,boost);
 s.firing=heldFire()&&!waitWave&&!s.hot;
 {
   // Track the same sight line with the helmet and the weapon mounts.
   const sight=facing||(index!==0&&s.firing&&crosshair(assisted?2:1));
   const look=s.aimPoint.copy(sight?sightPoint(sight):freeAim()).sub(p);
   const C=cos(hero.rotation.y),S=sin(hero.rotation.y);
   look.set(look.x*C-look.z*S,look.y,look.z*C+look.x*S);
 }
 // Sample displacement after cover, recoil and separation resolve. During
 // lock-on the camera input can point across or behind the chassis.
 if(index===0)s.bladeTarget=!duel&&s.cut&&(reply||facing)?.alive?(reply||facing):null;
 const stance=combatMotion(hero,index,s,dt,previous);
 u.actuate?.(worldTime,boost,stance,air);
 if(!duel&&zone===3)foldArmor(hero,dt);
 groundContact(hero,index,true);
 if(s.cut&&!sweep(s.cut,dt,hero,hostiles,fx,s.cut.finisher?FINISH_COLOR:s.cut.followUp?PURSUIT_COLOR:pilot.tint,bladeHit,audio.sfx)){
   expireCut(s,s.cut);s.cut=null
 }
 if(s.pursuitQueued&&!s.slash){
   s.pursuitQueued=false;
   if(s.pursuit>0&&hostiles.some(unit=>unit.alive))sword()
 }
 if(dash||s.slash>.17||s.side>0){
   const velocity=p.clone().sub(previous).multiplyScalar(1/dt);
   for(const jet of u.thrusters)fx.exhaust(jet.getWorldPosition(V()),velocity,pilot.tint)
 }
 const shooting=down('KeyJ')||down('Pointer');
 if(s.buffer&&(dash||s.slash||s.ult>0||!s.links))s.buffer=0;
 if((shooting||s.buffer>0)&&!(chasing&&target&&flatDist(here(),target.mesh.position)>5.4+target.size))fire(elapsed);
 if(index===1&&s.charge>0){
  s.charge=Math.min(1,s.charge+dt*(s.fort>0?1.83:1.05));if(s.charge>=1||!shooting)rail()
 }
 if(index===2)coolBarrels(dt,shooting);
 specials(dt)
}
// Flying units commit to a trajectory. They cannot cancel a warning to
// dodge, fire in mid-dash, or gain invulnerability during the boost.
function tryBoost(e,dist,norm,side){
 if(e.hop||e.rush>0||e.tele||e.reboost>0||e.cd<.24||s.well>0&&center(e).distanceTo(s.gravity)<15&&!blocked(center(e),s.gravity))return;
 if(hostiles.some(a=>a!==e&&a.alive&&a.hop?.age<.34))return;
 const origin=e.mesh.position,orbital=e.ace||e.scout||e.boostCount%2===1;
 const stride=(e.style===2?11.4:e.big?6.9:e.ace?9.6:e.scout?10.65:e.heavy?4.65:7.1)*[.85,1,1.08][difficulty];
 const orders=e.orders;
 const push=orders?(orders.dodge?-.32:clamp((dist-orders.ideal)/11,-.94,1.25)):dist<8?-.83:dist>23?.84:orbital?.26:-.25;
 const choice=[];
 for(const sign of [e.side,-e.side]){
   const direction=norm.clone().multiplyScalar(push).addScaledVector(side,sign*(orbital?.98:.84)).normalize();
   const to=origin.clone().addScaledVector(direction,stride);bound(to,ENEMY_RADIUS-1);
   if(blocked(origin,to,e.radius-.06))continue;
   const delta=to.clone().sub(origin).setY(0),far=flatDist(to,here());
   let gain=delta.length()-(far<6?8:0)+(sign===e.side?.61:0);
   if(orders)gain+=sign*orders.strafe*2.5-.37*Math.abs(far-orders.ideal);
   for(const unit of hostiles)if(unit!==e&&unit.alive)gain-=Math.max(0,6-flatDist(to,unit.mesh.position));
   choice.push({gain,sign,delta})
 }
 const best=choice.sort((a,b)=>b.gain-a.gain)[0];
 if(!best||best.delta.length()<2.5){e.reboost=.54;return}
 const duration=e.style===2?.41:e.big?.59:e.ace?.46:e.scout?.39:.51;
 e.hop={age:0,duration,delta:best.delta,t:0,sign:best.sign,
  height:e.big?.68:e.heavy?.45:e.scout?1.86:e.ace?1.27:orbital?2.76:1.62,trail:0};
 if(orders&&orders.dodge){orders.evade=0;orders.label='회피'}
 e.boostCount++;e.side=best.sign;
 e.reboost=(e.style===2?1.94:e.big?(phase?2.9:4.25):e.ace?2.78:e.scout?2.26:e.heavy?5.28:3.87)+rand(0,.73)+[.64,0,-.42][difficulty];
 e.reboost*=e.parts?.boost??1;
 e.cd=Math.max(e.cd,duration+.16);
 if(dist<24)audio.sfx('jet',stereo(origin));
 if(origin.y<.34)fx.burst(addY(origin,.12),'boost','#bcb8ac',.49)
}
function boostStep(e,dt){
 const h=e.hop,p=e.mesh.position;
 h.age+=dt;const t=clamp(h.age/h.duration,0,1),travel=ease(t);
 p.addScaledVector(h.delta,travel-h.t);h.t=travel;
 const lift=sin(PI*t);e.jet=Math.min(1,lift*1.57);e.bank=-h.sign*lift;
 e.hover=lift*h.height;
 h.trail-=dt;
 if(h.trail<=0&&lift>.22){
   h.trail=.056;
   const a=addY(p,4.28*e.size),b=a.clone().addScaledVector(h.delta,-.245*lift);
   b.y-=.45*lift;
   fx.beam(a,b,e.ace?'#fc667a':'#f28d50',.8,.095);
 }
 if(t>=1){e.hop=null;e.jet=e.bank=e.hover=0}
}
// Both the warning and the hit test use these exact landing positions.
function salvo(e){
 const mid=e.aim.clone().setY(.08);
 if(e.style!==1)return [mid];
 const axis=mid.clone().sub(e.mesh.position).setY(0).normalize();
 const side=V(-axis.z,0,axis.x);
 return [mid,mid.clone().addScaledVector(side,-10),mid.clone().addScaledVector(side,10)]
}
function stepEnemies(dt){
 const shooter=coordinatePatrol(fort?hostiles.filter(e=>!e.hardpoint):hostiles,playerCenter(),dt,difficulty);
 for(const e of hostiles){
  if(!e.alive||e.hardpoint||e.execution)continue;
  const ally=squad?.threat(e);
  const victim=()=>ally?.alive?ally.mesh.position:here();
  const aimPoint=()=>ally?.alive?center(ally):playerCenter();
  const p=e.mesh.position,oldP=p.clone(),relative=victim().clone().sub(p);relative.y=0;const dist=relative.length(),norm=relative.normalize(),side=V(-norm.z,0,norm.x);
  advancePosture(e,dt);
  if(e.patternGlow>0)e.patternGlow=Math.max(0,e.patternGlow-dt);
  const tactic=e.hunter?decideHunter(e,s,dist,difficulty,here().y):null;
  e.hit=Math.max(0,e.hit-dt*6);
  if(e.afterTime>0)e.afterTime-=dt;
  else e.afterHp=Math.max(e.hp,(e.afterHp||e.hp)-e.max*dt*1.74);
  p.addScaledVector(e.recoil,dt);e.recoil.multiplyScalar(Math.exp(-dt*10));
  if(e.breakTime>0){
    e.breakTime-=dt;
    const down=e.posture?.remaining>0;
    const strikeAt=e.posture.duration*.695;
    if(down&&e.breakTime<=strikeAt&&e.breakTime+dt>strikeAt){
      const hereOnGround=p.clone().setY(groundAt(p.x,p.z,p.y+.01));
      fx.contact('land',hereOnGround,norm,e.big?.86:.41,zone);
      if(dist<24)audio.contact('land',(e.big?1:.67)*(1-dist/34),e.heavy||e.big?1:0,zone,stereo(p))
    }
    const floor=down?groundAt(p.x,p.z,p.y+.01):e.scout?1.43+.96*sin(clock*1.44+e.offset):0;
    p.y+=clamp(floor-p.y,-18*dt,10*dt);
    if(down)e.recoverLift=0;
    bound(p,ENEMY_RADIUS);
    const wall=wallReaction(p,e.radius,oldP,e.recoil);
    if(wall&&!e.wallSpark){
      e.wallSpark=true;
      const {normal,speed}=wall;
      if(down)staggerWall(e.mesh,normal,speed,e.posture.duration-e.posture.remaining,e.radius);
      const contact=center(e).addScaledVector(normal,-e.radius);
      contact.y=Math.max(p.y+.1,Math.min(contact.y,groundAt(contact.x-normal.x*.03,contact.z-normal.z*.03)-.06));
      impactMotion(e.mesh,normal,clamp(speed/11,.32,1));
      fx.burst(contact,'hit','#ffb438',clamp(.41+speed/13,.42,1.16));
      audio.sfx('cut',stereo(contact));
      if(speed>=6&&zone===3&&trip>=-1&&!duel){
        const hit=crashSite(p,normal.clone().negate(),.33,e.radius);
        if(hit)ruins.shatter(hit,softEffects)
      }
    }
    poseEnemy(e,dt,oldP,p.y>.14,0);
    if(e.breakTime<=0)e.wallSpark=false;
    continue
  }
  if(e.stun>0){
   e.stun-=dt;e.hop=null;e.jet=e.bank=e.hover=0;p.y=Math.max(0,p.y-dt*9);
   bound(p,ENEMY_RADIUS);repel(p,e.radius,oldP);enemyMotion(e,dt,oldP);
   if(!duel&&zone===3)foldArmor(e.mesh,dt);
   for(const jet of e.mesh.userData.thrusters)jet.visible=false;
   continue
  }
  e.reboost-=dt;
  e.cd-=dt;
  if(e.rush>0){
    if(!e.struck&&squad?.blast(center(e),4.75,129))e.struck=true;
    const from=center(e);e.rush=Math.max(0,e.rush-dt);p.addScaledVector(e.velocity,dt);bound(p,ENEMY_RADIUS);if(repel(p,e.radius,oldP)){e.rush=0;e.struck=true}fx.beam(from,center(e),e.big?wave.boss.color:'#dd5739',.91,.11);
    if(!e.struck&&!blocked(center(e),playerCenter())&&flatDist(p,here())<4.75&&Math.abs(p.y-here().y)<3.2){e.struck=true;take(129,playerCenter(),e)}
    if(e.rush<=0)fx.burst(center(e),'blade','#fa3424',.62);
    if(!e.alive||mode!=='fight')continue
  }else if(e.cd<=0&&!e.tele&&!e.hop&&(!e.orders||e===shooter)&&!blocked(center(e),aimPoint())){
    if(tactic){e.attack=tactic.attack;e.hunterCooldown=tactic.cooldown}
    else if(e.big){
     const moves=wave.boss.patterns[phase];
     // The first attack of each phase is always the signature.
     // A phase change never mutates an attack that was already announced.
     if(e.patternPhase!==phase){e.patternPhase=phase;e.moveIndex=0}
     e.attack=moves[e.moveIndex++%moves.length];
    }else e.attack=e.sniper?1:e.heavy?(e.cycle%2?0:2):e.scout?0:e.ace?(e.cycle%3===2?0:3):e.cycle%3===2||stage>1&&e.cycle%3===1?1:0;
    if(e.disabledGun&&(e.attack===1||e.attack===2))e.attack=0;
    if(e.attack===4&&dist>19)e.attack=2;
    // A rush cannot reach across the field. Use a ranged opener and close.
    if(e.attack===3&&dist>31)e.attack=0;
    e.wait=tactic?tactic.wait:(e.style===1&&e.attack===2?1.23:e.sniper?.96:e.heavy?.94:e.scout?.53:e.big?(phase?.79:1):e.attack===0?.63:.83)*[1.23,1,.86][difficulty];
    if(e.attack===SIGNATURE){
      e.pattern=bossPattern(e.style,phase,p,here(),difficulty);
      e.wait=e.pattern.wait
    }
    e.tele=e.wait;e.aim=aimPoint();e.cycle++;
    if(e.attack===4&&e.style===3&&phase)announce('이중 충격파 · 상승 유지',1.18)
  }
  if(e.tele>0){
    const follow=e.attack!==SIGNATURE&&e.tele>e.wait*(e.attack===0?.27:e.attack===1?.49:.62);
    if(follow){const lead=e.attack===0?Math.min(.72,dist/(45*ROUND_SPEED)):.16;const prediction=aimPoint().addScaledVector(ally?.v||s.v,lead*[.52,.85,1][difficulty]);e.aim.lerp(prediction,1-Math.exp(-dt*14*(e.parts?.aim??1)))}
    if(e.parts?.broken&256&&e.attack<=2&&e.tele>dt&&e.tele<=dt*2){
      e.aim.addScaledVector(side,(e.cycle%2?1:-1)*(e.big?1.18:2.07))
    }
    if(e.attack===4)e.aim=addY(p,.1);
    e.tele=Math.max(0,e.tele-dt);
    if(!e.tele){
      const from=e.mesh.userData.muzzle.getWorldPosition(V());
      if(e.attack===SIGNATURE){
       const cast=e.pattern,origin=center(e);
       e.patternGlow=.27;
       burstPattern(cast,origin,fx,sig,blocked,softEffects);
       audio.sfx(['quake','explode','rail','heavy'][e.style],stereo(cast.at));pulse(.14,.054);
       if(patternContact(cast,here(),playerCenter(),origin,blocked))take(cast.damage,null,e)
      }else if(e.attack===4){
       const at=addY(p,.1);sig.emit('shock',center(e),at,wave.boss.color);shocks.push({at,age:0,source:e,windup:e.wait,prewarned:e.warnedCycle===e.cycle});
       if(e.style===3&&phase)shocks.push({at,age:-.76,source:e,delayed:true,windup:.76,second:true});
       audio.sfx('quake',stereo(from));pulse(.23,.095)
      }else if(e.attack===3){
       e.rush=.39;e.struck=false;e.velocity=e.aim.clone().sub(p).setY(0).clampLength(6,28).multiplyScalar(2.73);audio.sfx('blade2',stereo(from));fx.burst(from,'boost','#ff3922',1)
      }else if(e.attack===2){
        let hit=null;
        for(const [i,point] of salvo(e).entries()){
         const origin=e.mesh.userData.mortars?.[i%2]?.getWorldPosition(V())||from;
         const surface=(e.orders&&wallImpact(center(e),origin))||wallImpact(origin,point),at=surface||point;
         if(e.style===1)sig.tracer(origin,at,'drone',true);
         fx.burst(at,'explode','#ff4c25',e.style===1?.94:1.25);
         if(!surface)squad?.blast(at,6.7,187);
         if(!surface&&!blocked(at,playerCenter())&&flatDist(here(),at)<6.7&&here().y<3.9&&(!hit||flatDist(here(),at)<flatDist(here(),hit)))hit=at;
        }
        audio.sfx('explode',stereo(e.aim));pulse(.12);
        if(hit)take(187,null,e,null,hit);
      }else if(e.attack===1){
        const beamDir=e.aim.clone().sub(from).normalize(),reach=Math.max(9,from.distanceTo(e.aim)+20);
        const len=e.orders&&blocked(center(e),from)?0:(wallImpact(from,from.clone().addScaledVector(beamDir,reach))?.distanceTo(from)??reach);
        sig.emit('laser',from,from.clone().addScaledVector(beamDir,len),'#ff4520',e.big?1.55:1);pulse(.076,.046);
        audio.sfx(e.big?'heavy':'crack',stereo(from));const foot=playerCenter().sub(from),d=foot.dot(beamDir);
        squad?.beam(from,beamDir,len,e.big?172:e.sniper?116:95,e.big?2.35:1.65);
        if(d>=0&&d<len&&!blocked(from,playerCenter())&&foot.addScaledVector(beamDir,-d).length()<(e.big?2.35:1.65))take(e.big?172:e.sniper?116:95,null,e);
      }else{
        const count=e.disabledGun?1:e.heavy?5:e.scout?2:e.big?(phase?9:7):stage>1||difficulty>0&&e.cycle%2===0?3:1;
        for(let j=0;j<count;j++){
         const socket=(e.scout||e.heavy)&&j%2?e.mesh.userData.muzzleL.getWorldPosition(V()):from;
         if(e.orders&&blocked(center(e),socket))continue;
         const v=e.aim.clone().sub(socket).normalize().applyAxisAngle(V(0,1,0),(j-(count-1)/2)*(e.scout?.04:.141)).multiplyScalar((e.big?39:e.scout?41:34)*ROUND_SPEED*[.82,1,1.21][difficulty]);
         danger.push({p:socket.clone(),v,age:0,big:e.big,n:e.big?102:e.scout?51:e.heavy?91:stage===1?68:79,source:e});
        }
        audio.sfx(e.big?'heavy':'enemy',stereo(from));fx.burst(from,'muzzle','#ff4725',e.big?1.8:.85);
      }
      e.cd=e.attack===SIGNATURE?(phase?1.32:1.55):tactic?e.hunterCooldown:(e.sniper?1.96:e.scout?1.31:e.heavy?1.92:e.big?(phase?.37:.7):e.ace?1.51:rand(1.21,1.91)+(stage===1?.21:0))*[1.3,1,.8][difficulty];
      e.cd*=e.parts?.cycle??1;e.side*=-1;
    }
  }else if(e.rush<=0){
    const o=e.orders;
    const route=e.hop?null:o?.waypoint||steer(e,victim(),e.radius,dt);
    if(o&&route&&!o.waypoint)o.label='우회';
    if(!route)tryBoost(e,dist,norm,side);
    if(e.hop)boostStep(e,dt);
    else{
    // Fade into pursuit at long range, with less circling. Do not change
    // strafing speeds or attack timing within the normal combat envelope.
    const pursuit=ease((dist-38)/34);
    const speed=(tactic?tactic.speed:(e.big?5.45:e.ace?8.72:e.heavy?3.88:e.scout?9.04:e.sniper?5.6:5.83)*[.81,1,1.13][difficulty])*(1+.62*pursuit)*(e.parts?.speed??1);
    const approach=clamp((dist-(o?o.ideal:tactic?tactic.ideal:e.big?12:e.ace?7:e.scout?12:e.sniper?25:15))/7,-1,1);
    if(route)p.add(route.clone().sub(p).setY(0).clampLength(0,dt*speed));
    else{
      const strafe=o?o.strafe:e.side*(tactic?tactic.strafe:e.big?.56:.86);
      p.addScaledVector(norm,approach*dt*speed).addScaledVector(side,dt*speed*(1-.77*pursuit)*strafe)
    }
    }
    for(const o of hostiles){if(o===e||!o.alive)continue;const push=p.clone().sub(o.mesh.position);push.y=0;if(push.length()<2.55*(e.size+o.size))p.addScaledVector(push.normalize(),dt*4)}
    bound(p,ENEMY_RADIUS-.5);
  }
  if(e.recoverLift<1)e.recoverLift=Math.min(1,e.recoverLift+dt*2.5);
  p.y=(e.scout?1.43+.96*sin(clock*1.44+e.offset):stage>=2&&e.type===2?Math.max(0,sin(clock*.83+e.offset))*2.73:0)*ease(e.recoverLift??1)+e.hover;
  bound(p,ENEMY_RADIUS);repel(p,e.radius,oldP);
  e.mesh.rotation.y=Math.atan2(relative.x,relative.z);
  poseEnemy(e,dt,oldP,p.y>.15,e.rush>0?1:e.jet)
 }
 if(boss&&phase===0&&boss.hp<boss.max*.52){
  phase=1;announce(wave.boss.ko+' 과부하',1.5);audio.sfx('boss');fx.burst(center(boss),'ult',wave.boss.color,1.1);
  for(let i of [-1,1]){const pos=boss.mesh.position.clone().addScaledVector(camRight(),i*10).addScaledVector(camForward(),-5);bound(pos,ENEMY_RADIUS-1);enemy(pos,false,(i+1)/2)}
 }
 for(const ring of shocks){
   ring.age+=dt;
   if(ring.age<0)continue;
   if(ring.delayed){
    ring.delayed=false;sig.emit('shock',center(ring.source),ring.at,wave.boss.color);audio.sfx('quake',stereo(ring.at))
   }
   if(!ring.hit&&!blocked(ring.at,playerCenter())&&here().y<2.05&&Math.abs(flatDist(here(),ring.at)-18*ring.age/1.3)<1){take(184,null,ring.source,null,ring.at);ring.hit=true}
 }
 shocks=shocks.filter(r=>r.age<1.3)
}
function stepProjectiles(dt){
 for(const m of s.reflect){
   const from=m.p.clone(),e=m.source;
   m.age+=dt;m.p.addScaledVector(m.v,dt);
   if(!clearShot(from,m.p)||!e.alive){m.expired=true;continue}
   const to=center(e),pt=new T.Line3(from,m.p).closestPointToPoint(to,true,V());
   if(pt.distanceTo(to)<e.size*1.46&&!blocked(pt,to)){
     m.expired=true;hurt(e,m.n,true,'perfect',pt,m.v)
   }else if(to.sub(m.p).dot(m.v)<0)m.expired=true;
 }
 if(s.reflect.length)s.reflect=s.reflect.filter(m=>!m.expired&&m.age<SHOT_REACH/64);
 for(const m of missiles){
   m.age+=dt;if(m.age<=0)continue;
   const launch=m.side&&!m.launched;
   if(launch)(m.side<0?hero.userData.podL:hero.userData.podR).getWorldPosition(m.p);
   if(!m.goal.alive){
     // Keep the rocket's velocity and remaining lifetime when changing targets.
     let nearest=null,best=40*40;
     for(const e of hostiles)if(e.alive){
       const chest=center(e),distance=m.p.distanceToSquared(chest);
       if(distance<=best&&!blocked(m.p,chest)){nearest=e;best=distance}
     }
     if(!nearest){m.expired=true;continue}
     m.goal=nearest
   }
   if(launch){
     m.launched=true;podLaunch(hero,m.side);
     audio.sfx('launch',stereo(m.p));fx.burst(m.p,'muzzle',pilot.tint,softEffects?.25:.47)
   }
   const pick=selection(m.goal),dest=pick?.point||center(m.goal),old=m.p.clone(),delta=dest.clone().sub(m.p);
   rememberFlight(m,dt);
   if(m.age>.14)m.v.lerp(delta.clone().normalize().multiplyScalar(ROCKET_SPEED),1-Math.exp(-dt*9));
   m.p.addScaledVector(m.v,dt);
   if(!clearShot(old,m.p)||m.age>ROCKET_LIFE||m.p.y<0){m.expired=true;fx.burst(m.p,'explode','#ff7f35',.35);continue}
   const near=new T.Line3(old,m.p).closestPointToPoint(dest,true,V());
   if(near.distanceToSquared(dest)<1.6*1.6&&!blocked(near,dest)){
     m.expired=true;
     const impact=near.clone().lerp(dest,1-clamp(m.goal.size/Math.max(.01,near.distanceTo(dest)),0,1));
     fx.burst(impact,'explode','#ff973d',.49);
     hurt(m.goal,index===3?76:66,true,'normal',impact,m.v,pick);pulse(.07)
   }
 }
 missiles=missiles.filter(m=>!m.expired);
 for(const m of danger){
   m.age+=dt;const old=m.p.clone();m.p.addScaledVector(m.v,dt);
   if(m.p.y<.08){fx.burst(m.p,'hit','#ff6c3a',.69);m.expired=true;continue}
   if(!clearShot(old,m.p)){m.expired=true;continue}
   const seg=new T.Line3(old,m.p),pt=seg.closestPointToPoint(playerCenter(),true,V());
   if(squad?.intercept(old,m))m.expired=true;
   else if(pt.distanceTo(playerCenter())<(m.big?1.95:1.53)&&!blocked(pt,playerCenter())){take(m.n,pt,m.source,m);m.expired=true;if(mode!=='fight')return}
   if(m.age>8||m.p.x*m.p.x+m.p.z*m.p.z>DECK_RADIUS*DECK_RADIUS)m.expired=true;
 }
 danger=danger.filter(m=>!m.expired)
}
function specialFrame(dt){
 const job=s.job,outcome=advanceMission(job,dt,here(),hostiles);
 if(outcome==='win'||outcome==='timeout'){
   if(job.win){
     s.run?.clear(1,!!wave.boss);
     saveMission(job,difficulty,s.hp,pilot.hp,s.kills)
   }
   finish(job.win);return
 }
 if(outcome==='reinforce'){
   // Spawn on the far side of the deck without stacking new attackers.
   const angle=Math.atan2(-here().x,-here().z)+job.nextWave*.09;
   const start=hostiles.length;
   for(let j=start;j<3;j++){
     const a=angle+.71*(j-start);
     const unit=enemy(V(47*sin(a),0,47*cos(a)),false,j);
     unit.cd=Math.max(unit.cd,2.2)
   }
   announce('적 지원 부대 접근',1.1)
 }else if(outcome){
   fx.burst(V(outcome.x,outcome.y+1,outcome.z),'sync','#67ffff',.87);
   audio.sfx('ui');
   announce((job.def.kind==='relay'?'통신소 연결':'확보')+'  ·  '+job.done+' / '+job.total,.78)
 }
 track(dt)
}
function sharePose(dt){
 duel.elapsed+=dt;
 if(duel.elapsed>=1/15){duel.elapsed%=1/15;snapshot(duel,hero,s,target)}
}
function fight(dt){
 if(duel?.link.connection){
   if(awaitingPose()){
     // Keep sending neutral poses so two waiting pilots can find each other.
     duel.blocked=true;sharePose(dt);return
   }
   if(duel.blocked){clearInput();duel.blocked=false}
 }
 clock+=dt;aimGrace=Math.max(0,aimGrace-dt);mapRules(dt);if(mode!=='fight')return;
 const elapsed=index===2&&heldFire()&&s.gcd>0&&s.gcd<=dt&&!s.hot?dt-s.gcd:0;
 for(const k of ['inv','gcd','blade','pursuit','missile','lock','dmg','environmentHit','buffer','finishFlash','perfect','ult','friction','parry','fort','swing','chainTime','hitWindow','evade','side','hot','dodge'])s[k]=Math.max(0,s[k]-dt);
 if(awaitSwitch())s.chainTime=CHAIN_WINDOW;
 if(!s.chainTime&&s.links)resetChain(s);
 s.thrust=Math.max(0,s.thrust-dt*7);$('damage').style.opacity=s.environmentHit;
 if(hintTime>0){hintTime-=dt;if(hintTime<=0)$('announcer').classList.remove('show')}
 if(drag?.unit?.alive&&!drag.moved&&!drag.chose&&clock-drag.since>.38&&!blocked(playerCenter(),center(drag.unit))){
   drag.chose=true;lock(drag.unit);$('parts').hidden=true;openSight()
 }
 if(triggerDrag?.edge&&heldFire()&&!drag?.moved){
   yaw+=triggerDrag.edge*dt*1.94;target=null;refineAim=true;aimGrace=.15;
 }
 if(target&&blocked(playerCenter(),center(target))){target=null;aimGrace=.14}
 if(trip===COVER&&heldFire()&&!target&&!s.lesson.remaining&&!waitWave&&!blocked(playerCenter(),center(hostiles[0])))lock(hostiles[0]);
 if(!target)assistAttack(index===0&&s.ult>0);
 stepPlayer(dt,elapsed);if(mode!=='fight')return;
 if(duel){
  stepRival(duel,dt,worldTime,playerCenter(),fx,sig,stereo(duel.unit.mesh.position),()=>{
   if(s.parry>0||s.inv>0)take(0,null,duel.unit);
  });
  if(duel.input)groundContact(duel.unit.mesh,duel.id);
  sharePose(dt)
 }else {
  if(trip===COVER)coverFrame(dt);else if(trip===TRAINING)train(dt);else stepEnemies(dt);
  if(mode!=='fight')return;
 }
 if(fort){fort.update(dt,playerCenter());if(mode!=='fight')return}
 squad?.update(dt,hostiles,target,danger,softEffects);
 if(fort){
   for(const a of squad.units)fort.repel(a.mesh.position);
   for(const e of hostiles)if(e.alive&&!e.hardpoint)fort.repel(e.mesh.position);
   fort.repel(here())
 }
 stepProjectiles(dt);if(mode!=='fight')return;
 hostiles=hostiles.filter(e=>e.alive);
 if(!hostiles.length){s.pursuit=0;s.pursuitQueued=false;if(!duel&&index===0)resetChain(s)}
 if(advanceRaid()){track(dt);return}
 if(s.job){specialFrame(dt);return}
 if(trip===TRAINING&&!hostiles.length){
   if(!waitWave){
     waitWave=1.08;s.cut=null;target=null;announce((switchDrill()?'전환 낙성참':'낙성참')+' 성공  ·  '+stage+' / '+drills.length,.82)
   }
   waitWave-=dt;
   if(waitWave<=0){
     if(stage>=drills.length){finish(true);return}
     spawnDrill(stage+1)
   }
 }else if(trip===TIMED&&!hostiles.length){
   if(!waitWave){
     waitWave=.83;danger=[];missiles=[];s.reflect=[];s.cut=null;target=null;
     s.hp=Math.min(pilot.hp,s.hp+Math.round(pilot.hp*.09));
     s.en=Math.min(100,s.en+26);
     announce(s.kills+'기 격파  ·  장갑 +9%',.65);
   }
   waitWave-=dt;
   if(waitWave<=0)spawnHunter()
 }else if(!duel&&!hostiles.length){
   if(!waitWave){cancelCharge();vents=[];s.cut=null;s.ult=0;s.well=0;waitWave=2.3;danger=[];missiles=[];shocks=[];target=null;
     const paid=s.run?.clear(fort?3:stage,!!wave.boss);
     if(stage===operation.length){finish(true);return}
     const reward=paid?(paid.up?'  ·  LV.'+s.run.level+' ↑':paid.xp?'  ·  +'+paid.xp+' XP':'')+'  ·  +'+paid.credits+' CR':'';
     announce((wave.boss?'보스 격파':'구역 확보')+reward,1.56);audio.sfx('ui')
   }
   if(trip===-1&&waitWave>.6&&waitWave-dt<=.6){audio.sfx('boost');announce('다음 전장  ·  '+zoneNames[operation[stage].zone],.6)}
   waitWave-=dt;if(waitWave<=0){if(trip===-1)warp=.46;spawn(stage+1);}
 }
 track(dt);
}
function status(id,btn,val,total,text){
 const b=$(btn);$(id).textContent=val>0?val.toFixed(1)+'s':text;b.classList.toggle('cooling',val>0);b.style.setProperty('--charge',Math.max(0,(1-val/total)*100)+'%')
}
function hud(aligned=laserPreview()){
 const net=duel?.link.connection?.(),notice=$('duelNet');
 $('scoreLabel').textContent=net?'서버 RTT':'SCORE';
 $('score').textContent=net?(net.kind==='lost'||net.rtt==null?'—':net.rtt)+' ms':String(s.score).padStart(6,'0');
 $('score').classList.toggle('lag',!!net&&(net.blocked||net.kind==='slow'));
 const label=net&&({waiting:'상대 연결 중',lost:'내 연결 복구 중',rival:'상대 복귀 대기',resumed:'연결 복구 · 교전 재개'})[net.kind];
 notice.hidden=!label;
 if(label){
   const msg=label+(net.kind==='lost'||net.kind==='rival'?(net.remaining?'  ·  약 '+net.remaining+'초':'  ·  결과 확인 중'):'');
   if(notice.textContent!==msg)notice.textContent=msg;
   notice.classList.toggle('restored',!net.blocked);
 }
 $('time').classList.toggle('urgent',s.job?s.job.remaining<=10:trip===TIMED&&s.remaining<=10);
 $('time').textContent=timeLabel(s.job?Math.ceil(s.job.remaining):trip===TIMED?Math.ceil(s.remaining):duel?Math.ceil(Math.max(0,300-(performance.now()-duel.started)/1000)):clock);
 if(s.job)$('objective').textContent=boss?.attack===SIGNATURE&&boss.tele>0&&boss.pattern?boss.pattern.name:missionStatus(s.job);
 else if(trip===COVER)coverHUD();
 else if(target?.alive&&target.lossUntil>clock&&!(boss?.tele>0&&boss.attack===SIGNATURE))$('objective').textContent=target.loss;
 else $('objective').textContent=trip===TRAINING?trainingGoal(s,usingTouch,waitWave,awaitSwitch()):trip===TIMED?s.kills+'기 격파  ·  '+(waitWave?'재정비':hostiles[0]?.label||'대기'):duel?awaitingPose()?'상대 연결 중':duel.rival.name+'  ·  장갑 '+Math.ceil(duel.unit.hp*100/duel.unit.max)+'%':waitWave?'장갑 복구 중':boss?boss.attack===5&&boss.tele>0&&boss.pattern?boss.pattern.name:wave.boss.ko+(phase?' · 과부하':s.run?' · '+payout(true,difficulty).credits+' CR':' 격파'):'적 기체 섬멸  ·  잔여 '+hostiles.length+'기';
 $('hpText').textContent=s.hp+' / '+pilot.hp;$('health').style.width=(s.hp*100/pilot.hp)+'%';$('health').style.background=s.hp<pilot.hp*.3?'#ff584b':'';
 $('energy').style.width=s.en+'%';$('energyText').textContent=s.exhausted?'충전 중':Math.ceil(s.en)+'%';
 $('hud').classList.toggle('training',trip===TRAINING||trip===COVER);
 showLinks($,s,index===0&&!duel);
 if(index===0&&(duel||pilot.alternate&&s.finishFlash<=0&&s.links<2))$('gunName').textContent=pilot.gun;
 $('bladeBtn').classList.toggle('piercing',aligned>=2);
 const pursue=s.pursuit>0;
 $('bladeBtn').classList.toggle('pursuit',pursue);
 if(pursue){
   const text=s.pursuitQueued?'추격 대기':'추격 '+(Math.ceil(s.pursuit*10)/10).toFixed(1)+'s';
   status('bladeStatus','bladeBtn',0,1,text);
   $('bladeBtn').style.setProperty('--charge',s.pursuit/PURSUIT_WINDOW*100+'%')
 }else status('bladeStatus','bladeBtn',s.blade,s.bladePeriod||pilot.slash,aligned>1?aligned+'기 관통':aligned?'1기 조준':'READY');
 status('missileStatus','missileBtn',s.missile,pilot.reload,'READY');
 if(trip===TRAINING||trip===COVER){for(const id of ['bladeStatus','missileStatus','ultStatus'])$(id).textContent='—'}
 const pct=100*(1-s.gcd/s.cadence);
 const approach=index===0&&target?.alive&&flatDist(here(),target.mesh.position)>5.4+target.size;
 $('rifleStatus').textContent=index===0?(awaitSwitch()?'전환 대기':s.finishFlash>0?'성공':s.buffer>0?'입력 대기':s.links===2&&!s.cut?.finisher?'3타 준비':s.hitWindow?s.bladeHits+' HIT':approach?'접근':s.gcd>0||s.cut?'베기':'READY'):index===1&&s.charge?Math.round(s.charge*100)+'%':index===2?(s.hot?'과열 ':'열 ')+Math.ceil(s.heat)+'%':s.gcd>0?'FIRE':'READY';
 $('shootBtn').style.setProperty('--charge',(index===2?s.heat:index===1&&s.charge?s.charge*100:pct)+'%');
 $('shootBtn').classList.toggle('hot',s.heat>79);
 if(s.fort>0)$('bladeStatus').textContent='방어 '+s.fort.toFixed(1);
 if(s.parry>0)$('missileStatus').textContent='반격 중';
 const visible=!target&&(crosshair(2)||(assisted&&pickTarget()));
 const locate=!target&&!visible&&locateHunter();
 lockBtn.classList.toggle('has-lock',!!target);lockBtn.classList.toggle('can-lock',!!(target||visible||locate));lockBtn.classList.toggle('switch-ready',awaitSwitch());
 $('lockText').textContent=awaitSwitch()?'전환':target?'해제':locate?'추적':'락온';
 promptEl.hidden=!!target||heldFire()||waitWave>0||!!drag||hintTime>0||stage!==1||clock>4.1;
 promptEl.textContent=assisted?(usingTouch?'공격 버튼을 누른 채 밀어 조준':'클릭하면 락온 · 드래그로 조준'):'조준선을 적에게 맞춘 뒤 손을 떼세요';
 $('ultStatus').textContent=trip===TRAINING?'—':s.ult>0?s.ult.toFixed(1)+'s':s.od>=100?'READY':Math.floor(s.od)+'%';
 $('ultBtn').style.setProperty('--charge',(s.ult>0?s.ult/s.duration*100:s.od)+'%');$('ultBtn').classList.toggle('charged',s.od>=100||s.ult>0);
 if(boss){const hp=Math.max(0,boss.hp/boss.max*100);$('bossHp').style.width=hp+'%';$('bossHpText').textContent=Math.ceil(hp)+'%'}
 if(squad){
   if(fort){
     $('waveTitle').textContent='RAID    0'+fort.stage+'  /  04';
     if(!(boss?.tele>0&&boss.attack===SIGNATURE))$('objective').textContent=fort.objective;
     if(stage>1&&stage<4){
       const remaining=Math.ceil(100*fort.hp/fort.max);
       $('bossHp').style.width=remaining+'%';$('bossHpText').textContent=remaining+'%'
     }
   }
   if(s.cruise>.25)$('objective').textContent='고속 순항   '+Math.round(s.v.length())+' m/s';
   else if(!target&&!waitWave&&hostiles.length&&!fort?.falling){
     const closest=hostiles.reduce((best,e)=>Math.min(best,flatDist(here(),e.mesh.position)),Infinity);
     if(closest>35)$('objective').textContent=(fort?fort.objective:'부스트 길게 · 순항')+'  '+Math.round(closest)+' m'
   }
   const text=squad.units.map(u=>u.name+' '+(u.alive?Math.ceil(100*u.hp/u.max)+'%':'구조')).join('   ');
   if($('wingInfo').textContent!==text)$('wingInfo').textContent=text;
   const cmd={focus:'집중',split:'분산',cover:'엄호',rescue:'구조'}[squad.mode]||'편대';
   $('squadOpen').textContent=cmd+'  /  '+(squad.cooldown>0?Math.ceil(squad.cooldown)+'s':'합동기');
 }
 scope.paint(radarContacts(),target,here(),yaw,zone===3?(ruins?.radar||blocks):[],clock,s.pursuit>0)
}
function warnings(){
 const h=overlay.height,scale=clamp(h/640,.78,1.48);
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
 if(boss?.alive&&boss.attack===SIGNATURE&&(boss.tele>0||boss.patternGlow>0)&&!blocked(center(boss),playerCenter())){
   drawPattern(ctx,boss.pattern,project,overlay.width,h,scale,1-boss.tele/boss.wait,softEffects,boss.patternGlow)
 }
 for(const e of hostiles)if(e.alive&&e.tele&&e.attack!==SIGNATURE&&!blocked(center(e),playerCenter())){
    const f=1-e.tele/e.wait;
    if(e.attack===2){
      ctx.fillStyle='rgba(241,69,28,'+(.066+.084*f)+')';ctx.strokeStyle='#ff744ac9';ctx.lineWidth=1.8*scale;
      for(const point of salvo(e))groundRing(point,6.7,true);continue
    }
    if(![1,3].includes(e.attack)||f<.21)continue;
    const a=project(center(e)),b=project(e.aim);if(!a||!b)continue;
    if(Math.abs(a.x-b.x)>2*overlay.width||Math.abs(a.y-b.y)>2*h)continue;
    ctx.strokeStyle='rgba(255,85,47,'+(.34+.48*f)+')';ctx.lineWidth=(1+f)*scale;
    ctx.setLineDash(f<.62?[6*scale,6*scale]:[]);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.setLineDash([]);
    ctx.beginPath();ctx.arc(b.x,b.y,scale*(8+(1-f)*12),0,2*PI);ctx.stroke();
 }
 ctx.restore();drawBearings(ctx,s.bearings,clock,camera,softEffects)
}
// A visible target does not imply both guns can clear the same corner.
// Keep the status at the sight, away from the warning and touch controls.
function gunClearance(candidate){
 if(zone!==3||index===0||!candidate)return '';
 const u=hero.userData;
 const left=index===1?null:index===3?u.podL.getWorldPosition(V()):muzzle(true);
 const right=index===3?u.podR.getWorldPosition(V()):muzzle();
 const mask=barrelMask(playerCenter(),left,right,center(candidate));
 if(!mask)return '';
 if(index===1)return '포신 가림';
 const side=mask===1?'왼쪽':mask===2?'오른쪽':'양쪽';
 return side+(index===3?' 포드 가림':' 포신 가림')
}
function sights(){
 const w=overlay.width,h=overlay.height,unit=clamp(h/770,.76,1.58),candidate=target||crosshair(2);
 const x=w*.5,y=h*retY;
 ctx.save();
 if(!target){
  ctx.save();ctx.translate(x,y);
  ctx.shadowColor='#000814';ctx.shadowBlur=4;
  ctx.scale(unit,unit);ctx.strokeStyle=ctx.fillStyle=candidate?'#ffc869':'#dafaff';ctx.lineWidth=2;
  for(let i=0;i<4;i++){
   ctx.rotate(PI/2);ctx.beginPath();ctx.arc(0,0,candidate?23:16,-.52,.52);ctx.stroke();
   ctx.beginPath();ctx.moveTo(11,0);ctx.lineTo(27,0);ctx.stroke()
  }
  ctx.beginPath();ctx.arc(0,0,2.35,0,2*PI);ctx.fill();
  const obstruction=gunClearance(candidate);
  if(obstruction){
   ctx.font='bold 15px Pretendard';ctx.textAlign='center';ctx.fillStyle='#ffb166';
   ctx.fillText(obstruction,0,47)
  }else if(candidate&&!assisted){ctx.textAlign='center';ctx.font='bold 12px Pretendard';ctx.fillText(drag?.moved?'놓으면 락온':usingTouch?'락온 가능':'F  ·  락온',0,43)}
  ctx.restore()
 }
 if(s.parry>0||s.fort>0){
  const p=project(playerCenter());
  if(p){
   ctx.save();ctx.translate(p.x,p.y);ctx.strokeStyle=pilot.tint;ctx.shadowColor=pilot.tint;ctx.shadowBlur=3;
   const r=h*(s.fort>0?.173:.144);ctx.lineWidth=unit*2.3;ctx.rotate(s.fort>0?worldTime*.32:worldTime*3);
   ctx.fillStyle=pilot.tint+'18';ctx.beginPath();for(let j=0;j<=6;j++){const a=j*PI/3;ctx.lineTo(r*cos(a),r*sin(a))}ctx.stroke();ctx.fill();
   for(let j=0;j<6;j++){ctx.rotate(PI/3);ctx.beginPath();ctx.arc(0,0,r*.88,0,.8);ctx.stroke()}ctx.restore()
  }
 }
 if(s.charge>0){
  const p=project(muzzle());
  if(p){
   const r=(6+s.charge*19)*unit;
   const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);g.addColorStop(0,'#fff');g.addColorStop(.23,pilot.tint);g.addColorStop(1,pilot.tint+'00');
   ctx.fillStyle=g;ctx.fillRect(p.x-r,p.y-r,2*r,2*r);
   ctx.lineWidth=3*unit;ctx.strokeStyle='#c1f6ff';ctx.beginPath();ctx.arc(p.x,p.y,r+3,-PI/2,PI*(2*s.charge-.5));ctx.stroke()
  }
 }
 ctx.restore();
}
function targeting(aligned=laserPreview()){
 sights();
 const w=overlay.width,h=overlay.height,sc=Math.max(.76,Math.min(1.5,w/1050,h/700)),focal=h*.5*camera.projectionMatrix.elements[5];
 ctx.save();ctx.font='bold '+Math.round(13*sc)+'px Arial';ctx.textAlign='center';ctx.lineWidth=2*sc;
 for(const e of hostiles){
  if(!e.alive)continue;
  const c=center(e),p=inRearView(e)?null:project(c);if(blocked(playerCenter(),c))continue;
  if(!p||p.x<0||p.x>w||p.y<0||p.y>h){
    {
     const offset=c.clone().sub(here()),dir=offset.dot(camRight())>0?1:-1;
     const x=dir===1?w-17*sc:17*sc,y=h*(.36+.205*(1-offset.normalize().dot(camForward()))/2);
     ctx.save();ctx.translate(x,y);ctx.scale(dir,1);ctx.globalAlpha=e.tele?.95:.72;ctx.fillStyle=e.tele?'#ff5434':'#ffc18b';ctx.shadowColor='#301207';ctx.shadowBlur=5;
     ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-14*sc,-9*sc);ctx.lineTo(-14*sc,9*sc);ctx.fill();ctx.restore()
    }
    continue
  }
  const distance=here().distanceTo(e.mesh.position),d=c.distanceTo(camera.position);
  const r=clamp(focal*3.22*e.size/d,24*sc,h*.265),len=r*.28,bar=clamp(r*1.4,54*sc,134*sc),top=Math.max(32*sc,p.y-r-12*sc);
  ctx.fillStyle='#141524dd';ctx.fillRect(p.x-bar*.5-2,top-2,bar+4,8*sc);if(e.afterHp>e.hp){
   ctx.fillStyle='#ffe2a4';ctx.fillRect(p.x-bar*.5,top,bar*e.afterHp/e.max,4.3*sc)
  }
  ctx.fillStyle=e.tele?'#ffb465':'#ff534a';ctx.fillRect(p.x-bar*.5,top,bar*e.hp/e.max,4.3*sc);
  if(e.tele>0){
    const t=1-e.tele/e.wait;
    ctx.fillStyle=t>.71?'#ff5c39':'#ffc26a';
    ctx.fillRect(p.x-bar*.5,top+5.5*sc,bar*t,2.4*sc)
  }
  const exposed=e.posture?.remaining>0;
  if(e===target||exposed||e.big||e.hunter)drawPosture(ctx,e.posture,p.x-bar*.5,top+(e.tele?11:7)*sc,bar,sc);
  if(awaitSwitch()&&e!==s.secondTarget){
   ctx.fillStyle='#151412ed';ctx.fillRect(p.x-48*sc,top-31*sc,96*sc,26*sc);
   ctx.fillStyle=FINISH_COLOR;ctx.fillText('다음 표적',p.x,top-12*sc);
   ctx.beginPath();ctx.moveTo(p.x-6*sc,top-6*sc);ctx.lineTo(p.x+6*sc,top-6*sc);ctx.lineTo(p.x,top);ctx.fill()
  }else if(exposed||e.stun>0||e.marks||e===target||e.tele||e.type!==2){
   ctx.fillStyle='#fff';ctx.shadowColor='black';ctx.shadowBlur=4;if(exposed)ctx.fillStyle='#afffed';ctx.fillText(exposed?'붕괴 +35%'+(e.marks?'  ✦ × '+e.marks:''):e.stun>0?'기절':e.marks?'✦ × '+e.marks:e.attack===3&&e.tele?'돌진':e===target&&e.orders?.label?e.label+' · '+e.orders.label:e.label,p.x,top-7*sc);ctx.shadowBlur=0
  }
  if(e===target){
    ctx.shadowColor='#331522';ctx.shadowBlur=3;
    const obstruction=gunClearance(e);
    ctx.strokeStyle=obstruction?'#ff995c':s.pursuit>0?PURSUIT_COLOR:aligned>=2?pilot.tint:'#ffe4a9';ctx.beginPath();
    for(let dx of [-1,1])for(let dy of [-1,1]){
     ctx.moveTo(p.x+r*dx,p.y+(r-len)*dy);ctx.lineTo(p.x+r*dx,p.y+r*dy);ctx.lineTo(p.x+(r-len)*dx,p.y+r*dy)
    }ctx.stroke();ctx.fillStyle=obstruction?'#ffc18b':s.pursuit>0?PURSUIT_COLOR:aligned>=2?pilot.tint:'#fff5d1';
    ctx.fillText((obstruction?obstruction+'  ':s.pursuit>0?'추격베기  ':aligned>=2?aligned+'기 관통  ':index===0&&distance>5.5+e.size?'접근  ':'LOCK  ')+Math.round(distance)+' m',p.x,p.y+r+17*sc);ctx.shadowBlur=0;
  }
 }
 ctx.textAlign='center';ctx.shadowColor='#251113';ctx.shadowBlur=4;
 for(const a of labels){
  const p=project(a.p);if(!p)continue;
  const crit=a.critical,age=(crit?.58:.46)-a.life;
  const x=clamp(p.x+(crit?63:42)*sc,52*sc,w-52*sc),y=clamp(p.y-((crit?20:4)+(a.rise||0))*sc-age*81*sc,44*sc,h*.8);
  ctx.globalAlpha=clamp(a.life*5.8,0,1);
  if(crit){
    ctx.fillStyle='#ffc057';ctx.font='italic 900 '+Math.round(13*sc)+'px Ar,Arial';
    ctx.fillText('CRITICAL',x,y-23*sc);
  }
  ctx.fillStyle=crit?'#fff0be':a.extra?'#ffca68':'white';
  ctx.font='italic 900 '+Math.floor((crit?29+9*Math.exp(-age*19):a.extra?22:16)*sc)+'px Ar,Arial';
  ctx.strokeStyle='#351311b8';ctx.lineWidth=2.6*sc;ctx.strokeText(a.damage,x,y);ctx.fillText(a.damage,x,y)
 }
 ctx.restore()
}
function shadows(roots){
 const w=reserve.width,h=reserve.height;
 for(const r of roots){
  if(!r.visible||r===body)continue;
  const x=r.position.x,z=r.position.z,sz=r.scale.x;const pt=project(V(x,(r.ground||0)+.02,z),w,h);if(!pt)continue;
  const width=clamp(h*1.91*sz/r.position.distanceTo(camera.position),3,h*.33);
  cpu.save();cpu.translate(pt.x,pt.y);cpu.scale(width,width*clamp(camera.position.y/r.position.distanceTo(camera.position),.08,.65));const g=cpu.createRadialGradient(0,0,.07,0,0,1.05);
  g.addColorStop(0,'rgba(3,9,27,'+(.66/(1+(r.position.y-(r.ground||0))*.26))+')');g.addColorStop(1,'#06092500');cpu.fillStyle=g;cpu.fillRect(-1.1,-1.1,2.2,2.2);cpu.restore()
 }
}
function syncLocks(){
 // Light the two curved edges of the actual joint in the lens. The rails
 // run inward, meet at contact and leave a brief white-hot seam.
 const u=hero.userData;
 function trace(bone,y,z,span,lock){
   const t=progress-lock;
   if(t<-.21||t>.17)return;
   const alpha=ease((t+.21)/.18)*(1-ease(t/.17));
   const gap=.78*(1-ease((t+.21)/.21));
   const length=1-ease(t/.17);
   for(const side of [-1,1]){
     ctx.beginPath();
     for(let i=0;i<=9;i++){
       const f=gap+length*i/9;
       const p=project(bone.localToWorld(V(side*span*f,y+.12*span*f*f,z-.27*span*f*f)));
       if(p)ctx.lineTo(p.x,p.y)
     }
     const scale=clamp(overlay.height/455,.72,2.4);
     ctx.strokeStyle=pilot.tint;ctx.globalAlpha=.34*alpha;ctx.lineWidth=5*scale;ctx.stroke();
     ctx.strokeStyle='#fff5db';ctx.globalAlpha=.92*alpha;ctx.lineWidth=1.2*scale;ctx.stroke()
   }
 }
 ctx.save();ctx.globalCompositeOperation='lighter';
 for(let i=0;i<2;i++){
   trace(u.legs[i].userData.knee,-.19,.55,.35,1.605+.045*i);
   trace(u.arms[i],-.19,.53,.4,2.93+.045*i)
 }
 trace(u.torso,.09,.77,.79,2.4);
 ctx.restore()
}
const contact=[];
function gpuContactShadows(roots){
 const units=roots.filter(r=>r.visible&&r!==body);
 if(!contact.length){
  const c=document.createElement('canvas');c.width=c.height=96;
  const a=c.getContext('2d'),g=a.createRadialGradient(48,48,4,48,48,48);
  g.addColorStop(0,'#050b18e0');g.addColorStop(.4,'#070b1b90');g.addColorStop(1,'#05112200');a.fillStyle=g;a.fillRect(0,0,96,96);
  const tex=new T.CanvasTexture(c),geo=new T.PlaneGeometry(1,1);
  for(let i=0;i<12;i++){
   const sh=new T.Mesh(geo,new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false}));
   sh.rotation.x=-PI/2;scene.add(sh);contact.push(sh)
  }
 }
 contact.forEach((sh,i)=>{const r=units[i];sh.visible=!!r;if(!r)return;
   const k=r.scale.x;sh.position.set(r.position.x,(r.ground||0)+.026,r.position.z);
   sh.scale.set(4.6*k,3.28*k,1);sh.material.opacity=(coarse?.89:.55)/(1+(r.position.y-(r.ground||0))*.33)
 })
}
function visorFlare(){
 const t=progress-3.36;
 if(t<0||t>.63)return;
 const p=project(hero.userData.neck.localToWorld(V(0,.29,.391)));
 if(!p)return;const w=overlay.height*(.22+.18*Math.sin(t*5));
 ctx.save();ctx.translate(p.x,p.y);ctx.globalAlpha=.9*Math.sin(PI*t/.63);ctx.globalCompositeOperation='lighter';
 const band=ctx.createLinearGradient(-w,0,w,0);band.addColorStop(0,pilot.tint+'00');band.addColorStop(.4,pilot.tint);band.addColorStop(.5,'#fffbdd');band.addColorStop(.6,pilot.tint);band.addColorStop(1,pilot.tint+'00');
 ctx.fillStyle=band;ctx.shadowBlur=16;ctx.shadowColor=pilot.tint;ctx.fillRect(-w,-1.5,w*2,3);ctx.globalAlpha*=.28;ctx.fillRect(-w,-5,w*2,10);ctx.restore()
}
function draw(dt){
 const roots=[hero,...(squad?.roots()||[]),...hostiles.filter(e=>e.alive&&!e.hardpoint).map(e=>e.mesh),...wrecks.roots()];if(body.visible)roots.push(body);
 const basePosition=camera.position.clone();
 // Feedback belongs to the contact point. Only the deployment cinematic
 // has camera vibration, and its offset is continuous, even on a held frame.
 if(mode==='sync'&&shake>0){
   camera.position.x+=shake*sin(progress*35);camera.position.y+=shake*sin(progress*42);
   camera.updateMatrixWorld()
 }

 const hidden=[];
 if(mode==='fight'||mode==='paused')for(const e of squad?[...hostiles,...squad.units]:hostiles)if(e.alive&&e.mesh.visible&&inRearView(e)){
  hidden.push(e.mesh);e.mesh.visible=false
 }
 const focus=mode==='ending'&&s.final?.look;
 if(focus){
   const line=new T.Line3(camera.position,focus);
   for(const m of roots)if(m.visible&&m!==body&&m.name!=='wreck'){
     const mid=addY(m.position,3.35*m.scale.x);
     const d=mid.distanceTo(line.closestPointToPoint(mid,false,V()));
     const u=line.closestPointToPointParameter(mid,false);
     if(d<2.95*m.scale.x&&u>-.23&&u<.94){
        hidden.push(m);m.visible=false
     }
   }
 }
 const cast=roots.filter(m=>m.name!=='wreck'&&m!==body&&m.visible).concat(wrecks.shadows());
 // Wrecks already carry their own support plane. Live contact patches
 // follow the same roof as the feet, including on a change of district.
 for(const r of cast)if(r.isObject3D)r.ground=zone===3?groundAt(r.position.x,r.position.z,r.position.y+.02):0;
 if(zone===3){
   const close=mode==='fight'&&target?.alive&&flatDist(here(),target.mesh.position)<13&&!blocked(playerCenter(),center(target));
   district.update(camera,focus||(mode==='impact'?showcase.focus:null)||here(),worldTime,!!cpu,hostiles,cast,close?addY(center(target),-1.12):null)
 }
 // Do not let the follow camera clip into the non-targetable hull.
 if(fort)fort.root.visible=!fort.occludes(camera.position,focus||playerCenter());
 const rockets=sig.placeRockets(scene,camera,playerCenter(),mode==='fight'?missiles:null);
 if(!cpu){
   try{
    fx.illuminate(fireLight,camera,softEffects,cast);fireLight.intensity*=softEffects?.23:.56;gpuContactShadows(cast);updateArena(worldTime,dt,camera,skies,cast);render.render(scene,camera);
    if(overexposed())fallback();
   }catch(err){console.warn('Switching to safe rendering',err);fallback()}
 }
 if(cpu){
   if(fort)roots.push(fort.root);
   if(rockets?.visible)roots.push(rockets);
   roots.push(...casings.roots(),...partDebris.roots());
   for(const r of roots)r.updateMatrixWorld(true);
   const sunShade=paintArena(cpu,camera,T,worldTime,skies,cast);shadows(cast);
   if(zone===3){district.root.updateMatrixWorld(true);roots.push(district.root)}
   roots.push(...shards.roots())
   if(sunShade)roots.push(sunShade);
   paintModels(cpu,camera,T,roots.filter(r=>r.visible),zone===3?0:zone,zone)
 }
 for(const m of hidden)m.visible=true;
 const w=overlay.width,h=overlay.height;ctx.clearRect(0,0,w,h);
 film.clearRect(0,0,w,h);
 if(mode==='fight'&&s.job?.points.length)drawBeacons(ctx,camera,here(),s.job.points,clock,softEffects);
 if(wide())metroWeather(ctx,worldTime,camera,softEffects||preference==='fast');
 if(mode==='fight'){
   environmentHud();squad?.draw(ctx,camera,w,h)
 }
 if(mode==='sync'&&progress<3.15)syncLocks();
 if(boosting&&mode==='fight'&&!softEffects&&preference!=='fast'&&!cpu&&quality>=.84)
   heatHaze(film,canvas,hero,project,worldTime);
 fx.draw(film,camera,worldTime,!!cpu,softEffects,cast);sig.draw(film,camera,worldTime,ctx,softEffects);
 if(mode==='range'&&drill.warning?.kind==='beam'){
   const a=project(sentinel.mesh.userData.muzzle.getWorldPosition(V())),b=project(padCenter);
   if(a&&b){
     ctx.save();ctx.strokeStyle='#ff9257cd';ctx.lineWidth=clamp(h/400,1.4,3);
     ctx.setLineDash([7,5]);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.restore()
   }
 }
 if(mode==='fight'||mode==='range')sig.drawShots(ctx,camera,playerCenter(),danger,missiles,s.reflect,softEffects);
 if(mode==="sync"){visorFlare();cinematic(ctx,panels[index],progress,index,pilot.tint,softEffects)}
 if(mode==='fight'){const aligned=laserPreview();warnings();targeting(aligned);hud(aligned);combatMenus()}
 if(s.impact&&(mode==='fight'||mode==='paused'||mode==='ending'))drawImpact(ctx,camera,s.impact,project)
 if(mode==='fight'&&trip===-1&&(warp>0||waitWave>0&&waitWave<.46)){
   const t=warp>0?warp/.46:1-waitWave/.46;ctx.fillStyle='rgba(3,8,20,'+ease(t)+')';ctx.fillRect(0,0,w,h)
 }
 if(mode==='sync'&&flash>0){ctx.fillStyle='rgba(255,233,199,'+flash+')';ctx.fillRect(0,0,w,h)}
 if(mode==='fight'&&boosting&&!softEffects){
   ctx.save();ctx.strokeStyle=pilot.tint;ctx.lineWidth=.89;ctx.globalAlpha=.068;
   for(let i=0;i<14;i++){const a=i*2.4,k=.44+((worldTime*2+i*.13)%.25),x=cos(a)*w,y=sin(a)*h;ctx.beginPath();ctx.moveTo(w/2+x*k,h/2+y*k);ctx.lineTo(w/2+x*(k+.11),h/2+y*(k+.11));ctx.stroke()}ctx.restore()
 }
 camera.position.copy(basePosition);camera.updateMatrixWorld();
}
// The sprint clock measures active real seconds, including hits and slow
// motion. Pause, launch, logo and results do not consume any of the minute.
function sprintTime(now){
 if(trip!==TIMED||mode!=='fight')return false;
 const tick=Math.max(s.timedAt,now);
 s.remaining=Math.max(0,s.remaining-(tick-s.timedAt)/1000);
 s.timedAt=tick;
 if(s.remaining>1e-7)return false;
 s.remaining=0;finish(true);return true
}
function frame(now){
 scheduled=false;if(!active())return;
 sprintTime(now);
 const raw=(now-lastTick)/1000;warp=Math.max(0,warp-Math.min(.12,raw));
 const delta=clamp(raw,.001,mode==='sync'?.171:cpu?.14:.083);lastTick=now;
 if(raw>(cpu?.043:.055)){slow++;fast=0}else if(raw<.026){fast++;slow=Math.max(0,slow-1)}
 if(slow>=10&&quality>(preference==='high'?.82:.68)){quality=Math.max(.68,quality-.16);slow=0;resize()}
 if(fast>180&&quality<1){quality=Math.min(1,quality+.08);fast=0;resize()}
 // Local dramatic slow motion would give a peer a real-time advantage.
 if(duel&&mode==='fight'){freeze=s.cinema=0}
 let dt=delta;if(freeze>0){const stop=Math.min(freeze,delta);freeze-=stop;dt-=stop}
 if(mode==='fight'&&!duel&&(!$('parts').hidden||!$('orders').hidden))dt*=.28;
 if(s){
   if(s.impact&&(s.impact.age+=delta)>=s.impact.life)s.impact=null;
   s.critLock=Math.max(0,s.critLock-delta);
   if(dt>0&&s.cinema>0){
    const slice=Math.min(dt,s.cinema);
    const u=1-(s.cinema-slice*.5)/s.slowDuration;
    const rate=softEffects?.56+.44*ease(u):.19+.81*ease((u-.15)/.85);
    dt-=slice*(1-rate);s.cinema-=slice
   }
 }
 if(!duel&&mode==='fight'&&s.perfect>.43&&!s.cinema)dt*=.48;
 if(mode==='ending'&&s.lastWreck){
   const age=s.lastWreck.age-s.lastWreck.touch;
   dt*=1-.26*ease((age-.03)/.42)*(1-ease((age-1.27)/.62));
 }
 shake*=Math.exp(-9*delta);flash=Math.max(0,flash-delta*1.8);
 if(mode==='impact'){
   showcase.update(dt,advanceShowcase);
   draw(dt);
   if(showcase.running){scheduled=true;requestAnimationFrame(frame)}
   return
 }
 worldTime+=dt;updateEffects(dt);
 for(const label of labels)label.life-=dt;labels=labels.filter(a=>a.life>0);
 if(mode==='range'){
   const steps=Math.ceil(dt*90);
   for(let i=0;i<steps;i++)rangeStep(dt/steps);
   if(drill.active){
     const event=drill.warning;
     if(event)event.source=center(sentinel);
     caution.show(event,here(),camera,true)
   }else practice.gauge(s.heat,s.hot)
 }
 else if(mode==='sync')sync(dt);
 else if(mode==='fight'){
   const steps=Math.ceil(dt*75);
   for(let i=0;i<steps&&mode==='fight';i++){
     fight(dt/steps);
     if(!duel&&freeze>0)break
   }
   if(mode==='fight'){recordFrame();updateCaution()}
 }
 else if(mode==='ending'){finishTime-=dt;endCamera();if(finishTime<=0){result();return}}
 draw(dt);
 if(active()){scheduled=true;requestAnimationFrame(frame)}
}
function finish(win){
 if(mode!=='fight')return;
 recordFrame(true);
 caution.hide();mode='ending';finishTime=s.job&&!s.lastWreck?1.35:trip===TRAINING||trip===COVER?1.1:trip===TIMED&&win?.67:(s.lastWreck?.touch||0)+(win?4:3.55);s.won=win;
 s.final={pos:camera.position.clone(),rot:camera.quaternion.clone(),fov:camera.fov,
  duration:finishTime,focus:(win?s.bossDeath||here():here()).clone()};
 target=null;boosting=false;danger=[];missiles=[];s.cut=null;s.ult=0;
 $('damage').style.opacity=0;clearInput();$('hud').hidden=true;audio.mode('end');audio.sfx(['draw','unknown'].includes(duel?.outcome)?'ui':win?'win':'lose');$('cutin').classList.remove('run')
}
function endCamera(){
 // Move from the last sightline into a single low arc on the open side of
 // the chest. Follow the actual falling suit, including delayed landings.
 const r=s.final,w=s.lastWreck;
 if(!w)return;
 const at=r.duration-finishTime,k=at-w.touch;
 const pivot=r.focus,eye=r.pos.clone().sub(pivot);
 const from=Math.atan2(eye.x,eye.z);
 const dir=V(w.side,0,s.won?.49:.24).applyQuaternion(w.rest);
 const arc=wrap(Math.atan2(dir.x,dir.z)-from);
 const travel=ease(at/(w.touch*.77+(s.won?1.68:1.51)));
 const glide=ease((k-.77)/2.74);
 const pan=from+arc*travel+w.side*.22*glide;
 const landing=Math.max(w.ground,pivot.y-12*at*at);
 const point=w.bones.get('torso')?.node.getWorldPosition(V())||pivot.clone();
 const pilot=w.chest;
 if(pilot)point.lerp(pilot.getWorldPosition(V()),(.64+.21*glide)*ease((k-.355)/1.19));
 const look=r.look=addY(pivot,3.85*w.scale);
 look.y=landing+3.85*w.scale;
 look.lerp(point,ease(at/.68)*(.74+.26*glide));
 const drop=w.ground-(w.pilotY??w.ground);
 look.y=Math.max(w.ground-drop+(s.won?1.64:.96)-.35*glide,look.y);
 const distance=(1-travel)*Math.hypot(eye.x,eye.z)+travel*((s.won?13.9:8.55)-(s.won?5.4:2.36)*glide);
 camera.position.set(pivot.x+distance*sin(pan),landing+eye.y,pivot.z+distance*cos(pan));
 camera.position.x+=(look.x-pivot.x)*travel;
 camera.position.z+=(look.z-pivot.z)*travel;
 camera.position.y+=((s.won?7.2:4.4)-(s.won?3.13:1.44)*glide-eye.y-.83*drop)*travel;
 camera.lookAt(look);camera.quaternion.slerp(r.rot,1-ease(at/.68));
 if(!duel&&s.won&&w.big&&!softEffects)followWreck(camera,look,w,at);
 camera.updateMatrixWorld()
}
function result(){
 mode='result';$('overlay').hidden=false;$('resume').hidden=true;$('resultTitle').textContent=s.won?'작전 성공':'기체 대파';
 if(duel){
   const why={ko:s.won?'상대 기체 격파':'기체 대파',left:'상대 퇴장',timeout:s.won?'상대 연결 끊김':'연결 끊김',expired:'제한 시간 종료',network:'연결이 끊겨 서버 결과를 확인할 수 없습니다.'};
   $('resultTitle').textContent={win:'승리',loss:'패배',draw:'무승부',unknown:'결과 미확인'}[duel.outcome];
   $('resultEyebrow').textContent='DUEL  /  '+duel.outcome.toUpperCase();
   $('resultDesc').textContent=pilot.name+'  VS  '+duel.rival.name+'  ·  '+zoneNames[zone]+'\n'+(why[duel.reason]||'대전 종료');
   $('home').textContent='타이틀로 돌아가기';$('home').focus();return;
 }
 if(trip===COVER){
   $('resultEyebrow').textContent='DISTRICT 09  /  COVER';
   $('resultTitle').textContent='엄폐 사격 훈련 완료';
   $('resultDesc').textContent='우측 · 좌측 · 상승 사격 성공\n반격 차단 3회  ·  피격 '+s.exposures+'회  ·  '+timeLabel(clock);
   $('restart').textContent='다시 훈련';$('restart').focus();return
 }
 if(trip===TRAINING){
   $('resultEyebrow').textContent='LYRA  /  TRAINING';
   $('resultTitle').textContent='연격 훈련 완료';
   $('resultDesc').textContent=(firstDrill>1?'표적 전환 성공':drills.map(d=>d.name).join(' · ')+'  '+s.finishes+' / '+drills.length+' 성공')+'\n낙성참 '+s.finishes+'회  ·  훈련 시간 '+timeLabel(clock)+'\n실전에서는 2타 직후 표적을 바꾸고 곧바로 낙성참을 쓰세요.';
   $('restart').textContent='다시 훈련';$('restart').focus();return
 }
 if(trip===TIMED){
   const run=saveRun(pilot.id,difficulty,s.score,s.kills);
   $('resultEyebrow').textContent=run.improved?'NEW RECORD  /  60 SEC':'TIME ATTACK  /  60 SEC';
   $('resultTitle').textContent=(s.won?'시간 종료':'기체 대파')+' · '+s.kills+'기 격파';
   $('resultDesc').textContent=pilot.name+'  ·  '+levels[difficulty]+'  ·  '+s.score.toLocaleString()+'점'+
     '\n자세 붕괴 '+s.breaks+'회  ·  치명타 '+s.critCount+'회  ·  '+(index===0?'방어 '+s.guards:'저스트 회피 '+s.evades)+'회'+
     '\n최고 기록  '+run.best.kills+'기  /  '+run.best.score.toLocaleString()+'점'+(run.saved?'':' · 이번 실행만 유지');
   $('restart').textContent='60초 재도전';$('restart').focus();return
 }
 if(s.job){
   const {report,def,elapsed,remaining}=s.job;
   const stats=elapsed.toFixed(1)+'초 · 격파 '+s.kills+'기 · 장갑 '+Math.floor(100*s.hp/pilot.hp)+'%';
   $('resultEyebrow').textContent=zoneNames[zone]+'  /  '+levels[difficulty]+'  /  '+def.name;
   $('resultTitle').textContent=s.won?'임무 성공':!remaining?'시간 초과':'기체 대파';
   if(report){
     $('resultTitle').textContent+='  '+'★'.repeat(report.stars)+'☆'.repeat(3-report.stars);
     const gain=s.run?'+'+s.run.xp+' XP'+(s.run.bonus?' (추가 '+s.run.bonus+' 포함)':'')+' · +'+s.run.credits+' CR'+
       (s.run.level>pilot.level?' · LV.'+s.run.level+' 달성':''):'';
     $('resultDesc').textContent=stats+'\n'+(report.achieved?'✓ ':'○ ')+starGoal(def)+'  ·  '+(report.armor?'✓ ':'○ ')+'장갑 50% 이상'+
       '\n'+gain+'\n'+(report.saved?'최고 기록 '+missionBest(def,report.best):'저장 차단 · 이번 실행만 유지')
   }else $('resultDesc').textContent=stats+'\n'+missionStatus(s.job)+'\n'+def.task;
   $('restart').textContent='임무 재도전';
   $(s.won?'home':'restart').focus();return
 }
 $('resultEyebrow').textContent=s.won?'MISSION COMPLETE':'MISSION FAILED';
 const length=operation.length-firstRound+1;
 if(s.won)s.score+=Math.round(s.hp*2)+Math.max(0,Math.floor(220*length/3-clock)*10);
 const bestKey='rift-best-v3-'+difficulty+'-'+trip+'-'+firstRound;
 $('restart').textContent=retryLabel();
 let best=s.score;try{best=Math.max(Number(localStorage.getItem(bestKey))||0,s.score);localStorage.setItem(bestKey,best)}catch{}
 $('resultDesc').textContent=(trip===-1?'순환 작전':locationName())+'  ·  WAVE '+pad(stage)+' / '+pad(operation.length)+'\n'+pilot.name+'  ·  '+levels[difficulty]+'  ·  '+s.kills+'기 격파  ·  치명타 '+s.critCount+'회  ·  붕괴 '+s.breaks+'회  ·  '+timeLabel(clock)+'\n점수 '+s.score.toLocaleString()+'   /   최고 기록 '+best.toLocaleString();
 if(fort&&s.won)$('resultTitle').textContent='레비아탄 격파';
 if(s.partBreaks||ruins?.count)$('resultDesc').textContent+='\n'+[s.partBreaks&&'부위 파손 '+s.partBreaks+'회',ruins?.count&&'건물 붕괴 '+ruins.count+'동'].filter(Boolean).join('  ·  ');
 if(s.run){
   const run=s.run;
   $('resultDesc').textContent+='\n'+pilot.frame+' LV.'+pilot.level+(run.level>pilot.level?' → '+run.level:'')+(run.bosses?'  ·  보스 '+run.bosses+'기':'')+'  ·  +'+run.xp+' XP'+(run.bonus?' (추가 '+run.bonus+' 포함)':'')+'  ·  +'+run.credits+' CR'
 }
 $('restart').focus()
}
function pauseHelp(){
 if(s.job){
   $('resultDesc').textContent=s.job.def.name+' · '+missionStatus(s.job)+' · '+Math.ceil(s.job.remaining)+'초 남음\n'+s.job.def.task+
    '\n★ 임무 완료  ·  ★ '+starGoal(s.job.def)+'  ·  ★ 장갑 50% 이상';
   return
 }
 if(trip===COVER){
   $('resultDesc').textContent='제9구역  ·  '+s.lesson.station.name+'  '+stage+' / '+stations.length+'\n가림막에서 나와 쌍열포로 세 발을 맞히세요. 반격이 끝날 때까지 가림막 뒤에 숨으세요.\n훈련에서는 사격 중 보이는 표적에 자동으로 락온합니다.';
   return
 }
 if(trip===TRAINING){
   $('resultDesc').textContent='연격 훈련  '+stage+' / '+drills.length+'  ·  '+drills[stage-1].name+'\n'+(switchDrill()?'2타를 맞힌 뒤 전환 버튼 또는 F를 누르세요.\n표적을 바꿀 때까지 연격이 유지됩니다.':'쌍검을 길게 눌러 두 번 맞힌 뒤 낙성참으로 마무리하세요.\n훈련 표적은 반격하지 않습니다. 쌍검만 사용할 수 있습니다.');
   return
 }
 if(trip===TIMED){
   $('resultDesc').textContent=pilot.name+'  ·  '+levels[difficulty]+'  /  남은 시간 '+Math.ceil(s.remaining)+'초'+
    '\n집중 공격으로 노란 게이지를 채우세요. 적이 무릎을 꿇으면 피해가 35% 늘어납니다.'+
    '\n격파할 때마다 장갑을 9% 수리하고 부스트 에너지를 26 회복합니다.';
   return
 }
 const how=usingTouch?'공격 버튼을 누른 채 밀어 조준하세요.':'공격 중 드래그로 시점을 돌리세요.';
 if(wide()){
   $('resultDesc').textContent=(fort?.objective||'광역도시 · 고가도로 탈환')+'\n정밀 조준은 적을 길게 누르거나 T로 엽니다. 부위를 골라 공격하세요.\n편대 명령은 C로 엽니다. 쓰러진 동료 7m 이내에 1.5초간 머물면 구조합니다.\n락온을 풀고 부스트를 유지하면 적과 떨어진 곳에서 고속 순항합니다.';
   return
 }
 $('resultDesc').textContent=levels[difficulty]+'  ·  '+pilot.name+'  /  '+pilot.specialty+'\n'+(assisted?how:'적에게 조준선을 맞춘 뒤 손을 떼어 락온하세요.')+'\n'+pilot.moves[0]
 if(s.run)$('resultDesc').textContent+='\n'+pilot.gun+' · '+pilot.moduleName+'  /  +'+s.run.xp+' XP · +'+s.run.credits+' CR'
}
function duelMenu(open){
 clearInput();$('overlay').hidden=!open;
 if(!open){document.activeElement?.blur?.();return}
 $('resume').hidden=false;$('resultEyebrow').textContent='LIVE  /  DUEL';
 $('resultTitle').textContent='대전 메뉴';
 const net=duel.link.connection?.();
 const route=net?(net.blocked?'연결 대기':(net.direct?'기체 위치 직결':'기체 위치 중계')+'  ·  서버 왕복 '+net.rtt+' ms')+'\n':'';
 $('resultDesc').textContent=route+'메뉴를 연 동안에도 전투는 계속됩니다.\n나가면 기권 처리됩니다.';
 $('home').textContent='기권하고 나가기';$('resume').focus()
}
function pause(){
 if(mode!=='fight')return;
 if(duel){duelMenu($('overlay').hidden);return}
 if(sprintTime(performance.now())){schedule();return}
 recordFrame(true);s.pursuitQueued=false;
 caution.hide();mode='paused';$('restart').textContent=retryLabel();clearInput();audio.mode('paused');$('overlay').hidden=false;$('resume').hidden=false;$('resultEyebrow').textContent='PAUSED';
 $('resultTitle').textContent='일시 정지';pauseHelp();$('resume').focus()
}
function resume(){if(duel&&mode==='fight'){duelMenu(false);return}if(mode!=='paused')return;if(trip===TIMED)s.timedAt=performance.now();audio.start();document.activeElement?.blur?.();mode='fight';$('overlay').hidden=true;audio.mode(boss?'boss':'battle');schedule()}
$('skip').onclick=engage;$('pause').onclick=pause;$('resume').onclick=resume;
function retryRound(){
 if(trip===TRAINING)return firstDrill;
 if(trip!==-1||s.won)return 1;
 // Pausing immediately after the kill still earns the cleared chapter.
 const cleared=stage%3===0&&waitWave>0&&stage<operation.length;
 return cleared?stage+1:1+Math.floor((stage-1)/3)*3
}
function retryLabel(){if(s.job)return '임무 재도전';if(trip===TRAINING||trip===COVER)return '다시 훈련';return retryRound()>1?retryRound()+'웨이브부터 재도전':'다시 도전'}
$('restart').onclick=()=>{if(!duel){start(s.run?.base||pilot,index,difficulty,trip,null,retryRound(),!!s.run,!!s.job);if(trip===TIMED)engage()}};
$('reverse').onclick=()=>{clearInput();reverseField()};
$('home').onclick=()=>{
 if(mode==='range')practice.leave();
 if(duel){
  const previous=duel;duel=null;$('restart').hidden=false;$('home').textContent='격납고로 복귀';
  previous.link.leave();
 }
 const missions=!!s?.job;
 review.bind(null,null,false);clean();setCity(false);
 // Detached rigs, the final wreck and pending strikes can still be held
 // through the sortie state after the scene itself has been cleared.
 hero=body=sentinel=s=null;vents=[];boosting=false;
 film.clearRect(0,0,particles.width,particles.height);ctx.clearRect(0,0,overlay.width,overlay.height);
 mode='menu';exitField();audio.mode('menu');
 $('overlay').hidden=$('hud').hidden=$('sync').hidden=true;$('menu').hidden=false;
 window.dispatchEvent?.(missions?new CustomEvent('rift-missions',{detail:zone}):new Event('rift-return'))
};
window.addEventListener('resize',()=>{if(mode!=='menu'&&(render||cpu)){resize();if(mode==='range'){frameGuns(practice.close);draw(0)}else if(mode==='impact'){showcase.display();draw(0)}else if(mode==='paused'||mode==='result')draw(0)}});
function unfocused(){clearInput();if(mode==='range')practice.blur();else if(mode==='impact')showcase.pause();else if(!duel)pause()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)unfocused();else if(mode==='range'&&practice.running)schedule()});window.addEventListener('blur',unfocused);
function tap(code){
 if(mode!=='fight'||awaitingPose())return;
 if(code==='KeyZ'||code==='KeyX')switchContact(code==='KeyX'?1:-1);
 if(code==='KeyQ')sword();if(code==='KeyE')volley();if(code==='KeyR')power();if(code==='KeyJ'||code==='Pointer'){
   releaseHold=false;if(!drag?.moved){aimGrace=0;refineAim=false}
   assistAttack(true);
   // Keep a single deliberate tap during recovery. Holding fire already
   // repeats automatically. A second tap never skips an unlanded cut.
   if(!duel&&index===0&&s.links&&s.links<3&&s.gcd>0&&s.gcd<=.19&&!waitWave&&!s.slash&&!s.ult)s.buffer=.205;
   if(index!==0||!assisted||!target||flatDist(here(),target.mesh.position)<=5.4+target.size)fire()
 }
}
window.addEventListener('keydown',e=>{
 if(mode==='range'){practice.keydown(e);return}
 if(mode==='impact'){showcase.keydown(e);return}
 if(mode==='sync'&&['Escape','Space','Enter'].includes(e.code)&&!e.repeat){e.preventDefault();engage();return}
 if(e.code==='Escape'&&!e.repeat){if((mode==='paused'||mode==='result')&&review.back())return;if(mode==='paused')resume();else pause();return}
 if(mode!=='fight'||!$('overlay').hidden||e.metaKey||e.ctrlKey||e.altKey)return;
 if(['Space','Tab','ArrowUp','ArrowLeft','ArrowRight','ArrowDown'].includes(e.code))e.preventDefault();
 if((e.code==='Tab'||e.code==='KeyF')&&!e.repeat)toggleLock();
 if(e.repeat)return;
 if(e.code==='KeyC')commandPanel();
 if(squad&&!$('orders').hidden&&/^Digit[1-5]$/.test(e.code)){
   $('order-'+commands[Number(e.code.slice(-1))-1]).onclick();return
 }
 if(e.code==='KeyT')openSight();
 if(!$('parts').hidden&&/^Digit[0-6]$/.test(e.code)){setPart(Number(e.code.slice(-1))-1);return}
 keyboard.add(e.code);
 if(!down(e.code))tap(e.code);
 keys.add(e.code)
});
window.addEventListener('keyup',e=>{
 if(mode==='range'&&e.code==='KeyJ')practice.release();
 if(!keyboard.delete(e.code)||pressed(e.code))return;
 keys.delete(e.code);
 if(mode==='fight'&&index===1&&e.code==='KeyJ'&&!down('Pointer'))rail()
});
const scope=tacticalRadar($('radar'),lockBtn,pointerDelta,()=>mode==='fight'&&$('overlay').hidden,selectContact,switchContact,toggleLock);
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
 if(mode!=='fight'||drag||![0,2].includes(e.button))return;
 e.preventDefault();canvas.setPointerCapture(e.pointerId);
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,mouse:e.pointerType==='mouse',fire:e.button===0&&e.pointerType==='mouse',moved:false};
 if(!drag.fire&&!duel&&trip>=-1){drag.unit=pointUnit(drag);drag.since=clock}
 if(drag.fire){keys.add('Pointer');tap('Pointer')}
});
function pan(d,e,gun){
 if(!d||d.id!==e.pointerId||mode!=='fight')return;
 const {dx,dy}=pointerDelta(e.clientX-d.x,e.clientY-d.y);
 if(Math.hypot(dx,dy)<(!d.moved||target?(d.mouse?3:gun?7:5):.32))return;
 d.moved=true;d.lastPan=clock;target=null;releaseHold=false;refineAim=true;aimGrace=.16;s.levelTime=0;
 // The primary button keeps capture outside its bounds. Pan in camera
 // space even when the browser is locked to a portrait screen.
 const gain=d.mouse?1:touchSensitivity;
 const sensitivity=(gun?4.65:d.mouse?3.6:4.2)*gain;
 const rate=sensitivity*.82/Math.min(850,Math.max(358,Math.min(innerWidth,innerHeight)*1.31));
 yaw+=dx*rate;pitch=clamp(pitch+dy*rate*.66,-.21,.825);
 d.x=e.clientX;d.y=e.clientY;
 if(gun){
   const pos=pointerDelta(e.clientX-innerWidth/2,e.clientY-innerHeight/2);
   const half=Math.max(innerWidth,innerHeight)/2;
   d.edge=usingTouch&&Math.abs(pos.dx)>half-17?Math.sign(pos.dx)*gain:0
 }
 track(0)
}
function settle(d){
 if(!d?.moved||mode!=='fight'||target||releaseHold)return;
 const choice=crosshair(2)||(assisted&&pickTarget(true));
 if(choice)lock(choice)
}
canvas.addEventListener('pointermove',e=>pan(drag,e,false));
function endDrag(e){
 if(!drag||drag.id!==e.pointerId)return;
 const d=drag;drag=null;keys.delete('Pointer');
 if(d.fire&&e.type!=='pointerup'&&!down('KeyJ')){s.buffer=0;cancelCharge()}
 if(mode==='fight'&&e.type==='pointerup'){
  if(d.moved)settle(d);
  else if(!d.fire&&!d.chose)toggleLock();
  if(d.fire&&index===1&&!down('KeyJ'))rail()
 }
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,endDrag);
// Each active pointer owns one button. Releasing one finger must never
// drop another held action or release a charge that is still being aimed.
function pressed(code){
 for(const p of pressEvents.values())if(p.code===code)return p;
 return null
}
function releasePress(e){
 const p=pressEvents.get(e.pointerId);
 if(!p)return;
 pressEvents.delete(p.id);
 const next=pressed(p.code);
 if(p===triggerDrag){
  if(!next&&e.type==='pointerup')settle(p);
  triggerDrag=next
 }
 if(next)return;
 p.node.classList.remove('down');
 if(keyboard.has(p.code))return;
 keys.delete(p.code);
 if(mode==='fight'&&p.code==='KeyJ'&&!down('Pointer')){
  if(e.type!=='pointerup'){s.buffer=0;cancelCharge()}
  else if(index===1)rail()
 }
}
function hold(node,code){
 node.addEventListener('pointerdown',e=>{
  if(mode!=='fight'||e.button>0||pressEvents.has(e.pointerId))return;
  e.preventDefault();node.setPointerCapture(e.pointerId);
  const p={code,node,id:e.pointerId,x:e.clientX,y:e.clientY,mouse:e.pointerType==='mouse',moved:false,edge:0};
  if(code==='KeyJ'&&!triggerDrag)triggerDrag=p;
  pressEvents.set(p.id,p);
  node.classList.add('down');
  if(!down(code)){keys.add(code);tap(code)}
 });
 if(code==='KeyJ'){
  node.addEventListener('pointermove',e=>{
   const p=pressEvents.get(e.pointerId);
   if(!p||p.node!==node)return;
   if(p===triggerDrag)pan(p,e,true);
   else{p.x=e.clientX;p.y=e.clientY}
  });
  node.addEventListener('contextmenu',e=>e.preventDefault());
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(event,e=>{
  if(pressEvents.get(e.pointerId)?.node===node)releasePress(e)
 });
 node.onclick=e=>{if(e.detail===0)tap(code)}
}

for(const [key,code] of [['shootBtn','KeyJ'],['missileBtn','KeyE'],['bladeBtn','KeyQ'],['ultBtn','KeyR'],['boostBtn','ShiftLeft'],['ascendBtn','Space']])hold($(key),code);
let joystickId=null;
const movePad=$('joystick');
function resetStick(){
 touch.x=touch.y=0;joystickId=null;
 movePad.classList.remove('active');
 $('stick').style.transform='translate(-50%,-50%)'
}
function joystick(e){
 if(joystickId!==e.pointerId)return;
 const rect=movePad.getBoundingClientRect(),r=rect.width*.33;
 const {dx,dy}=pointerDelta(e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2);
 Object.assign(touch,stickVector(dx,dy,r));
 $('stick').style.transform='translate(calc(-50% + '+touch.x*r+'px),calc(-50% + '+touch.y*r+'px))'
}
movePad.onpointerdown=e=>{
 if(mode!=='fight'||joystickId!==null||e.button>0)return;
 e.preventDefault();movePad.setPointerCapture(e.pointerId);
 joystickId=e.pointerId;movePad.classList.add('active');joystick(e)
};
movePad.onpointermove=joystick;
movePad.onpointerup=movePad.onpointercancel=movePad.onlostpointercapture=e=>{
 if(e.pointerId===joystickId)resetStick()
};
// A browser may retarget a release to the window during a viewport change.
// All release paths are idempotent, including a subsequent capture loss.
for(const event of ['pointerup','pointercancel'])window.addEventListener(event,e=>{
 if(e.pointerId===joystickId)resetStick();
 releasePress(e);endDrag(e)
});
