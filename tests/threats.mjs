import assert from 'node:assert/strict';
import {Vector3} from '../public/three.module.js';
import {blocked,setCity} from '../public/cover.js';
import {nextThreat} from '../public/threats.js';

const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const feet=v(),chest=v(0,3.99);
const center=e=>e.mesh.position.clone().add(v(0,3.99));
const salvo=e=>e.targets||[e.aim.clone().setY(.08)];
const socket=point=>({getWorldPosition:out=>out.copy(point)});
function enemy(attack,tele=.4,x=0,z=-15){
 return {mesh:{position:v(x,0,z),userData:{}},aim:chest.clone(),attack,tele,wait:1,hp:200,alive:true}
}
function threat(hostiles=[],vents=[],shocks=[],zone=0){
 return nextThreat(hostiles,vents,shocks,zone,feet,chest,center,salvo,blocked)
}
const move=(x=0,y=0,z=0)=>{feet.set(x,y,z);chest.set(x,3.99+y,z)};
assert.equal(threat(),null);
for(const invalid of [{alive:false},{hp:0},{attack:0},{tele:0},{tele:1.1},{aim:null},{wait:Infinity},{stun:.2},{breakTime:.2},{posture:{remaining:.2}}]){
 assert.equal(threat([{...enemy(1),...invalid}]),null)
}
const beam=enemy(1);
assert.deepEqual(threat([beam]),{kind:'beam',source:center(beam),remaining:.4,duration:1,owner:beam});
move(1.65);
assert.equal(threat([beam]),null,'normal beam edge');
beam.big=true;
assert.equal(threat([beam]).kind,'beam');
move(2.35);
assert.equal(threat([beam]),null,'heavy beam edge');
move(0,0,-16);
assert.equal(threat([beam]),null,'behind the gun');
move(0,0,21);
assert.equal(threat([beam]),null,'beyond maximum reach');
beam.tele=.491;
assert.equal(threat([beam]).kind,'beam','tracking before commitment');
beam.tele=.49;
assert.equal(threat([beam]),null);
move(0,3,0);
assert.equal(threat([beam]),null,'above its trajectory');
move(5,0,-10);
assert.equal(threat([beam]),null);
beam.mesh.userData.muzzle=socket(v(7.5,3.99,-15));
assert.equal(threat([beam]).kind,'beam','test the real muzzle line, not center of mass');
move();

const battery=enemy(2);
assert.equal(threat([battery]).kind,'salvo');
move(6.7);
assert.equal(threat([battery]),null);
battery.targets=[v(0,.08),v(-10,.08),v(10,.08)];
assert.equal(threat([battery]).owner,battery,'outer splash zone');
move(-10,3.9);
assert.equal(threat([battery]),null);
move(20);
battery.tele=.621;
assert.equal(threat([battery]).kind,'salvo');
battery.tele=.62;
assert.equal(threat([battery]),null,'moved clear after tracking ceased');
move();

const rush=enemy(3);
move(4.74);
assert.equal(threat([rush]).kind,'rush');
move(4.75);
assert.equal(threat([rush]),null);
move(0,3.2);
assert.equal(threat([rush]),null);
move(0,0,6);
assert.equal(threat([rush]),null,'past the end of the dash');
rush.tele=.7;
assert.equal(threat([rush]).kind,'rush');
move();
rush.mesh.position.z=-36;
rush.tele=.45;
assert.equal(threat([rush]),null,'capped reach');

const vent={time:.21,at:v(0,.145),r:4.2};
assert.equal(threat([], [vent]),null);
assert.equal(threat([], [vent],[],2).kind,'lava');
move(0,4.5);
assert.equal(threat([], [vent],[],2),null);
assert.equal(threat([], [vent],[],5).kind,'storm');
move(4.2);
assert.equal(threat([], [vent],[],5),null);
move();
assert.equal(threat([], [{...vent,time:-.12}],[],5),null);
assert.equal(threat([enemy(1,.26),enemy(2,.14)], [vent],[],5).kind,'salvo');
assert.equal(threat([enemy(3,.21)], [vent],[],2).owner,vent,'stable priority on a tie');

const boss=enemy(4,.3,0,-10);
assert.equal(threat([boss]).kind,'shock');
assert.ok(Math.abs(threat([boss]).remaining-.95)<1e-5);
assert.equal(threat([boss,enemy(1,.46)]).kind,'beam','the beam lands before the expanding shock');
const ring={age:.2,at:v(0,.1,-10),source:boss};
const after={...ring,age:-.56,delayed:true};
boss.alive=false;
const first=threat([boss],[],[after,ring]);
assert.equal(first.owner,ring);
assert.ok(Math.abs(first.remaining-.45)<1e-6);
ring.hit=true;
assert.equal(threat([],[],[ring,after]).owner,after);
assert.ok(Math.abs(threat([],[],[after]).remaining-1.21)<1e-6);
move(0,2.05);
assert.equal(threat([],[],[after]),null,'above wave');
move(0,0,9);
assert.equal(threat([],[],[after]),null,'outside wave reach');
move();
for(const hz of [30,60,90,144]){
 let prev=Infinity;
 for(let i=0;i<=2*hz;i++){
   const age=-.76+i/hz;
   const due=threat([],[],[{...after,age}]);
   if(age>=.65)assert.equal(due,null);
   else{
     assert.ok(due.remaining<prev&&due.remaining<=due.duration);
     prev=due.remaining
   }
 }
}

setCity(true);
try{
 move(-14,0,19);
 for(let attack=1;attack<=4;attack++){
   assert.equal(threat([enemy(attack,.8,-14,4)]),null,'occluded enemy')
 }
 assert.equal(threat([],[],[{age:-.2,at:v(-14,.1,4)}]),null,'occluded ring');
 const hidden=enemy(2,.34,-14,22);
 hidden.mesh.userData.mortars=[socket(v(-14,4,2))];
 assert.equal(threat([hidden]),null,'mortar behind a wall');
 hidden.mesh.userData.mortars=[socket(v(-14,4,21))];
 assert.equal(threat([hidden]).kind,'salvo');
 hidden.targets=[v(-14,.08,15)];
 assert.equal(threat([hidden]),null,'blast behind cover')
}finally{setCity(false)}
move();
const entities=[enemy(1,.4),enemy(2,.3),enemy(3,.2),enemy(4,.1)];
const snapshot=JSON.stringify([entities,feet,chest,vent,after]);
for(let i=0;i<50;i++){
 const pick=threat(entities,[vent],[after],5);
 assert.equal(pick.owner,entities[2],'dash starts before the vent and shock reach this position')
}
assert.equal(JSON.stringify([entities,feet,chest,vent,after]),snapshot);
console.log('Threat priority, locked aim, muzzle offset, dash reach, splash zones, Metro cover and double shocks at 30–144 Hz passed');
