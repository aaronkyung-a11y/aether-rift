// Run the field rig on an independent clock. Capture moves forward to an
// exact contact/recoil frame, even if a display frame covered multiple shots.
import {Vector3} from './three.module.js';
import {combatMotion,strike} from './combat-motion.js';
import {beginCut} from './blades.js';

const hz=120;
const cuts=[60,98,136];
const clips=[
 {length:244,marks:[76,114,158]},
 {length:268,marks:[136,145,174]},
 {length:260,marks:[76,106,166]},
 {length:278,marks:[71,92,181]}
];

export function poseView(rig,index,interval=.083){
 const clip=clips[index],v=new Vector3(),aimPoint=new Vector3(0,4.2,28);
 const s={v,aimPoint,strafe:0,thrust:0,chain:0,slash:0,ult:0,side:0,charge:0,boostKick:0,dmg:0};
 let time=0,frame=0,fraction=0,round=0,last=-1000,side=1,stage='대기';
 const shoot=(kind='primary',d=1)=>{
   last=frame;side=d;
   strike(rig,kind,d);
   s.thrust=1
 };
 function step(){
   frame=(frame+1)%clip.length;
   time++;
   if(!frame){round=0;last=-1000;s.chain=0}
   const f=frame,t=2*Math.PI*f/clip.length;
   aimPoint.set(8*Math.sin(t),5.2-4.6*Math.cos(t),28);
   s.thrust=Math.max(0,s.thrust-7/hz);
   if(index===0){
     const cut=cuts.indexOf(f);
     if(cut!==-1){
       const left=cut!==1;
       shoot('primary',left?-1:1);
       s.chain=cut+1;s.cut=beginCut(cut===2?'double':'slash',left);
       s.cut.finisher=cut===2
     }
     if(s.cut&&(s.cut.age+=1/hz)>=s.cut.total)s.cut=null;
     stage=f<60?'검술 준비':f<98?'왼손 베기':f<136?'오른손 베기':f<183?'낙성참':'자세 회복'
   }else if(index===1){
     s.firing=f>=24&&f<137;
     s.charge=s.firing?Math.min(1,.015+(f-24)*1.05/hz):0;
     if(f===137)shoot();
     stage=f<24?'표적 추적':f<136?'레일건 충전':f===136?'최대 충전':f<172?'포신 반동':'자세 회복'
   }else if(index===2){
     s.firing=f>=42&&f<174;
     if(round<10&&f===72+Math.round(hz*interval*round)){
       shoot('primary',round++%2?1:-1)
     }
     stage=f<42?'표적 추적':f<72?'쌍열포 조준':f<180?(side<0?'왼쪽 포신':'오른쪽 포신')+' · '+round+'발':'자세 회복'
   }else{
     if(f===48||f===87)shoot();
     if(f===176)shoot('skill');
     stage=f<48?'표적 추적':f<87?'드론 전개':f<145?'동시 사격':f<176?'조준 전환':f<226?'관통 레이저':'자세 회복'
   }
   const load=combatMotion(rig,index,s,1/hz);
   rig.userData.actuate(time/hz,0,load,false)
 }
 return {
   advance(seconds){
     fraction+=seconds*hz;
     while(fraction>=1-1e-8){step();fraction--}
   },
   capture(){
     fraction=0;
     const next=clip.marks.find(f=>f>frame)??clip.marks[0];
     do step();while(frame!==next)
   },
   get phase(){return frame/clip.length},
   get label(){return stage},
   get side(){return side},
   get flash(){return index===0?0:Math.max(0,1-(frame-last)/[1,12,8,12][index])}
 }
}
