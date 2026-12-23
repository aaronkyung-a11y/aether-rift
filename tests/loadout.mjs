// Exercise the live weapon paths with the same saved loadout the workshop uses.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fit} from '../public/career.js';
import {TIMED} from '../public/sprint.js';
import {TRAINING} from '../public/chain.js';
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
const mock=read('./battle.mjs').match(/let noop=[\s\S]*?(?=const prog=)/)[0];
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
globalThis.devicePixelRatio=1;
await import('data:text/javascript,'+encodeURIComponent(mock));
const ui=read('../public/ui.js');
const game=read('../public/game.js').replaceAll("from './","from '"+new URL('../public/',import.meta.url).href);
const sim=await import('data:text/javascript,'+encodeURIComponent([game,ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted')),`
 cpu={};audio.start=audio.mode=audio.sfx=audio.contact=audio.thrust=audio.stop=()=>{};
 export {s,pilot,pilots,hostiles,bladeHit,fire,rail,center,blocked,playerCenter};
 export function enter(id,map,enabled){
   start({...pilots[id],crit:0},id,1,map,null,1,enabled);
   if(mode==='sync')engage();
   for(const e of hostiles){
     e.hp=e.max=10000;e.posture.capacity=1e6;
   }
   lock(hostiles[0]);hero.updateMatrixWorld(true)
 }
`].join('\n')));
await sim.ready;
function enter(id,weapon,map=0,enabled=true){
 assert.ok(fit(id,weapon,0));
 sim.enter(id,map,enabled);
 assert.equal(!!sim.pilot.alternate,!!weapon&&enabled&&map>=0);
 return sim.hostiles
}
const damage=e=>e.max-e.hp;

for(const alt of [0,1]){
 // One swing may reach two targets, yet only one finisher can score.
 const [a,b]=enter(0,alt);
 const hp=sim.s.hp=sim.pilot.hp-200;
 for(let i=1;i<=3;i++){
   sim.s.gcd=0;sim.fire();
   assert.equal(sim.s.cut.ordinal,i);
   sim.bladeHit(a,sim.s.cut.base,i===3?'double':'slash',sim.center(a));
   if(i===1)assert.equal(damage(a),Math.round(155*(alt?.88:1)));
   if(i<3)assert.equal(sim.s.hp,hp);
 }
 sim.bladeHit(b,sim.s.cut.base,'double',sim.center(b));
 assert.equal(sim.s.finishes,1);
 assert.equal(sim.s.hp,hp+(alt?Math.round(sim.pilot.hp*.05):0));

 // At 55m the two side lanes can no longer overlap the centre rail.
 const rail=enter(1,alt);
 const side=55*Math.tan(.11);
 rail.forEach((e,i)=>e.mesh.position.set([0,-side,side][i],0,-42));
 sim.s.charge=1;sim.rail();
 const full=473*1.18;
 assert.deepEqual(rail.map(damage),(alt?[.56,.38,.38]:[1,0,0]).map(f=>Math.round(full*f)));

 const [primary,near,far]=enter(2,alt);
 near.mesh.position.copy(primary.mesh.position);near.mesh.position.x+=5.5;
 far.mesh.position.copy(primary.mesh.position);far.mesh.position.x-=6.5;
 sim.fire();
 assert.equal(sim.s.gcd,sim.pilots[2].interval*(alt?2:1));
 assert.equal(damage(primary),alt?44:25);
 assert.equal(damage(near),alt?25:0);
 assert.equal(damage(far),0);

 const [main,second,third]=enter(3,alt);
 second.mesh.position.copy(main.mesh.position);second.mesh.position.x+=23;
 third.mesh.position.copy(main.mesh.position);third.mesh.position.x-=25;
 sim.fire();
 assert.equal(damage(main),alt?54:84);
 assert.equal(damage(second),alt?54:0);
 assert.equal(damage(third),0);

}
const [main,other]=enter(3,1);
other.mesh.position.x=-35;
sim.hostiles[2].alive=false;sim.fire();
assert.equal(damage(main),2*Math.round(42*.88));
assert.equal(damage(other),0);

// Alternate fire must respect a low, solid battery between two nearby units.
for(const id of [2,3]){
 const [a,b,c]=enter(id,1,3);
 a.mesh.position.set(8,0,26.5);b.mesh.position.set(8,0,31.5);c.alive=false;
 assert.ok(!sim.blocked(sim.playerCenter(),sim.center(a)));
 assert.ok(sim.blocked(sim.center(a),sim.center(b)));
 sim.fire();
 assert.ok(damage(a)>0);assert.equal(damage(b),0);
}
enter(0,1,TRAINING);enter(2,1,TIMED);enter(3,1,0,false);
console.log('Workshop: four alternate weapon paths, standard fire controls, cover and mode isolation passed');
