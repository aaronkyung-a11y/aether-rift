import {saveSlot} from './save-store.js';
// Only regular solo operations open a sortie ledger. Duel, drills, previews
// and timed runs always read the original, unmodified pilot specification.
export const CAREER_KEY='rift-workshop-v1';
export const levels=[0,100,250,450,700,1000];
export const parts=[
 {name:'표준 프레임',icon:'frame',cost:0,hp:1,speed:1,cycle:1,detail:'기본 성능 유지'},
 {name:'경량 추진기',icon:'jet',cost:0,hp:.94,speed:1.12,cycle:1,detail:'속도 +12% · 장갑 −6%'},
 {name:'복합 장갑',icon:'shield',cost:100,hp:1.18,speed:.91,cycle:1,detail:'장갑 +18% · 속도 −9%'},
 {name:'급속 충전기',icon:'cell',cost:180,hp:.95,speed:1,cycle:.85,detail:'E·Q 대기 −15% · 장갑 −5%'}
];
export const weapons=[
 [
  {name:'쌍검',icon:'swords',type:'연속 참격',detail:'두 번 연속 맞히면 세 번째 공격이 낙성참으로 이어집니다.'},
  {name:'흡수검',icon:'vamp',type:'장갑 회복',detail:'기본 연격의 위력이 12% 낮아지고 낙성참 명중 시 최대 장갑의 5%를 회복합니다.'}
 ],[
  {name:'레일건',icon:'rail',type:'장거리 관통',detail:'한 줄로 늘어선 적을 관통합니다. 길게 충전하면 위력이 커집니다.'},
  {name:'삼열포',icon:'fan',type:'확산 관통',detail:'중앙 56%, 양옆 각 38% 위력의 관통탄을 쏩니다. 가까이서 세 발이 겹치면 더 강합니다.'}
 ],[
  {name:'쌍열포',icon:'twin',type:'고속 연사',detail:'초당 약 12발을 발사해 표식을 빠르게 쌓습니다. 10중첩 후 표식폭발을 쓰세요.'},
  {name:'폭렬포',icon:'blast',type:'범위 폭발',detail:'연사 속도는 절반으로 줄고, 명중 시 6m 안의 다른 적도 폭발 피해를 입습니다.'}
 ],[
  {name:'드론',icon:'pods',type:'집중 사격',detail:'두 드론이 한 적을 집중 공격합니다. 목표 뒤의 적은 관통포로 노리세요.'},
  {name:'분산포',icon:'split',type:'동시 추적',detail:'표적 주변 24m 안에 다른 적이 있으면 두 기를 동시에 공격합니다. 한 기만 남으면 위력이 12% 줄어듭니다.'}
 ]
];
const whole=(n,max)=>Number.isSafeInteger(n)&&n>=0?Math.min(n,max):0;
const isPart=id=>Number.isInteger(id)&&id>=0&&id<parts.length;
export const levelOf=xp=>levels.filter(min=>min<=xp).length;
// Use the same pre-award levels in the workshop and at each solo clear.
// The equipped frame's live combat stats stay fixed throughout a sortie.
export const bonusPerLevel=20;
export function catchUp(frames,id){
 const highest=levelOf(Math.max(...frames.map(f=>f.xp)));
 const gap=highest-levelOf(frames[id].xp);
 return {gap,percent:gap*bonusPerLevel}
}
function sanitize(raw){
 const owned=parts.map((part,id)=>!part.cost||raw?.owned?.[id]===true);
 const frames=weapons.map((_,i)=>{
   const f=raw?.frames?.[i];
   return {xp:whole(f?.xp,levels.at(-1)),weapon:f?.weapon===1?1:0,part:isPart(f?.part)&&owned[f.part]?f.part:0}
 });
 return {credits:whole(raw?.credits,99999999),owned,frames}
}
function mergeCareer(latest,base,local){
 const next=sanitize(latest);
 // Recover earnings before reapplying purchases. An unlock acquired in
 // both tabs is charged just once. Never spend another tab's credits twice.
 next.credits+=local.credits-base.credits;
 for(const [id,part] of parts.entries()){
   if(local.owned[id]&&!base.owned[id])next.credits+=part.cost
 }
 for(const [id,part] of parts.entries()){
   if(!local.owned[id]||base.owned[id]||next.owned[id]||next.credits<part.cost)continue;
   next.credits-=part.cost;next.owned[id]=true
 }
 for(const [i,frame] of local.frames.entries()){
   const before=base.frames[i],after=next.frames[i];
   after.xp+=frame.xp-before.xp;
   if(frame.weapon!==before.weapon)after.weapon=frame.weapon;
   if(frame.part!==before.part&&next.owned[frame.part])after.part=frame.part
 }
 return next
}
const slot=saveSlot(CAREER_KEY,sanitize,raw=>Array.isArray(raw?.frames),mergeCareer);
export const career=slot.read,isTemporary=slot.temporary;
const write=slot.write;
export function fit(id,weapon,part,buy=false){
 const data=career(),frame=data.frames[id];
 if(!Number.isInteger(id)||!frame||![0,1].includes(weapon)||!isPart(part))return false;
 if(!data.owned[part]){
   if(!buy||data.credits<parts[part].cost)return false;
   data.credits-=parts[part].cost;
   data.owned[part]=true
 }
 frame.weapon=weapon;frame.part=part;
 write(data);return true
}
export function configure(spec,id,frame){
 const part=parts[frame.part],gun=weapons[id][frame.weapon],level=levelOf(frame.xp);
 const hp=Math.round(spec.hp*(1+.03*(level-1))*part.hp);
 const speed=spec.speed*part.speed;
 const cycle=part.cycle*(1-.02*(level-1));
 return {...spec,hp,speed,level,alternate:!!frame.weapon,moduleName:part.name,
   gun:gun.name,moves:[gun.detail,...spec.moves.slice(1)],
   interval:spec.interval*(id===2&&frame.weapon?2:1),slash:spec.slash*cycle,reload:spec.reload*cycle}
}
export function payout(boss,difficulty){
 const rate=[1,1.25,1.5][difficulty]??1;
 return {xp:boss?75:25,credits:Math.round(rate*(boss?100:20))}
}
export function beginSortie(spec,id,map,duel,difficulty){
 if(duel||!Number.isInteger(map)||map< -1||map>7)return null;
 const pilot=configure(spec,id,career().frames[id]);
 const ledger={base:spec,pilot,level:pilot.level,xp:0,bonus:0,credits:0,bosses:0,last:0};
 ledger.clear=(round,boss)=>{
   if(!Number.isInteger(round)||round<=ledger.last||round>(map===-1?12:3))return null;
   const data=career(),frame=data.frames[id],reward=payout(boss,difficulty);
   ledger.last=round;
   const remaining=levels.at(-1)-frame.xp,base=Math.min(reward.xp,remaining);
   const {percent}=catchUp(data.frames,id);
   const bonus=Math.min(remaining-base,Math.round(reward.xp*percent/100));
   const xp=base+bonus;
   frame.xp+=xp;ledger.xp+=xp;ledger.bonus+=bonus;
   data.credits+=reward.credits;ledger.credits+=reward.credits;
   if(boss)ledger.bosses++;
   const before=ledger.level;
   ledger.level=levelOf(frame.xp);
   const saved=write(data);
   return {xp,bonus,credits:reward.credits,saved,up:ledger.level>before}
 };
 return ledger
}
