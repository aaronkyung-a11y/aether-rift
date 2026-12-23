// Moving races and their stationary seats belong to the existing plate
// batches. Their centres come from the rig, including the wider siege yoke.
export function jointHardware({root,neck,type,bake,metal,nickel,graphite,colors}){
 const {enamel,shade,gold,rim,ink,jewel}=colors;
 const torso=neck.parent,heavy=type===1;
 // Each row specifies the finish leading to the next cross section. Shared
 // indices keep a turned surface smooth and the steps between finishes sharp.
 function loft(node,side,count,rows,point){
   const loops=rows.map((row,i)=>Array.from({length:row[2]===0?1:count},(_,j)=>{
     const angle=2*Math.PI*j/count;
     const [x,y,z]=point(row,Math.sin(angle),Math.cos(angle),j,i);
     return [side*x,y,z]
   }));
   for(let i=1;i<rows.length;i++){
     const ix=[];
     for(let j=0;j<count;j++){
       const k=(j+1)%count;
       if(loops[i].length===1)ix.push(j,k,count);
       else ix.push(j,k,k+count,j,k+count,j+count)
     }
     bake(node,rows[i-1][0],loops[i-1].concat(loops[i]),side<0?ix.reverse():ix)
   }
 }
 // The throat seal dips towards the chin. A smaller bevel turns with the
 // helmet inside it, leaving the collar free to stay level when aiming.
 const home=neck.position;
 loft(torso,1,16,[
   [ink,-.09,.447],[shade,-.045,.431],[gold,.02,.399],
   [rim,.051,.395],[metal,.063,.371],[ink,.058,.303],[null,-.029,.283]
 ],([,h,r],s,c)=>[home.x+r*s,home.y+h-.056*c,home.z+r*c]);
 loft(neck,1,16,[
   [graphite,-.092,.26],[nickel,.009,.293],[ink,.028,.29],
   [gold,.058,.27],[metal,.084,.28],[null,.139,.231]
 ],([,h,r],s,c)=>[r*s,h,r*c]);

 for(const side of [-1,1]){
   const arm=root.getObjectByName('arm'+side),elbow=arm.getObjectByName('elbow'+side);
   const shoulder=arm.position,pivot=elbow.position;
   // Socket on the chest, with a cupped mouth around the shoulder pivot.
   // Leave the independent bell pauldron clear for raising and folding.
   const reach=side*shoulder.x;
   loft(torso,side,14,[
     [ink,-.39,.256],[metal,-.278,.314],[shade,-.219,.343],
     [gold,-.14,.341],[rim,-.106,.326],[graphite,-.093,.307],[ink,-.119,.251],[null,-.16,0]
   ],([,x,r],s,c)=>[reach+x,shoulder.y+r*c,shoulder.z+r*s]);
   // A rounded bearing follows the humerus even during a high reach,
   // when the old flat end of the spindle would otherwise be exposed.
   loft(arm,side,12,[
     [graphite,.076,.278],[ink,-.121,.303],[metal,-.245,.292],
     [graphite,-.314,.256],[ink,-.366,.227],[null,-.385,0]
   ],([,x,r],s,c)=>[x,r*c,-r*s]);
   // Turned compression sleeve under the lip of the floating bell.
   loft(arm,side,12,[
     [ink,-.555,.256],[metal,-.512,.297],[gold,-.473,.31],
     [ink,-.443,.307],[nickel,-.402,.295],[graphite,-.377,.307],[null,-.237,.281]
   ],([,y,r],s,c)=>[.09+r*s,y,.01+r*c]);
   // The ferrules follow the spindle through twist as well as flexion.
   // The short throat above the spindle stays fixed to the humerus.
   loft(arm,side,12,[
     [ink,.13,.193],[graphite,.201,.221],[nickel,.239,.216],[null,.274,.187]
   ],([,y,r],s,c)=>[side*pivot.x+r*s,pivot.y+y,pivot.z-.021+r*c]);
   loft(elbow,side,14,[
     [ink,-.194,.22],[metal,-.146,.246],[nickel,-.109,.246],
     [ink,-.09,.233],[nickel,.09,.233],[metal,.109,.246],
     [ink,.146,.246],[null,.202,.222]
   ],([,x,r],s,c)=>[x,r*c,r*s]);

   // Asymmetric elbow defence. The long point seats in the outer ridge
   // of the vambrace. The lower return rotates with it around the fork.
   const tip=heavy?-.354:type===4?-.301:-.327;
   const edge=[[.211,0],[.176,.117],[.091,.191],[-.049,.218],
     [-.153,.165],[-.249,.063],[tip,-.068],[-.177,-.176],
     [-.061,-.212],[.067,-.201],[.136,-.145],[.179,-.076]];
   loft(elbow,side,edge.length,[
     [ink,.179,.87],[shade,.23,1.035],[gold,.267,1],
     [rim,.293,.927],[enamel,.302,.869],[shade,.324,.694],
     [ink,.329,.586],[metal,.321,.468],[nickel,.343,.382],
     [ink,.346,.325],[jewel,.344,.24],[null,.35,0]
   ],([,x,r],s,c,j,i)=>{
     const [y,z]=edge[j];
     if(i<6)return [x,y*r,z*r];
     // Inlaid key and its milled hexagonal recess turn with the forearm.
     const bevel=(i>=7&&j%2) ? .866 : 1;
     return [x,.209*r*c*bevel,.209*r*s*bevel*(i>=10?.32:1)]
   });
 }
}
