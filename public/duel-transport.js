import {STALE_MS,IDLE_MS} from './duel-window.js';

// RTC carries movement only. The server owns damage, clock and result, even
// with a working peer channel. Both streams must be fresh to resume combat.
export function transport({auth,link,send,packet,receive,interrupt,failed,warning,
 now=()=>performance.now(),schedule=setTimeout,cancel=clearTimeout}){
 let seq=0,pose=null,damage=0,pending=null,active=null,timer;
 let sentSignal=null,gotSignal=false,stopped=false,playing=false,sleeping=false,offline=false;
 let lastAck=now(),lastPose=0,watermark=0,lastDirect=-Infinity,peerSeen=now();
 let held=false,peerStale=false,needAck=false,needPose=true,everReady=false;
 let resumed=-Infinity,rtt=null,failures=0,paired=false;
 function hold(){
   pending=null;damage=0;needPose=true;
   if(held||!playing)return;
   held=true;interrupt();
 }
 function check(t){
   if(!playing||stopped)return;
   if(t-lastAck>STALE_MS||offline||sleeping){needAck=true;hold()}
   else if(peerStale||t-lastPose>STALE_MS)hold();
 }
 function connection(){
   const t=now();check(t);
   const mine=offline||sleeping||needAck;
   const blocked=held||needPose||mine||peerStale||stopped;
   const kind=mine?'lost':peerStale||held?'rival':needPose?'waiting':
       t-resumed<1550?'resumed':failures||rtt>320?'slow':'ready';
   const remaining=Math.max(0,Math.ceil((IDLE_MS-t+(mine?lastAck:Math.min(peerSeen,lastPose)))/1000));
   return {blocked,kind,remaining,direct:t-lastDirect<800,rtt:rtt==null?null:Math.round(rtt)}
 }
 function accept(p,direct=true){
   if(stopped||sleeping||offline||needAck||peerStale||!p||!Number.isSafeInteger(p.n)||p.n<=watermark||
      ![p.x,p.y,p.z,p.yaw].every(Number.isFinite))return;
   const t=now();check(t);
   if(needAck)return;
   if(direct)lastDirect=t;
   watermark=p.n;lastPose=t;needPose=false;
   receive(p);
   if(held&&everReady)resumed=t;
   held=false;everReady=true
 }
 function queue(ms){
   cancel(timer);
   if(!stopped&&!sleeping)timer=schedule(sync,ms)
 }
 function update(data,before){
   const t=now(),duration=t-before;
   check(t);lastAck=t;failures=0;needAck=false;offline=false;
   rtt=rtt==null?duration:rtt*.75+duration*.25;
   paired=!!data.startAt;
   peerSeen=t-(data.peerIdle||0);
   peerStale=!!data.peerAway||t-peerSeen>STALE_MS;
   if(peerStale)hold();
   packet(data,before,t);
   if(stopped)return;
   if(data.signal&&!gotSignal){gotSignal=true;link.accept(data.signal)}
   accept(data.pose,false);
   // A direct link already updates motion at 15 Hz. Keep the relay warm.
   queue(!paired?950:!playing?260:Math.max(18,(t-lastDirect<800?155:115)-duration))
 }
 async function sync(){
   if(stopped||sleeping||active)return;
   const before=now();check(before);
   if(!pending){
     pending={action:'sync',...auth,seq:++seq,pose,damage,wantSignal:!gotSignal};
     if(link.signal&&link.signal!==sentSignal)pending.signal=link.signal;
     damage=0
   }
   // Retry the same immutable delta on short failures. After a gap restart
   // with a new sequence and zero damage, ignoring replies to abandoned calls.
   const request=active=pending;
   let data;
   try{data=await send(request,playing?1800:3200)}
   catch(e){
     if(active!==request)return;
     active=null;
     const t=now();check(t);
     if(t-lastAck>(paired?IDLE_MS+4500:45000)||['denied','invalid','expired','missing'].includes(e.message)){
       failed(e.message);return
     }
     if(!playing)warning(e.message);
     queue([185,420,850][Math.min(failures++,2)]);return
   }
   if(active!==request)return;
   active=pending=null;
   if(request.signal)sentSignal=request.signal;
   update(data,before)
 }
 function suspend(hidden){
   if(stopped||!playing||sleeping&&hidden)return;
   cancel(timer);active=null;needAck=true;hold();
   if(hidden){
     sleeping=true;
     send({action:'sync',...auth,seq:++seq,away:true,pose,damage:0},1300).catch(()=>{});
   }else{
     offline=true;queue(450)
   }
 }
 function wake(){
   if(stopped||!playing)return;
   if(sleeping||offline||failures||needAck){
     sleeping=offline=false;cancel(timer);
     if(!active)sync()
   }
 }
 return {update,accept,connection,wake,
   begin(){playing=true;if(!watermark)lastPose=now();queue(0)},
   sleep:()=>suspend(true),offline:()=>suspend(false),
   snapshot(p){if(!stopped&&!sleeping&&!offline){pose=p;link.send(p)}},
   hit(amount){if(playing&&!connection().blocked&&Number.isFinite(amount))damage+=Math.max(0,Math.round(amount))},
   stop(){stopped=true;cancel(timer);active=pending=null;link.close()}
 }
}
