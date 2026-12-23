// The drill uses the same guns, cover volumes and camera as a District 9 run.
// All distances are in world metres. "Protected" refers to this opponent only.
import {blocked,wallImpact} from './cover.js';

export const COVER=-6;
export const stations=[
 {name:'우측 사격',start:[-8,0,32],goal:[-5,0,9],side:1,timer:2.8},
 {name:'좌측 사격',start:[8,0,33],goal:[5,0,10],side:-1,timer:2.35},
 {name:'상승 사격',start:[-8,0,32],goal:[-8,0,11],side:0,timer:2.1}
];

// A long gun poking through the far side of a wall is still obstructed.
export function shotPath(chest,bore,aim){
 const mount=wallImpact(chest,bore);
 if(mount)return {from:chest,end:mount,clear:false};
 const wall=wallImpact(bore,aim);
 return {from:bore,end:wall||aim,clear:!wall}
}
export function barrelMask(chest,left,right,aim){
 const stopped=p=>blocked(chest,p)||blocked(p,aim);
 return (left&&stopped(left)?1:0)|(right&&stopped(right)?2:0)
}
export function coverLesson(round){
 const station=stations[round-1],{start,side,timer}=station;
 let hits=0,returnIn=0,done=false;
 const onSide=p=>side?(p.x-start[0])*side>1.65:p.y>=1;
 const move=side>0?'오른쪽으로 이동':side<0?'왼쪽으로 이동':'상승 버튼을 누르세요';
 return {
   station,
   get done(){return done},
   get hits(){return hits},
   get remaining(){return returnIn},
   hit(p,eye,enemy){
     if(done||hits===3||!onSide(p)||blocked(eye,enemy))return false;
     if(++hits===3)returnIn=timer;
     return true
   },
   step(dt,eye,enemy){
     if(done||hits<3)return null;
     returnIn=Math.max(0,returnIn-dt);
     if(returnIn>1e-7)return null;
     returnIn=0;
     const wall=wallImpact(enemy,eye);
     if(wall)done=true;
     else hits=0;
     return {protected:done,point:wall||eye}
   },
   hint(p,eye,enemy,touch){
     if(done)return '엄폐 성공';
     const shielded=blocked(eye,enemy);
     if(hits===3){
       if(shielded)return '그대로 대기';
       if(p.y>.4)return '상승을 멈추고 착지';
       return p.x<start[0]?'오른쪽 엄폐물 뒤로':'왼쪽 엄폐물 뒤로'
     }
     if(!onSide(p))return !side&&!touch?'Space로 상승':move;
     if(shielded)return side?'모서리 밖으로 더 이동':'조금 더 상승';
     return touch?'쌍열포를 길게 누르세요':'J를 길게 누르세요'
   }
 }
}
