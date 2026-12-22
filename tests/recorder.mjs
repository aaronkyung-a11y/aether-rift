import assert from 'node:assert/strict';
import fs from 'node:fs';
import {sampleRun,recorder,nearestSample} from '../public/recorder.js';
const html=fs.readFileSync(new URL('../game.html',import.meta.url),'utf8');
const nodes=new Map(),active=new Set();
function $(id){
 assert.equal(html.split('id="'+id+'"').length,2,'missing or duplicate UI #'+id);
 if(!nodes.has(id))nodes.set(id,{
   style:{setProperty(k,v){this[k]=v}},data:{},dataset:{},classList:active,
   setAttribute(k,v){this.data[k]=v},focus(){},setPointerCapture(){},
   getBoundingClientRect(){return {left:100,width:480,top:10,bottom:490,height:480}}
 });
 return nodes.get(id)
}
active.contains=x=>active.has(x);
const review=recorder($),log=[];
const pilot={name:'리라',frame:'세라프',hp:1060,id:'lyra'};
const s={hp:1060,en:100,od:0,ult:0,kills:0,breaks:0,exhausted:false};
review.bind(log,pilot,true);
sampleRun(log,0,s,1);
sampleRun(log,.01,s,1);
assert.equal(log.length,1);
$('recOpen').onclick();
assert.ok(!$('recLine0').data.d.includes('NaN'));
assert.ok(review.back());assert.ok(!review.back());
s.en=38;sampleRun(log,1,s,1);
s.hp-=90;sampleRun(log,1.1,s,1);
s.breaks++;sampleRun(log,1.1,s,1);
assert.match(log.at(-1).note,/피격 −90 · 자세 붕괴/);
s.kills++;s.hp=1000;sampleRun(log,2,s,1);
s.ult=2;sampleRun(log,2.07,s,1);
sampleRun(log,3,s,2,true);
assert.equal(nearestSample(log,1.09),2);
assert.equal(nearestSample(log,0),0);
assert.equal(nearestSample(log,195),log.length-1);
$('recOpen').onclick();
assert.equal($('recTime').textContent,'00:03.0');
assert.equal($('recHull').textContent,'1000 / 1060');
assert.ok($('halt').hidden);
$('recPrev').onclick();
assert.equal($('recMoment').textContent,'궁극기 발동');
$('recPrev').onclick();assert.match($('recMoment').textContent,/수리 \+30 · 1기 격파/);
$('recPrev').onclick();assert.equal($('recHull').textContent,'970 / 1060');
$('recNext').onclick();assert.equal($('recHull').textContent,'1000 / 1060');
$('recEN').onclick();assert.equal($('recEN').data['aria-pressed'],'true');
assert.equal($('recCursor').style['--value'],'38%');
const chart=$('recPlot'),key=key=>chart.onkeydown({key,preventDefault(){}});
key('Home');assert.equal($('recBoost').textContent,'100%');
key('ArrowRight');assert.equal($('recTime').textContent,'00:01.0');
key('End');assert.ok($('recLatest').disabled);
for(const classes of [[],['turned'],['turned','reversed']]){
 active.clear();for(const c of classes)active.add(c);
 const pointer=(x)=>({button:0,pointerId:1,clientX:100+480*x,clientY:10+480*(active.has('reversed')?1-x:x)});
 chart.onpointerdown(pointer(.36));assert.equal($('recTime').textContent,'00:01.1');
 chart.onpointermove(pointer(0));assert.equal($('recHull').textContent,'1060 / 1060');
 chart.onpointerup(pointer(0));chart.onpointermove(pointer(.36));
 assert.equal($('recTime').textContent,'00:00.0')
}
$('recLatest').onclick();assert.equal($('recTime').textContent,'00:03.0');
$('recClose').onclick();assert.ok(!$('halt').hidden&&$('recorder').hidden);
review.bind(null,pilot,false);assert.ok($('recOpen').hidden);
const long=[];
for(let i=0;i<=36000;i++)sampleRun(long,i/60,s,3);
assert.equal(long.at(-1).t,600);assert.ok(long[0].t>=480);assert.ok(long.length<=481);
console.log('Flight recorder: event jumps, health, energy, keyboard, touch in three orientations, duel isolation, 120s cap passed');
