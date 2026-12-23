import assert from 'node:assert/strict';
import {contacts,nextScale,projectRadar,pickContact,tacticalRadar} from '../public/sensors.js';
import {FIELD_RADIUS as R} from '../public/field.js';

const home={x:0,z:0},unit=(x,z)=>({alive:true,mesh:{position:{x,z}}});
const radius=row=>Math.hypot(row.x,row.y);
const near=(a,b,tolerance=1e-6)=>assert(Math.abs(a-b)<tolerance,a+' vs '+b);
const clear=()=>true;
const pilot={x:-R,z:0};
const far=[unit(-R/3,0),unit(R/3,0),unit(R,0)];
const rows=contacts(far,pilot,0,clear);
for(const hz of [30,60,144]){
 let scale=1.33;
 for(let i=0;i<hz;i++)scale=nextScale(rows,scale,1/hz);
 near(scale,54/(2*R),.0001);
 const points=projectRadar(rows,scale);
 for(let j=0;j<3;j++){
   near(points[j].x,18*(j+1),.01);near(points[j].y,0);
   assert.equal(pickContact(points,points[j].x,0,24).unit,far[j])
 }
 const duel=contacts([unit(0,-4),...far],home,0,clear);
 for(let i=0;i<hz;i++)scale=nextScale(duel,scale,1/hz);
 near(scale,4.73,.001);
}
for(const yaw of [0,1.23,Math.PI-.001,-Math.PI+.001]){
 const stack=Array.from({length:5},(_,i)=>unit(25+i*9,0));
 const targets=contacts(stack,pilot,yaw,clear);
 projectRadar(targets,4.73);
 for(const [i,m] of targets.entries()){
   near(m.x/radius(m),Math.cos(yaw));near(m.y/radius(m),-Math.sin(yaw));
   if(i)assert(radius(m)-radius(targets[i-1])>10);
   assert.equal(pickContact(targets,m.x,m.y,24).unit,stack[i])
 }
}
// Read the drawn boundary in radar coordinates (before the canvas CSS scale).
const arcs=[],stack=[];
let turn=0;
const ctx=new Proxy({
 save(){stack.push(turn)},restore(){turn=stack.pop()},rotate(angle){turn+=angle},
 arc(x,y,r,a,b){
   const c=Math.cos(turn),s=Math.sin(turn);
   arcs.push({x:x*c-y*s,y:x*s+y*c,r,a:a+turn,b:b+turn})
 }
},{get:(o,k)=>o[k]??(()=>{})});
const el=()=>({width:280,height:280,getContext:()=>ctx,setPointerCapture(){},
  getBoundingClientRect:()=>({left:0,top:0,width:70,height:70}),
  addEventListener(key,fn){this[key]=fn}});
const canvas=el(),touch=(type,x,y)=>canvas[type]({clientX:35+x*.5,clientY:35+y*.5,
  pointerId:1,button:0,pointerType:'touch',preventDefault(){}});
let chosen;
const scope=tacticalRadar(canvas,el(),(dx,dy)=>({dx,dy}),()=>true,u=>{chosen=u},()=>{},()=>{});
for(const yaw of [0,1.2,-Math.PI/2,Math.PI]){
 for(const phi of [0,.74,Math.PI/2,2.9]){
   const p={x:(R-6)*Math.cos(phi),z:(R-6)*Math.sin(phi)};
   arcs.length=0;scope.paint([],null,p,yaw,[],0);
   const edge=arcs.find(a=>Math.abs(a.r-R*1.33)<1e-5&&a.b-a.a<1);
   assert(edge);near(Math.hypot(edge.x,edge.y),1.33*(R-6));
   const bearing=(edge.a+edge.b)/2;
   near(edge.x+edge.r*Math.cos(bearing),6*1.33*Math.cos(phi-yaw));
   near(edge.y+edge.r*Math.sin(bearing),6*1.33*Math.sin(phi-yaw));
   assert.equal(stack.length,0)
 }
}
arcs.length=0;scope.paint([],null,home,0,[],0);
assert(!arcs.some(a=>a.r>70));
scope.paint(rows,null,pilot,0,[],0);touch('pointerdown',36,0);
scope.paint(contacts(far,pilot,Math.PI/2,clear),null,pilot,Math.PI/2,[],.1);
touch('pointerup',36,0);assert.equal(chosen,far[1]);
console.log('Radar: full diameter, close zoom, dense distant contacts, rotated field edge and held touch passed');
