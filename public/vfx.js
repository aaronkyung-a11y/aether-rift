// Effects are projected from the same camera as the arena. Only the luminous
// lens elements are painted in screen space. Particles follow world trajectories.
import {makeContacts} from './ground-fx.js';
import {isBlast,makeBlastPass} from './blast-light.js';
export function makeFX(T,scene) {
  const contacts=makeContacts(T,scene),blasts=makeBlastPass(T);
  const events=[], rays=[], plumes=[], blades=[[],[]], textures=new Map(), PI=Math.PI, TAU=PI*2;
  const rand=(a,b)=>a+(b-a)*Math.random(), sat=n=>Math.max(0,Math.min(n,1));
  const ease=n=>1-(1-sat(n))**3;
  const spec={
    muzzle:[.09,3,.55],hit:[.28,16,1.56],crit:[.58,38,2.89],boost:[.29,14,1.85],
    blade:[.22,8,1.15],land:[.44,11,1.96],sync:[.5,19,2.72],
    ult:[.59,22,3.4],explode:[1.2,42,3.92],smolder:[2.68,0,0]
  };
  function burst(position,kind,color='#ff762a',scale=1) {
    const [life,count,reach]=spec[kind]||spec.hit;
    scale=Math.min(2.3,Math.max(.05,scale));
    const big=kind==='explode' && scale>=1.5;
    const violent=kind==='explode'||kind==='crit';
    const event={p:position.clone(),color,kind,scale,life:life+(big?.92:0),big,
      age:0,start:rand(0,TAU),dir:Math.random()>.5?1:-1,particles:[],clouds:[]};
    for(let i=0;i<count+(big?24:0);i++) {
      const angle=rand(0,TAU), up=kind==='land'?rand(.06,.38):
        kind==='explode'?rand(-.5,1.66):rand(-.88,1.11);
      const radius=rand(.35,1.34)*reach;
      const delay=big&&i>=count?.47:violent?rand(0,.042):0;
      const lifetime=life*rand(.34,1);
      const shard=violent && i%5===0;
      event.particles.push({
        x:Math.cos(angle)*radius,y:up*radius,z:Math.sin(angle)*radius,
        gravity:kind==='explode'?5.4:kind==='crit'?2.46:kind==='land'?.73:kind==='muzzle'?.04:.5,
        size:shard?rand(.074,.19):rand(.018,.057),spin:rand(-9,9),angle,
        life:lifetime,delay,shard,color:i%4===0?'#fff2ce':violent&&i%3===0?'#ffad38':i%7===1?'#fa6927':color
      });
    }
    if(kind==='explode'||kind==='land') {
      for(let i=0;i<(big?13:kind==='land'?5:7);i++) {
        const a=rand(0,TAU),r=rand(.35,2.1);
        event.clouds.push({x:Math.cos(a)*r,z:Math.sin(a)*r,y:rand(-1.1,1.56),
          radius:rand(.7,1.63),delay:(i>=7?.66:0)+rand(0,.19)});
      }
    }
    if(events.length>=50) events.shift();
    events.push(event);
  }
  function beam(start,end,color='#78efff',width=1,duration=.12) {
    if(rays.length>=32) rays.shift();
    rays.push({a:start.clone(),b:end.clone(),age:0,color,width,life:Math.min(.15,Math.max(.035,duration))});
  }
  // Samples are captured in world space so orbiting or dashing never leaves
  // screen-space ghosts. The two edges keep independent, time-based tails.
  function bladeTrail(hilt,tip,color='#ffa43b',side=1){
    if(!hilt||!tip||tip.distanceToSquared(hilt)<.01)return;
    const path=blades[side<0?0:1],prev=path[path.length-1];
    if(prev&&(prev.age>.095||prev.hilt.distanceToSquared(hilt)>16))path.length=0;
    else if(prev&&prev.age===0)path.pop();
    if(path.length>=16)path.shift();
    path.push({hilt:hilt.clone(),tip:tip.clone(),color,age:0,life:.145});
  }
  function exhaust(origin,velocity,color='#72ddff'){
    const speed=velocity.length();
    if(!(speed>.15))return;
    if(plumes.length>=40)plumes.shift();
    const power=.45+.55*sat(speed/24);
    const dir=velocity.clone().multiplyScalar(-1/speed);
    const jitter=new T.Vector3(rand(-1,1),rand(-1,1),rand(-1,1));
    jitter.addScaledVector(dir,-jitter.dot(dir)).multiplyScalar(rand(.18,.44));
    plumes.push({p:origin.clone(),dir,jitter,power,color,age:0,life:rand(.116,.196),sparks:Math.random()<.44});
  }
  function update(dt) {
    contacts.update(dt);
    for(const list of [events,rays,plumes,...blades]) {
      let live=0;
      for (const fx of list) {
        fx.age+=dt;
        if(fx.age<fx.life) list[live++]=fx;
      }
      list.length=live;
    }
  }
  function clear() { contacts.clear();blasts.clear();events.length=rays.length=plumes.length=blades[0].length=blades[1].length=0; }

  let c,w,h,m,focal,unit,span,gain,reduced;
  const sample=()=>({x:0,y:0,z:0,s:1});
  const a=sample(),b=sample(),o=sample();
  function project(x,y,z,q) {
    x-=m[12]; y-=m[13]; z-=m[14];
    const d=-(x*m[8]+y*m[9]+z*m[10]); if(!(d>2))return false;
    const k=focal/d;
    q.x=w*.5+(x*m[0]+y*m[1]+z*m[2])*k;
    q.y=h*.5-(x*m[4]+y*m[5]+z*m[6])*k;
    q.z=d; q.s=Math.min(k,span*.096);
    const pad=span*.18;
    return q.x>=-pad&&q.x<=w+pad&&q.y>=-pad&&q.y<=h+pad;
  }
  // Cached radial falloff avoids building canvas gradients for every spark.
  function sprite(color) {
    if(textures.has(color)) return textures.get(color);
    const s=document.createElement('canvas');s.width=s.height=128;
    const g=s.getContext('2d'),grad=g.createRadialGradient(64,64,0,64,64,64);
    for(const [p,alpha] of [[0,255],[.12,194],[.26,118],[.46,54],[.72,15],[1,0]])
      grad.addColorStop(p,color+alpha.toString(16).padStart(2,'0'));
    g.fillStyle=grad;g.fillRect(0,0,128,128);
    if(textures.size>36)textures.clear();
    textures.set(color,s);return s;
  }
  function halo(x,y,r,color,alpha,ry=r) {
    if(alpha<.006||r<=0||ry<=0||x+r<0||x-r>w||y+ry<0||y-ry>h)return;
    const mul=Math.min(1,span*.081/Math.max(r,ry));
    r*=mul;ry*=mul;
    c.globalAlpha=sat(alpha)*gain;
    c.drawImage(sprite(color),x-r,y-ry,2*r,2*ry);
  }
  function core(x,y,r,color,f) {
    r=Math.min(span*.059,r);
    halo(x,y,r*1.21,color,.33*f);
    halo(x,y,r*.43,color,.57*f);
    halo(x,y,r*.14,'#ffe4ac',.69*f);
  }
  // Never feed an offscreen endpoint into a filled shape. Each streak is
  // short, round-ended and scaled by the smaller viewport dimension.
  function streak(x,y,xx,yy,thickness,col,alpha){
    const length=Math.hypot(xx-x,yy-y);
    if(!(length>.25&&length<=span*.135&&alpha>.006))return;
    c.globalAlpha=sat(alpha)*gain;c.strokeStyle=col;
    c.lineWidth=Math.max(.45,Math.min(span*.006,thickness));
    c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();
  }
  function laser(r){
    const t=r.age/r.life, f=(1-t)**1.38;
    const at=(k,p)=>project(r.a.x+(r.b.x-r.a.x)*k,r.a.y+(r.b.y-r.a.y)*k,r.a.z+(r.b.z-r.a.z)*k,p);
    // Rapid movement creates a trail for every physics step. Discard any
    // piece that straddles the camera instead of stretching it to the lens.
    const head=Math.min(1,.22+t*1.49);
    if(!at(head,b)||!at(Math.max(0,head-.31+.23*t),a))return;
    const d=Math.hypot(b.x-a.x,b.y-a.y);
    if(d<.5)return;
    const k=Math.min(1,span*.113/d),x=b.x+(a.x-b.x)*k,y=b.y+(a.y-b.y)*k;
    const alpha=f*sat((Math.min(a.z,b.z)-2)/3.6);
    const thick=Math.min(span*.0042,r.width*Math.max(unit*.86,b.s*.034))*(1-t*.44);
    streak(x,y,b.x,b.y,thick*2.35,r.color,alpha*.21);
    streak(x,y,b.x,b.y,thick,r.color,alpha*.79);
    halo(b.x,b.y,thick*3.8,r.color,alpha*.46);
  }
  function blade(path){
    if(!path.length)return;
    const last=path[path.length-1],headFade=sat(1-last.age/.087);
    let previous=null;
    const layers=[.29,.57,.77,.91,.97,1];
    for(const pose of path){
      const {tip,hilt,age,color}=pose,alpha=(1-age/pose.life)**1.35;
      const row=layers.map(r=>{
        const p=sample();
        return project(hilt.x+(tip.x-hilt.x)*r,hilt.y+(tip.y-hilt.y)*r,hilt.z+(tip.z-hilt.z)*r,p)&&p.z>3?p:null;
      });
      if(previous){
        // Small independent facets let the ribbon twist with the wrists.
        // Break at discontinuities, never join edges across the near plane.
        for(let j=1;j<row.length;j++){
          const p=previous[j-1],q=previous[j],r=row[j],s=row[j-1];
          if(!p||!q||!r||!s)continue;
          const motion=Math.hypot(r.x-q.x,r.y-q.y);
          if(motion>span*.149||Math.hypot(s.x-p.x,s.y-p.y)>span*.149||
             Math.hypot(r.x-s.x,r.y-s.y)>span*.12||Math.hypot(q.x-p.x,q.y-p.y)>span*.12)continue;
          const power=alpha*sat(motion/(unit*3.4));
          c.globalAlpha=power*[0,.044,.091,.16,.26,.14][j];c.fillStyle=color;
          c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.lineTo(r.x,r.y);c.lineTo(s.x,s.y);c.closePath();c.fill();
          if(j===5||j===3)streak(q.x,q.y,r.x,r.y,unit*(j===5?1.64:.76)*(.3+alpha),j===5?'#ffdd93':color,power*(j===5?.89:.45));
        }
      }
      previous=row;
    }
    if(headFade<=0)return;
    for(let j=1;j<layers.length;j++){
      const p=previous[j-1],q=previous[j];
      if(!p||!q)continue;
      const k=headFade*sat((Math.min(p.z,q.z)-3)*.6);
      const width=unit*[0,1.29,2.16,2.76,2.07,.95][j];
      streak(p.x,p.y,q.x,q.y,width*2.75,last.color,k*.32);
      streak(p.x,p.y,q.x,q.y,width,last.color,k*.89);
      streak(p.x,p.y,q.x,q.y,width*.54,'#fff4ce',k*.93);
    }
    const tip=previous[4];
    if(!tip)return;
    const r=Math.min(span*.026,tip.s*.26);
    halo(tip.x,tip.y,r,last.color,.68*headFade);
    halo(tip.x,tip.y,r*1.7,'#fff5bf',.76*headFade,r*.09);
  }
  function taper(base,tip,radius,color,strength){
    const dx=tip.x-base.x,dy=tip.y-base.y,d=Math.hypot(dx,dy);
    if(!(d>.2&&d<=span*.13&&strength>.012))return;
    const x=tip.x-.11*dx,y=tip.y-.11*dy,rx=-radius*dy/d,ry=radius*dx/d;
    c.beginPath();c.moveTo(base.x,base.y);c.lineTo(x+rx,y+ry);
    c.lineTo(tip.x,tip.y);c.lineTo(x-rx,y-ry);c.closePath();
    c.fillStyle=color;c.globalAlpha=gain*sat(strength);c.fill();
  }
  function jet(e){
    const {p,dir,jitter,power,color}=e,t=e.age/e.life,f=(1-t)**1.45;
    const at=(v,q)=>{
      const dist=(.06+v*2.67)*power,k=v*v*2.1;
      return project(p.x+dir.x*dist+jitter.x*k,p.y+dir.y*dist+jitter.y*k,p.z+dir.z*dist+jitter.z*k,q);
    };
    if(!at(t,a)||!at(t+.21,b))return;
    const length=Math.hypot(b.x-a.x,b.y-a.y);
    if(length>span*.13)return;
    const bright=f*sat((a.z-2)/4),r=Math.min(span*.033,a.s*(.17+.18*t)*power);
    const width=Math.min(span*.009,r*(.59-t*.34));
    if(t<.48&&at(t+.62,b)){
      const d=Math.hypot(b.x-a.x,b.y-a.y),l=Math.min(1,span*.116/Math.max(d,1));
      b.x=a.x+(b.x-a.x)*l;b.y=a.y+(b.y-a.y)*l;
      taper(b,a,width*1.75,color,bright*.74);
      taper(b,a,width*.82,'#c6f7ff',bright*.81);
    }else{
      taper(b,a,width,color,bright*.61);
    }
    halo(a.x,a.y,r*2.2,color,bright*.63);
    if(t<.12)halo(a.x,a.y,r*.87,'#e9fbff',bright*.97);
    if(e.sparks&&at(t*1.43+.29,a)&&at(t*1.43+.67,b))streak(a.x,a.y,b.x,b.y,unit*1.04,color,bright*.83);
  }
  function spray(e) {
    const origin=e.p,scale=e.scale;
    const stride=reduced&&isBlast(e)?2:1;
    for(let i=0;i<e.particles.length;i+=stride){
      const p=e.particles[i];
      const t=(e.age-p.delay)/p.life;
      if(t<=0||t>=1)continue;
      const sync=e.kind==='sync', k=sync?(1-t)**2:t*(1.65-.65*t);
      const x=origin.x+p.x*k*scale, y=origin.y+(p.y*k-p.gravity*t*t)*scale, z=origin.z+p.z*k*scale;
      if(y<-.04||!project(x,y,z,a)||a.z<2.5||a.x< -75||a.x>w+75||a.y< -75||a.y>h+75)continue;
      const f=sync?Math.sin(PI*t)**.45:1-t*t;
      const size=Math.min(span*(p.shard?.006:.0035),Math.max(unit*.66,a.s*p.size*scale));
      if((e.kind==='explode'||e.kind==='crit')&&Math.hypot(a.x-o.x,a.y-o.y)>span*.295)continue;
      if(p.shard){
        const angle=p.angle+p.spin*t,dx=Math.cos(angle)*size,dy=Math.sin(angle)*size;
        c.globalAlpha=f*.79*gain;c.fillStyle='#27252b';
        c.beginPath();c.moveTo(a.x-dx,a.y-dy);c.lineTo(a.x+dy*.73,a.y-dx*.73);
        c.lineTo(a.x+dx*1.48,a.y+dy*1.48);c.lineTo(a.x-dy*.6,a.y+dx*.6);c.closePath();c.fill();
        streak(a.x-dx,a.y-dy,a.x+dy*.73,a.y-dx*.73,size*.27,p.color,f*.83);
      }else{
        const q=Math.max(0,t-.047-.115*(1-t)), s=sync?(1-q)**2:q*(1.65-.65*q);
        if(!project(origin.x+p.x*s*scale,origin.y+(p.y*s-p.gravity*q*q)*scale,origin.z+p.z*s*scale,b))continue;
        const ratio=Math.min(1,span*.039/Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)));
        b.x=a.x+(b.x-a.x)*ratio; b.y=a.y+(b.y-a.y)*ratio;
        taper(b,a,size*1.14,p.color,f*.46);
        taper(b,a,size*.69,p.color,f);
        if(t<.48)streak(a.x*.74+b.x*.26,a.y*.74+b.y*.26,a.x,a.y,size*.72,'#ffe9a9',f*.92);
        if(t<.36&&p.spin>3)halo(a.x,a.y,size*5.2,p.color,f*.56);
        c.fillStyle='#ffddae';c.globalAlpha=f*gain*.73;c.fillRect(a.x-size*.51,a.y-size*.51,size*1.02,size*1.02);
      }
    }
  }
  // A fixed bank of shaded, layered eddies gives a broken edge to the smoke.
  const puffs=[];
  function smoke(dust){
    const j=dust?1:0;
    if(puffs[j])return puffs[j];
    const tex=document.createElement('canvas');tex.width=tex.height=128;
    const g=tex.getContext('2d');
    for(let i=0;i<43;i++){
      const a=i*2.399,r=37*Math.sqrt(i/43),x=64+r*Math.cos(a),y=64+r*Math.sin(a);
      const rad=33-12*i/43+6*Math.sin(i*.83);
      const gradient=g.createRadialGradient(x,y-5,0,x,y,rad);
      gradient.addColorStop(0,dust?'#bbac9b99':(y<60?'#63667399':'#39373ace'));
      gradient.addColorStop(.58,dust?'#92837259':'#20243377');
      gradient.addColorStop(1,dust?'#95897100':'#171a2200');
      g.fillStyle=gradient;g.fillRect(x-rad,y-rad,rad*2,rad*2);
    }
    puffs[j]=tex;return tex
  }
  // Small cached heat maps. Rounded cells form the billows, with fine
  // turbulent seams where the orange shell cools into rising soot.
  const embers=[];
  // Bake one lobe per idle slot while the hangar is open. A fast launch can
  // still build a missing tile on demand; no rendering waits on a timer.
  if(typeof window!=='undefined'){
    const idle=window.requestIdleCallback?.bind(window)??(fn=>setTimeout(fn,80));
    let next=0;
    function warm(){
      fireSprite(next++);
      if(next<3)idle(warm);
    }
    idle(warm);
  }
  function fireSprite(variant){
    if(embers[variant])return embers[variant];
    const tex=document.createElement('canvas'),n=96;
    tex.width=tex.height=n;
    const g=tex.getContext('2d'),image=g.createImageData(n,n),data=image.data;
    let seed=1234567+variant*19431;
    const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
    const grid=Float32Array.from({length:4096},random);
    function noise(x,y){
      let i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
      u*=u*(3-2*u);v*=v*(3-2*v);
      const a=(j&63)*64,b=((j+1)&63)*64,l=i&63,r=(i+1)&63;
      return (grid[a+l]*(1-u)+grid[a+r]*u)*(1-v)+(grid[b+l]*(1-u)+grid[b+r]*u)*v;
    }
    const cells=[[0,0,.72]];
    for(let j=0;j<12;j++){
      const a=j*2.4,r=.27+random()*.31;
      cells.push([Math.cos(a)*r,Math.sin(a)*r,.24+random()*.19]);
    }
    for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
      const u=x*2/n-1,v=y*2/n-1,rad=u*u+v*v;
      if(rad>1)continue;
      const n1=noise(x*.057,y*.057),n2=noise(x*.128,y*.128),n3=noise(x*.34,y*.34);
      const X=u+.16*(n1-.5)+.072*(n3-.5),Y=v+.19*(n2-.5)+.054*(n3-.5);
      let shell=-1;
      for(const cell of cells){
        const dx=X-cell[0],dy=Y-cell[1];
        shell=Math.max(shell,1-(dx*dx+dy*dy)/(cell[2]*cell[2]));
      }
      const heat=sat(.33*shell+.45*n1+.31*n2+.21*n3+.42*(1-rad)-.51);
      const alpha=sat((shell+.34)*1.96)*sat((1-rad)*5.2);
      data[i]=69+186*sat(heat*2.46);
      data[i+1]=18+212*heat**1.78;
      data[i+2]=13+108*heat**4;
      data[i+3]=255*alpha;
    }
    g.putImageData(image,0,0);embers[variant]=tex;return tex
  }
  function fireball(e,delay,scale,dx=0,dy=0){
    const t=(e.age-delay)/(.67*scale**.4);
    if(t<0||t>=1)return;
    const seed=e.start+delay*13,k=ease(t*2.42);
    const size=Math.min(o.s*e.scale,span*.061)*scale;
    const x=o.x+dx*size,y=o.y+(dy-t*t*1.27)*size;
    const f=(1-t*t)*sat((1-t)*2.83);
    halo(x,y,size*2.34,'#ff6112',.74*f);
    for(let i=0;i<9;i+=reduced?2:1){
      const u=(t-i*.012)*1.12;if(u<0||u>=1)continue;
      const a=seed+i*2.399,offset=(i===0||i===8?0:(.84+.24*Math.sin(i*39))*k)*size;
      const X=x+Math.cos(a)*offset,Y=y+Math.sin(a)*offset*.81-size*u*u*(.71+.33*Math.sin(i));
      const r=size*(i===0?1.46:i===8?.89:.88+.22*Math.sin(i*23))*(.32+.86*ease(u*3.81));
      const fresh=sat(1-u*1.28);
      c.globalAlpha=gain*f*(i===8?.7:.92)*sat(fresh*2.1);
      if(fresh>.012)c.drawImage(fireSprite(i%3),X-r,Y-r,r*2,r*2);
      if(u>.21){
        c.globalAlpha=gain*f*.81*sat((u-.21)*2.04);
        c.drawImage(smoke(false),X-r,Y-r-size*u*.34,r*2,r*2);
      }
      if(i%3===1)halo(X,Y,r*.71,'#ffba36',fresh*.72);
    }
    core(x,y,size*1.8,'#ffb02d',sat(1-t*2.6));
    if(t<.28)halo(x,y,size*1.77,'#ffdc94',sat(1-t*4),size*.12);
  }
  function concussion(e,s,t,heavy){
    const k=t/(heavy?.53:.27);if(k>=1)return;
    const r=Math.min(span*(heavy?.128:.097),s*(heavy?2.94:2.13))*ease(k);
    if(r<.5)return;
    const f=gain*(1-k)**2;
    // A broken compression front disappears before the shrapnel falls.
    for(let i=0;i<4;i++){
      const a=e.start+PI*.5*i,arc=PI*(.32+.09*Math.sin(i+e.start));
      c.beginPath();c.ellipse(o.x,o.y,r,r*.81,-.19,a,a+arc);
      c.strokeStyle=i%2?e.color:'#ffdea4';c.globalAlpha=f*.73;
      c.lineWidth=unit*(.85+1.36*(1-k));c.stroke();
    }
  }
  function clouds(e) {
    const dust=e.kind==='land', s=e.scale;
    for(let i=0;i<e.clouds.length;i+=reduced?2:1){
      const p=e.clouds[i];
      const t=(e.age-p.delay)/(dust?.37:1.05);if(t<=0||t>=1)continue;
      const r=ease(t*1.8)*s;
      if(!project(e.p.x+p.x*r,e.p.y+(dust?.15*t:p.y*r+2*t*s),e.p.z+p.z*r,a)||a.z<1)continue;
      if(Math.hypot(a.x-o.x,a.y-o.y)>span*.192)continue;
      const rad=Math.min(span*.077,a.s*s*p.radius*(.49+1.13*ease(t)));
      const puff=smoke(dust);
      c.globalAlpha=gain*(dust?.16:.39)*Math.sin(PI*Math.sqrt(t));
      c.drawImage(puff,a.x-rad,a.y-rad,rad*2,rad*2);
      if(!dust){
        const f=(1-t)**4;
        halo(a.x,a.y,rad*.83,'#eb571b',f*.63);
        halo(a.x,a.y,rad*.31,'#ffa941',f*.68);
      }
    }
  }
  // Slowly rising soot and cooling motes stay close to the broken reactor.
  // The plume never drives the transient point light.
  function afterburn(e,t){
    const k=e.scale,fade=sat(t*9)*sat((1-t)*3.3),n=e.start;
    if(!fade)return;
    const puff=smoke(false);
    for(let i=0;i<14;i+=reduced?2:1){
      const u=(e.age*.6-i*.127);if(u<0||u>1)continue;
      const phi=i*2.4+n+u*1.7;
      const x=e.p.x+k*(.33*Math.cos(phi)+.66*u*u),z=e.p.z+k*.28*Math.sin(phi);
      if(!project(x,e.p.y+u*2.99*k,z,a)||a.z<1)continue;
      const r=Math.min(span*.12,a.s*k*(.51+u*.92));
      c.globalAlpha=gain*.41*fade*(1-u);
      c.drawImage(puff,a.x-r,a.y-r,r*2,r*2);
      if(u<.23)halo(a.x,a.y,r*.61,'#e55313',.44*fade*(1-u/.23));
    }
    for(let i=0;i<15;i+=reduced?2:1){
      const u=(e.age*.86+i*.211)%1,phi=i*3.77+n+u;
      const x=e.p.x+k*((.13+u*.77)*Math.cos(phi)+.51*u*u),z=e.p.z+k*.32*Math.sin(phi);
      if(!project(x,e.p.y+u*(1.6+.79*Math.cos(i))*k,z,a)||a.z<1)continue;
      const size=Math.min(1.6*unit,a.s*.018*k);
      if(size<.26)continue;
      c.globalAlpha=gain*fade*(1-u);c.fillStyle=i%4?'#ff8237':'#ffc375';
      c.fillRect(a.x,a.y,size,size*(1.2+u))
    }
  }
  function paint(e){
    const {p,kind,color,scale,age,big}=e;
    if(!project(p.x,p.y,p.z,o))return;
    if(!isBlast(e))gain*=sat((o.z-2)/3.2);
    if(gain<.025)return;
    const t=age/e.life,f=1-t,s=Math.min(o.s*scale,span*.062),x=o.x,y=o.y;
    if(e.clouds.length)clouds(e);
    switch(kind){
      case 'smolder':afterburn(e,t);return;
      case 'hit':core(x,y,s*.98,color,f*f);break;
      case 'crit':
        concussion(e,s,t,true);
        core(x,y,s*1.38,color,f**3);
        halo(x,y,s*1.35,'#ffe6a2',sat(1-t*5),s*.096);
        if(e.scale>.79)fireball(e,.014,.47);
        break;
      case 'muzzle':core(x,y,s*.72,color,f*f);break;
      case 'blade':core(x,y,s*.46,color,f*f*.56);break;
      case 'boost':core(x,y,s*.86,color,f*f*.66);break;
      case 'sync':core(x,y,s*.78,color,Math.sin(t*PI)**2);break;
      case 'ult':core(x,y,s*1.32,color,f**3);break;
      case 'explode':
        concussion(e,s,t,false);fireball(e,0,1);
        if(big&&!reduced){
          fireball(e,.152,.77,-1.28,-.45);
          fireball(e,.318,.86,1.32,-.61);
          fireball(e,.498,1.06,-.27,.31);
        }
        break;
    }
    spray(e);
  }
  function draw(ctx,camera,t,software=!scene,soft=false,cast) {
    if(!events.length&&!rays.length&&!plumes.length&&!blades[0].length&&!blades[1].length){
      if(software)contacts.paint(camera,soft,ctx);
      return
    }
    reduced=soft;
    c=ctx;w=c.canvas.width;h=c.canvas.height;span=Math.min(w,h);
    if(!span)return;
    unit=Math.max(.65,Math.min(2,span/700));
    m=camera.matrixWorld.elements;focal=camera.projectionMatrix.elements[5]*h*.5;
    c.save();c.globalCompositeOperation='source-over';c.lineCap='round';c.lineJoin='round';
    // The film was just cleared. Composite blast fog separately so that
    // nothing drawn afterwards, including a parry or rocket, is erased.
    blasts.observer(camera,cast);
    const active=blasts.collect(events,project,span);
    for(const e of active)blasts.spill(c,camera,e,span,focal,project,sprite,soft);
    for(let i=active.length-1;i>=0;i--){
      gain=active[i].gain*(soft?.74:1);
      if(gain<=.025)continue;
      if(active[i].rim)blasts.rimSparks(active[i],project,streak,halo,unit,soft);
      else paint(active[i])
    }
    blasts.reveal(c,cast,project,focal,span);
    if(software)contacts.paint(camera,soft,ctx);
    gain=1/Math.sqrt(Math.max(1,plumes.length*.073));
    for(const e of plumes)jet(e);
    gain=1/Math.sqrt(Math.max(1,rays.length*.24));
    for(const r of rays)laser(r);
    let regular=0;
    for(const e of events)if(!isBlast(e))regular++;
    const exposure=1/Math.sqrt(Math.max(1,regular*.29));
    for(const e of events)if(!isBlast(e)){gain=exposure;paint(e)}
    gain=1;
    for(const path of blades)blade(path);
    c.restore();
  }
  // One moving light for the strongest nearby transient. The winning light
  // fades in world space and cannot add to any simultaneous flashes.
  const energy={crit:2.69,explode:3.22,ult:1.76,hit:.72,blade:1.1,muzzle:1.46,boost:.48};
  function illuminate(light,camera,soft=false,cast){
    contacts.paint(camera,soft);
    blasts.observer(camera,cast);
    let power=0,best=null;
    for(const e of events){
      const span=e.kind==='explode'?.46:e.kind==='ult'?.31:.15;
      if(e.age>=span||!energy[e.kind])continue;
      const strength=energy[e.kind]*Math.min(1.15,e.scale+.35)*(1-e.age/span)**2;
      const v=strength*blasts.visibility(camera,e.p)/(1+.0013*e.p.distanceToSquared(camera.position));
      if(v>power){power=v;best=e}
    }
    light.intensity=power;
    if(!best)return;
    light.color.set(best.color);light.position.copy(best.p);light.position.y+=.52;
    light.distance=best.kind==='explode'?11:7.5
  }
  function dispose(){clear();contacts.dispose();blasts.dispose();textures.clear();puffs.length=embers.length=0}
  return {burst,beam,bladeTrail,exhaust,update,draw,clear,illuminate,contact:contacts.contact,dispose};
}
