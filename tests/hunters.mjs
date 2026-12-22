import assert from 'node:assert/strict';
import {hunterSpec,decideHunter} from '../public/hunters.js';

const v=Object.freeze({x:0,z:0}),rest=Object.freeze({v});
const enemy=(type,cycle=0,hp=100)=>Object.freeze({type,cycle,hp,max:100});
const types=[6,7,8,9];
const rivals=types.map((_,i)=>hunterSpec(i));
assert.deepEqual(rivals.map(r=>r.type),types);
assert.equal(new Set(rivals.map(r=>r.name)).size,4);
assert.equal(rivals[0].hp,1500);
for(let k=0;k<160;k++){
  const r=hunterSpec(k),next=hunterSpec(k+4);
  assert.ok(r.range>=18&&r.range<=24);
  assert.equal(next.name,r.name);
  assert.ok(r.hp<=next.hp&&next.hp<=2400);
  r.hp=0;
  assert.ok(hunterSpec(k).hp>0);
}

// At launch the sword is a physical threat. At altitude or outside its
// actual envelope, the same frame must change its attack before wind-up.
assert.deepEqual(rivals.map(r=>decideHunter(enemy(r.type),rest,r.range).attack),[3,1,2,0]);
assert.equal(decideHunter(enemy(6),rest,31).attack,0);
assert.equal(decideHunter(enemy(7),rest,5).attack,0);
assert.equal(decideHunter(enemy(7),rest,25).attack,1);
assert.equal(decideHunter(enemy(8,3),rest,18).attack,0);
assert.equal(decideHunter(enemy(8,3),{v,charge:.7},18).attack,2);
assert.equal(decideHunter(enemy(9,2),{dashing:true},18).attack,0);
assert.ok(decideHunter(enemy(6),{v,fort:2},19).strafe>decideHunter(enemy(6),rest,19).strafe);
assert.ok(decideHunter(enemy(6,1),{hot:1},19).ideal<decideHunter(enemy(6,1),rest,19).ideal);

for(const type of types)for(const cycle of [0,1,2,3,4,35]){
  for(const hp of [35,90])for(const dist of [0,2,4,9,14,24,38,77]){
    for(const level of [0,1,2])for(const alt of [0,3.2,3.9,8.5]){
      const e=enemy(type,cycle,hp);
      const pick=decideHunter(e,rest,dist,level,alt);
      assert.deepEqual(pick,decideHunter(e,rest,dist,level,alt));
      const {attack,wait,cooldown,speed,ideal,strafe}=pick;
      assert.ok(Number.isInteger(attack)&&attack>=0&&attack<=3);
      assert.ok(wait>=[.53,.82,.9,.74][attack]);
      assert.ok(cooldown>=.5);
      if(attack===3)assert.ok(cooldown>.39+.47&&type===6&&dist<27&&alt<3.2);
      if(attack===2)assert.ok(alt<3.9);
      assert.ok(ideal>=5&&ideal<=26&&strafe>=0&&strafe<=1&&speed>0);
      assert.ok(strafe*speed<=dist*1.5+1e-8);
      assert.ok(speed*Math.hypot(Math.min(1,Math.abs(dist-ideal)/7),strafe)<12.5);
    }
  }
}
console.log('Four hunter tactics, ranges, telegraphs and tracking limits passed');
