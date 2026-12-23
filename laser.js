import {SHOT_REACH} from './field.js';
// Take one snapshot of the firing line. The pods are visual feeders, never
// separate sources of damage. A front target can die without cutting the beam.
import {Vector3} from './three.module.js';
import {blocked,wallImpact} from './cover.js';

export function traceLaser(from,aim,enemies=[],center){
 const dir=aim.clone().sub(from).normalize();
 const range=dir.y<0?Math.min(SHOT_REACH,Math.max(0,(from.y-.05)/-dir.y)):SHOT_REACH;
 const far=from.clone().addScaledVector(dir,range);
 const wall=wallImpact(from,far),end=wall||far,limit=from.distanceTo(end);
 const hits=[];
 for(const enemy of enemies){
  if(!enemy.alive)continue;
  const chest=center(enemy),distance=chest.clone().sub(from).dot(dir);
  if(distance<=0||distance>limit)continue;
  const point=from.clone().addScaledVector(dir,distance);
  if(point.distanceToSquared(chest)>(1.3*enemy.size+1.2)**2||blocked(from,chest))continue;
  hits.push({enemy,point,distance})
 }
 hits.sort((a,b)=>a.distance-b.distance);
 return {from,dir,end,wall,hits}
}

export function emitLaser(unit,shot,tint,fx,sig){
 const {from,dir,end,wall,hits}=shot;
 const join=from.clone().addScaledVector(dir,Math.min(2.2,(hits[0]?.distance??from.distanceTo(end))*.55));
 for(const pod of [unit.userData.podL,unit.userData.podR]){
  const muzzle=pod.getWorldPosition(new Vector3());
  if(blocked(muzzle,join))continue;
  sig.emit('laser',muzzle,join,tint,.42);
  fx.burst(muzzle,'muzzle',tint,.65);
 }
 sig.emit('laser',join,end,tint,1);
 fx.burst(join,'muzzle',tint,1.15);
 if(wall)fx.burst(wall,'hit','#ffb868',.83)
}
