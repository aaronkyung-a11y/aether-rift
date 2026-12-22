import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from '../public/three.module.js';
import {drawBearings,noteHit} from '../public/bearings.js';

const player=new Vector3(6,3,7),front=new Vector3(6,18,-3);
const camera=new PerspectiveCamera();
function aim(yaw,pitch=.18){
 camera.rotation.set(-pitch,-yaw,0,'YXZ');
 camera.updateMatrixWorld()
}
function close(actual,expected){
 assert.ok(Math.abs(actual-expected)<1e-6,actual+' != '+expected)
}

// Record the rendered tips in screen pixels, including canvas transforms.
function render(hits,time=0,soft=false,width=1280,height=720){
 const marks=[];
 let mark;
 const ctx={
   canvas:{width,height},
   save(){mark={points:[],arcs:0}},
   translate(x,y){mark.x=x;mark.y=y},
   rotate(angle){mark.angle=angle},
   scale(x,y){assert.equal(x,y);mark.scale=x},
   beginPath(){},closePath(){},stroke(){},
   arc(){mark.arcs++},
   moveTo(){},
   lineTo(x,y){
     const {scale,angle}=mark,s=Math.sin(angle),c=Math.cos(angle);
     mark.points.push([mark.x+scale*(x*c-y*s),mark.y+scale*(x*s+y*c)])
   },
   fill(){mark.opacity=this.globalAlpha},
   restore(){marks.push(mark)}
 };
 drawBearings(ctx,hits,time,camera,soft);
 return marks
}
function direction(mark,x,y){
 const [tx,ty]=mark.points[0],dx=tx-mark.x,dy=ty-mark.y,r=Math.hypot(dx,dy);
 close(dx/r,x);close(dy/r,y)
}
aim(0);
const hits=[];
for(const origin of [undefined,null,player,{x:6,y:22,z:7},{x:5,z:NaN}]){
 noteHit(hits,0,145,player,origin)
}
for(const damage of [0,-1,NaN])noteHit(hits,0,damage,player,front);
assert.deepEqual(render(hits),[],'no cue for hazards, vertical coincidence or zero damage');

const source=front.clone();
noteHit(hits,0,87,player,source);
source.x=25;
direction(render(hits)[0],0,-1);
camera.position.set(8,30,10);
aim(Math.PI/2,.825);
direction(render(hits)[0],-1,0);
aim(-Math.PI/2,-.21);
direction(render(hits)[0],1,0);
aim(Math.PI);
direction(render(hits)[0],0,1);
aim(.13);
direction(render(hits)[0],-Math.sin(.13),-Math.cos(.13));

aim(0);
const shots=[];
noteHit(shots,0,82,player,front,new Vector3(-31,2,0));
noteHit(shots,.2,94,player,{x:6.1,z:22});
noteHit(shots,.25,108,player,{x:5.9,z:22});
assert.equal(shots.length,2,'rear wrap merges, sides remain independent');
const [right,rear]=render(shots,.25);
direction(right,1,0);
assert.ok(rear.opacity>right.opacity);
assert.equal(render(shots,.65).length,1);
assert.equal(render(shots,.92).length,0);
assert.equal(shots.length,0);
for(let j=0;j<8;j++)noteHit(shots,1,30,player,null,{x:Math.cos(j*.78),z:Math.sin(j*.78)});
assert.equal(render(shots,1).length,4,'bounded simultaneous indicators');

const [normal]=render(hits),[soft]=render(hits,0,true);
assert.ok(soft.opacity<normal.opacity&&soft.arcs<normal.arcs);
assert.deepEqual(soft.points,normal.points);
for(const hz of [24,60,144]){
 const list=hits.slice();
 let prior=1;
 for(let i=0;i<=hz;i++){
   const [mark]=render(list,i/hz);
   assert.equal(!!mark,i/hz<.64);
   if(mark){assert.ok(mark.opacity<=prior);prior=mark.opacity}
 }
}
for(const [w,h] of [[568,320],[844,390],[1266,585],[1440,900],[680,840]]){
 for(let i=0;i<72;i++){
   aim(i*Math.PI/36);
   const [mark]=render(hits,0,false,w,h);
   for(const [x,y] of mark.points){
     assert.ok(x>w*.29&&x<w*.71&&y>h*.24&&y<h*.75,'clear HUD and controls');
     assert.ok(Math.hypot(x-w*.5,y-h*.43)>Math.min(w,h)*.13,'clear reticle '+[x,y,i,w,h])
   }
 }
}
console.log('Incoming hit bearings passed for camera turns, crossfire, fade, light effects and viewport sizes');
