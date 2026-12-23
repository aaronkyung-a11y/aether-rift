// Test Android's installed-window lifecycle with the actual viewport module.
// No browser permission or OS prompt is simulated as an automatic success.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const viewport=read('../public/viewport.js').replaceAll('export ','');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function phone(mode){
 const calls=[],classes=new Set(),css={},handlers={},docEvents={};
 const game={style:{setProperty:(name,value)=>css[name]=value},classList:{
    add:name=>classes.add(name),remove:name=>classes.delete(name),
    toggle:(name,on)=>on?classes.add(name):classes.delete(name)
 }};
 const window={addEventListener:(type,fn)=>handlers[type]=fn,
    removeEventListener:(type,fn)=>{if(handlers[type]===fn)delete handlers[type]}};
 window.self=window;window.top=window;
 const document={hidden:false,fullscreenEnabled:true,fullscreenElement:null,
   getElementById:()=>game,addEventListener:(type,fn)=>docEvents[type]=fn,
   documentElement:{async requestFullscreen({navigationUI}){
     calls.push(navigationUI);document.fullscreenElement=this;docEvents.fullscreenchange?.()
   }},
   async exitFullscreen(){document.fullscreenElement=null;docEvents.fullscreenchange?.()}
 };
 const context={window,document,navigator:{userAgent:'Android',userActivation:{isActive:true}},
   screen:{orientation:{async lock(type){calls.push(type)},unlock(){calls.push('unlock')}}},
   innerWidth:872,innerHeight:390,
   matchMedia:query=>({get matches(){
     const current=document.fullscreenElement?'fullscreen':mode;
     return query==='(pointer:coarse)'||query==='(display-mode: '+current+')'
   }})
 };
 const api=runInNewContext(viewport+'\n;({enterField,exitField,toggleFullscreen,pointerDelta,reverseField})',context);
 return {context,document,calls,classes,css,api,
   hide(){document.hidden=true;docEvents.visibilitychange?.();handlers.pagehide?.()},
   show(){document.hidden=false;handlers.pageshow?.();docEvents.visibilitychange?.()},
   lose(){mode='standalone';document.fullscreenElement=null;docEvents.fullscreenchange?.()},
   tap(target='menu',isTrusted=true){handlers.click?.({isTrusted,target:{closest:s=>s.includes('#'+target)}})}
 }
}
for(const mode of ['fullscreen','standalone','minimal-ui']){
 const p=phone(mode);
 p.tap();await settle();
 const before=mode==='fullscreen'?[]:['hide'];
 assert.deepEqual(p.calls,before);
 p.hide();p.lose();p.tap();
 p.context.innerWidth=372;p.context.innerHeight=905;
 p.show();
 assert.ok(p.classes.has('tapFullscreen')&&p.classes.has('turned'));
 assert.equal(p.css['--sw'],'905px');assert.equal(p.css['--sh'],'372px');
 assert.deepEqual({...p.api.pointerDelta(4,8)},{dx:8,dy:-4});
 p.api.reverseField();assert.deepEqual({...p.api.pointerDelta(4,8)},{dx:-8,dy:4});
 p.tap('shareApp');p.tap('menu',false);
 p.context.navigator.userActivation.isActive=false;p.tap();p.context.navigator.userActivation.isActive=true;
 assert.deepEqual(p.calls,before,'only a trusted game gesture can restore fullscreen');
 p.tap();p.tap();await settle();assert.deepEqual(p.calls,[...before,'hide']);
 assert.ok(!p.classes.has('tapFullscreen'));
 await p.api.enterField();p.api.exitField();
 assert.ok(p.document.fullscreenElement);
 assert.deepEqual(p.calls,[...before,'hide','landscape','unlock']);
 p.hide();p.show();p.tap();assert.ok(!p.classes.has('tapFullscreen'));
 await p.api.toggleFullscreen();
 p.hide();p.show();p.tap();await settle();
 assert.deepEqual(p.calls,[...before,'hide','landscape','unlock'],'manual exit survives app switching')
}
{
 const p=phone('browser');
 p.hide();p.show();p.tap();await settle();assert.deepEqual(p.calls,[]);
 await p.api.enterField();p.api.exitField();
 assert.deepEqual(p.calls,['hide','landscape','unlock']);assert.ok(!p.document.fullscreenElement)
}
// Reuse the launch fixture from pwa.mjs, which loads the real bootstrap.
const fixture=read('./pwa.mjs').match(/const day=[\s\S]*?(?=\nfor\(const root of )/)[0];
const page=runInNewContext(fixture+'\npage',{script:read('../public/pwa.js'),URL,runInNewContext});
const installKey='rift-install-confirmed',reminderKey='rift-install-remind-after';
{
 const p=page(),n=p.nodes;
 p.title();assert.ok(!n.installBanner.hidden);
 await n.installApp.click();
 p.offer(()=>assert.fail('must discard stale install offer'));
 assert.ok(!n.installNow.hidden&&n.menu.inert);
 p.window.emit('storage',{key:installKey,newValue:'1'});
 assert.ok(n.installBanner.hidden&&n.installApp.hidden&&n.installPanel.hidden&&!n.menu.inert);
 p.window.emit('storage',{key:installKey,newValue:null});
 assert.ok(!n.installApp.hidden);
 await n.installApp.click();assert.ok(n.installNow.hidden&&!n.installPanel.hidden)
}
{
 const p=page(),n=p.nodes;
 p.title();p.window.emit('storage',{key:reminderKey,newValue:String(86400000*8)});
 assert.ok(n.installBanner.hidden&&!n.installApp.hidden);
 await n.shareApp.click();p.window.emit('storage',{key:installKey,newValue:'1'});
 assert.ok(!n.installPanel.hidden&&n.menu.inert);assert.equal(n.installTitle.textContent,'친구에게 공유');
 n.installClose.click();assert.ok(!n.menu.inert&&n.installApp.hidden)
}
console.log('Installed Android resume, rotation, manual exit, cross-tab install/dismiss and share isolation passed');
