import {saveSlot} from './save-store.js';
// Each special operation runs on one existing arena. Time advances with the
// simulation, so neither the launch movie nor a paused game costs an attempt.
import {makeOperation} from './operations.js';

export const missions=[
 {name:'갑판 사수',kind:'hold',limit:50,par:21,icon:'hold',
  task:'중앙의 푸른 원 안에서 지상에 내려 10초간 방어하세요. 원을 벗어나도 확보한 시간은 유지됩니다.'},
 {name:'블랙박스 회수',kind:'collect',limit:55,par:24,icon:'crate',
  task:'빙판 위 세 곳의 기록 장치를 순서에 상관없이 회수하세요. 푸른 원을 지나가면 회수됩니다.'},
 {name:'화력 차단',kind:'hunt',limit:45,par:22,icon:'hunt',
  task:'금색 표식이 붙은 중포병을 격파하세요. 호위기는 남아 있어도 됩니다. 용암 분출에 주의하세요.'},
 {name:'통신망 복구',kind:'relay',limit:65,par:32,icon:'relay',
  task:'도로 위 A, B 통신소를 순서대로 점령하세요. 각 지점의 바닥에서 4초씩 머물면 연결됩니다.'},
 {name:'협곡 돌파',kind:'race',limit:40,par:18,icon:'race',
  task:'순서대로 관문 5개를 통과하세요. 부스트를 짧게 끊어 쓰면 코너에서 방향을 바꾸기 쉽습니다.'},
 {name:'폭풍 생존',kind:'survive',limit:35,par:4,icon:'storm',
  task:'낙뢰와 적 증원을 피하며 35초간 살아남으세요. 적이 줄어들면 지원 부대가 투입됩니다.'},
 {name:'궤도 동기화',kind:'air',limit:60,par:28,icon:'sky',
  task:'상승 버튼을 눌러 고도 4m 이상에서 관측기 3개를 통과하세요. 순서는 자유입니다.'},
 {name:'균열 봉쇄',kind:'boss',limit:90,par:52,icon:'rift',
  task:'이클립스를 제한 시간 안에 격파하세요. 일식 고리의 틈으로 피하고 과부하 때 합류하는 호위기를 주의하세요.'}
];
const point=(x,z,r,label,y=0)=>({x,y,z,r,label,fill:0});
const routes=[
 ()=>[point(0,0,10,'거점')],
 ()=>[point(-22,-8,6,'A'),point(29,-27,6,'B'),point(19,34,6,'C')],
 ()=>[],
 ()=>[point(0,-13,6,'A'),point(40,-11,6,'B')],
 ()=>[[0,-14],[21,-39],[47,4],[4,46],[-35,6]].map(([x,z],i)=>point(x,z,7,String(i+1))),
 ()=>[],
 ()=>[point(0,-10,8,'A',4),point(-31,-26,8,'B',4),point(34,12,8,'C',4)],
 ()=>[]
];
export function newMission(zone){
 const def=missions[zone];
 if(!Number.isInteger(zone)||!def)return null;
 const local=makeOperation(zone),boss=def.kind==='boss',wave={...local[boss?2:0]};
 if(def.kind==='hunt'){wave.types=[8,2,9];wave.hp=1280}
 if(def.kind==='survive'){wave.types=[9,2,9];wave.hp=650}
 if(def.kind==='race'||def.kind==='air')wave.types=[7,9];
 if(boss)wave.bossHP=8800;
 const route=routes[zone](),ordered=def.kind==='race'||def.kind==='relay';
 const job={zone,def,wave,route,points:ordered?route.slice(0,1):[...route],total:route.length,
   elapsed:0,remaining:def.limit,done:0,marker:null,over:false,win:false,nextWave:8};
 return job
}
export function bindTarget(job,unit){
 if(job.def.kind!=='hunt')return;
 job.marker=unit;
 job.points=[{...point(0,0,0,'중포병'),track:true,size:unit.size}];
 follow(job)
}
function follow(job){
 const {x,y,z}=job.marker.mesh.position;
 Object.assign(job.points[0],{x,y,z})
}
export function missionStatus(job){
 const {def,done,total,points}=job;
 if(job.win)return '임무 완료';
 switch(def.kind){
  case 'hold':return '거점 방어  '+Math.floor(points[0].fill*100)+'%';
  case 'collect':return '기록 장치 회수  '+done+' / '+total;
  case 'hunt':return '중포병 격파  '+Math.ceil(100*(job.marker?.hp??1)/(job.marker?.max||1))+'%';
  case 'relay':return points[0].label+' 통신소 연결  '+Math.floor(points[0].fill*100)+'%';
  case 'race':return '관문 통과  '+done+' / '+total;
  case 'survive':return '생존  '+Math.ceil(job.remaining)+'초 남음';
  case 'air':return '고도 4m 이상  '+done+' / '+total;
  case 'boss':return '이클립스 격파'
 }
}
// Results are edge-triggered. All-out destruction never substitutes for a
// positional objective, nor do surviving escorts prevent an extraction.
export function advanceMission(job,dt,feet,alive){
 if(job.over)return null;
 const {def,points,route}=job;
 const step=Math.min(dt,job.remaining);
 job.elapsed=Math.min(def.limit,job.elapsed+step);
 job.remaining=def.limit-job.elapsed;
 if(job.remaining<1e-7){job.elapsed=def.limit;job.remaining=0}
 let complete=false,checkpoint=false;
 if(def.kind==='hunt'){
   if(job.marker){follow(job);complete=!job.marker.alive}
 }else if(def.kind==='boss')complete=!alive.some(e=>e.big);
 else if(def.kind==='survive')complete=!job.remaining;
 else{
   for(const p of points){
     if((feet.x-p.x)**2+(feet.z-p.z)**2>p.r*p.r)continue;
     if(def.kind==='air'&&feet.y<p.y)continue;
     if(def.kind==='hold'||def.kind==='relay'){
       if(feet.y>.5)continue;
       p.fill=Math.min(1,p.fill+step/(def.kind==='hold'?10:4));
       if(p.fill<1-1e-7)continue
     }
     job.done++;checkpoint=p;
     job.points=def.kind==='relay'||def.kind==='race'?route.slice(job.done,job.done+1):points.filter(q=>q!==p);
     complete=job.done===job.total;break
   }
 }
 if(complete||!job.remaining){
   job.over=true;job.win=complete;
   return complete?'win':'timeout'
 }
 if(checkpoint)return checkpoint;
 if(def.kind==='survive'&&job.elapsed>=job.nextWave&&job.remaining>4&&alive.length<3){
   job.nextWave=job.elapsed+7;return 'reinforce'
 }
 return null
}

export const recordKey='rift-missions-v1';
const empty=()=>({stars:0,best:0,clears:0});
function validRow(row){
 return Number.isSafeInteger(row?.stars)&&row.stars>=1&&row.stars<=3&&
   Number.isFinite(row.best)&&row.best>=0&&Number.isSafeInteger(row.clears)&&row.clears>0
}
function cleanRecords(raw){
 const data={};
 for(const [key,row] of Object.entries(raw||{})){
   if(/^[0-2]-[0-7]$/.test(key)&&validRow(row))data[key]={stars:row.stars,best:row.best,clears:row.clears}
 }
 return data
}
function mergeRecords(latest,base,local){
 const next=cleanRecords(latest);
 for(const [key,row] of Object.entries(local)){
   const added=row.clears-(base[key]?.clears||0);
   if(added<=0)continue;
   const prior=next[key]||empty(),survival=missions[Number(key.split('-')[1])].kind==='survive';
   next[key]={stars:Math.max(row.stars,prior.stars),clears:Math.min(Number.MAX_SAFE_INTEGER,prior.clears+added),
    best:!prior.clears?row.best:(survival?Math.max:Math.min)(row.best,prior.best)}
 }
 return next
}
const records=saveSlot(recordKey,cleanRecords,raw=>raw&&typeof raw==='object'&&!Array.isArray(raw),mergeRecords);
export function missionRecords(difficulty){
 const data=records.read();
 return missions.map((_,i)=>data[difficulty+'-'+i]||empty())
}
export const localOnly=records.temporary;
export function starGoal(def){return def.kind==='survive'?def.par+'기 격파':def.par+'초 이내'}
export function missionBest(def,best){return def.kind==='survive'?best+'기 격파':best.toFixed(1)+'초'}
export function saveMission(job,difficulty,hp,max,kills){
 if(!job.win||job.report)return job.report;
 const {zone,def}=job,survival=def.kind==='survive',key=difficulty+'-'+zone;
 const data=records.read(),old=data[key]||empty();
 const achieved=survival?kills>=def.par:job.elapsed<=def.par+1e-7;
 const armor=hp>=max*.5,stars=1+Number(achieved)+Number(armor);
 const score=survival?kills:job.elapsed;
 const best=old.clears?(survival?Math.max(score,old.best):Math.min(score,old.best)):score;
 data[key]={stars:Math.max(old.stars,stars),clears:Math.min(Number.MAX_SAFE_INTEGER,old.clears+1),best};
 return job.report={stars,achieved,armor,best,first:!old.clears,saved:records.write(data)}
}
