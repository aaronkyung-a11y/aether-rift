import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from '../public/three.module.js';
import {drawBeacons} from '../public/beacons.js';

// Record the paths in world overlay pixels, separate from symbol-local paths.
const here=new Vector3();
const lens=new PerspectiveCamera(54,16/9,.08,600);
function aim(yaw=0,pitch=.18){
 lens.rotation.set(-pitch,-yaw,0,'YXZ');
 lens.updateMatrixWorld()
}
function render(points,{width=1280,height=720,clock=0,soft=false}={}){
 lens.aspect=width/height;lens.updateProjectionMatrix();
 const icons=[],texts=[],paths=[];
 let level=0,icon,path;
 const check=(...values)=>{for(const x of values)assert.ok(Number.isFinite(x))};
 const step=(x,y)=>{
   check(x,y);
   if(level!==1)return;
   assert.ok(x>=-.00001&&x<=width+.00001&&y>=-.00001&&y<=height+.00001,'world paths clip at the viewport');
   path.push([x,y])
 };
 const ctx={canvas:{width,height},
   save(){level++},restore(){level--},
   translate(x,y){check(x,y);icons.push(icon={x,y})},
   rotate(angle){check(angle);icon.angle=angle},
   scale(x,y){check(x,y)},
   beginPath(){path=[]},moveTo:step,lineTo:step,closePath(){},
   stroke(){if(level===1)paths.push({path,color:this.strokeStyle})},
   fill(){if(level===2)icon.color=this.fillStyle},
   fillRect:check,measureText(text){return {width:text.length*8}},
   fillText(text,x,y,max){check(x,y,max);texts.push({text,x,y,max})}
 };
 drawBeacons(ctx,lens,here,points,clock,soft);
 assert.equal(level,0,'the canvas state is restored for other combat effects');
 return {icons,texts,paths}
}
function close(actual,expected){assert.ok(Math.abs(actual-expected)<1e-6,actual+' ≠ '+expected)}
const p={x:0,y:0,z:-25,r:6,label:'A',fill:.5};
lens.position.set(0,8,13);aim();
const far={...p,label:'B',x:10,z:-50};
const front=render([far,p]);
assert.equal(front.icons.length,2);
assert.deepEqual(front.texts.map(t=>t.text),['A  25 m']);
assert.equal(front.icons[1].color,'#64f2ff');
assert.ok(front.texts[0].x-front.texts[0].max/2>640+40,'reticle stays clear');
const rims=front.paths.filter(m=>m.color==='#64f2ff'&&m.path.length>30);
assert.equal(rims.length,2);
const start=new Vector3(0,.08,-31).project(lens);
close(rims[1].path[0][0],640*(1+start.x));close(rims[1].path[0][1],360*(1-start.y));
const fill=front.paths.filter(m=>m.color==='#edffff')[1].path;
assert.equal(fill.length,64,'half capture draws half a ring');
const high=render([{...p,y:4}]);
assert.ok(high.paths[0].path[0][1]<rims[1].path[0][1]);
assert.equal(high.texts[0].text,'A  25 m · 상승');
here.y=4;
assert.equal(render([{...p,y:4}]).texts[0].text,'A  25 m');
here.y=0;
const tracked=render([{...p,track:true,label:'우두머리'}]);
assert.equal(tracked.paths.length,0,'a priority enemy never has a capture zone');
assert.equal(tracked.icons[0].color,'#ffd172');
assert.equal(tracked.texts[0].text,'우두머리  25 m');
assert.deepEqual(render([]),{icons:[],texts:[],paths:[]});
assert.deepEqual(render([p],{width:0}),render([]));

// Front, right and rear retain their world bearings across camera rotation.
lens.position.set(0,3,0);
for(const [yaw,angle] of [[Math.PI/2,-Math.PI/2],[-Math.PI/2,Math.PI/2],[Math.PI,Math.PI]]){
 aim(yaw,.1);
 const cue=render([p]).icons[0];
 close(Math.sin(cue.angle),Math.sin(angle));close(Math.cos(cue.angle),Math.cos(angle))
}
aim();
const hidden=render([{...p,x:7,z:31},{...p,z:42}]);
assert.equal(hidden.icons.length,1);
assert.ok(hidden.icons[0].x>640&&hidden.icons[0].y>360);
assert.equal(hidden.paths.flatMap(m=>m.path).length,0,'no inverted paths behind camera');
assert.deepEqual(render([p],{clock:1,soft:true}),render([p],{clock:6,soft:true}));

// The camera cuts through the pad during a low orbit and a steep turn.
for(const [width,height] of [[640,300],[890,360],[960,960],[2560,1440]]){
 for(let i=0;i<=72;i++){
   const theta=i*Math.PI/36;
   lens.position.set(6*Math.sin(theta),.13,-25+6*Math.cos(theta));
   aim(theta+.54,Math.sin(theta)*.72);
   const {texts,icons}=render([p,far],{width,height,clock:i*.1});
   assert.equal(texts.length,1);
   const {x,y,max}=texts[0];
   assert.ok(x-max/2>=.149*width&&x+max/2<=.851*width);
   assert.ok(y>=.33*height&&y<.61*height);
   for(const icon of icons)assert.ok(icon.x>0&&icon.x<width&&icon.y>0&&icon.y<height)
 }
}
console.log('Objective signals: radius, altitude, priority, rear bearings, near clipping, reticle and reduced motion passed')
