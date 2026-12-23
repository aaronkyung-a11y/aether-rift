import {SPAWN_RADIUS} from './field.js';
import {hunterSpec} from './hunters.js';
import {Vector3} from './three.module.js';
export const TIMED=-2, LIMIT=60;

// Pick a reachable point in front of the shoulder camera. Near the deck rim
// widen the search arc gradually. Never rotate the camera behind the user.
export function entryPoint(at,yaw,kills){
 const spec=hunterSpec(kills),sign=kills%2?-1:1;
 let best,score=-Infinity;
 for(const d of [0,.21,-.21,.48,-.48,.82,-.82,1.21,-1.21,1.66,-1.66,2.2,-2.2,Math.PI]){
   const a=yaw+sign*d;
   const point=new Vector3(at.x+Math.sin(a)*spec.range,0,at.z-Math.cos(a)*spec.range);
   point.clampLength(0,SPAWN_RADIUS);
   const delta=new Vector3(point.x-at.x,0,point.z-at.z);
   const range=delta.length();
   if(range<11)continue;
   const angle=Math.acos(Math.max(-1,Math.min(1,(delta.x*Math.sin(yaw)-delta.z*Math.cos(yaw))/range)));
   const quality=-Math.abs(range-spec.range)-12*angle+(!kills||d!==.21?0:3);
   if(quality>score){best=point;score=quality}
 }
 return {spec,point:best};
}
export function saveRun(pilot,level,score,kills){
 const key='rift-sprint-v1-'+pilot+'-'+level;
 let prior;
 try{prior=JSON.parse(localStorage.getItem(key))}catch{}
 if(!Number.isSafeInteger(prior?.score)||!Number.isSafeInteger(prior?.kills))prior={score:0,kills:0};
 const improved=kills>prior.kills||kills===prior.kills&&score>prior.score;
 const best=improved?{score,kills}:prior;
 if(improved)try{localStorage.setItem(key,JSON.stringify(best))}catch{}
 return {improved,best}
}
