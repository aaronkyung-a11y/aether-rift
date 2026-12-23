// Test the actual update UI with a platform-style registration and worker.
import assert from 'node:assert/strict';
import {bindUpdates} from '../public/updates.js';
import {saveSlot,hasPendingSaves} from '../public/save-store.js';

const root='https://example.org/aether-rift/';
class Events{
  handlers={};
  addEventListener(type,fn){this.handlers[type]=fn}
  emit(type,event={}){return this.handlers[type]?.(event)}
}
async function page({fail=false,secure=true}={}){
  const nodes={},doc=new Events(),win=new Events(),sw=new Events();
  const reg=new Events();
  let reloads=0,updates=0,refuse=fail,mode='busy',applies=0;
  doc.getElementById=id=>nodes[id]??={
    hidden:false,title:'조작법 V41',inert:false,dataset:{},
    classList:{toggle(k,v){this[k]=v},contains(k){return !!this[k]}},setAttribute(){}
  };
  globalThis.document=doc;globalThis.window=win;
  globalThis.location={href:root+'?a=2#play/lyra',reload(){reloads++}};
  globalThis.isSecureContext=secure;
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{serviceWorker:sw,onLine:true}});
  const active={};
  reg.active=active;sw.controller=active;
  sw.register=async (url,opts)=>{
    assert.equal(url.href,root+'sw.js');assert.equal(opts.scope,root);
    assert.equal(opts.updateViaCache,'none');
    if(refuse)throw Error('offline');return reg
  };
  reg.update=async()=>{updates++;if(refuse)throw Error('offline')};
  function install(){
    const worker=reg.installing=new Events();
    worker.state='installing';
    worker.postMessage=({type},ports)=>{
      if(type==='rift:progress')return ports[0].postMessage({done:50,total:100});
      assert.equal(type,'rift:apply');applies++;
      ports[0].postMessage({result:mode})
    };
    reg.emit('updatefound');
    return success=>{
      reg.installing=null;worker.state=success?'installed':'redundant';
      if(success)reg.waiting=worker;
      worker.emit('statechange')
    }
  }
  doc.getElementById("game");doc.getElementById("menu");
  await bindUpdates();
  return {nodes,reg,win,sw,install,
    fail(value){refuse=value},accept(){mode='accepted'},
    get reloads(){return reloads},get applies(){return applies},get updates(){return updates},
    get status(){return nodes.updateReady.textContent},click:()=>nodes.checkUpdate.onclick()}
}

{
  const p=await page({secure:false});
  assert.match(p.status,/온라인/);assert.ok(p.nodes.checkUpdate.disabled)
}
{
  const p=await page({fail:true});
  assert.match(p.status,/실패/);
  p.fail(false);await p.click();assert.match(p.status,/오프라인 플레이 가능/);
  p.fail(true);await p.click();assert.match(p.status,/현재 버전 유지/);
  navigator.onLine=false;p.win.emit('offline');assert.match(p.status,/싱글 플레이/);
  assert.ok(p.nodes.checkUpdate.disabled);navigator.onLine=true;p.fail(false);
  await p.win.emit('online');assert.equal(p.updates,2);
  const broken=p.install();assert.ok(p.nodes.checkUpdate.disabled);
  broken(false);assert.match(p.status,/실패/);
  await p.click();assert.match(p.status,/최신 버전/);
  const complete=p.install();
  p.nodes.game.classList.playing=true;complete(true);
  assert.ok(p.nodes.releaseTag.classList.available);
  await p.click();assert.equal(p.applies,0);
  p.sw.emit('controllerchange');assert.equal(p.reloads,0);
  p.nodes.game.classList.playing=false;
  const slot=saveSlot('v41',n=>n||0,Number.isFinite,(_a,_b,c)=>c);
  globalThis.localStorage={getItem:()=>null,setItem(){throw Error('quota')}};
  assert.equal(slot.write(1),false);
  await p.click();assert.equal(p.applies,0);assert.match(p.status,/저장하지 못한/);
  const saved=new Map();localStorage.setItem=(k,v)=>saved.set(k,v);
  await p.click();assert.match(p.status,/다른 에테르 리프트 창/);
  assert.equal(saved.get('v41'),'1');assert.equal(hasPendingSaves(),false);
  assert.equal(p.reloads,0);assert.equal(p.nodes.guide.inert,false);
  p.accept();await p.click();assert.equal(p.nodes.guide.inert,true);
  p.sw.emit('controllerchange');p.sw.emit('controllerchange');
  assert.equal(p.reloads,1);assert.equal(p.nodes.guide.inert,false)
}
console.log('V41 update notice, explicit apply, failed check, online/offline, pending saves, other windows and live battle guards passed');
