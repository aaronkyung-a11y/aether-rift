import {missions,missionRecords,localOnly,missionBest,starGoal} from './missions.js';
import {career,levels,levelOf,catchUp,payout} from './career.js';
import {zoneNames} from './operations.js';

const photos=['sky1','frost1','lava1','district','dunes','squall','luna','rift'];
const grades=['일반','베테랑','에이스'];
const symbols={
 hold:'M12 2 3 6v6c0 4 5 8 9 10 4-2 9-6 9-10V6zM12 7v10M7 12h10',
 crate:'M12 2 2 7v10l10 5 10-5V7zM2 7l10 5 10-5M12 12v10M7 5l10 5v4',
 hunt:'M12 1v6m0 10v6M1 12h6m10 0h6M12 4a8 8 0 1 1 0 16 8 8 0 1 1 0-16M11 12h2',
 relay:'M8 22 12 10l4 12M10 18h4M7 5a7 7 0 0 0 0 9M17 5a7 7 0 0 1 0 9M4 2a11 11 0 0 0 0 15M20 2a11 11 0 0 1 0 15M11 9h2',
 race:'M3 6h5l5 6-5 6H3l5-6zM12 6h5l5 6-5 6h-5l5-6z',
 storm:'M14 2 4 14h7l-1 8 10-13h-7z',
 sky:'M2 19 12 3l10 16-10-5zM8 20l4-2 4 2',
 rift:'M12 2 3 7v10l9 5 9-5V7zM8 8l8 8M16 8l-8 8M4 17l4-4m8 0 4 4'
};
const icon=key=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[key]+'"/></svg>';
const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n);
const photo=i=>'url('+photos[i]+'.webp)';
const pad=n=>String(n+1).padStart(2,'0');
export function missionBoard($,pilots,current,select,chooseLevel,launch,sound){
 const view=$('missions'),grid=$('ordersGrid');
 let zone=0,rows;
 const cards=missions.map((def,i)=>{
   const node=document.createElement('button');
   node.className='orderCard';
   node.style.setProperty('--photo',photo(i));
   node.innerHTML='<div>'+icon(def.icon)+'<span></span></div><small>'+zoneNames[i]+'</small><b>'+def.name+'</b>';
   node.onclick=()=>{zone=i;sound();show()};
   grid.append(node);return node
 });
 function count(){
   rows=missionRecords(current().difficulty);
   const clears=rows.filter(r=>r.clears).length;
   $('missionCount').textContent=clears+' / 8';
   $('ordersTotal').textContent='★ '+rows.reduce((n,r)=>n+r.stars,0)+' / 24';
 }
 function show(){
   const {difficulty,selected}=current(),data=career(),spec=pilots[selected],frame=data.frames[selected];
   const def=missions[zone],record=rows[zone],reward=payout(def.kind==='boss',difficulty);
   const xp=Math.min(levels.at(-1)-frame.xp,Math.round(reward.xp*(1+catchUp(data.frames,selected).percent/100)));
   cards.forEach((node,i)=>{
     node.setAttribute('aria-pressed',String(i===zone));
     node.setAttribute('aria-label',pad(i)+' '+zoneNames[i]+' · '+missions[i].name+' · 별 '+rows[i].stars+'개');
     node.querySelector('span').textContent=rows[i].stars?stars(rows[i].stars):pad(i);
     node.classList.toggle('cleared',rows[i].stars>0)
   });
   $('brief').style.setProperty('--photo',photo(zone));
   $('briefZone').textContent=pad(zone)+'   /   '+zoneNames[zone];
   $('briefLimit').textContent=def.limit+'초';
   $('briefName').textContent=def.name;
   $('briefStars').textContent=stars(record.stars);
   $('briefTask').textContent=def.task;
   $('briefGoals').innerHTML=['임무 완료',starGoal(def),'장갑 50% 이상'].map(goal=>'<span>'+goal+'</span>').join('');
   $('briefBest').textContent=localOnly()?'이번 실행만 저장':record.clears?'최고 '+missionBest(def,record.best)+' · '+record.clears+'회 완료':'첫 도전';
   $('briefPay').textContent=(xp?'+'+xp+' XP  ·  ':'')+'+'+reward.credits+' CR';
   $('briefFace').className='face '+spec.id;
   $('briefWho').textContent=spec.name+' LV.'+levelOf(frame.xp);
   $('briefPilot').setAttribute('aria-label','파일럿 변경 · '+spec.name);
   $('briefLevel').setAttribute('aria-label','난이도 변경 · '+grades[difficulty]);
   $('briefLevel').textContent=grades[difficulty];
 }
 function open(i){
   count();
   zone=Number.isInteger(i)&&missions[i]?i:Math.max(0,rows.findIndex(r=>!r.clears));
   $('menu').inert=true;view.hidden=false;show();
   requestAnimationFrame(()=>{if(!view.hidden)cards[zone].focus({preventScroll:true})})
 }
 function close(){
   view.hidden=true;$('menu').inert=false;
   $('missionsOpen').focus({preventScroll:true})
 }
 $('ordersClose').onclick=()=>{sound();close()};
 $('briefPilot').onclick=()=>{select(current().selected+1);sound();show()};
 $('briefLevel').onclick=()=>{chooseLevel(current().difficulty+1);count();show()};
 $('briefGo').onclick=()=>{close();launch(zone)};
 grid.onkeydown=e=>{
   const offset={ArrowDown:2,ArrowUp:-2,ArrowRight:1,ArrowLeft:-1}[e.key];
   if(!offset)return;
   e.preventDefault();zone=(zone+offset+8)%8;cards[zone].focus();show()
 };
 count();
 return {open,close,count}
}
