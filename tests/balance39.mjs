import assert from 'node:assert/strict';
import {CAREER_KEY,beginSortie,career,catchUp,configure,levels,payout} from '../public/career.js';
import {makeWorkshop} from '../public/workshop.js';

const memory=new Map();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
 getItem:key=>memory.get(key)??null,
 setItem:(key,value)=>memory.set(key,value)
}});
const spec={hp:1500,speed:12,interval:.18,slash:4,reload:6,moves:['J','E','Q','R']};
function seed(xp){
 const save={credits:50,owned:[true,true,true,false],frames:xp.map((v,i)=>({xp:v,weapon:i%2,part:2}))};
 memory.set(CAREER_KEY,JSON.stringify(save));
 return save
}
assert.equal(CAREER_KEY,'rift-workshop-v1');
assert.deepEqual(levels,[0,100,250,450,700,1000]);

// Existing V37 records are sufficient. No history or reset is required.
// Every combination of frame, squad lead, difficulty and wave uses the
// base credit table, and only the pilot that played receives experience.
for(const id of [0,1,2,3])for(let lead=0;lead<levels.length;lead++){
 for(let level=0;level<=lead;level++)for(const difficulty of [0,1,2])for(const boss of [false,true]){
   const gap=lead-level,xp=[0,0,0,0];
   xp[(id+1)%4]=levels[lead];xp[id]=levels[level];
   const initial=seed(xp),base=payout(boss,difficulty);
   assert.deepEqual(career(),initial);
   assert.deepEqual(catchUp(initial.frames,id),{gap,percent:20*gap});
   const sortie=beginSortie(spec,id,7,null,difficulty);
   const expected=configure(spec,id,initial.frames[id]);
   const reward=sortie.clear(1,boss);
   assert.equal(reward.bonus,gap*(boss?15:5));
   assert.equal(reward.xp,level===5?0:base.xp+reward.bonus);
   assert.equal(reward.credits,base.credits);
   assert.equal(sortie.bonus,reward.bonus);
   assert.equal(sortie.xp,reward.xp);
   assert.equal(sortie.clear(1,boss),null);
   assert.deepEqual(sortie.pilot,expected);
   initial.frames[id].xp+=reward.xp;initial.credits+=base.credits;
   assert.deepEqual(career(),initial)
 }
}

// LV.1 trails LV.3 by two levels before the first payout. A level-up
// reduces the next bonus immediately, without buffing a live encounter.
seed([250,75,100,0]);
const run=beginSortie(spec,1,-1,null,1);
for(const [stage,bonus,xp,level] of [[1,10,35,2],[2,5,30,2],[3,15,90,2],[4,5,30,3],[5,0,25,3]]){
 const paid=run.clear(stage,stage===3);
 assert.equal(paid.bonus,bonus);assert.equal(paid.xp,xp);assert.equal(run.level,level);
 assert.equal(run.pilot.level,1)
}
assert.equal(run.bonus,35);
assert.equal(run.xp,210);
assert.equal(run.credits,225);
assert.equal(career().frames[1].xp,285);
const restart=beginSortie(spec,1,-1,null,1);
assert.equal(restart.pilot.level,3);
assert.equal(restart.clear(1,false).bonus,0);
assert.equal(restart.bonus,0);

// Bonus is included only when it actually fits before the final XP cap.
seed([1000,920,998,0]);
const near=beginSortie(spec,1,0,null,0);
assert.deepEqual(near.clear(1,true),{xp:80,bonus:5,credits:100,saved:true,up:true});
assert.deepEqual(near.clear(2,false),{xp:0,bonus:0,credits:20,saved:true,up:false});
assert.equal(near.bonus,5);
const one=beginSortie(spec,2,0,null,0);
assert.equal(one.clear(1,false).xp,2);
assert.equal(one.bonus,0);
assert.equal(career().frames[1].xp,1000);
const prior=career();
for(const map of [-2,-3,-4,-5,-6,8])assert.equal(beginSortie(spec,3,map,null,1),null);
assert.equal(beginSortie(spec,3,2,{},2),null);
assert.deepEqual(career(),prior);

// The workshop must recalculate all roster levels and the selected bonus
// when switching pilots or returning after a sortie. Browsing costs nothing.
const noop=()=>{};
function element(){
 return {
   children:[],style:{setProperty:noop},focus:noop,classList:{toggle:noop},setAttribute:noop,
   append(...nodes){this.children.push(...nodes)},
   get lastElementChild(){return this.children.at(-1)},
   set innerHTML(value){this.children=[{markup:value}]},
   before(node){this.previous=node},
   replaceChildren(){this.children=[]},
   querySelector(){return this}
 }
}
globalThis.document={createElement:element};
globalThis.requestAnimationFrame=fn=>fn();
const nodes={},$=name=>nodes[name]??=element();
const pilots=['lyra','kael','rhea','sol'].map(id=>({...spec,id,name:id,frame:id}));
const bench=makeWorkshop($,pilots,noop,noop,noop);
bench.open(3,false);
const roster=$('benchRoster'),[gap,rate]=roster.previous.children;
assert.deepEqual(roster.children.map(button=>button.lastElementChild.textContent),['LV.6','LV.6','LV.6','LV.1']);
assert.match(gap.textContent,/5레벨/);
assert.equal(rate.textContent,'XP +100%');
roster.children[0].onclick();
assert.equal(rate.textContent,'');
assert.match(gap.textContent,/20%/);
bench.close();
assert.deepEqual(career(),prior);
seed([250,100,0,0]);
bench.open(1,false);
assert.deepEqual(roster.children.map(button=>button.lastElementChild.textContent),['LV.3','LV.2','LV.1','LV.1']);
assert.equal(rate.textContent,'XP +20%');
bench.close();
bench.open(1,true);
assert.equal(rate.textContent,'');
assert.match(gap.textContent,/미지급/);
console.log('Solo catch-up XP: four frames, all level gaps, payout caps, mode isolation and workshop roster passed');
