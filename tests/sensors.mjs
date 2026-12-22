import assert from 'node:assert/strict';
import {contacts,cycle,pickContact,tacticalRadar,projectRadar,nextScale} from '../public/sensors.js';
const unit=(x,z,alive=true)=>({alive,mesh:{position:{x,z}}});
const north=unit(0,-21),east=unit(15,0),west=unit(-30,0),south=unit(0,9),far=unit(0,-35);
const home={x:0,z:0},all=[north,east,west,south,unit(3,-8,false)];
const map=(yaw=0)=>contacts(all,home,yaw,u=>u!==west);
const rows=map();
assert.equal(rows.length,4);
assert.ok(rows[0].y<0&&rows[1].x>0&&rows[2].x<0&&rows[3].y>0);
assert.equal(pickContact(rows,20,0,10).unit,east);
assert.equal(pickContact(rows,-40,0,10).clear,false);
assert.equal(pickContact(rows,41,41,10),null);
assert.equal(cycle(rows,north,-1),south);
assert.equal(cycle(rows,north,1),east);
assert.equal(cycle([],east,1),null);
assert.equal(cycle(contacts([far,north],home,0,()=>true),null,1),north);
assert.equal(cycle(contacts([far,north],home,0,()=>true),north,1),far);
for(const yaw of [Math.PI/2,Math.PI-.01,-Math.PI+.01,-1.6]){
 const r=map(yaw);
 assert.equal(cycle(r,south,1),north);
 assert.equal(cycle(r,east,-1),north);
}
assert.ok(Math.abs(map(Math.PI/2)[1].x)<1e-6);
// A patrol directly behind the first contact remains independently tappable.
const close=contacts([unit(0,-4),unit(0,-5),unit(0,-6)],home,0,()=>true);
for(const hz of [30,60,144]){
 let scale=1.33;
 for(let step=0;step<hz;step++)scale=nextScale(close,scale,1/hz);
 assert.ok(Math.abs(scale-4.73)<.001);
 const spread=projectRadar(close,scale);
 for(let i=0;i<3;i++){
  assert.ok(Math.abs(spread[i].x)<1e-5 && spread[i].y>=-57);
  if(i)assert.ok(spread[i-1].y-spread[i].y>=14.99);
  assert.equal(pickContact(spread,0,spread[i].y,24).unit,close[i].unit)
 }
 for(let step=0;step<hz;step++)scale=nextScale([],scale,1/hz);
 assert.ok(Math.abs(scale-1.33)<.001);
}
const context=new Proxy({},{get:()=>()=>{}});
function surface(){
 return {width:280,height:280,getBoundingClientRect:()=>({left:10,top:10,width:70,height:70}),
 getContext:()=>context,setPointerCapture(){},addEventListener(key,cb){this[key]=cb}}
}
const canvas=surface(),button=surface(),result=[];
let active=true,rotation=0;
const scope=tacticalRadar(canvas,button,(x,y)=>rotation===1?{dx:y,dy:-x}:rotation===-1?{dx:-y,dy:x}:{dx:x,dy:y},
 ()=>active,u=>result.push(u),d=>result.push(d),()=>result.push('tap'));
const send=(el,kind,x=45,y=45,i=1)=>el[kind]({clientX:x,clientY:y,button:0,pointerId:i,pointerType:'touch',preventDefault(){}});
const paint=yaw=>scope.paint(map(yaw),north,home,yaw,[],0,true);
paint(0);
send(canvas,'pointerdown',55,45);paint(Math.PI/2);send(canvas,'pointerup');
assert.equal(result.pop(),east);
for(rotation of [1,-1]){
 paint(0);
 send(canvas,'pointerdown',45,45+10*rotation);
 send(canvas,'pointerup');
 assert.equal(result.pop(),east);
 send(button,'pointerdown');send(button,'pointerup',45,45-22*rotation);
 button.onclick({detail:1});
 assert.equal(result.pop(),-1);
}
rotation=0;
send(canvas,'pointerdown',55,45);send(canvas,'pointermove',45,31);send(canvas,'pointerup',45,31);
assert.equal(result.pop(),north);
send(button,'pointerdown');send(button,'pointerup',46,48);
assert.equal(result.pop(),'tap');
send(button,'pointerdown');send(button,'pointerup',78,45);
assert.equal(result.pop(),1);
send(button,'pointerdown');send(button,'pointerup',47,84);
for(const el of [canvas,button]){
 for(const reason of ['lostpointercapture','pointercancel']){
   send(el,'pointerdown',55,45);send(el,reason);send(el,'pointerup')
 }
 send(el,'pointerdown',55,45);scope.reset();send(el,'pointerup');paint(0);
 send(el,'pointerdown',55,45);active=false;send(el,'pointerup');active=true
}
send(canvas,'pointerdown',55,45);east.alive=false;send(canvas,'pointerup');
assert.deepEqual(result,[]);
// Hold a contact in a zoomed view even when the targets move before release.
scope.paint(close,null,home,0,[],.1,true);
const before=close[1].y;
send(canvas,'pointerdown',45,45+before/2);
scope.paint(close,null,home,0,[],.2,true);
assert.equal(close[1].y,before);
send(canvas,'pointerup');
assert.equal(result.pop(),close[1].unit);
console.log('Radar bearings, rotation, cover, drag selection, swipe and cancellation passed');
