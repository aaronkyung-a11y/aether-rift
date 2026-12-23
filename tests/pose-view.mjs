import assert from 'node:assert/strict';
import {createMech} from '../public/mech.js';
import {poseView} from '../public/pose-view.js';

const expected=[
 ['왼손 베기','오른손 베기','낙성참'],
 ['최대 충전','포신 반동','자세 회복'],
 ['왼쪽 포신 · 1발','오른쪽 포신 · 4발','오른쪽 포신 · 10발'],
 ['드론 전개','동시 사격','관통 레이저']
];
for(const [index,type] of [0,1,4,5].entries()){
 function make(){
   const rig=createMech(type),u=rig.userData;
   rig.removeFromParent();u.assemble(1);
   const view=poseView(rig,index,.083);
   function snapshot(){
     rig.updateMatrixWorld(true);
     const sample=[u.neck,u.torso,...u.arms,...u.arms.map(a=>a.userData.elbow),
       ...(!index?[u.weaponL,u.weapon]:index===3?[u.podL,u.podR]:[u.muzzleL,u.muzzle])];
     const values=sample.flatMap(o=>o.matrixWorld.toArray());
     assert(values.every(Number.isFinite));
     assert(view.flash>=0&&view.flash<=1);
     assert.equal(rig.position.lengthSq(),0);
     return [view.label,view.phase,view.flash,...values]
   }
   return {view,u,snapshot}
 }
 const {view,u,snapshot}=make();
 for(const title of [...expected[index],expected[index][0]]){
   view.capture();
   assert.equal(view.label,title);
   if(!index){
     assert.equal(u.bladeFx.visible,title!=='오른손 베기');
     assert.equal(u.bladeR.visible,title!=='왼손 베기')
   }else if(index===2||title==='포신 반동'||title==='동시 사격')assert(view.flash>0);
   const still=snapshot();view.advance(0);assert.deepEqual(snapshot(),still)
 }
 let reference;
 for(const rate of [30,60,144]){
   const run=make(),sequence=[];
   for(let tick=1;tick<=rate*3;tick++){
     run.view.advance(1/rate);
     if(tick%(rate/6)===0)sequence.push(run.snapshot())
   }
   if(reference)assert.deepEqual(sequence,reference);
   else reference=sequence
 }
}
console.log('Hangar: four live rigs, 12 captures, stills and loop boundaries at 30/60/144Hz');
