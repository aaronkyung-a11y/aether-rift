import assert from 'node:assert/strict';
import {transport} from '../public/duel-transport.js';
import {STALE_MS,IDLE_MS} from '../public/duel-window.js';

const pose=n=>({x:0,y:0,z:13,yaw:0,n});
const frame=(n,extra)=>({startAt:4,pose:n?pose(n):null,peerIdle:0,peerAway:false,...extra});
function rig(){
 let t=3000,next,delay,interrupts=0,closed=0;
 const requests=[],received=[],sent=[],packets=[],failures=[];
 const line=transport({
   now:()=>t,schedule(fn,ms){next=fn;delay=ms;return fn},cancel(fn){if(fn===next)next=null},
   link:{send:p=>sent.push(p),close:()=>closed++,accept(){}},auth:{code:'ABCDEF',token:'test'},
   send(data,timeout){
     const wait=Promise.withResolvers();
     requests.push({...wait,data,timeout});
     return wait.promise
   },
   interrupt(){interrupts++},packet(d){packets.push(d);if(d.winner!=null)line.stop()},
   receive:p=>received.push(p.n),warning:assert.fail,failed:e=>{failures.push(e);line.stop()}
 });
 line.update(frame(null),t-65);line.begin();line.snapshot(pose(1));
 const advance=ms=>t+=ms;
 function tick(){
   assert.ok(next,'no scheduled heartbeat');
   const f=next;next=null;advance(delay);f();return requests.at(-1)
 }
 async function reply(d,duration=40,req=requests.at(-1)){
   advance(duration);
   if(d instanceof Error)req.reject(d);else req.resolve(d);
   await Promise.resolve()
 }
 return {line,advance,tick,reply,requests,received,sent,packets,failures,get state(){return line.connection()},
   get count(){return interrupts},get closed(){return closed},get waiting(){return !!next},get delay(){return delay}}
}
{
 const r=rig(),l=r.line;
 assert.equal(r.state.kind,'waiting');l.hit(188);
 assert.equal(r.tick().data.damage,0);await r.reply(frame(1));
 assert.equal(r.state.kind,'ready');assert.equal(r.state.rtt,59);
 assert.equal(r.delay,75);
 l.hit(127);const a=r.tick();assert.equal(a.data.damage,127);
 await r.reply(Error('network'));
 l.hit(27);const b=r.tick();assert.equal(a.data,b.data);
 await r.reply(frame(2));assert.equal(r.tick().data.damage,27);
 l.accept(pose(3));await r.reply(frame(2));
 assert.deepEqual(r.received,[1,2,3]);assert.equal(r.state.direct,true);assert.equal(r.delay,115);
 r.advance(STALE_MS+10);assert.equal(r.state.kind,'lost');
 l.accept(pose(4));l.hit(100);assert.deepEqual(r.received,[1,2,3]);
 assert.equal(r.tick().data.damage,0);await r.reply(frame(3));
 assert.equal(r.state.blocked,true);l.accept(pose(4));assert.equal(r.state.kind,'resumed');
 assert.equal(r.count,1);assert.equal(r.tick().data.damage,0);
 await r.reply(frame(5,{winner:0}));assert.equal(r.closed,1);assert.equal(r.waiting,false)
}
{
 const r=rig(),l=r.line;
 r.tick();await r.reply(frame(1));
 l.hit(200);const a=r.tick();l.hit(5);
 l.sleep();l.sleep();const away=r.requests.at(-1);
 assert.equal(away.data.away,true);assert.equal(away.data.damage,0);
 assert.equal(away.data.seq,a.data.seq+1);assert.equal(r.waiting,false);
 await r.reply(frame(2),5,a);assert.deepEqual(r.received,[1]);
 l.hit(30);l.snapshot(pose(2));assert.equal(r.sent.length,1);
 r.advance(5600);assert.equal(r.state.kind,'lost');
 l.wake();l.wake();assert.equal(r.requests.length,4);
 assert.equal(r.requests.at(-1).data.damage,0);await r.reply(frame(1));assert.ok(r.state.blocked);
 l.snapshot(pose(3));l.hit(10);assert.equal(r.tick().data.damage,0);
 await r.reply(frame(3));assert.equal(r.state.kind,'resumed');
 assert.equal(r.state.blocked,false);assert.deepEqual(r.received,[1,3]);
 l.stop();l.wake();l.accept(pose(5));assert.equal(r.waiting,false);
 assert.deepEqual(r.received,[1,3])
}
{
 const r=rig(),l=r.line;
 r.tick();await r.reply(frame(1));
 for(let i=0;i<21;i++){r.tick();await r.reply(frame(1))}
 assert.equal(r.state.kind,'rival');assert.equal(r.count,1);
 l.hit(900);assert.equal(r.tick().data.damage,0);
 await r.reply(frame(2,{peerAway:true}));l.accept(pose(2));
 assert.deepEqual(r.received,[1]);assert.ok(r.state.blocked);
 r.tick();await r.reply(frame(2,{peerIdle:STALE_MS+1}));assert.ok(r.state.blocked);
 r.tick();await r.reply(frame(3));assert.equal(r.state.kind,'resumed');
 l.offline();assert.equal(r.state.kind,'lost');assert.equal(r.count,2);
 r.advance(12800);assert.ok(r.state.remaining>0);
 l.wake();await r.reply(frame(4));assert.equal(r.state.kind,'resumed');
 l.offline();r.advance(IDLE_MS+1);l.wake();
 await r.reply(frame(null,{winner:1,reason:'timeout'}));
 assert.equal(r.packets.at(-1).reason,'timeout');assert.equal(r.closed,1)
}
{
 const r=rig();
 r.tick();await r.reply(frame(1));r.line.hit(29);
 r.tick();await r.reply(Error('network'),1800);
 r.advance(550);assert.equal(r.tick().data.damage,0);
 await r.reply(Error('network'),IDLE_MS+4500);
 assert.deepEqual(r.failures,['network']);assert.equal(r.closed,1);assert.equal(r.waiting,false)
}
console.log('Duel relay timing, exact retries, app suspension, fresh pose barrier, timeout and recovery passed');
