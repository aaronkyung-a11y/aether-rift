import assert from 'node:assert/strict';
import {Group} from '../public/three.module.js';
import {beginCut,sweep} from '../public/blades.js';
import {blocked,setCity} from '../public/cover.js';

function enemy(x=0,y=0,z=-3,size=1){
 const mesh=new Group();
 mesh.position.set(x,y,z);
 mesh.userData.body={position:{y:0}};
 return {mesh,size,alive:true,posture:{remaining:0}}
}
function attack(kind,foes,height=4,left=false){
 const hero=new Group(),weapon=new Group(),weaponL=new Group();
 hero.add(weapon,weaponL);
 weapon.position.y=weaponL.position.y=height+.023;
 hero.userData={weapon,weaponL,bladeR:{visible:true},bladeFx:{visible:true}};
 const hits=[],sounds=[],sparks=[],cut=beginCut(kind,left);
 const fx={bladeTrail(){},burst:p=>sparks.push(p)};
 const tick=dt=>sweep(cut,dt,hero,foes,fx,'#fff',
  (foe,amount,move,point,meta)=>hits.push({foe,amount,move,point,...meta}),s=>sounds.push(s));
 return {hero,cut,hits,sparks,sounds,tick}
}

const rates=[30,45,60,75,90,144];
for(const hz of rates){
 const dt=1/hz;
 // Opponents cross between samples. A third mech travels alongside the
 // moving blade at a constant safe distance, even as their paths overlap.
 for(const kind of ['slash','double','rush','fury','finish']){
   const first=enemy(),second=enemy(),parallel=enemy(),gone=enemy();
   gone.alive=false;
   const {hero,cut,hits,sounds,tick}=attack(kind,[second,first,parallel,gone],4,true);
   if(kind==='double')cut.base=535; // close counter
   const mid=Math.floor((cut.open+cut.close)*hz/2)+.5;
   for(let i=1;cut.age<=cut.total;i++){
     const u=Math.max(-.5,Math.min(.5,i-mid));
     hero.position.x=4*u;
     first.mesh.position.x=-4*u;
     second.mesh.position.x=-4*u;
     parallel.mesh.position.x=hero.position.x-2;
     tick(dt)
   }
   const label=kind+' '+hz+'Hz';
   assert.equal(sounds.length,1,label);
   assert.equal(hits.length,2,label);
   assert.equal(new Set(hits.map(h=>h.foe)).size,2,label);
   for(const h of hits){
     assert.ok(h.foe===first||h.foe===second,label);
     assert.equal(h.amount,cut.base);
     assert.equal(h.move,kind);
     assert.ok(Math.abs(h.point.x+.4475)<.0002,label+' armour surface');
     assert.ok(Math.abs(h.age-(mid-1.205/8)*dt)<.00001,label+' first overlap');
     assert.equal(h.side,-1);
     assert.ok(h.normal.x<-.99999,label+' outward normal')
   }
 }
 for(const [boundary,from,to,count] of [['open',0,4,0],['open',-3,3,0],
                                         ['close',-3,3,1],['close',-5,0,0]]){
   const {hero,cut,hits,tick}=attack('slash',[enemy()]);
   hero.position.x=from;
   tick(cut[boundary]-.75*dt);
   hero.position.x=to;
   tick(dt);
   assert.equal(hits.length,count,boundary+' '+from+' -> '+to+' '+hz+'Hz')
 }
 // Neither the old nor new target position is at blade height.
 const jumper=enemy(0,-4);
 const air=attack('rush',[jumper]);
 air.tick(.24);jumper.mesh.position.y=6;air.tick(dt);
 assert.equal(air.hits.length,1,'vertical crossing '+hz);
 const [cap]=air.hits;
 assert.ok(Math.abs(cap.age-(.24+dt*(8-5.58-1.205)/10))<.00001);
 assert.ok(Math.abs(cap.point.y-3.845)<.0002&&cap.normal.y>.99999,'upper cap '+hz);

 // Move the same wrist along a fixed angular trajectory at every rate.
 // At 30 Hz the two adjacent samples both miss, even with radius padding.
 const tip=4.49,reach=tip+1.205,when=.15,omega=54;
 const near=enemy(0,0,-(reach-.0002)),far=enemy(0,0,-(reach+.0002));
 const arc=attack('slash',[far,near]);
 for(let i=1;arc.cut.age<arc.cut.close;i++){
   arc.hero.userData.weapon.rotation.y=Math.max(-1.44,Math.min(1.44,(i*dt-when)*omega));
   arc.tick(dt)
 }
 assert.equal(arc.hits.length,1,'tip graze '+hz);
 const [graze]=arc.hits;
 assert.equal(graze.foe,near);
 const d=-near.mesh.position.z;
 const angle=Math.acos((d*d+tip*tip-1.205**2)/(2*d*tip));
 assert.ok(Math.abs(graze.age-(when-angle/omega))<.000003,'arc timing '+hz);
 assert.ok(Math.abs(Math.hypot(graze.point.x,graze.point.z+d)-1.05)<.00001);
 assert.ok(Math.abs(Math.hypot(graze.point.x-tip*Math.sin(angle),graze.point.z+tip*Math.cos(angle))-.155)<.0002);
 assert.equal(graze.side,1);

 // Shift an even briefer graze relative to frame boundaries. The two
 // hulls straddle the exact tip range, so widening the hitbox fails.
 for(let phase=0;phase<50;phase++){
   const center=.138+phase*.00037;
   const inside=enemy(0,0,-(reach-.00001)),outside=enemy(0,0,-(reach+.00001));
   const a=attack('slash',[outside,inside]);
   for(let i=1;a.cut.age<a.cut.close;i++){
     a.hero.userData.weapon.rotation.y=Math.max(-1.44,Math.min(1.44,(i*dt-center)*omega));
     a.tick(dt)
   }
   assert.equal(a.hits.length,1,'brief graze '+[hz,phase]);
   assert.equal(a.hits[0].foe,inside)
 }

 // Both hands reach the same enemy within one tick, right a little sooner.
 // The enemies are in reverse order to check chronological dispatch.
 const early=enemy(-.25),late=enemy(.25);
 const twins=attack('double',[late,early]);
 const {weapon,weaponL}=twins.hero.userData;
 weapon.position.x=-2;weaponL.position.x=-2.04;
 twins.tick(.16);
 weapon.position.x=2;weaponL.position.x=1.96;
 twins.tick(dt);
 assert.deepEqual(twins.hits.map(h=>h.foe),[early,late]);
 assert.deepEqual(twins.hits.map(h=>h.side),[1,1]);
 assert.ok(twins.hits[0].age<twins.hits[1].age)
}

// A moving target may enter the simulation during a cut. Its unobserved
// path before the current position is never a source of damage.
{
 const newcomer=enemy(),active=[];
 const a=attack('slash',active);
 a.hero.position.x=-3;a.tick(.13);
 active.push(newcomer);a.hero.position.x=3;a.tick(1/60);
 assert.equal(a.hits.length,0);
 active.pop();a.tick(1/60);
 active.push(newcomer);a.hero.position.x=-3;a.tick(1/60);
 assert.equal(a.hits.length,0,'do not reuse stale history');
 a.hero.position.x=0;a.tick(1/60);assert.equal(a.hits.length,1)
}
// When the hit window opens on a penetrating sword, choose the near side
// of the skin, and never extend an unlit steel tip to the powered reach.
{
 const a=attack('slash',[enemy(),enemy(0,0,-5)]);
 a.hero.userData.bladeR.visible=false;
 a.tick(.067);a.tick(.031);
 assert.equal(a.hits.length,1);
 const [hit]=a.hits;
 assert.equal(hit.age,a.cut.open);
 assert.ok(Math.abs(hit.point.z+1.95)<.001&&hit.normal.z>.9999)
}

// The District 9 barrier at (-17,1) has a 4.8 m roof.
setCity(true);
for(const hz of rates){
 for(const [base,targetY,bladeHeight,collapsed,count] of [
   [0,0,4,false,0], [4.8,4.8,4,false,1], [4.8,0,4,false,0],
   [3.6,0,2.6,false,1], [3.6,0,2.6,true,0]
 ]){
   const foe=enemy(-17,targetY,-1.1);
   if(collapsed){foe.posture.remaining=1;foe.mesh.userData.body.position.y=-1.45}
   const {hero,hits,sparks,tick}=attack('double',[foe],bladeHeight);
   hero.position.set(-17,base,3.3);
   while(tick(1/hz)){}
   assert.equal(hits.length,count,'roof '+[base,targetY,bladeHeight,collapsed,hz]);
   assert.equal(sparks.length,base===0?1:0,'no duplicate wall sparks');
   for(const {point} of hits)assert.equal(blocked(point,point),false,'impact inside roof')
 }
 // The blade rises through roof height as a mech passes the far lip
 // (z = .175) at 6 m/s and strafes out of range at 10 m/s. At clearance
 // its lower cap is 5 mm inside or outside the lateral reach. Before
 // clearance any overlap is hidden. After, the brief opening must count.
 const roof=4.8,reachAtLip=Math.sqrt(1.205**2-1.18**2);
 for(let phase=0;phase<50;phase++){
   const clear=.138+phase*.00037;
   const inside=enemy(),outside=enemy();
   const a=attack('slash',[outside,inside]);
   a.hero.position.set(-17,1.5,3.3);
   for(let i=1;a.cut.age<a.cut.close;i++){
     const t=i/hz-clear,x=-17+reachAtLip+10*t;
     inside.mesh.position.set(x-.005,roof,.175-6*t);
     outside.mesh.position.set(x+.005,roof,.175-6*t);
     a.hero.userData.weapon.position.y=roof-1.5+.023+t;
     a.tick(1/hz)
   }
   const label='moving roof crossing '+[hz,phase];
   assert.equal(a.sparks.length,1,label);
   assert.equal(a.hits.length,1,label);
   const [hit]=a.hits;
   assert.equal(hit.foe,inside,label);
   assert.ok(hit.age>=clear&&hit.age-clear<.00001,label);
   assert.equal(blocked(hit.point,hit.point),false,label)
 }

 // Both endpoint poses miss the building. The blade crosses the barrier
 // mid-tick, so clipping only the endpoints would miss the scrape.
 const {hero,tick,sparks,hits}=attack('rush',[enemy(-17,0,-1.1)]);
 hero.position.set(-13,0,3.3);tick(.23);
 hero.position.x=-21;tick(1/hz);
 assert.equal(sparks.length,1);
 assert.equal(hits.length,0);

 // The same angular sweep scrapes at street level and hits above the lip.
 // Both endpoint poses are clear, the intervening arc must test the roof.
 for(const base of [0,.95]){
   const a=attack('slash',[enemy(-17,0,-1.1)]);
   a.hero.position.set(-17,base,4);
   a.hero.userData.weapon.rotation.y=-1.27;a.tick(.12);
   a.hero.userData.weapon.rotation.y=1.27;a.tick(1/hz);
   assert.equal(a.sparks.length,base?0:1,'rotating scrape '+hz);
   assert.equal(a.hits.length,base?1:0,'rotating blade versus roof '+hz);
   if(base)assert.ok(a.hits[0].point.y>4.8)
 }
}
// At the east corner the pilot can see the target but the outstretched
// guard is embedded in the wall. Moving it 0.3 m right frees the blade.
for(const [gripX,count] of [[-14.65,0],[-14.35,1]]){
 const foe=enemy(-14.1,0,-1.2);
 const {hero,tick,hits}=attack('slash',[foe]);
 hero.position.set(-13,0,2.8);
 hero.userData.weapon.position.set(gripX+13,4.023,-1.2);
 assert.equal(blocked(hero.position.clone().setY(3.99),foe.mesh.position.clone().setY(4)),false);
 while(tick(1/75)){}
 assert.equal(hits.length,count,'guard occlusion '+gripX)
}
setCity(false);
const boss=attack('slash',[enemy(0,0,-3,2.48)]);
boss.hero.position.y=10;
while(boss.tick(1/90)){}
assert.equal(boss.hits.length,1,'a high pilot can reach the upper hull of a tall boss');
console.log('Blade contacts passed for angular grazes, first impact, moving hulls, windows, cover and roofs at '+rates.join('/')+' Hz');
