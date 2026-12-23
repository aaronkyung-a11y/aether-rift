// Test the raid/wide-city variant and the original arena in the same session.
// Switching only once at process startup can hide cached floor / sight errors.
import assert from 'node:assert/strict';
import * as T from '../public/three.module.js';
import {FIELD_RADIUS,FIELD_SPAN,DECK_RADIUS,SHOT_REACH,bound,inField} from '../public/field.js';
import {setCity,blocked,moveSuit,groundAt,steer,crashSite,wallImpact,suitFloor} from '../public/cover.js';
import {createCity,blocks} from '../public/city.js';
import {blockName} from '../public/metro-blocks.js';
import {districtDamage} from '../public/breach.js';
import {contacts} from '../public/sensors.js';
import {metroWeather} from '../public/metro-weather.js';
import {buildArena} from '../public/arena.js';
import {paintArena} from '../public/cpu-arena.js';
import {paintModels} from '../public/cpu-models.js';
import {arenaLights} from '../public/arena-light.js';

const V=(...n)=>new T.Vector3(...n),noop=()=>{},effects={burst:noop};
setCity(true);
const classic=createCity(),old=districtDamage(classic,effects,noop);
assert.equal(blocks.length,20);
setCity(true,true);
const city=createCity(),damage=districtDamage(city,effects,noop);
assert.deepEqual([FIELD_RADIUS,FIELD_SPAN,DECK_RADIUS,SHOT_REACH],[144,320,158,304]);
assert.ok(!inField(85,0),'peer positions must keep their original bounds');
const pilot=V(190,0,0);
bound(pilot);
assert.equal(pilot.x,144);
assert.equal(blocks.length,51);
assert.equal(damage.radar.length,blocks.length);
assert.equal(old.radar.length,20);
assert.ok(!blocked(V(0,2,144),V(0,2,-144),2.27));
assert.ok(!blocked(V(-127,2,64),V(127,2,64),2.27));
for(let x=-18;x<=18;x++)assert.ok(!blocked(V(x,2,-40),V(x,2,-112)),'walker lane');
assert.ok(arenaLights[3].density*288<.8,'visible across the full boulevard');
const rows=contacts([{alive:true,mesh:{position:V(-144,0,0)}}],pilot,0,()=>true);
assert.equal(rows[0].range,288);
assert.ok(rows[0].x>=-57&&rows[0].x<=-52);

let calls=0,tri=0;
city.root.traverse(obj=>{
 if(!obj.geometry)return;
 calls++;tri+=obj.geometry.attributes.position.count/3;
 for(const a of Object.values(obj.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
});
assert.ok(calls<=245&&tri<49000);
const street=city.root.getObjectByName('Crossroads-road');
for(let i=0;i<144;i++){
 const a=i*Math.PI/72,edge=V(144*Math.sin(a),2,144*Math.cos(a));
 assert.ok(new T.Raycaster(edge,V(0,-1,0)).intersectObject(street).length)
}
for(const [i,b] of blocks.entries()){
 const group=city.root.getObjectByName(blockName(b,i));
 assert.ok(group);
 assert.ok(Math.abs(new T.Box3().setFromObject(group,true).max.y-b.h)<.03);
 if(!b.kind)continue;
 assert.equal(groundAt(b.x,b.z,b.h+.001),b.h);
 if(b.bottom)continue;
 const p=V(b.x,2,b.z-b.d/2-1.7);
 assert.ok(wallImpact(p,V(b.x,2,b.z)))
}
const unit={size:1.07,mesh:{position:V(-60,0,62)}},goal=V(-51,0,105);
for(let i=0;i<9;i++){
 const route=steer(unit,goal,1.17,.6);
 if(!route)break;
 assert.ok(!blocked(unit.mesh.position,route,1.13));
 unit.mesh.position.copy(route)
}
assert.ok(!blocked(unit.mesh.position,goal,1.13));
const deckId=blocks.findIndex(b=>b.bottom);
const bridge=city.root.getObjectByName(blockName(blocks[deckId],deckId));
const foot=V(0,0,80);
assert.ok(!moveSuit(foot,V(0,0,79)));
assert.equal(suitFloor(foot),0);
assert.ok(blocked(V(0,2,80),V(0,10,80)));
const roof=V(0,7.98,80);
assert.ok(moveSuit(roof,V(0,8.4,80)));
assert.equal(roof.y,8.15);
const jump=V(0,1.25,80);
assert.ok(moveSuit(jump,foot));
assert.ok(jump.y>.4&&jump.y<.8);
city.update({position:V(0,5,82)},foot,1,true);
assert.ok(bridge.visible);
const pierHit=crashSite(V(13,0,69),V(0,0,1),8,1.17);
assert.equal(blocks[pierHit.id].kind,'pier');
assert.ok(damage.shatter(pierHit,false));
assert.equal(damage.count,3);
assert.equal(damage.radar.length,48);
assert.ok(!damage.shatter(pierHit,false));
assert.ok(!blocked(V(13,2,68),V(13,2,89)));
assert.equal(groundAt(0,80),0);
old.clear();
assert.equal(groundAt(0,80),0,'clearing an inactive arena must leave the breach intact');
for(let i=0;i<180;i++)damage.update(1/60);
assert.ok(!bridge.visible);
damage.clear();
assert.ok(bridge.visible);
assert.equal(groundAt(0,80),8.15);
assert.equal(damage.radar.length,51);

// Render a storm frame on the software path, with fake DOM surfaces and
// real geometry, then check native Three scene and shadow frustum sizing.
let strokes=0,modelPixels=0;
const gradient=()=>({addColorStop:noop});
const pixels=(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)});
globalThis.document={createElement:()=>{
 const canvas={};
 const ctx=new Proxy({canvas,createImageData:pixels,getImageData:(x,y,w,h)=>pixels(w,h),
  putImageData:im=>{modelPixels+=im.data.filter((x,i)=>i%4===3&&x>0).length},
  stroke(){strokes++},createLinearGradient:gradient,createRadialGradient:gradient},
  {get:(o,k)=>o[k]??noop});
 canvas.getContext=()=>ctx;return canvas
}};
const sky=Object.assign([],{city:true,zone:0});
const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,2,.08,600);
const update=buildArena(T,scene,{shadowMap:{enabled:true},capabilities:{maxTextureSize:2048,getMaxAnisotropy:()=>4}},sky);
const floor=scene.children.find(m=>m.geometry?.type==='CircleGeometry');
const sun=scene.children.find(m=>m.isDirectionalLight);
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
canvas.width=520;canvas.height=260;
camera.position.set(0,5,59);camera.lookAt(0,4,80);camera.updateMatrixWorld();
for(const wide of [true,false,true,false]){
 setCity(true,wide);
 update(1,.016,camera,sky,[]);
 assert.equal(floor.scale.x*floor.geometry.parameters.radius,DECK_RADIUS);
 assert.ok(sun.shadow.camera.right>DECK_RADIUS&&sun.shadow.camera.right<DECK_RADIUS+4);
 paintArena(ctx,camera,T,1,sky,[]);
 const prev=strokes;
 metroWeather(ctx,15.2,camera,false);
 assert.equal(strokes>prev,wide);
 if(wide){
   city.update(camera,V(0,0,70),2,true);
   modelPixels=0;paintModels(ctx,camera,T,[city.root],0,3);
   assert.ok(modelPixels>10000)
 }
}
assert.deepEqual([FIELD_RADIUS,FIELD_SPAN,DECK_RADIUS,SHOT_REACH],[72,176,86,160]);
assert.equal(groundAt(0,80),0);
assert.equal(blocks.length,20);
console.log('V48 passage, deck, bridge breach, 288m boulevard, raid clearance, CPU scene, radar, shadow bounds and weather passed',calls,tri);
