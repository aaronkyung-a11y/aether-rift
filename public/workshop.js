import {career,fit,configure,levels,levelOf,catchUp,bonusPerLevel,weapons,parts,isTemporary} from './career.js';

// Hardpoints and equipment use the same 32-unit blueprint scale.
const shapes={
 swords:'M4 3l5 2 17 18-3 3L5 8zM19 26l7-7m-2 6 5 4M28 3l-6 3-4 5 3 3 6-6zM12 17l-6 6 3 3 6-6M6 19l7 7m-5-1-5 4',
 vamp:'M9 20 22 5l7-2-2 7-14 13zM6 16l11 11m-7-6-7 7 2 2 7-7M22 24h8m-4-4v8M14 18l9-10',
 rail:'M4 11h14l4 3h8v4H17l-3 3H7l-1 5H3l1-9H2v-4h2zM9 14h6m-6-3V8h7v3M20 18v3h-3m-4-5h13',
 fan:'M2 13h12l4 3-4 3H2zM7 13l3-4 6 1m-9 9 3 4 6-1M18 10l10-5m-7 11h9m-12 6 10 5M5 13v6',
 twin:'M3 7h12l5 2h9v4H3zM3 19h26v4h-9l-5 2H3zM8 13v6m5-6v6m11-10v4m0 6v4',
 blast:'M15 2l4 8 8-5-4 9 7 3-8 3 4 8-9-4-4 6-2-8-9 1 6-7-5-7 9 2zM11 17l5-5 5 5-5 4z',
 pods:'M3 11l5-5 5 5v8l-5 6-5-6zM19 11l5-5 5 5v8l-5 6-5-6zM6 14h4m12 0h4M8 18v2m16-2v2',
 split:'M2 16l6-6 6 6-6 6zM14 16l7-9h8m-15 9 7 9h8M25 3l4 4-4 4m0 10 4 4-4 4',
 frame:'M16 2 28 9v14l-12 7-12-7V9zM4 9l12 7 12-7M16 16v14M10 6l12 7',
 jet:'M14 5l-4 12 6 8 6-8-4-12zM6 11 3 22l7 5M26 11l3 11-7 5M16 12v6m0 10v2',
 shield:'M16 3 4 7l2 12 10 10 10-10 2-12zM16 8v14l6-6 1-6z',
 cell:'M17 3H8l-4 7v12l4 7h14l5-6v-8m-8-5 5-8M17 6 9 18h6l-1 8 9-13h-6z'
};
function symbol(name){
 return '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="'+shapes[name]+'"/></svg>'
}
function buttons(parent,values,render,choose){
 return values.map((item,i)=>{
   const button=document.createElement('button');
   button.innerHTML=render(item,i);
   button.onclick=()=>choose(i);
   parent.append(button);return button
 })
}
function highlight(items,id){
 items.forEach((node,i)=>node.setAttribute('aria-pressed',String(i===id)))
}
function stat(label,old,next){
 const change=old!==next;
 return '<div>'+label+'<b>'+(change?'<s>'+old+'</s> › ':'')+next+'</b></div>'
}
export function makeWorkshop($,pilots,select,launch,sound){
 const panel=$('workshop'),apply=$('benchApply'),info=$('benchNotice');
 let id,part,weapon,timed,data,guns;
 const growth=document.createElement('div'),gapText=document.createElement('span'),xpText=document.createElement('strong');
 growth.className='benchGrowth';
 growth.setAttribute('aria-live','polite');
 growth.append(gapText,xpText);
 $('benchRoster').before(growth);
 const roster=buttons($('benchRoster'),pilots,p=>'<i class="face '+p.id+'"></i><span>'+p.name+'</span><b aria-hidden="true"></b>',i=>{
   sound();if(i!==id)pick(i)
 });
 const option=o=>symbol(o.icon)+'<span>'+o.name+'<small>'+(o.type||o.detail)+'</small></span><em></em>';
 const modules=buttons($('benchParts'),parts,option,i=>{sound();part=i;draw()});
 function pick(i){
   id=i;data=career();
   const p=pilots[id],frame=data.frames[id];
   weapon=frame.weapon;part=frame.part;
   panel.style.setProperty('--accent',p.tint);
   panel.querySelector('.benchPilot').className='benchPilot '+p.id;
   $('benchCall').textContent=p.id.toUpperCase();
   $('benchGuns').replaceChildren();
   guns=buttons($('benchGuns'),weapons[id],option,n=>{sound();weapon=n;draw()});
   highlight(roster,id);
   draw()
 }
 function draw(message=''){
   const frame=data.frames[id],p=pilots[id];
   const active=configure(p,id,frame),test=configure(p,id,{...frame,weapon,part});
   const next=levels[active.level],base=levels[active.level-1];
   $('benchFrame').textContent=p.frame+'  /  LV.'+active.level;
   $('benchXP').textContent=next?frame.xp+' / '+next+' XP':'MAX LEVEL';
   $('benchGauge').style.width=(next?(frame.xp-base)/(next-base)*100:100)+'%';
   const {gap,percent}=catchUp(data.frames,id);
   gapText.textContent=timed?'60초 격파전은 XP·CR 미지급':gap?'최고 기체보다 '+gap+'레벨 낮음':'낮은 기체는 1레벨 차이당 XP +'+bonusPerLevel+'%';
   xpText.textContent=!timed&&gap?'XP +'+percent+'%':'';
   growth.classList.toggle('boosted',!timed&&gap>0);
   roster.forEach((el,i)=>{
     const level=levelOf(data.frames[i].xp),boost=timed?0:catchUp(data.frames,i).percent;
     el.lastElementChild.textContent='LV.'+level;
     el.classList.toggle('boosted',boost>0);
     el.setAttribute('aria-description',level+'레벨'+(boost?' · 추가 경험치 '+boost+'%':''))
   });
   $('benchCash').textContent=data.credits.toLocaleString()+' CR';
   $('benchRate').textContent=timed?'60초 격파전은 기본 장비로 출격':'싱글 작전 전용';
   highlight(guns,weapon);highlight(modules,part);
   guns.forEach((el,i)=>el.lastElementChild.textContent=i===frame.weapon?'장착 중':'');
   modules.forEach((el,i)=>el.lastElementChild.textContent=i===frame.part?'장착 중':data.owned[i]?'보유':parts[i].cost+' CR');
   $('benchDesc').textContent=weapons[id][weapon].detail;
   $('benchStats').innerHTML=stat('장갑',active.hp,test.hp)+stat('속도',active.speed.toFixed(1),test.speed.toFixed(1))+
     stat('E',active.reload.toFixed(2)+'s',test.reload.toFixed(2)+'s')+stat('Q',active.slash.toFixed(2)+'s',test.slash.toFixed(2)+'s');
   const cost=data.owned[part]?0:parts[part].cost;
   const changed=frame.weapon!==weapon||frame.part!==part;
   apply.disabled=cost>data.credits;
   apply.textContent=cost?cost+' CR 해제 및 장착':changed?'장착하기':timed?'타이틀로':'출격하기';
   info.textContent=(isTemporary()?'저장 차단 · 이번 실행만 유지. ':'')+(message||(
     apply.disabled?(cost-data.credits)+' CR 부족 · 웨이브 완료 시 획득':
     cost?'보유 크레딧에서 '+cost+' CR이 차감됩니다.':
     changed?'장착하면 이 기체에 저장됩니다.':
     next?'레벨당 장갑 +3% · E와 Q 대기 −2%':'최대 레벨 · 작전으로 CR 획득'))
 }
 function close(){
   panel.hidden=true;$('menu').inert=false;select(id);
   $('workshopOpen').focus({preventScroll:true})
 }
 $('benchClose').onclick=()=>{sound();close()};
 apply.onclick=()=>{
   const frame=data.frames[id];sound();
   if(frame.weapon===weapon&&frame.part===part){
     close();if(!timed)launch();return
   }
   const ok=fit(id,weapon,part,!data.owned[part]);
   data=career();
   draw(ok?pilots[id].name+' · '+weapons[id][weapon].name+' / '+parts[part].name+' 장착 완료':'크레딧과 보유 장비를 다시 확인하세요.')
 };
 return {close,open(i,sprint){
   timed=sprint;pick(i);$('menu').inert=true;panel.hidden=false;
   requestAnimationFrame(()=>{if(!panel.hidden)$('benchClose').focus({preventScroll:true})})
 }}
}
