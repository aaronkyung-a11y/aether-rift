// Exercise the live particles compositor and the single transient light.
// Inspect draw order and projected support in metres without a GPU.
import assert from 'node:assert/strict';
import * as T from '../public/three.module.js';
import {makeFX} from '../public/vfx.js';
import {setCity} from '../public/cover.js';
const vec=(...args)=>new T.Vector3(...args);
const scene=new T.Scene(),fx=makeFX(T,scene),light=new T.PointLight();
const camera=new T.PerspectiveCamera(54,16/9,.08,650);
function look(eye,target){
  camera.position.copy(eye);camera.lookAt(target);camera.updateMatrixWorld()
}
const saved=globalThis.document,draws=[],stack=[];
let tileCount=0,clip,projection,rotation=0;
globalThis.document={createElement(){
  const c={createRadialGradient:()=>({addColorStop(){}}),fillRect(){},
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData(image){assert(image.data.some((v,i)=>i%4===3&&v>35));tileCount++}};
  return {getContext:()=>c}
}};
function finite(...values){assert(values.every(Number.isFinite))}
const ctx={
  canvas:{width:960,height:540},globalAlpha:1,globalCompositeOperation:'source-over',
  save(){stack.push([this.globalAlpha,this.globalCompositeOperation,projection,clip,rotation])},
  restore(){[this.globalAlpha,this.globalCompositeOperation,projection,clip,rotation]=stack.pop()},
  transform(...m){finite(...m);projection=m},rotate(a){finite(a);rotation=a},
  beginPath(){},closePath(){},fill(){},moveTo:finite,lineTo:finite,ellipse:finite,stroke(){},
  rect(...r){finite(...r);clip=r},clip(){assert(clip)},fillRect:finite,
  drawImage(image,...r){
    finite(...r);assert(this.globalAlpha>=0&&this.globalAlpha<=1);
    draws.push({image,r,alpha:this.globalAlpha,op:this.globalCompositeOperation,projection,clip,rotation})
  }
};
const draw=(cast=[],soft=false,cpu=false)=>{
  draws.length=0;fx.illuminate(light,camera,soft,cast);
  fx.draw(ctx,camera,0,cpu,soft,cast);
  assert.equal(stack.length,0);assert.equal(ctx.globalCompositeOperation,'source-over');
  return draws.slice()
};
function blast(p,scale=1){fx.burst(p,'explode','#ff7929',scale)}
const ground=rows=>rows.filter(d=>d.projection);
const veil=d=>d.op==='destination-out';
const near=(a,b)=>assert(Math.abs(a-b)<1e-5,a+' vs '+b);
const pilot=new T.Group(),chest=new T.Group();
chest.position.y=4.77;pilot.userData.torso=chest;pilot.add(chest);pilot.updateMatrixWorld();
try{
  const spot=vec(0,1,0);
  look(vec(0,6.5,19),vec(0,2,0));
  blast(spot);fx.update(.112);
  const single=draw([pilot]),power=light.intensity;
  assert(power>0&&power<3.8);
  assert.equal(ground(single).length,3,'ground spill, warm centre and pressure dust');
  const support=vec(0,.055,0).project(camera),m=ground(single)[0].projection;
  near(m[4],480*(1+support.x));near(m[5],270*(1-support.y));
  assert(single.some(veil)&&single.at(-1).alpha>=.5);
  assert.deepEqual(draw([pilot],false,true),single,'same projection on the CPU path');
  const cached=tileCount,soft=draw([pilot],true);
  assert.equal(ground(soft).length,2);assert(soft.length<single.length);
  assert(ground(soft)[0].alpha<ground(single)[0].alpha*.6);
  assert.equal(tileCount,cached);
  pilot.position.x=11;pilot.updateMatrixWorld();
  assert(!draw([pilot]).some(veil),'the cutout follows the chassis');
  pilot.position.x=0;pilot.updateMatrixWorld();
  fx.burst(vec(0,4,0),'muzzle','#ff8638',1);
  const mixed=draw([pilot]);assert(mixed.some(veil)&&mixed.findLastIndex(veil)<mixed.length-1);
  fx.clear();
  for(let i=0;i<20;i++)blast(spot);
  fx.update(.112);
  const overlapping=draw([pilot]);near(light.intensity,power);
  assert.equal(ground(overlapping).length,3,'coincident missiles share one spill');
  assert(overlapping.length<single.length*2);
  blast(vec(9,1,0));assert(ground(draw()).length>3,'separate hit stays visible');
  fx.update(3);assert.equal(draw().length,0);assert.equal(light.intensity,0);
  blast(vec(0,7,0));assert.equal(ground(draw()).length,0,'no floating reflection');
  fx.clear();blast(vec(0,7,23));blast(vec(42,6.5,12));
  assert.equal(draw().length,0);assert.equal(light.intensity,0,'off-screen lights cannot win');
  // The shot is behind the District 9 tower. A faded wall behind the
  // pilot should not suppress an impact that the pilot can see.
  setCity(true);
  look(vec(-14,6,20),vec(-14,3,4));fx.clear();blast(vec(-14,3,4));
  assert.equal(draw().length,0);assert.equal(light.intensity,0);
  pilot.position.set(-14,0,4.5);pilot.updateMatrixWorld();
  assert(draw([pilot]).length>0&&light.intensity>0);
  fx.clear();look(vec(-10,20,23),vec(-10,12.6,11));blast(vec(-10,13,11));fx.update(.12);
  const roof=ground(draw())[0];
  const target=vec(-10,12.655,11).project(camera);
  near(roof.projection[5],270*(1-target.y));
  near(roof.clip[0]+roof.clip[2],.5);
  // A volley stopped at the far face shows only chips that clear the lip.
  fx.clear();look(vec(-8,7,37),vec(-8,4,27));blast(vec(-8,3.9,26.985),.79);
  assert.equal(draw().length,0);fx.update(.164);
  const sparks=draw();
  assert(sparks.length>0&&sparks.length<=7&&!ground(sparks).length);
  assert.equal(light.intensity,0);fx.update(.34);assert.equal(draw().length,0);
  setCity(false);
  for(const hz of [30,60,144]){
    fx.clear();look(vec(0,6.5,19),vec(0,2,0));blast(spot);
    for(let i=0;i<hz/2;i++)fx.update(1/hz);
    assert.equal(ground(draw()).length,0);assert.equal(light.intensity,0)
  }
  assert.equal(scene.children.length,0,'no extra GPU passes or scene objects');
  console.log('Blast light: actor reveal, composite order, overlap, cover, roof clip, reduced effects and 30/60/144Hz expiry passed');
}finally{
  fx.dispose();setCity(false);globalThis.document=saved
}
