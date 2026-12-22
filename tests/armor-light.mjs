// Render the same assembled rigs with both material settings. Use the actual
// software rasterizer so hidden triangles, contact shadows and bloom count.
import assert from 'node:assert/strict';
import * as T from '../public/three.module.js';
import {createMech} from '../public/mech.js';
import {paintModels} from '../public/cpu-models.js';
import {armorLightEnabled,setArmorLight} from '../public/armor-light.js';

let pixels;
globalThis.OffscreenCanvas=class{
 getContext(){return {
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData:image=>{pixels=image.data}
 }}
};
const width=560,height=288;
const ctx={canvas:{width,height},save(){},restore(){},setTransform(){},drawImage(){}};
const eye=new T.PerspectiveCamera(44,width/height,.08,600);
function view(side){
 eye.position.set(side*1.3,4.85,side*12);
 eye.lookAt(0,3.3,0);eye.updateMatrixWorld()
}
function render(root,enhanced,zone){
 setArmorLight(enhanced);
 paintModels(ctx,eye,T,[root],zone);
 return pixels.slice()
}
const luma=(p,i)=>.2126*p[i]+.7152*p[i+1]+.0722*p[i+2];
function compare(root,zone){
 const plain=render(root,false,zone),lit=render(root,true,zone);
 let n=0,changed=0,delta=0,bright=0,high=0,clip=0,edge=0,edgeGain=0;
 for(let i=0;i<lit.length;i+=4){
   assert.equal(lit[i+3],plain[i+3],'silhouette moved');
   if(!plain[i+3])continue;
   const y=luma(plain,i),newY=luma(lit,i),diff=newY-y;
   n++;delta+=diff;
   if(diff>4)changed++;
   if(y>172){bright++;high+=diff}
   if(y<240&&newY>250)clip++;
   if(!(plain[i-1]&&plain[i+7]&&plain[i-4*width+3]&&plain[i+4*width+3])){
     edge++;edgeGain+=diff
   }
 }
 assert.ok(n>40,'model was out of frame');
 assert.equal(clip,0,'reflection lost detail in the highlights');
 return {lift:delta/n,changed:changed/n,bright:high/(bright||1),edge:edgeGain/(edge||1)}
}

assert.ok(armorLightEnabled());
view(1);
const frames=Array.from({length:13},(_,id)=>{
 const rig=createMech(id<10?id:3,1,Math.max(0,id-9));
 rig.rotation.y=Math.PI-.5;
 rig.userData.assemble(1);rig.userData.actuate(0,0,0,false);rig.updateMatrixWorld(true);
 return rig
});
const deck=frames.map(rig=>compare(rig,0));
for(const [i,v] of deck.entries()){
 assert.ok(v.lift>3&&v.lift<24&&v.edge>2&&v.changed>.23,'insufficient separation for '+i+' '+JSON.stringify(v));
 assert.ok(v.bright<7,'bright surfaces overlit for '+i)
}
for(const i of [0,1,4,5]){
 const weapon=frames[i].getObjectByName('weaponPlates');
 const result=compare(weapon,0);
 assert.ok(result.lift>2&&result.changed>.14,'weapon '+i+' '+JSON.stringify(result))
}
const rhea=frames[4];
for(let zone=1;zone<8;zone++){
 const v=compare(rhea,zone);
 assert.ok(v.lift>4&&v.lift<20&&v.edge>3,'zone '+zone+' '+JSON.stringify(v))
}
view(-1);
const front=compare(rhea,0);
assert.ok(front.lift>0&&front.lift<deck[4].lift*.45,'preserve front lighting');
view(1);

// Explicit exclusions: optical cores, fabric, transparent jets, surrounding
// geometry and the human suit (which also has a fabFinish attribute).
const skin=rhea.getObjectByName('torsoPlates').material;
const plate=new T.Mesh(new T.BoxGeometry(2,2,2),skin.clone());
plate.position.y=3;plate.updateMatrixWorld(true);
const count=plate.geometry.attributes.position.count;
const a=new T.BufferAttribute(new Float32Array(count*3),3);
plate.geometry.setAttribute('fabFinish',a);
plate.geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(count*3).fill(.12),3));
for(const [metal,emission,tag,transparent] of [[.04,0,true,false],[.7,1,true,false],[.5,0,false,false],[.5,0,true,true]]){
 plate.material.userData.frameMetal=tag;
 plate.material.transparent=transparent;
 for(let i=0;i<count;i++)a.setXYZ(i,metal,.37,emission);
 plate.geometry.attributes.position.needsUpdate=true;
 assert.deepEqual(render(plate,false,0),render(plate,true,0))
}

// Both shader instances must keep the same live setting while the power
// state on a destroyed unit remains independent of the active unit.
function compile(material){
 const shader={...T.ShaderLib.standard,uniforms:{}};
 material.onBeforeCompile(shader);
 assert.ok(shader.fragmentShader.includes('uniform float armorLight;'));
 assert.ok(shader.fragmentShader.includes('directionalLights[0].direction'));
 assert.ok(shader.fragmentShader.includes('outgoingLight+=gain*reflectTint'));
 return shader.uniforms
}
const wreck=skin.clone();
wreck.onBeforeCompile=skin.onBeforeCompile;wreck.userData.armorCharge={value:.07};
const base=compile(skin),copy=compile(wreck);
assert.equal(copy.armorLight,base.armorLight);
for(const enabled of [false,true]){
 setArmorLight(enabled);
 assert.equal(armorLightEnabled(),enabled);
 assert.equal(base.armorLight.value,+enabled);
 assert.equal(copy.armorCharge.value,.07);
 assert.equal(base.armorCharge.value,1)
}
const range=k=>[Math.min(...deck.map(x=>x[k])),Math.max(...deck.map(x=>x[k]))].map(x=>x.toFixed(2)).join('–');
console.log('Armor reflections: 13 frames, 4 weapons, 8 environments. Deck mean luminance gain',range('lift'),'edge',range('edge'),'bright',range('bright'),'out of 255');
