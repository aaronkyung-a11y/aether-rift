// Project through the real game camera and inspect filled silhouettes in
// physical pixels. No snapshots, browser globals or external canvas required.
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3,Scene} from '../public/three.module.js';
import {makeTracers,rememberFlight,ROUND_SPEED,ROCKET_SPEED,ROCKET_LIFE} from '../public/tracers.js';
import {blocks} from '../public/city.js';
import {setCity} from '../public/cover.js';

const V=(...xyz)=>new Vector3(...xyz);
const shots=makeTracers(col=>col),camera=new PerspectiveCamera(53,2,.08,600);
const player=V(0,0,-10),scene=new Scene();
let bodies;
const incoming=(x=0,z=-36)=>({p:V(x,0,z),v:V(0,0,26),age:.5});
camera.updateMatrixWorld();
const ink=[],strokes=[],stack=[];
let line=[],transform=[1,0,0,1,0,0];
const ctx={
 canvas:{width:1560,height:720},
 drawImage(col,x,y,w,h){assert.ok(col.startsWith('#')&&Number.isFinite(x+y+w+h)&&w>0&&h>0)},
 save(){stack.push(transform.slice())},restore(){transform=stack.pop()},
 translate(x,y){const [a,b,c,d]=transform;transform[4]+=a*x+c*y;transform[5]+=b*x+d*y},
 rotate(t){const [a,b,c,d,e,f]=transform,u=Math.cos(t),v=Math.sin(t);transform=[a*u+c*v,b*u+d*v,c*u-a*v,d*u-b*v,e,f]},
 scale(x,y){transform[0]*=x;transform[1]*=x;transform[2]*=y;transform[3]*=y},
 beginPath(){line=[]},closePath(){},moveTo(x,y){this.lineTo(x,y)},
 lineTo(x,y){
   const [a,b,c,d,e,f]=transform,X=a*x+c*y+e,Y=b*x+d*y+f;
   assert.ok(Number.isFinite(X+Y)&&Math.abs(X)<this.canvas.width*2&&Math.abs(Y)<this.canvas.height*2);
   line.push({x:X,y:Y});
 },
 fill(){assert.ok(this.globalAlpha>=0&&this.globalAlpha<=1);ink.push({col:this.fillStyle,line})},
 stroke(){strokes.push(line)}
};
function paint(danger=[],missiles=[],reflections=[],soft=false){
 ink.length=strokes.length=0;
 const rack=shots.place(scene,camera,player,missiles);
 bodies=rack.children.filter(o=>rack.visible&&o.visible);
 shots.draw(ctx,camera,player,danger,missiles,reflections,soft);
 assert.equal(stack.length,0);
 assert.deepEqual(transform,[1,0,0,1,0,0]);
}
function extent(){
 const points=ink.flatMap(i=>i.line);
 return ['x','y'].map(k=>Math.max(...points.map(p=>p[k]))-Math.min(...points.map(p=>p[k])));
}
const count=col=>ink.filter(i=>i.col===col).length;
for(const h of [320,540,720,1080,1440]){
 ctx.canvas.height=h;ctx.canvas.width=h*2;
 for(const soft of [true,false]){
   paint([incoming(0,-70)],[],[],soft);
   const [width,height]=extent();
   assert.ok(width>=h*.06&&height>=h*.012,'head-on rounds retain a visible silhouette');
   assert.equal(count('#ff3217')>=1,true);
   const crossing=incoming(-5,-18);crossing.v.set(30,4,0);
   paint([crossing],[],[],soft);assert.ok(extent()[0]>.16*h&&extent()[0]<.25*h);
   paint([incoming(0,-2),incoming(0,12),incoming(1e5,-18)],[],[],soft);
   assert.equal(ink.length,0,'near plane, rear and distant offscreen shots never stretch to the lens');
   paint(Array.from({length:40},(_,i)=>incoming(i-20)),[],[incoming()],soft);
   assert.equal(count('#fff6ca'),40);assert.equal(count('#f0ffff'),1);
 }
}
for(const kind of ['drone','twin']){
 const from=V(-3,0,-7),to=V(4,1,-22);
 shots.tracer(from,to,kind);shots.tracer(to,from,kind,true);
 from.x=to.x=1000;
 shots.update(.16);paint();
 assert.equal(count('#f0ffff'),1);assert.equal(count('#fff6ca'),1);
 shots.update(.10);paint();assert.equal(ink.length,0);
}
for(const hz of [30,60,90,144]){
 const m={p:V(-4,0,-14),age:-.03,v:V(20,2,-33)};
 paint([],[m]);assert.equal(ink.length,0);
 for(let i=1;i<=hz;i++){
   m.age=i/hz;rememberFlight(m,1/hz);m.p.addScaledVector(m.v,1/hz);
 }
 assert.ok(m.trail.length<=12);
 paint([],[m]);assert.ok(strokes.length>0);assert.equal(bodies.length,1);
 const body=bodies[0],axis=V(0,0,1).applyQuaternion(body.quaternion);
 assert.ok(axis.dot(m.v.clone().normalize())>.99999);
 assert.ok(m.nozzle.clone().sub(m.p).dot(axis)<0);
 assert.ok(body.geometry.attributes.position.count>=180);
 assert.ok(body.geometry.attributes.normal.array.every(Number.isFinite));
 assert.equal(count('#fffde6'),1);
 const full=strokes.length;paint([],[m],[],true);
 assert.ok(strokes.length<full);assert.equal(bodies.length,1);
}
shots.salvo(V(-4,1,-37),V(4,1,-37),player);
shots.update(.01);paint();assert.equal(bodies.length,1);
for(let i=0;i<34;i++)shots.update(1/60);
paint();assert.equal(bodies.length,10);
assert.equal(new Set(bodies.map(o=>o.geometry)).size,1);
assert.equal(scene.children.length,1);
shots.clear();paint();assert.equal(ink.length,0);assert.equal(bodies.length,0);
const b=blocks[0];setCity(true);camera.position.set(b.x,2,b.z+25);camera.updateMatrixWorld();
player.copy(camera.position);const covered=incoming(b.x,b.z-b.d);
covered.p.y=2;paint([covered],[covered],[covered]);assert.equal(ink.length,0);assert.equal(bodies.length,0);
setCity(false);
assert.ok(ROUND_SPEED<=.8&&ROCKET_SPEED<50&&(ROCKET_LIFE-.14)*ROCKET_SPEED>=109);
console.log('Projected fire: silhouettes, visibility, contrast, cover, mixed salvos, bounded trails and expiry passed');
