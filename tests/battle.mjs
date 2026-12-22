import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../public/',import.meta.url)));
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
globalThis.devicePixelRatio=1;
const game=fs.readFileSync('game.js','utf8').replaceAll("from './","from '"+pathToFileURL(process.cwd()).href+"/");
const ui=fs.readFileSync('ui.js','utf8');const config=ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted'));
let noop=()=>{},nodes={},id=0;
const el=()=>({style:{setProperty:noop},getContext:()=>new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(obj,k)=>obj[k]??noop}),width:900,height:360,focus:noop,append:noop,classList:{remove:noop,add:noop,toggle:noop},ev:{},addEventListener(k,f){this.ev[k]=f},setPointerCapture:noop,getBoundingClientRect:()=>({left:0,top:0,width:108,height:108})})
globalThis.document={getElementById:k=>(nodes[id+'-'+k]??=el()),createElement:()=>el(),querySelectorAll:()=>[],addEventListener:noop};globalThis.window={addEventListener:noop};globalThis.matchMedia=()=>({matches:true});globalThis.requestAnimationFrame=noop;globalThis.innerWidth=900;globalThis.innerHeight=360;
const prog=game+'\n'+config+`
cpu={};audio.start=audio.mode=audio.sfx=audio.thrust=audio.stop=()=>{};
export {pilots,hero,duel,mode,s,hostiles,engage,hud,pause,resume,unfocused,draw}
export const button=(b)=>$(b).onclick();
export const stageTest=(k)=>{
 keys.add('KeyJ');if(k%1200===90){keys.add('KeyA');keys.add('ShiftLeft')}
 if(k%1200===108){keys.delete('KeyA');keys.delete('ShiftLeft')}
 if(k%303===6)tap('KeyE');
 if(k%371===14)tap('KeyQ');
 if(k%811===74){s.od=100;tap('KeyR')}
 const dt=1/90;
 worldTime+=dt;fx.update(dt);sig.update(dt);wrecks.update(dt);shards.update(dt);
 if(mode==='ending'){finishTime-=dt;endCamera();if(finishTime<=0)result()}
 if(mode==='fight'){fight(dt);if(k%30===0){hud();warnings();targeting()}}
};
`;
const mods=[];
for(id=0;id<2;id++){
 const temp=fs.mkdtempSync(join(tmpdir(),'rift-'));
 const f=join(temp,'sim.mjs');
 fs.writeFileSync(f,prog);try{mods.push(await import(pathToFileURL(f)))}finally{fs.unlinkSync(f);fs.rmdirSync(temp)}
}
for(const pair of [[0,1],[2,3],[0,2],[1,3],[0,0],[1,1],[2,2],[3,3]]){
 const data=[{},{}],hits=[0,0],count=[0,0],leaves=[0,0];
 for(const [slot,m] of mods.entries()){
  id=slot;
  m.start(m.pilots[pair[slot]],pair[slot],1,pair[0]+(pair[0]===pair[1]?4:0),{slot,rival:m.pilots[pair[1-slot]],
   snapshot:p=>{
    assert.ok(p.n>(data[slot].n||0));
    for(const [key,v]of Object.entries(p)){
     if(['x','y','z','yaw'].includes(key)){assert.ok(Number.isFinite(v));continue}
     assert.ok(Number.isInteger(v)&&v>=(key==='a'?-100:0)&&v<=1e6,'bad pose '+JSON.stringify(p));
    }
    data[slot]=p;
   },hit:n=>{assert.ok(n>0&&n<=1550);hits[slot]+=n;count[slot]++},
   leave:()=>leaves[slot]++});
   assert.equal(m.mode,'fight');
   assert.equal(m.hostiles.length,1);
   assert.equal(m.hero.position.z,slot?-13:13);
   m.unfocused();assert.equal(m.mode,'fight');m.pause();assert.equal(m.mode,'fight');m.resume();
 }
 for(let k=0;k<515;k++){
  for(const [slot,m] of mods.entries()){
   id=slot;
   if(k%15===0)m.receiveDuel(data[1-id]);
   m.stageTest(k);
   if(k%15===0)m.healthDuel(1-hits[1-id]/50000,1-hits[id]/50000);
   assert.ok(Number.isFinite(m.hostiles[0].mesh.position.x)&&m.mode==='fight');
  }
 }
 for(const [slot,m] of mods.entries()){
   id=slot;
   assert.ok(hits[id]>0&&data[id].n>75,JSON.stringify({pair,hits,data}));
   m.healthDuel(id,1-id,id?'win':'loss','ko');
   m.healthDuel(1-id,id,id?'loss':'win','ko');
   assert.equal(m.mode,'ending');
   for(let k=0;k<490;k++)m.stageTest(k);
   assert.equal(m.mode,'result');
   assert.equal(m.duel.outcome,id?'win':'loss');
   m.button('restart');assert.equal(m.mode,'result');
   m.button('home');assert.equal(m.mode,'menu');assert.equal(leaves[id],1);
 }
 console.log({pair,hits,count})
}
const m=mods[0];id=0;
for(const [outcome,reason] of [['win','left'],['draw','timeout'],['loss','expired'],['draw','network']]){
 m.start(m.pilots[1],1,1,0,{slot:id,rival:m.pilots[2],snapshot:noop,hit:noop,leave:noop});
 m.pause();m.healthDuel(1,1,outcome,reason);assert.equal(m.mode,'result');assert.equal(m.duel.outcome,outcome);m.button('home');
}
m.start(m.pilots[0],0,1,3);assert.equal(m.mode,'sync');m.engage();assert.equal(m.mode,'fight');assert.equal(m.hostiles.length,3);m.pause();assert.equal(m.mode,'paused');m.button('restart');assert.equal(m.mode,'sync');m.engage();assert.equal(m.s.hp,1060);
console.log('Online and solo regression checks passed');
