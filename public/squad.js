// Tactical flight, single-player only. Wingmen have physical rigs and weapons;
// formation orders never reposition a live mech through a building.
import {Vector3} from './three.module.js';
import {createMech} from './mech.js';
import {combatMotion,impactMotion,strike} from './combat-motion.js';
import {beginCut,sweep} from './blades.js';
import {staggerPose,staggerHit} from './stagger.js';
import {traceLaser,emitLaser} from './laser.js';
import {blocked,moveSuit,steer,cityEnabled,groundAt} from './cover.js';
import {foldArmor} from './clearance.js';
import {bound} from './field.js';

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const {sin,cos,atan2,exp,min,max,hypot}=Math;
const delta=(a,b)=>atan2(sin(a-b),cos(a-b));
const flat=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const clamp=(x,l,h)=>max(l,min(h,x));
const above=(v,y=4)=>v.clone().add(V(0,y,0));
const profiles=[
 {name:'리라',type:0,tint:'#ff9f45',max:1060,speed:13.8,stand:3.7,reach:5.3},
 {name:'카엘',type:1,tint:'#5dc6ff',max:1490,speed:9.8,stand:21,reach:69},
 {name:'레아',type:4,tint:'#ff4c88',max:985,speed:15.6,stand:14,reach:50},
 {name:'솔',type:5,tint:'#45ffd1',max:1240,speed:11.7,stand:29,reach:84}
];
const orders={focus:'집중 공격',split:'분산 공격',cover:'엄호',rescue:'구조'};
const links={'01':'일광 참격','02':'장미 쌍검','03':'비취 월광','12':'교차 포화','13':'쌍성 관통포','23':'유성 폭격'};
const linkDelay=.65;

function wing(index,slot){
 const pilot=profiles[index],mesh=createMech(pilot.type);
 mesh.userData.assemble(1);
 return {...pilot,index,slot,mesh,size:1,alive:true,hp:pilot.max,v:V(),aimPoint:V(),target:null,
   rise:0,side:0,hand:slot,cycle:0,gun:.72+.22*slot,burst:0,cut:null,chain:0,
   thrust:0,boostKick:0,evade:0,dodge:V(),dodgeWait:0,turn:1,inv:0,rescue:0,downTime:0,
   think:0,route:null,puffs:0};
}

// First point of closest approach to the moving shot. Sampling a single
// endpoint lets a round pass through both pilot and wingmen on slow phones.
function approach(from,vector,point){
 const t=clamp(point.clone().sub(from).dot(vector)/(vector.lengthSq()||1),0,1);
 return {t,p:from.clone().addScaledVector(vector,t)}
}

export function makeSquad({hero,index,roster=[],center,hurt,fx,sig,sound=()=>{},announce=()=>{}}){
 const pair=index===0||index===3?[1,2]:[0,3];
 const ids=[...new Set([...roster,...pair])].filter(i=>i!==index&&profiles[i]).slice(0,2);
 const units=ids.map((id,i)=>wing(id,i?1:-1));
 const roots=units.map(a=>a.mesh),leader=()=>above(hero.position);
 const foes=new WeakMap();
 let mode='split',cooldown=0,combo=null,quiet=false,focus=null,clock=0,last='split',disposed=false,partner=-1;
 let enemies=[],locked=null;
 function regroup(){
   combo=focus=null;
   for(const a of units){
     const p=a.mesh.position,theta=hero.rotation.y;
     p.copy(hero.position).add(V(8*a.slot,0,2.4).applyAxisAngle(V(0,1,0),theta));
     bound(p);moveSuit(p,null);a.mesh.rotation.y=theta;
     a.v.set(0,0,0);a.target=a.route=a.cut=null;a.evade=a.burst=a.think=a.rescue=0;
     a.aimPoint.set(0,4,60);
     combatMotion(a.mesh,a.index,a,1/75,p);
     if(!a.alive)staggerPose(a.mesh,.55,1)
   }
 }
 regroup();

 // The original victim stays selected from the first telegraph through
 // release. Cover prioritises wingmen while split leaves more pressure on lead.
 function threat(e){
   if(disposed||e.big||e.hardpoint||!e.alive)return null;
   const prior=foes.get(e);
   if(e.tele>0||e.rush>0)return prior?.victim?.alive?prior.victim:null;
   if(prior&&prior.cycle===e.cycle&&prior.mode===mode&&prior.until>clock&&
      (!prior.victim||prior.victim.alive))return prior.victim;
   const start=center(e),distance=start.distanceTo(leader());
   let victim=null,best=Infinity;
   const n=((e.cycle||0)+Math.round((e.offset||0)*.5))%5;
   const prefer=n<(mode==='cover'?4:2);
   for(const a of units){
     if(!a.alive||a.inv>0)continue;
     const p=center(a),d=start.distanceTo(p);
     if(d>=best||d>max(54,distance+12)||blocked(start,p))continue;
     if(prefer||d<distance*.56||blocked(start,leader())){victim=a;best=d}
   }
   foes.set(e,{cycle:e.cycle,mode,until:clock+.27,victim});
   return victim
 }
 function damage(a,amount,p,dir=V()){
   if(disposed||!a?.alive||a.inv>0||!(amount>0)||!units.includes(a))return false;
   a.hp=max(0,a.hp-Math.ceil(amount*(a.fort?.64:1)));
   impactMotion(a.mesh,dir,min(1,amount/180));
   fx.burst(p||center(a),'hit',a.tint,quiet?.26:.49);
   if(a.hp===0){
     a.alive=false;a.rise=a.downTime=a.rescue=a.evade=a.burst=a.fort=a.thrust=a.charge=a.boostKick=0;
     a.target=a.route=a.cut=null;a.v.set(0,0,0);a.dashing=a.firing=false;
     staggerHit(a.mesh,dir);
     fx.burst(center(a),'smolder','#f59747',.61);
     sound('rupture',a.mesh.position);
     announce(a.name+' 기동 정지 · 7m 안에서 구조',1.55)
   }
   return true
 }
 function intercept(old,m){
   const path=m.p.clone().sub(old),pilot=leader();
   const leaderHit=approach(old,path,pilot),radius=m.big?1.95:1.53;
   let best=leaderHit.p.distanceTo(pilot)<radius?leaderHit.t:Infinity,hit=null,at;
   for(const a of units)if(a.alive&&a.inv<=0){
     const pos=center(a),{t,p}=approach(old,path,pos);
     if(t<best&&p.distanceTo(pos)<radius&&!blocked(p,pos)){hit=a;best=t;at=p}
   }
   return hit?damage(hit,m.n,at,m.v):false
 }
 function beam(from,dir,len,n,radius=1.65){
   const axis=dir.clone().multiplyScalar(len);
   let count=0;
   for(const a of units)if(a.alive){
     const goal=center(a),{p}=approach(from,axis,goal);
     if(goal.distanceTo(p)<radius&&!blocked(from,goal)&&damage(a,n,p,dir))count++
   }
   return count
 }
 function blast(at,r,n){
   let count=0;
   for(const a of units)if(a.alive){
     const p=center(a),dist=flat(at,p);
     if(dist<r&&Math.abs(at.y-a.mesh.position.y)<r+1&&!blocked(at,p)&&
        damage(a,n,p,p.clone().sub(at)))count++
   }
   return count
 }

 function select(a,other){
   if(combo?.goal.alive)return combo.goal;
   if(mode==='focus'&&focus?.alive)return focus;
   const p=center(a);
   let best=Infinity,choice=null;
   for(const e of enemies)if(e.alive){
     const pt=center(e),d=p.distanceTo(pt);
     let cost=d+.28*flat(hero.position,pt);
     if(blocked(p,pt))cost+=43;
     if(mode==='split'&&(other.target===e&&other.alive||e===locked))cost+=46;
     if(mode==='cover')cost+=flat(hero.position,pt)*.92-(e.tele>0?10:0);
     if(e===a.target)cost-=5;
     if(a.index===0&&e.sniper)cost-=7;
     if(cost<best){best=cost;choice=e}
   }
   return choice
 }
 function engageLink(goal,final=false,auto=false){
   if(disposed||!goal?.alive)return false;
   if(!final&&(cooldown>0||combo))return false;
   if(final&&combo?.final)return true;
   const p=center(goal),start=leader();
   const active=units.filter(a=>a.alive&&!a.rise&&!blocked(center(a),p)&&center(a).distanceTo(p)<101);
   if(!final&&(!active.length||blocked(start,p)||start.distanceTo(p)>100))return false;
   const lead=active.find(a=>a.index!==partner)||active[0];
   const key=lead?[index,lead.index].sort().join(''):'';
   if(lead)partner=lead.index;
   combo={goal,age:0,active,final,key,armed:false};
   cooldown=14;
   for(const a of active){
     a.target=goal;a.route=null;a.evade=a.burst=0;
     a.think=.7;a.gun=max(.85,a.gun);
     const origin=center(a);
     fx.burst(origin,'sync',a.tint,.63);
     if(!quiet&&!blocked(origin,start))fx.beam(origin,start,a.tint,.42,.24)
   }
   announce(final?'최종 일격 · 리프트 브레이크':(auto?'붕괴 연계':'합동기')+' · '+links[key],1.1);
   sound('gravity',start);
   return true
 }
 function releaseLink(dt){
   if(!combo)return;
   const c=combo,e=c.goal;
   if(!e.alive){combo=null;return}
   c.age+=dt;
   const p=center(e),start=leader();
   if(c.age>=.35&&!c.armed){
     c.armed=true;
     for(const a of c.active)if(a.alive){
       strike(a.mesh,'skill');a.thrust=1;
       if(!blocked(center(a),p))fx.beam(center(a),p,a.tint,.23,.30)
     }
   }
   if(c.age+1e-8<linkDelay)return;
   // Clear before calling hurt(), which may immediately schedule the V50
   // core execution as a result of this exact hit.
   combo=null;
   let pairs=0;
   for(const a of c.active)if(a.alive){
     const origin=center(a);
     if(blocked(origin,p))continue;
     const u=a.mesh.userData,port=(a.index===0?u.weapon:a.index===3?u.podR:u.muzzle).getWorldPosition(V());
     if(blocked(origin,port)||blocked(port,p))port.copy(origin);
     strike(a.mesh,'primary');a.thrust=1;
     sig.emit(['cross','rail','inferno','laser'][a.index],port,p,a.tint,quiet?.5:1.07);
     if(!quiet)fx.beam(port,p,a.tint,.72,.21);
     pairs++
   }
   if(!c.final&&(!pairs||blocked(start,p))){cooldown=min(3,cooldown);return}
   const tint=profiles[index].tint;
   if(!blocked(start,p))sig.emit(index===0?'cross':'rail',start,p,tint,quiet?.64:1.22);
   const nova=c.final||c.key==='23';
   if(nova||c.key==='13')sig.emit('nova',above(p,27),p,'#afffff',quiet?.68:1.34);
   fx.burst(p,c.final?'ult':'crit',tint,quiet?.66:1.1);
   sound(c.final?'ult':'heavy',p);
   const dir=p.clone().sub(start).normalize();
   hurt(e,c.final?1200:330+95*pairs,true,'link',p.clone(),dir);
   if(!c.final){
     const radius=c.key==='23'?11:c.key==='12'?8:0;
     if(radius)for(const t of enemies)if(t!==e&&t.alive&&center(t).distanceTo(p)<radius&&!blocked(p,center(t)))
       hurt(t,115,false,'squad',center(t),center(t).sub(p).normalize());
     if(c.key==='13'){
       const line=traceLaser(start,p,enemies,center);
       for(const t of line.hits)if(t.enemy!==e&&t.enemy.alive)hurt(t.enemy,165,false,'squad',t.point,line.dir)
     }
     if(c.key==='01'||c.key==='02'||c.key==='03'){
       sig.emit('cross',above(p,3),p,tint,.85);
       if(e.alive)hurt(e,94,false,'squad',p.clone(),dir)
     }
   }
 }
 function order(key,goal){
   if(disposed)return false;
   if(key==='link'){
     const aim=goal?.alive?goal:locked?.alive?locked:units.find(a=>a.alive&&a.target?.alive)?.target;
     if(engageLink(aim))return true;
     announce(cooldown>0?'합동기 · '+Math.ceil(cooldown)+'초':'아군과 함께 보이는 적을 조준하세요',1.15);
     return false
   }
   if(!Object.hasOwn(orders,key))return false;
   if(key==='rescue'&&units.every(a=>a.alive)){announce('편대 전원 정상',.92);return false}
   if(mode!=='rescue')last=mode;
   mode=key;focus=key==='focus'&&goal?.alive?goal:null;
   for(const a of units){a.route=null;a.think=0}
   announce('편대 · '+orders[key],.87);return true
 }
 function aid(a,other,dt){
   const dest=center(a);
   const near=o=>o.distanceTo(dest)<7&&!blocked(o,dest);
   const lead=near(leader()),wing=mode==='rescue'&&other.alive&&near(center(other));
   a.rescue=clamp(a.rescue+dt*(lead||wing?1/1.5:-.7),0,1);
   if(wing&&!quiet&&a.puffs<=0){
     fx.beam(center(other),dest,'#83ffe8',.35,.13);a.puffs=.115
   }
   if(a.rescue<1-1e-6)return;
   a.alive=true;a.hp=Math.ceil(.48*a.max);a.inv=2;
   a.rescue=0;a.gun=.63;a.think=0;a.downTime=0;a.rise=.46;
   if(mode==='rescue'&&other.alive)mode=last;
   fx.burst(dest,'sync','#76ffe2',.95);sound('deploy',dest);
   announce(a.name+' 복귀 · 장갑 48%',1)
 }

 // Pick a physically reachable flank. If a wall covers the firing line the
 // navigation goal moves to the target rather than hugging the wrong facade.
 function steerWing(a,other,dt,danger){
   const p=a.mesh.position,to=a.target,e=to?.alive?to:null;
   const saving=mode==='rescue'&&!other.alive;
   const pos=hero.position,dLead=flat(p,pos),mid=center(a);
   const theta=hero.rotation.y;
   const aim=e?center(e):above(pos).add(V(sin(theta),0,cos(theta)).multiplyScalar(35));
   const dist=flat(p,aim),exposed=e&&!blocked(mid,aim);
   // Use distinct recall / release distances to avoid a wingman oscillating
   // when a far objective is on the other side of the expanded city.
   const range=flat(pos,aim);
   a.recalled=dLead>87||range>99||a.recalled&&(dLead>42||range>87);
   const attack=!!(e&&!saving&&!a.recalled&&(mode!=='cover'||range<17&&a.index===0));
   let dest;
   if(saving)dest=other.mesh.position.clone();
   else if(!attack){
     // Stay ahead and to one side so the pilot can still see the crosshair.
     dest=pos.clone().add(V(7.15*a.slot,0,mode==='cover'?6.4:3.5).applyAxisAngle(V(0,1,0),theta))
   }else{
     const forward=aim.clone().sub(pos).setY(0).normalize();
     const side=V(forward.z,0,-forward.x);
     const stand=a.index===0?3.25+.51*e.size:a.stand;
     const flank=a.slot*(a.index===0?1.45:a.index===2?10+4*sin(clock*1.4):6);
     dest=aim.clone().addScaledVector(forward,-stand).addScaledVector(side,flank);
     if(!exposed)dest.copy(aim)
   }
   dest.y=0;bound(dest);moveSuit(dest,null);
   const route=steer(a,dest,1.28,dt);
   const travel=(route||dest).clone().sub(p).setY(0);
   const d=travel.length(),dash=d>15||(d>8&&a.index===0&&attack)||dLead>28;
   const run=a.speed*(dLead>45?3.6:dash?2.12:1);
   const stop=saving&&!route?3.1:route?.12:.55;
   travel.setLength(min(run,max(0,d-stop)*4));
   if(!saving&&a.dodgeWait<=0&&!a.cut&&!combo){
     for(const m of danger){
       const v=m.v,t=mid.clone().sub(m.p).dot(v)/(v.lengthSq()||1);
       if(m.expired||t<.07||t>.34||mid.distanceTo(m.p.clone().addScaledVector(v,t))>1.98)continue;
       a.dodge.set(-v.z,0,v.x).normalize().multiplyScalar(a.turn);a.turn*=-1;
       a.evade=.27;a.dodgeWait=a.index===2?1.39:2.42;
       fx.burst(mid,'boost',a.tint,.51);break
     }
   }
   if(a.evade>0)travel.copy(a.dodge).multiplyScalar(31);
   const previous=p.clone();
   const thrust=a.evade>0||dash&&d>5;
   if(thrust&&!a.dashing)a.boostKick=1;
   a.dashing=thrust;
   a.v.lerp(travel,1-exp(-dt*(thrust?17:11)));
   p.addScaledVector(a.v,dt);
   // Project the two separation constraints before resolving buildings.
   for(const avoid of [pos,other.mesh.position]){
     const away=p.clone().sub(avoid).setY(0);
     if(Math.abs(avoid.y-p.y)>5)continue;
     if(away.lengthSq()<.00001)away.set(a.slot,0,.1);
     if(away.length()<4.9)p.addScaledVector(away.normalize(),min(dt*13,4.9-flat(p,avoid)))
   }
   const melee=e&&attack&&a.index===0&&dist<18;
   const targetY=melee?clamp(aim.y-4.17,0,e.hardpoint?38:9):saving?other.mesh.position.y:0;
   p.y+=clamp(targetY-p.y,-17*dt,16*dt);
   bound(p);moveSuit(p,previous,a.v);
   const air=p.y>groundAt(p.x,p.z,p.y+.01)+.05;
   const facing=e?aim:dest;
   const yaw=e||d>2?atan2(facing.x-p.x,facing.z-p.z):theta;
   a.mesh.rotation.y+=delta(yaw,a.mesh.rotation.y)*(1-exp(-dt*14));
   const C=cos(a.mesh.rotation.y),S=sin(a.mesh.rotation.y);
   const look=a.aimPoint.copy(aim).sub(p);
   look.set(look.x*C-look.z*S,look.y,look.z*C+look.x*S);
   a.v.copy(p).sub(previous).multiplyScalar(1/dt).clampLength(0,60);
   a.strafe=clamp((a.v.x*C-a.v.z*S)/a.speed,-1,1);
   const fire=!!(exposed&&!saving&&look.z>0&&Math.abs(look.x)<max(1.8,look.z*.54)
     &&(a.index===0?dist<=5.35+e.size*.43&&Math.abs(look.y-4)<4:look.length()<a.reach));
   a.firing=fire;
   a.fort=+(fire&&a.index===1&&a.v.length()<2.3);
   a.charge=fire&&a.index===1?clamp(1-a.gun/.71,0,1):0;
   if(a.index===0&&!a.cut&&fire&&a.gun<=0){
     a.hand*=-1;a.cycle++;a.chain=a.cycle%3===0?3:1;
     a.cut=beginCut(a.chain===3?'double':'slash',a.hand<0);
     a.gun=a.chain===3?1.22:.79;
     strike(a.mesh,'primary',a.hand);
     a.bladeTarget=e;a.thrust=1
   }
   const u=a.mesh.userData;
   for(const jet of u.thrusters){
     jet.visible=thrust||air;jet.scale.y=thrust?2.11:.65;
     if(a.puffs<=0&&thrust&&!quiet&&dLead<31)fx.exhaust(jet.getWorldPosition(V()),a.v,a.tint)
   }
   if(a.puffs<=0)a.puffs=.075;
   const stance=combatMotion(a.mesh,a.index,a,dt,previous);
   u.actuate(clock,+thrust,stance,thrust||air);
   if(cityEnabled)foldArmor(a.mesh,dt);
   if(a.cut){
     if(!sweep(a.cut,dt,a.mesh,enemies,fx,a.tint,
       (victim,n,kind,point)=>hurt(victim,Math.round(n*.44),false,'squad',point,center(victim).sub(center(a)).normalize()),
       cue=>sound(cue,p))){a.cut=a.bladeTarget=null}
   }else if(fire&&a.gun<=0&&a.index>0)shoot(a,e)
 }

 function shoot(a,e){
   const u=a.mesh.userData,pt=center(e),start=center(a);
   const socket=id=>id===3?(a.hand>0?u.podR:u.podL):a.hand>0?u.muzzle:u.muzzleL;
   let muzzle=socket(a.index).getWorldPosition(V());
   const obstructed=()=>blocked(start,muzzle)||blocked(muzzle,pt);
   if(obstructed()){
     a.hand*=-1;muzzle=socket(a.index).getWorldPosition(V());
     if(obstructed()){a.gun=.18;return}
   }
   const direction=pt.clone().sub(muzzle).normalize();
   const skin=pt.clone().addScaledVector(direction,-.92*e.size);
   const id=a.index;
   a.cycle++;a.thrust=1;
   const laser=id===3&&a.cycle%3===0;
   strike(a.mesh,laser?'skill':'primary',a.hand,.82);
   a.hand*=-1;
   if(laser){
     a.gun=2.06;
     const line=traceLaser(muzzle,pt,enemies,center);
     emitLaser(a.mesh,line,a.tint,fx,sig);
     sound('rail',muzzle);
     for(const h of line.hits)if(h.enemy.alive)hurt(h.enemy,119,false,'squad',h.point,line.dir);
     return
   }
   fx.burst(muzzle,'muzzle',a.tint,quiet?.23:id===1?.61:.32);
   let power;
   if(id===1){
     sig.emit('rail',muzzle,skin,a.tint,quiet?.44:.78);
     sound('rail',muzzle);power=132;a.gun=1.58
   }else if(id===2){
     a.burst++;
     const end=a.burst===4;
     if(end)a.burst=0;
     if(end&&a.cycle%8===0){
       fx.burst(skin,'explode',a.tint,.47);power=49
     }else power=19;
     a.gun=end?.85:.119;sig.tracer(muzzle,skin,'twin');
     if(a.burst===1)sound('enemy',muzzle)
   }else{
     sig.tracer(muzzle,skin,'drone');power=49;a.gun=.58;sound('drone',muzzle)
   }
   hurt(e,power,false,'squad',skin,direction)
 }

 function update(dt,hostiles,target,danger=[],soft=false){
   if(disposed||!(dt>0))return;
   quiet=soft;enemies=hostiles;locked=target;
   cooldown=max(0,cooldown-dt);clock+=dt;
   if(mode==='focus'&&locked?.alive)focus=locked;
   for(const [i,a] of units.entries()){
     const other=units[1-i];
     for(const name of ['gun','think','inv','evade','dodgeWait','puffs'])a[name]=max(0,a[name]-dt);
     a.thrust=max(0,a.thrust-dt*7);a.boostKick=max(0,a.boostKick-dt/.38);
     if(a.rise>0){
       const m=a.mesh;
       a.rise=max(0,a.rise-dt);
       combatMotion(m,a.index,a,dt,m.position);
       staggerPose(m,1-.45*a.rise/.46,1);
       m.userData.actuate(clock,0,0,false)
     }else if(a.alive){
       if(!a.think||!a.target?.alive||mode==='focus'&&focus?.alive&&focus!==a.target){
         const next=select(a,other);
         if(a.target!==next){a.route=null;a.burst=0}
         a.target=next;a.think=.18
       }
       steerWing(a,other,dt,danger)
     }else{
       const m=a.mesh,p=m.position,previous=p.clone();
       a.downTime+=dt;
       const floor=groundAt(p.x,p.z,p.y+.01);
       p.y=max(floor,p.y-dt*14);
       for(const jet of m.userData.thrusters)jet.visible=false;
       combatMotion(m,a.index,a,dt,previous);
       staggerPose(m,min(.55,a.downTime),1);
       m.userData.actuate(clock,0,0,false);
       aid(a,other,dt)
     }
   }
   const open=locked?.alive&&locked.posture?.remaining>0?locked:
     units.find(a=>a.alive&&a.target?.alive&&a.target.posture?.remaining>0)?.target;
   if(!combo&&!cooldown&&open)engageLink(open,false,true);
   releaseLink(dt)
 }

 function draw(ctx,camera,w,h){
   if(disposed)return;
   const k=clamp(min(w,h)/566,.74,2.3);
   ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.font='bold '+Math.round(k*14)+'px system-ui,sans-serif';
   for(const a of units){
     const p=a.mesh.position;
     const pt=above(p,a.alive?7.64:6.12).project(camera);
     const off=pt.z>1||pt.z< -1||Math.abs(pt.x)>.94||Math.abs(pt.y)>.88;
     const d=flat(p,hero.position);
     if(a.alive&&(d>82||off||!a.mesh.visible||blocked(camera.position,center(a))))continue;
     let x=w*(1+pt.x)*.5,y=h*(1-pt.y)*.5;
     if(off){
       const local=center(a).applyMatrix4(camera.matrixWorldInverse);
       x=local.x>0?w*.9:w*.1;y=h*.48+a.slot*18*k
     }
     x=clamp(x,56*k,w-56*k);y=clamp(y,39*k,h-34*k);
     const caption=a.alive?a.name:a.rescue?'구조 '+Math.round(a.rescue*100)+'%':a.name+' '+Math.round(d)+'m';
     const width=(a.alive?50:88)*k;
     ctx.fillStyle='#051627c9';ctx.fillRect(x-width/2,y-12*k,width,24*k);
     ctx.fillStyle=a.alive?'#88fff7':'#ffc46b';
     ctx.fillRect(x-width/2,y+10*k,width*(a.alive?a.hp/a.max:a.rescue),2.4*k);
     ctx.fillText(caption,x,y);
     ctx.beginPath();ctx.moveTo(x-4*k,y+16*k);ctx.lineTo(x+4*k,y+16*k);ctx.lineTo(x,y+20*k);ctx.fill()
   }
   if(combo&&!quiet){
     const tracked=center(combo.goal).project(camera);
     if(tracked.z>0&&tracked.z<1&&Math.abs(tracked.x)<1&&Math.abs(tracked.y)<1){
       const x=w*(1+tracked.x)/2,y=h*(1-tracked.y)/2,t=combo.age/linkDelay;
       // One closing arc for each contributing pilot, leaving the reticle clear.
       const colors=[profiles[index].tint,...combo.active.map(a=>a.tint)];
       const segment=Math.PI*2/colors.length;
       ctx.lineWidth=k*2.1;ctx.globalAlpha=.86;
       for(const [i,color] of colors.entries()){
         const angle=segment*i+1.7*t;
         ctx.strokeStyle=color;
         ctx.beginPath();ctx.arc(x,y,(43+59*(1-t)**2)*k,angle,angle+.76*segment);ctx.stroke()
       }
     }
   }
   ctx.restore()
 }
 function clear(){
   disposed=true;combo=focus=locked=null;enemies=[];
   for(const a of units){a.mesh.removeFromParent();a.target=a.bladeTarget=a.cut=null}
   roots.length=0;units.length=0
 }
 return {units,update,draw,clear,regroup,threat,damage,beam,blast,intercept,order,
   roots:()=>roots,finisher:e=>engageLink(e,true),get mode(){return mode},get cooldown(){return cooldown}}
}
