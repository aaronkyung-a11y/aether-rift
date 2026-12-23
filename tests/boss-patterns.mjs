import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {Vector3} from '../public/three.module.js';
import {bossPattern,drawPattern,patternContact,SIGNATURE} from '../public/boss-patterns.js';
import {nextThreat} from '../public/threats.js';
import {setCity,blocked} from '../public/cover.js';
import {strain} from '../public/posture.js';

const point=(x=0,z=0,y=0)=>new Vector3(x,y,z);
const origin=point(0,-18,6), chest=p=>p.clone().setY(p.y+4);
const hit=(pattern,p)=>!!patternContact(pattern,p,chest(p),origin,blocked);
const forecast=(pattern,p,source=origin)=>{
 const e={alive:true,hp:400,attack:SIGNATURE,pattern,wait:pattern.wait,tele:.7,aim:point()};
 return nextThreat([e],[],[],0,p,chest(p),()=>source,()=>[],blocked)?.kind
};
for(const style of [0,1,2,3])for(const phase of [0,1])for(const level of [0,1,2]){
 const aim=point(),cast=bossPattern(style,phase,origin,aim,level);
 aim.x=37;
 assert.equal(cast.at.x,0,'target stays locked in the world');
 assert.ok(cast.wait>=1.05);
 assert.equal(cast.parts.length,[[1,2],[4,6],[1,3],[1,2]][style][phase]);
 assert.equal(hit(cast,point()),true);
 assert.equal(hit(cast,point(0,0,6)),style===2);
 if(style===0)assert.equal(hit(cast,point(8)),!!phase);
 if(style===1)assert.equal(hit(cast,point(0,11)),true);
 if(style===2)assert.equal(hit(cast,point(10)),!!phase);
 if(style===3){
   assert.equal(hit(cast,point(0,-10)),false);
   assert.equal(hit(cast,point(0,5)),false);
   assert.equal(hit(cast,point(0,9)),!!phase)
 }
 for(let i=-22;i<=22;i++){
   const feet=point(i,i*.4);
   assert.equal(forecast(cast,feet)==='signature',hit(cast,feet))
 }
 // Every hard-mode attack has an escape route at walking speed.
 assert.equal(hit(cast,[point(5,5),point(5),point(4),point(0,4)][style]),false);
 let strokes=0;
 const check=(x,y)=>{assert.ok(Number.isFinite(x+y));strokes++};
 const ctx=new Proxy({lineTo:check,moveTo:check},{get:(o,k)=>o[k]??(()=>{})});
 const project=p=>p.z>9?null:{x:200+p.x*10,y:150+p.z*10};
 for(const soft of [false,true])drawPattern(ctx,cast,project,400,300,1,.7,soft);
 assert.ok(strokes>6);
 const wall=point(-14,19),from=point(-14,3,5);
 const covered=bossPattern(style,phase,from,wall,level);
 assert.equal(forecast(covered,wall,from),'signature');
 setCity(true);
 assert.equal(forecast(covered,wall,from),undefined);
 assert.equal(patternContact(covered,wall,chest(wall),from,blocked),null);
 setCity(false)
}

// Exercise live attack selection, warning panel, VFX, phase change and
// damage at different simulation frame rates with only the renderer mocked.
process.chdir(fileURLToPath(new URL('../public/',import.meta.url)));
const dom=fs.readFileSync(new URL('./battle.mjs',import.meta.url),'utf8').match(/let noop=[\s\S]*?(?=const prog=)/)[0];
globalThis.devicePixelRatio=1;
await import('data:text/javascript,'+encodeURIComponent(dom));
const ui=fs.readFileSync('ui.js','utf8');
const game=fs.readFileSync('game.js','utf8').replaceAll("from './","from '"+pathToFileURL(process.cwd()).href+"/");
const temp=fs.mkdtempSync(join(tmpdir(),'rift-patterns-'));
let sim;
try{
 const file=join(temp,'sim.mjs');
 fs.writeFileSync(file,[game,ui.slice(ui.indexOf('const pilots='),ui.indexOf('let muted')),`
   cpu={};
   audio.start=audio.mode=audio.sfx=audio.thrust=audio.stop=audio.contact=()=>{};
   export {s,stepEnemies,here,warnings,updateCaution,phase};
   export function enter(style){
     start(pilots[0],0,1,-1);engage();
     for(const e of hostiles)scene.remove(e.mesh);
     hostiles=[];spawn(3*(style+1));
     boss.mesh.position.set(0,0,-18);here().set(0,0,0);
     boss.cd=0;boss.reboost=Infinity;s.inv=0;
     return boss
   }
   export function isolate(){
     for(const e of hostiles)if(e!==boss)scene.remove(e.mesh);
     hostiles=[boss];s.dmg=0
   }
 `].join('\n'));
 sim=await import(pathToFileURL(file));
 await sim.ready
}finally{fs.rmSync(temp,{recursive:true,force:true})}

for(const fps of [30,60,144])for(let style=0;style<4;style++){
 const tick=()=>sim.stepEnemies(1/fps),e=sim.enter(style);
 const hp=sim.s.hp;
 tick();
 assert.equal(e.attack,SIGNATURE);
 const cast=e.pattern;
 assert.equal(cast.style,style);
 sim.warnings();sim.updateCaution();
 assert.equal(document.getElementById('threatType').textContent,cast.name);
 assert.equal(document.getElementById('threatAction').textContent,cast.action);
 e.hp=e.max*.49;tick();sim.isolate();
 assert.equal(sim.phase,1);
 assert.equal(e.pattern,cast,'phase change preserves the committed footprint');
 let frames=2;
 while(e.tele>0&&frames<fps*3){tick();frames++}
 assert.ok(Math.abs(frames/fps-cast.wait)<=1/fps+.00001);
 assert.equal(sim.s.hp,hp-cast.damage,'crossings never double-hit');
 assert.ok(e.cd>=1.3&&e.patternGlow>0);
 sim.warnings();
 for(let i=0;i<fps*2&&!e.tele;i++)tick();
 assert.equal(e.pattern.phase,1);
 assert.equal(e.attack,SIGNATURE);
 assert.equal(e.patternGlow,0);
 sim.here().set(30,0,0);
 sim.updateCaution();
 assert.equal(document.getElementById('threatPanel').hidden,true);
 for(let i=0;i<fps*3&&e.tele;i++)tick();
 assert.equal(e.tele,0);
 assert.equal(sim.s.hp,hp-cast.damage,'stepping out avoids damage');
 const interrupted=sim.enter(style);
 tick();
 assert.ok(strain(interrupted,3000,'charged',false));
 assert.equal(interrupted.tele,0);
 for(let i=0;i<fps*.9;i++)tick();
 assert.equal(sim.s.hp,hp);
 assert.ok(!interrupted.patternGlow)
}
console.log('Four boss signatures, two phases, cover, HUD and damage at 30, 60 and 144 Hz passed');
