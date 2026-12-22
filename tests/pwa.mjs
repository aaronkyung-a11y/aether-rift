// Exercise the actual bootstrap script, including install events arriving
// before the title or even before DOMContentLoaded.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const script=readFileSync(new URL('../public/pwa.js',import.meta.url),'utf8');
const day=86400000,base='https://game.example/rift/';

function page({storage=new Map(),time=day,standalone=false,fullscreen=false,minimal=false,embedded=false,ua='Chrome/',ios=false,href=base+'?test=1#play/lyra'}={}){
  const nodes={},observers=[];
  class Element {
    listeners={};hidden=false;inert=false;
    classes=new Set();
    classList={contains:key=>this.classes.has(key)};
    constructor(id){if(id){this.id=id;nodes[id]=this}}
    addEventListener(key,fn){this.listeners[key]=fn}
    emit(key,event={}){return this.listeners[key]?.(event)}
    click(){return this.emit('click',{target:this})}
    append(child){nodes[child.id]=child;child.parentElement=this}
    set innerHTML(markup){
      for(const match of markup.matchAll(/<[^>]+ id="(\w+)"[^>]*>/g)){
        const node=new Element(match[1]);
        node.hidden=match[0].includes(' hidden');
      }
    }
    querySelector(selector){return nodes[selector.slice(1)]}
    setAttribute(name,value){this[name]=value}
    focus(){document.activeElement=this}
    select(){this.selected=true}
  }
  class MutationObserver {
    constructor(sync){this.sync=sync}
    observe(el){observers.push({el,sync:this.sync})}
  }
  function notify(target){
    for(const {el,sync} of observers)if(el===target)sync();
  }
  const document=new Element(),window=new Element(),media=new Element();
  document.readyState='loading';
  document.getElementById=id=>nodes[id];
  document.createElement=()=>new Element();
  for(const id of ['game','intro','menu','tools','installApp','shareApp','start'])new Element(id);
  nodes.game.classes.add('booting');
  nodes.tools.append(nodes.installApp);
  nodes.tools.append(nodes.shareApp);
  const localStorage={
    getItem:key=>storage.get(key),
    removeItem:key=>storage.delete(key),
    setItem:(key,value)=>storage.set(key,value)
  };
  const navigator={userAgent:ua,standalone:ios};
  media.matches=standalone;
  const full=new Element();
  full.matches=fullscreen;
  const matchMedia=query=>({'(display-mode: standalone)':media,'(display-mode: fullscreen)':full,
    '(display-mode: minimal-ui)':{matches:minimal}})[query];
  runInNewContext(script,{window,document,localStorage,navigator,matchMedia,
    URL,Date:{now:()=>time},location:{href},isSecureContext:true,
    self:window,top:embedded?{}:window,MutationObserver});
  function bind(){document.emit('DOMContentLoaded')}
  function reveal(){
    delete nodes.intro;nodes.game.classes.delete('booting');notify(nodes.game)
  }
  function title(){bind();reveal()}
  function offer(prompt,userChoice){
    let captured=false;
    window.emit('beforeinstallprompt',{preventDefault(){captured=true},prompt,userChoice});
    return captured
  }
  return {nodes,window,media,full,document,navigator,notify,bind,reveal,title,offer}
}
for(const root of ['https://game.example/', 'https://example.github.io/aether-rift/']){
  const p=page({fullscreen:true,href:root+'index.html?room=123456#walk/lyra/left'}),n=p.nodes;
  const sent=[];let resolve;
  p.navigator.share=data=>{sent.push(data);return new Promise(r=>{resolve=r})};
  p.bind();await n.shareApp.click();p.reveal();
  assert.equal(sent.length,0,'only a deliberate share action on the title screen');
  const pending=n.shareApp.click();
  assert.equal(sent.length,1,'use the original tap to open the share sheet');
  assert.match(sent[0].title,/에테르 리프트/);
  assert.equal(sent[0].url,root);
  assert.doesNotMatch(JSON.stringify(sent),/123456|lyra/);
  await n.shareApp.click();assert.equal(sent.length,1);
  resolve();await pending;
  assert.ok(n.installPanel.hidden&&!n.menu.inert);
}
{
  const p=page(),n=p.nodes;p.title();
  let copied;
  p.navigator.clipboard={writeText:value=>{copied=value}};
  p.navigator.share=async()=>{throw {name:'AbortError'}};
  await n.shareApp.click();
  assert.ok(n.installPanel.hidden&&!n.menu.inert);
  assert.equal(copied,undefined,'cancel keeps the clipboard intact');
  p.navigator.share=async()=>{throw {name:'NotAllowedError'}};
  await n.shareApp.click();
  assert.equal(copied,base);
  assert.equal(n.installTitle.textContent,'친구에게 공유');
  assert.match(n.installCopy.textContent,/복사 완료/);
  assert.ok(!n.installPanel.hidden&&n.menu.inert&&n.installBanner.hidden);
  p.offer(()=>{});assert.ok(n.installNow.hidden);
  n.installClose.click();assert.equal(p.document.activeElement,n.shareApp);
  let shared=false;
  p.navigator.share=()=>{shared=true};
  n.game.classes.add('playing');await n.shareApp.click();
  assert.ok(!shared&&n.installPanel.hidden);
}
{
  const p=page({standalone:true}),n=p.nodes;p.title();
  await n.shareApp.click();
  assert.ok(n.installApp.hidden&&!n.installPanel.hidden&&n.installNow.hidden);
  assert.ok(n.installUrl.selected&&!n.installUrl.hidden&&n.installUrl.value===base);
  p.media.matches=false;p.media.emit('change');
  assert.equal(n.installTitle.textContent,'친구에게 공유');
  n.installClose.click();
  await n.installApp.click();
  assert.equal(n.installTitle.textContent,'앱으로 설치');
  assert.ok(n.installUrl.hidden);
}
{
  const {nodes:n,document,bind,reveal,notify,offer,window}=page();
  let prompted=0,resolve;
  assert.ok(offer(()=>{prompted++;return new Promise(r=>{resolve=r})}));
  bind();
  assert.ok(n.installBanner.hidden&&n.installPanel.hidden);
  await n.installApp.click();assert.equal(prompted,0);
  reveal();
  assert.equal(n.installBanner.hidden,false);
  assert.equal(document.activeElement,undefined,'no focus theft');
  assert.equal(prompted,0,'never show native prompt without a gesture');
  n.menu.inert=true;notify(n.menu);
  assert.ok(n.installBanner.hidden);
  await n.installApp.click();assert.equal(prompted,0);
  n.menu.inert=false;notify(n.menu);assert.equal(n.installBanner.hidden,false);
  const pending=n.installAccept.click();
  assert.equal(prompted,1,'same gesture');
  await n.installApp.click();assert.equal(prompted,1);
  resolve({outcome:'accepted'});await pending;
  assert.ok(n.installBanner.hidden);
  window.emit('appinstalled');
  assert.ok(n.installApp.hidden&&n.installPanel.hidden);
  assert.equal(offer(()=>{}),true,'a fresh offer can follow an uninstall');
  assert.equal(n.installApp.hidden,false)
}
{
  const storage=new Map(),p=page({storage});p.title();
  p.offer(()=>{},Promise.resolve({outcome:'dismissed'}));
  await p.nodes.installAccept.click();
  const next=page({storage,time:2*day});next.title();
  assert.ok(next.nodes.installBanner.hidden&&!next.nodes.installApp.hidden)
}
{
  const storage=new Map(),p=page({storage});
  p.title();p.nodes.installLater.click();
  assert.ok(p.nodes.installBanner.hidden);
  assert.equal(p.nodes.installApp.hidden,false);
  const next=page({storage,time:8*day-1});next.title();
  assert.ok(next.nodes.installBanner.hidden);
  next.offer(()=>{});assert.ok(next.nodes.installBanner.hidden);
  const expired=page({storage,time:8*day});expired.title();
  assert.equal(expired.nodes.installBanner.hidden,false);
  const privatePage=page({storage:null});privatePage.title();
  privatePage.nodes.installLater.click();assert.ok(privatePage.nodes.installBanner.hidden)
}
{
  const storage=new Map(),first=page({storage});
  first.title();first.window.emit('appinstalled');
  const again=page({storage,time:100*day});again.title();
  assert.ok(again.nodes.installBanner.hidden,'installation outlives a seven-day deferral');
  assert.equal(again.nodes.installApp.hidden,false,'manual fallback after an uninstall');
  assert.ok(again.offer(()=>{}));
  assert.equal(again.nodes.installBanner.hidden,false,'fresh browser offer clears old confirmation');
  const later=page({storage,time:101*day});later.title();
  assert.equal(later.nodes.installBanner.hidden,false)
}
for(const options of [{fullscreen:true},{standalone:true},{minimal:true},{ios:true},{installed:true}]){
  const p=page(options);
  if(options.installed)p.window.emit('appinstalled');
  p.title();
  assert.ok(p.nodes.installApp.hidden&&p.nodes.installBanner.hidden)
}
{
  const storage=new Map(),p=page({fullscreen:true,storage});p.title();
  assert.equal(p.offer(()=>{}),false);
  assert.ok(p.nodes.installApp.hidden&&p.nodes.installBanner.hidden);
  const tab=page({storage});tab.title();
  assert.equal(tab.nodes.installBanner.hidden,false,'a fullscreen window alone is not proof of installation');
  tab.document.fullscreenElement=tab.nodes.game;
  tab.full.matches=true;tab.full.emit('change');
  assert.ok(tab.nodes.installApp.hidden&&tab.nodes.installBanner.hidden);
  tab.document.fullscreenElement=null;
  tab.full.matches=false;tab.full.emit('change');
  assert.ok(!tab.nodes.installApp.hidden&&!tab.nodes.installBanner.hidden);
}
{
  const p=page();p.title();
  p.media.matches=true;p.media.emit('change');
  assert.ok(p.nodes.installBanner.hidden&&p.nodes.installApp.hidden)
}
{
  const p=page({ua:'iPhone Safari'});
  p.title();
  const n=p.nodes;
  await n.installAccept.click();
  assert.match(n.installSteps.textContent,/홈 화면에 추가/);
  assert.ok(n.menu.inert&&!n.installPanel.hidden&&n.installBanner.hidden);
  assert.equal(p.document.activeElement,n.installClose);
  await n.installCopy.click();
  assert.ok(n.installUrl.selected&&!n.installUrl.hidden);
  assert.equal(n.installUrl.value,base);
  p.window.emit('keydown',{key:'Escape',preventDefault(){},stopImmediatePropagation(){}});
  assert.ok(!n.menu.inert&&n.installPanel.hidden);
  assert.equal(p.document.activeElement,n.installApp)
}
{
  const p=page({embedded:true});p.title();
  let copied;
  p.navigator.clipboard={writeText:v=>{copied=v}};
  await p.nodes.installApp.click();
  assert.match(p.nodes.installSteps.textContent,/복사해 Chrome/);
  await p.nodes.installCopy.click();assert.equal(copied,base)
}
{
  const p=page(),n=p.nodes;p.title();
  await n.installAccept.click();assert.ok(n.installNow.hidden);
  p.offer(()=>Promise.reject(new Error('unavailable')));
  assert.equal(n.installNow.hidden,false);
  await n.installNow.click();
  assert.ok(!n.installPanel.hidden&&n.installNow.hidden,'fallback on native failure');
  n.installClose.click();
  n.game.classes.add('playing');p.notify(n.game);
  n.menu.hidden=true;p.notify(n.menu);
  p.offer(()=>assert.fail('prompt during sortie'));
  await n.installApp.click();assert.ok(n.installBanner.hidden&&n.installPanel.hidden)
}
{
  const p=page(),n=p.nodes;p.title();
  let reject;
  p.offer(()=>new Promise((_,fail)=>{reject=fail}));
  const pending=n.installAccept.click();
  n.game.classes.add('playing');p.notify(n.game);
  reject(new Error('not installable'));await pending;
  assert.ok(n.installPanel.hidden,'late failure may not open a guide over a sortie')
}
{
  const p=page(),n=p.nodes;p.title();
  n.game.classes.add('playing');p.notify(n.game);
  assert.ok(n.installBanner.hidden);
  n.game.classes.delete('playing');p.notify(n.game);
  assert.ok(n.installBanner.hidden&&!n.installApp.hidden,'manual install remains available on return')
}
{
  const viewport=readFileSync(new URL('../public/viewport.js',import.meta.url),'utf8');
  for(const fullscreen of [true,false]){
    let requests=0,exits=0;
    const game={classList:{toggle(){}},style:{setProperty(){}}};
    const document={getElementById:()=>game,fullscreenEnabled:true,fullscreenElement:null,
      documentElement:{async requestFullscreen({navigationUI}){
        assert.equal(navigationUI,'hide');requests++;document.fullscreenElement=this
      }},
      async exitFullscreen(){exits++;document.fullscreenElement=null}};
    const field=runInNewContext(viewport.replaceAll('export ','')+'\n;({enterField,exitField})',{
      document,innerWidth:890,innerHeight:390,screen:{},
      matchMedia:q=>({matches:q==='(pointer:coarse)'||fullscreen})
    });
    await field.enterField();field.exitField();
    assert.equal(requests,fullscreen?0:1);assert.equal(exits,fullscreen?0:1);
  }
}
// Installed Android launches can retain the previous WebAPK's display mode.
// Load the real viewport module before the menu, as the intro does.
function installed({mode='standalone',android=true,embedded=false,deny=false,enabled=true}={}){
  const classes=new Set(),listeners={},events={},calls=[];
  const game={classList:{
    add:c=>classes.add(c),remove:c=>classes.delete(c),
    toggle:(c,state)=>state?classes.add(c):classes.delete(c)
  },style:{setProperty(){}}};
  const window={addEventListener:(type,fn)=>{listeners[type]=fn},
    removeEventListener:(type,fn)=>{if(listeners[type]===fn)delete listeners[type]}};
  window.self=window;window.top=embedded?{}:window;
  const navigator={userAgent:android?'Android Chrome/':'iPhone Safari',userActivation:{isActive:true}};
  const document={getElementById:()=>game,fullscreenEnabled:enabled,fullscreenElement:null,
    addEventListener:(type,fn)=>{events[type]=fn},
    documentElement:{async requestFullscreen(options){
      calls.push(options.navigationUI);
      await Promise.resolve();
      if(deny){deny=false;throw Error('denied')}
      document.fullscreenElement=this;events.fullscreenchange?.()
    }},
    async exitFullscreen(){calls.push('exit');document.fullscreenElement=null;events.fullscreenchange?.()}};
  const source=readFileSync(new URL('../public/viewport.js',import.meta.url),'utf8');
  const field=runInNewContext(source.replaceAll('export ','')+'\n;({enterField,exitField,toggleFullscreen})',{
    window,navigator,document,innerWidth:890,innerHeight:390,screen:{},
    matchMedia:q=>({get matches(){
      const current=document.fullscreenElement?'fullscreen':mode;
      return q==='(pointer:coarse)'||q==='(display-mode: '+current+')';
    }})
  });
  const tap=(target='intro',isTrusted=true)=>listeners.click?.({isTrusted,target:{
    closest:selector=>selector.split(', ').includes('#'+target)
  }});
  return {classes,calls,field,tap,document,navigator}
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
for(const mode of ['standalone','minimal-ui']){
  const a=installed({mode});
  assert.ok(a.classes.has('tapFullscreen'));
  a.tap('shareApp');assert.equal(a.calls.length,0,'leave the share gesture for the OS sheet');
  a.tap('intro',false);assert.equal(a.calls.length,0);
  a.tap();assert.deepEqual(a.calls,['hide'],'request in first tap, before awaiting');
  a.tap('menu');await a.field.enterField();a.field.exitField();
  assert.ok(a.document.fullscreenElement&&!a.classes.has('tapFullscreen'));
  assert.deepEqual(a.calls,['hide'],'return to menu without exiting or requesting twice');
  await a.document.exitFullscreen();a.tap('menu');
  await a.field.enterField();a.field.exitField();
  assert.deepEqual(a.calls,['hide','exit'],'respect system back and manual exit');
}
{
  const a=installed();
  const start=a.field.enterField();a.tap('start');await start;a.field.exitField();
  assert.deepEqual(a.calls,['hide'],'first tap on sortie must not toggle twice');
  assert.ok(a.document.fullscreenElement);
}
{
  const a=installed();a.navigator.userActivation.isActive=false;
  await a.field.enterField();a.field.exitField();assert.equal(a.calls.length,0);
  a.navigator.userActivation.isActive=true;a.tap('menu');await settle();
  assert.ok(a.document.fullscreenElement,'timer cannot consume a later tap');
}
{
  const a=installed({deny:true});a.tap();await settle();
  assert.ok(a.classes.has('retryFullscreen'));
  a.tap('menu');assert.equal(a.calls.length,1,'no automatic retry loop');
  const button=a.field.toggleFullscreen();a.tap('full');assert.equal(await button,true);
  assert.ok(!a.classes.has('retryFullscreen')&&a.document.fullscreenElement);
  await a.field.toggleFullscreen();await a.field.enterField();a.field.exitField();
  assert.deepEqual(a.calls,['hide','hide','exit']);
}
for(const options of [{mode:'browser'},{mode:'fullscreen'},{enabled:false},{embedded:true},{android:false}]){
  const a=installed(options);
  a.tap();await settle();
  assert.ok(!a.classes.has('tapFullscreen')&&a.calls.length===0,'no installed-app prompt');
}
console.log('Android first tap, manual retry, battle return, app and browser fullscreen, install, share and clipboard passed');
