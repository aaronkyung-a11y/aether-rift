import * as T from './three.module.js';
import {poseView} from './pose-view.js';
import {createMech} from './mech.js';
import {combatMotion,strike,groundEvents} from './combat-motion.js';
const gaze=[[.015,.16,.045],[.02,.17,.035],[.039,.16,.055],[-.021,.14,.03]];
import {throat,recut} from './anatomy.js';
import {createPilot} from './human.js';
import {paintModels} from './cpu-models.js';
import {audio} from './audio.js';
import {measure,pointerDelta} from './viewport.js';

export function makeBay(pilots,choose,launch,stopDemo){
 const $=name=>document.getElementById(name);
 const panel=$('bay'),canvas=$('bay3'),foot=$('bayFoot'),tabs=[...$('bayTabs').children];
 const walkButton=$('bayWalk'),walkPad=$('walkDirections');
 const art=$('bayArt'),framing=$('bayFraming'),portraits=document.querySelectorAll?.('.keyart .art');
 const stage=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.04,88),base=new T.Group();
 const clamp=T.MathUtils.clamp,centroid=new T.Vector3(),pointers=new Map(),instances=new Map();
 const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
 let renderer,ctx,reflection,unit,selected=0,person=false,scale=1,rot=-.39,tilt=0,aim=.50;
 let request=0,enter=0,width=0,height=0;
 const trigger=()=>{if(!request&&!panel.hidden)request=requestAnimationFrame(paint)};
 function init(){
   const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
   if(!context){ctx=canvas.getContext('2d');return}
   renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
   renderer.setClearColor(0,0);renderer.toneMapping=T.ACESFilmicToneMapping;
   renderer.toneMappingExposure=1.08;renderer.outputColorSpace=T.SRGBColorSpace;
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
   const light=(color,power,x,y,z)=>{
     const key=new T.DirectionalLight(color,power);key.position.set(x,y,z);stage.add(key);return key
   };
   const key=light(0xfff1da,2.52,-5,11,7);key.castShadow=true;
   key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.008;key.shadow.bias=-.00026;
   Object.assign(key.shadow.camera,{left:-5.4,right:5.4,bottom:-4,top:8,near:.1,far:30});key.shadow.camera.updateProjectionMatrix();
   light(0x93cdff,2.19,6,4,3);light(0xff9d42,4.08,5,5,-7);light(0xadcbff,2.77,-9,6,-4);
   stage.add(new T.HemisphereLight(0xc6eaff,0x888698,1.52));
   reflection=new T.TextureLoader().load('bay.webp',trigger);reflection.wrapS=T.RepeatWrapping;
   canvas.addEventListener('webglcontextrestored',trigger)
 }
 stage.add(base);init();
 // Let the head turn toward the viewer independently of the shoulders.
 // Use shared ranges of the original suit so assembly and ejection keep
 // their own animation pivots and the same texture coordinates.
 function posePortrait(g){
   const suit=g.children[0],source=suit.geometry;
   const split=source.userData.suitPanels.find(([part])=>part==='helmet')[1];
   function range(start,end){
     const geo=new T.BufferGeometry();
     for(const [name,a] of Object.entries(source.attributes)){
       const array=a.array.subarray(start*a.itemSize,end*a.itemSize);
       geo.setAttribute(name,new T.BufferAttribute(array,a.itemSize,a.normalized))
     }
     return geo
   }
   const head=new T.Mesh(range(split,source.attributes.position.count),suit.material);
   suit.geometry=range(0,split);
   head.castShadow=head.receiveShadow=true;
   const pivot=new T.Vector3(0,throat,0);
   const [nod,turn,bank]=gaze[selected];
   head.rotation.set(nod,turn,bank,'YXZ');
   head.position.copy(pivot).applyQuaternion(head.quaternion).negate().add(pivot);
   // A relaxed, lifted chin keeps the jaw clear of the top gorget.
   // The lower rings of the throat remain well inside the collar.
   head.position.y+=.006;
   g.add(head)
   // Give each suit a weight-bearing leg, an open shoulder and a free
   // forearm. Ranges reference the same geometry as the flight suit.
   const cuts=source.userData.suitPanels;
   const bone=(key,point,angles,parent=g)=>{
     const n=cuts.findIndex(([k])=>k===key);
     const a=new T.Mesh(range(cuts[n][1],cuts[n+1][1]),suit.material);
     const p=recut(key,new T.Vector3(...point),selected);
     a.rotation.set(...angles,'YXZ');a.position.copy(p).applyQuaternion(a.quaternion).negate().add(p);
     a.receiveShadow=a.castShadow=true;
     parent.add(a);return a
   };
   const side=selected===1||selected===2?1:-1,span=selected===0||selected===2?.446:.503;
   const idx=[];
   for(let n=0;n<cuts.length-1;n++){
     if(cuts[n][0]==='belt'||cuts[n][0]==='chest'){
       for(let i=cuts[n][1];i<cuts[n+1][1];i++)idx.push(i)
     }
   }
   suit.geometry.setIndex(idx);
   for(const s of [-1,1]){
     const lead=side===s,hip=lead&&selected===2;
     const upper=bone('arm'+s,[s*span,3.111,0],
       [lead?[.19,.21,.27,.16][selected]:-.074,-s*(lead?.16:.04),s*(hip?.215:lead?.127:.029)]);
     // Drop the shoulder on the chin side. Elbow and hand inherit the
     // shift, which leaves the shoulder bearing seated in its socket.
     upper.position.y-=hip?.085:lead?.052:.042;
     bone('sleeve'+s,[s*(span+.193),2.538,.019],
       [lead?[-.25,-.43,-.72,-.47][selected]:-.116,-s*(lead?.38:.05),-s*(hip?.673:lead?.213:.072)],upper);
     const leg=bone('thigh'+s,[.193*s,2.03,0],
       [lead?-.192:.068,s*(lead?.148:.055),s*(lead?(selected===1?.121:.062):.034)]);
     const shin=bone('shin'+s,[.3*s,1.075,.032],[lead?.169:.025,0,0],leg);
     bone('boot'+s,[.371*s,.278,-.013],[lead?.023:-.093,s*.047,-s*(lead?.062:.034)],shin)
   }

 }
 function model(){
   stopWalk();stopPose();
   walkButton.hidden=person||posing;
   upper.hidden=deck.hidden=!posing;
   $('bayHear').hidden=posing;
   panel.classList.toggle('posing',posing);
   const id=selected+(person?4:0),spec=pilots[selected];
   if(!instances.has(id)){
     const g=person?createPilot(T,selected):createMech(spec.type);
     g.removeFromParent();
     if(person)posePortrait(g);
     else{
       const u=g.userData;u.assemble(1);
       for(let i=0;i<2;i++){
         const d=i?1:-1;
         // Give the heavy frames a planted stance. The lighter units
         // lead with one shoulder and bend the other arm back.
         const heavy=selected===1||selected===2;
         u.arms[i].rotation.set(i?-.043:.193,d*.065,d*(heavy?.197:.168));
         u.arms[i].userData.elbow.rotation.x=i?-.253:-.368;
         u.legs[i].rotation.set(d*.129-.056,d*.18,d*(heavy?.159:.138));
         u.legs[i].userData.knee.rotation.x=.09;
         u.wings[i].rotation.z=d*(selected===0?.111:.065);
       }
       if(selected===0){
         // Draw the right sword up across the gap beside the shoulder.
         // The physical grip and the attack volumes use this same axis.
         u.arms[1].rotation.set(-.086,.039,.293);
         u.arms[1].userData.elbow.rotation.x=-.824;
         u.weapon.quaternion.setFromUnitVectors(new T.Vector3(0,0,-1),new T.Vector3(.684,.35,.658).normalize());
         u.weapon.rotateZ(.78);
         u.weaponL.quaternion.setFromUnitVectors(new T.Vector3(0,0,-1),new T.Vector3(-.712,-.626,-.317).normalize());
         u.weaponL.rotateZ(-.614);
       }
       if(selected===1)for(const [i,w] of u.hardware.entries())w.rotation.set(-.138,(i?1:-1)*.085,0);
       u.torso.rotation.y=.08;u.neck.rotation.set(.061,.197,-.022);
       u.actuate(0,0,0,false);
       // Keep the sky texture used by the street renderer independent.
       if(renderer){
         const local=new Map();
         g.traverse(o=>{
           if(!o.isMesh||!o.geometry.attributes.fabFinish)return;
           const m=o.material;
           if(!local.has(m)){
             const copy=m.clone();copy.onBeforeCompile=m.onBeforeCompile;copy.bayReflection=reflection;local.set(m,copy)
           }
           o.material=local.get(m)
         });
       }
     }
     instances.set(id,g)
   }
   base.clear();unit=instances.get(id);base.add(unit);
   $('bayName').textContent=person?spec.name:spec.frame;
   $('bayRole').textContent=person?spec.frame+'　/　'+spec.role:spec.name+'　/　'+spec.role;
   $('baySerial').textContent=(person?'PILOT':'FRAME')+'　0'+(selected+1);
   tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===(posing?2:+person))));
   picks.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
   reset();
   if(posing)startPose();else if(ctx)resize()
 }
 // Audition on a separate rig, sharing the display model's geometry and
 // materials. Cancelling mid-recoil leaves its exact pose and camera intact.
 let preview,flash,walk;
 // Pose playback owns its skeleton, never the display pose or the next sortie.
 // The mesh buffers already uploaded for this pilot can stay on the GPU.
 const deck=$('poseDeck'),play=$('posePlay'),slow=$('poseSlow'),upper=$('poseZoom');
 const bar=$('poseProgress'),label=$('poseStage'),clock=$('poseTime');
 let posing=false,motion,paired,paused=reduced,half=true,lastPose=0;
 function stopPose(){
   if(!motion)return;
   flash.removeFromParent();paired.removeFromParent();
   motion.rig.removeFromParent();motion=null
 }
 function startPose(){
   const rig=createMech(unit.userData.type),meshes=[];
   unit.traverse(n=>{if(n.isMesh)meshes.push(n)});
   let i=0;
   rig.traverse(n=>{
     if(!n.isMesh)return;
     const source=meshes[i++];
     n.geometry=source.geometry;n.material=source.material
   });
   rig.userData.assemble(1);
   base.remove(unit);base.add(rig);
   flash??=makeFlash();paired??=flash.clone();
   motion={rig,view:poseView(rig,selected,pilots[selected].interval)};
   if(paused)motion.view.capture();
   else motion.view.advance(.16);
   updatePlay();
   if(ctx)resize()
 }
 function updatePlay(){
   play.textContent=paused?'재생':'일시 정지';
   slow.setAttribute('aria-pressed',String(half));
   if(ctx)resize();
   lastPose=0;trigger()
 }
 function stepPose(now){
   const {rig,view}=motion,u=rig.userData;
   if(!paused&&lastPose)view.advance(clamp((now-lastPose)/1000,0,.16)*(half?.5:1));
   lastPose=now;
   if(label.textContent!==view.label)label.textContent=view.label;
   const value=Math.floor(view.phase*100)+'%';
   if(clock.textContent!==value)clock.textContent=value;
   bar.style.transform='scaleX('+view.phase+')';
   const f=view.flash;
   flash.visible=f>0;paired.visible=f>0&&selected===3;
   if(flash.visible){
     const node=selected===3?u.podR:view.side<0?u.muzzleL:u.muzzle;
     if(node!==flash.parent)node.add(flash);
     if(paired.visible&&paired.parent!==u.podL)u.podL.add(paired);
     flash.scale.setScalar((.6+.4*f)*(selected===1?1.65:1));paired.scale.copy(flash.scale);
     flash.children[0].material.opacity=.92*f;flash.children[1].material.opacity=.66*f
   }
 }
 play.onclick=()=>{paused=!paused;updatePlay()};
 slow.onclick=()=>{half=!half;updatePlay()};
 $('poseCatch').onclick=()=>{motion.view.capture();paused=true;updatePlay()};
 upper.onclick=()=>{zoom(scale>1.3?1:1.94)};

 // Use the combat skeleton on a tracking turntable, isolated from the
 // static stance and the firing preview. Keep movement in rig-local space.
 const directions={left:[1,0],right:[-1,0],forward:[0,1],back:[0,-1]};
 function stopWalk(){
   if(!walk)return;
   walk.rig.removeFromParent();base.add(unit);walk=null;
   walkPad.hidden=true;
   walkButton.textContent='보행';
   walkButton.setAttribute('aria-expanded','false');
   walkButton.setAttribute('aria-label','보행 미리보기');
   if(ctx)resize();
   trigger()
 }
 function walkView(dir){
   if(person||!directions[dir])return;
   if(!walk){
     stopDemo();
     const rig=createMech(unit.userData.type),mats=[];
     unit.traverse(o=>{if(o.isMesh)mats.push(o.material)});
     let i=0;
     rig.traverse(o=>{if(o.isMesh)o.material=mats[i++]});
     rig.userData.assemble(1);
     base.remove(unit);base.add(rig);
     const state={v:new T.Vector3(),aimPoint:new T.Vector3(0,4,30),strafe:0,thrust:0,slash:0,chain:0,ult:0,side:0,boostKick:0,dmg:0};
     walk={rig,state,time:0,prev:new T.Vector3(),goal:new T.Vector3(),last:performance.now()};
     walkButton.textContent='정지';
     walkButton.setAttribute('aria-expanded','true');
     walkButton.setAttribute('aria-label','보행 정지');
     walkPad.hidden=false;
     if(ctx)resize();
     zoom(1);tilt=.035
   }
   const [x,z]=directions[dir];
   walk.goal.set(x,0,z).multiplyScalar(pilots[selected].speed*.66);
   for(const b of walkPad.children)b.setAttribute('aria-pressed',String(b.dataset.step===dir));
   walk.angle=z?1.23:-.12;
   trigger()
 }
 function stepWalk(now){
   const {state,goal,rig,prev}=walk;
   const elapsed=clamp((now-walk.last)/1000,.001,.16);
   walk.last=now;
   if(walk.angle!=null){
     const gap=walk.angle-rot;
     rot+=Math.atan2(Math.sin(gap),Math.cos(gap))*(1-Math.exp(-9*elapsed))
   }
   const n=Math.ceil(elapsed*75),dt=elapsed/n;
   for(let i=0;i<n;i++){
     state.v.lerp(goal,1-Math.exp(-dt*10));
     state.strafe=-state.v.x/pilots[selected].speed;
     prev.copy(rig.position);
     rig.position.addScaledVector(state.v,dt);
     walk.time+=dt;
     combatMotion(rig,selected,state,dt,prev);
     const g=groundEvents(rig);
     if(g.brake)audio.contact('brake',g.brake*.81,selected,0);
     else if(g.step)audio.contact('step',.56,selected,0,-g.step*.14);
   }
   rig.userData.actuate(walk.time,0,0,false);
   // The inspection camera follows the pelvis while the solver sees the
   // unmodified translation, including direction changes between steps.
   rig.position.set(0,0,0)
 }
 walkButton.onclick=()=>{if(walk)stopWalk();else walkView('left')};
 for(const b of walkPad.children)b.onclick=()=>walkView(b.dataset.step);
 function makeFlash(){
   const glow=new T.Group(),tip=new T.OctahedronGeometry(1);
   const hot=new T.MeshBasicMaterial({color:0xffecb5,transparent:true,depthWrite:false,toneMapped:false});
   const rim=new T.MeshBasicMaterial({color:0xff912e,transparent:true,depthWrite:false,toneMapped:false});
   for(let j=0;j<6;j++){
     const m=new T.Mesh(tip,j?rim:hot),a=j*2*Math.PI/5;
     m.scale.set(j?.055:.135,j?.048:.125,j?.306:.49);
     if(j)m.position.set(Math.cos(a)*.143,Math.sin(a)*.143,.225);
     else m.position.z=.385;
     m.lookAt(m.position.x*2,m.position.y*2,m.position.z+.24);
     glow.add(m)
   }
   glow.visible=false;
   return glow
 }
 function startPreview(cues){
   if(panel.hidden||person||posing||selected!==2||reduced)return;
   const rig=createMech(unit.userData.type),rest=[],joints=[];
   unit.traverse(n=>rest.push(n));
   let i=0;
   rig.traverse(n=>{
     const pose=rest[i++];
     if(n.isMesh)n.material=pose.material;
     else joints.push([n,pose])
   });
   base.remove(unit);base.add(rig);
   flash??=makeFlash();
   // Keep both mounts braced through the short pause between bursts.
   const state={firing:true,aimPoint:new T.Vector3(0,4.1,32)};
   preview={rig,joints,state,cues,next:0,time:0};
   if(ctx)resize();
   preview.start=performance.now();
   trigger()
 }
 function stopPreview(){
   if(!preview)return;
   flash.visible=false;flash.removeFromParent();
   base.remove(preview.rig);base.add(unit);preview=null;
   if(ctx)resize();
   trigger()
 }
 function firePreview(){
   const p=preview,{rig,joints,state,cues}=p;
   const elapsed=performance.now()-p.start,last=cues[cues.length-1][0],tail=elapsed-last;
   if(tail>=495){stopPreview();return}
   // Split at exact shot boundaries when a slow frame spans several rounds.
   const advance=ms=>{
     if(ms>p.time)combatMotion(rig,2,state,(ms-p.time)*.001);
     p.time=ms
   };
   while(p.next<cues.length&&cues[p.next][0]<=elapsed){
     const [ms,,pan]=cues[p.next++];advance(ms);
     strike(rig,'primary',Math.sign(pan));
     (pan<0?rig.userData.muzzleL:rig.userData.muzzle).add(flash);
     flash.rotation.z=p.next*2.4
   }
   advance(elapsed);
   rig.userData.actuate(elapsed*.001,0,1,false);
   const blend=1-T.MathUtils.smoothstep(elapsed,0,cues[0][0])+T.MathUtils.smoothstep(tail,85,495);
   if(blend>0)for(const [joint,rest] of joints){
     joint.position.lerp(rest.position,blend);joint.quaternion.slerp(rest.quaternion,blend)
   }
   const age=p.next?elapsed-cues[p.next-1][0]:Infinity;
   flash.visible=age<59;
   if(flash.visible){
     const v=1-age/59;
     flash.scale.setScalar((.56+.44*v)*(.9+.1*Math.cos(p.next*5)));
     flash.children[0].material.opacity=.96*v;
     flash.children[1].material.opacity=.74*v
   }
 }
 function reset(){
   if(walk)walk.angle=null;
   tilt=person?.078:-.069;rot=person?-.456:[-.315,-.195,-.383,-.423][selected];
   if(posing){rot=[-.89,-.82,-.84,-.72][selected];tilt=.027}
   framing.hidden=!person;
   zoom(person?4.85:1);
   enter=reduced||posing?0:performance.now();trigger()
 }
 function compare(){
   const part=person&&width>=1.15*height?clamp((scale-1.54)/.74,0,1):0;
   panel.classList.toggle('comparing',part>.3);
   art.hidden=!part;
   if(part&&portraits?.[selected]){
     // Align the centre of the eyes in each original painting with the model.
     const [x,y,size]=[[998,268.5,1.205],[1067,280,1.002],[1058,368,1.037],[1085,257,1.076]][selected];
     const k=Math.max(size*height/941,.19*width/x,.24*width/(1672-x));
     art.style.backgroundImage='url("'+portraits[selected].src+'")';
     art.style.backgroundSize=(1672*k)+'px '+(941*k)+'px';
     art.style.backgroundPosition=(width*.19-x*k)+'px '+Math.min(0,height*.369-y*k)+'px';
     art.style.opacity=part;
   }
 }
 function resize(){
   if(panel.hidden)return;
   const {w,h}=measure();width=w;height=h;
   panel.classList.toggle("tight",w<656||w/h<1.48||h<343);
   const ratio=Math.min(2.5,Math.max(2,window.devicePixelRatio||1),Math.sqrt((renderer?3.35e6:(preview||walk||posing&&!paused)?560000:2.35e6)/(w*h)));
   compare();
   if(renderer)renderer.setSize(w*ratio,h*ratio,false);
   else{canvas.width=w*ratio;canvas.height=h*ratio}
   trigger()
 }
 function paint(now){
   request=0;if(panel.hidden||!unit)return;
   const phase=enter?Math.max(0,1-(now-enter)/680):0;
   const aspect=width/height,high=person?5.125:7.15;
   const stageX=aspect<1?.50:.554+(person&&aspect>=1.15?.071*clamp((scale-1.54)/.74,0,1):0),stageY=aspect<1?.44:.495;
   // Fit the swept tips of a rotating wing, including at a low angle.
   // The optical centre gradually returns to the chest during zoom.
   const frame=person?1.148:[1.413,1.224,1.187,1.232][selected];
   const safety=selected===0&&!person?Math.max(0,Math.min(1,Math.abs(tilt)*4-0.34))*.096:0;
   const distance=high/(2*Math.tan(camera.fov*Math.PI/360))*(aspect<1?1.4/aspect:frame+safety);
   const centre=person?0:[.609-.16*Math.max(0,tilt-.24),.094,.025,.147][selected];
   const focus=high*aim+(person?.011*clamp(scale-3,0,1):0)+centre*Math.max(0,2-scale);
   camera.aspect=aspect;camera.zoom=scale;
   camera.position.set(0,focus+distance*Math.sin(tilt),distance*Math.cos(tilt));camera.lookAt(0,focus,0);
   camera.updateProjectionMatrix();camera.projectionMatrix.elements[8]=1-2*stageX;
   camera.projectionMatrix.elements[9]=2*stageY-1;
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();camera.updateMatrixWorld();
   if(walk)stepWalk(now);
   base.rotation.y=rot-.51*phase**3;
   if(preview)firePreview();
   if(motion)stepPose(now);
   base.updateMatrixWorld(true);
   const toe=centroid.set(0,0,0).project(camera);
   foot.style.cssText='left:'+stageX*100+'%;top:'+(1-toe.y)*50+'%;width:'+height*.42*scale+'px;height:'+height*.078*scale+'px';
   if(renderer)renderer.render(stage,camera);
   else{ctx.clearRect(0,0,canvas.width,canvas.height);paintModels(ctx,camera,T,[base],3)}
   if(phase>0||preview||walk||(motion&&!paused))trigger()
 }
 function zoom(z){
   enter=0;scale=clamp(z,1,6.4);
   aim=person?.5+.379*clamp((scale-1)/2.4,0,1)+.034*clamp((scale-4)/2.4,0,1):
     .50+Math.min(1,(scale-1)/2.25)*.298;
   if(posing){
     upper.textContent=scale>1.3?'전신':'상체';
     upper.setAttribute('aria-pressed',String(scale>1.3));
     aim=.5+.18*clamp((scale-1)/.94,0,1)
   }
   framing.textContent=scale>=2?'전신':'헬멧';
   compare();trigger()
 }
 function change(i){stopDemo();selected=(i+4)%4;choose(selected);audio.sfx('ui');model()}
 function close(){
   stopDemo();stopWalk();stopPose();
   if(request)cancelAnimationFrame(request);request=0;
   pointers.clear();panel.hidden=true;$('menu').inert=false;
   if(renderer)renderer.setSize(2,2,false);else canvas.width=canvas.height=2;
   $('bayOpen').focus({preventScroll:true})
 }
 const picks=pilots.map((spec,i)=>{
   const b=document.createElement('button');b.setAttribute('aria-label',spec.name);b.onclick=()=>change(i);
   const image=document.createElement('i');image.className='face '+spec.id;
   b.append(image);$('bayRoster').append(b);return b
 });
 $('bayClose').onclick=()=>{close();audio.sfx('ui')};
 $('bayStart').onclick=()=>{close();launch()};
 tabs.forEach((b,i)=>b.onclick=()=>{stopDemo();person=i===1;posing=i===2;audio.sfx('ui');model()});
 framing.onclick=()=>{tilt=scale>=2?.018:.078;zoom(scale>=2?1:4.85)};
 $('bayZoom').onclick=()=>zoom(scale*1.5);$('bayReduce').onclick=()=>zoom(scale/1.5);$('bayReset').onclick=reset;
 const separation=()=>{const [a,b]=pointers.values();return Math.max(2,Math.hypot(a.x-b.x,a.y-b.y))};
 canvas.onpointerdown=e=>{
   e.preventDefault();canvas.setPointerCapture(e.pointerId);enter=0;
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 };
 canvas.onpointermove=e=>{
   const point=pointers.get(e.pointerId);if(!point)return;
   const span=pointers.size===2?separation():0;
   const {dx,dy}=pointerDelta(e.clientX-point.x,e.clientY-point.y);
   point.x=e.clientX;point.y=e.clientY;
   if(span){zoom(scale*separation()/span);return}
   if(walk)walk.angle=null;
   rot+=dx*5/height
   if(scale>1.05)aim=clamp(aim+1.12*dy/(height*scale),.4/scale,1-.30/scale);
   else tilt=clamp(tilt+dy*1.7/height,-.32,.69);
   trigger()
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
 canvas.onwheel=e=>{e.preventDefault();zoom(scale*Math.exp(-clamp(e.deltaY,-220,220)*.0018))};
 panel.onkeydown=e=>{
   if(e.code==='Escape'){e.preventDefault();e.stopPropagation();close();return}
   if(e.code==='Tab'){
     const buttons=[...panel.querySelectorAll('canvas,button')].filter(el=>!el.closest('[hidden]')),i=buttons.indexOf(document.activeElement);
     e.preventDefault();buttons[(i+buttons.length+(e.shiftKey?-1:1))%buttons.length].focus({preventScroll:true});return
   }
   if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){
     e.preventDefault();enter=0;
     if(walk)walk.angle=null;
     if(e.code==='ArrowLeft'||e.code==='ArrowRight'){rot+=e.code==='ArrowLeft'?-.17:.17;trigger()}
     else zoom(scale*(e.code==='ArrowUp'?1.16:1/1.16))
   }
 };
 window.addEventListener('resize',resize);

 return {startPreview,stopPreview,stopWalk,open(i,portrait=false,profile=false,move=null,pose=false){
   posing=pose;paused=reduced;half=true;
   panel.hidden=false;selected=i;person=portrait;resize();model();
   if(move)walkView(move);
   if(person&&profile){rot=-1.384;tilt=.078;enter=0;trigger()}
   $('bayClose').focus({preventScroll:true})
 }}
}
