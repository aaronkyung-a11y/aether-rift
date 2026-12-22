// A fixed pool of rigid fragments in world coordinates. Two dynamic meshes
// carry the entire pool, including hot fracture surfaces and ground sparks.
export function makeShards(T, scene) {
  const group=new T.Group(), roots=[group], empty=[];
  group.name='Impact fragments';
  const vec=()=>new T.Vector3(), rand=(a,b)=>a+Math.random()*(b-a);
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const cap=24, sparkCap=32;
  const steel=[0x354458,0x253245,0x8096ad,0x192434,0x596b81].map(x=>new T.Color(x));
  const back=new T.Color(0x17202c), edge=new T.Color(0xc1ced9);
  const normal=vec(), ab=vec(), ac=vec();
  function batch(name, count, material){
    const g=new T.BufferGeometry();
    const mesh=new T.Mesh(g,material);
    mesh.name=name;mesh.frustumCulled=false;group.add(mesh);
    // Positions, facet colours and normals are streamed in draw order.
    const buffer=()=>new T.BufferAttribute(new Float32Array(count*9),3).setUsage(T.DynamicDrawUsage);
    const p=buffer(), c=buffer(), n=material.isMeshBasicMaterial?null:buffer();
    g.setAttribute('position',p);g.setAttribute('color',c);
    if(n)g.setAttribute('normal',n);
    g.boundingSphere=new T.Sphere(vec(),18);
    let i=0;
    function vertex(v,col){
      v.toArray(p.array,i);col.toArray(c.array,i);
      if(n)normal.toArray(n.array,i);
      i+=3;
    }
    function face(a,b,d,col){
      if(n)normal.crossVectors(ab.subVectors(b,a),ac.subVectors(d,a)).normalize();
      vertex(a,col);vertex(b,col);vertex(d,col);
    }
    function flush(origin){
      mesh.visible=i>0;
      g.setDrawRange(0,i/3);
      if(i){
        g.boundingSphere.center.copy(origin);
        for(const attr of [p,c,n])if(attr){
          attr.clearUpdateRanges();attr.addUpdateRange(0,i);attr.needsUpdate=true;
        }
      }
      i=0;
    }
    return {face,flush};
  }
  // Six sides, each a top and bottom wedge plus paired bevel and side triangles.
  const metal=batch('Sheared armour',cap*36,new T.MeshStandardMaterial({
    vertexColors:true,metalness:.56,roughness:.31
  }));
  const heat=batch('Hot edges',cap*12+sparkCap*2,new T.MeshBasicMaterial({
    vertexColors:true,toneMapped:false,side:T.DoubleSide
  }));
  const pieces=Array.from({length:cap},()=>({
    p:vec(),v:vec(),axis:vec(),q:new T.Quaternion(),tint:new T.Color(),life:0,
    // A displaced corner in the broken edge gives each flake a torn silhouette.
    vertices:Array.from({length:18},vec)
  }));
  const sparks=Array.from({length:sparkCap},()=>({p:vec(),v:vec(),life:0}));
  const corners=Array.from({length:18},vec), base=vec(),top=vec(),hot=new T.Color();
  const pivot=vec(), away=vec(), lateral=vec(), up=vec(), radial=vec();
  const axis=new T.Quaternion(),rot=new T.Quaternion(),flat=new T.Quaternion();
  const zAxis=vec().set(0,0,1);
  let next=0,nextSpark=0;
  function strike(point,dir,size=1,tint='#ffa856',finisher=false){
    const scale=clamp(size,.88,1.55)*(finisher?1.14:1);
    const count=finisher?15:11;
    const bias=rand(-.29,.29);
    pivot.copy(point);
    away.copy(dir).normalize();
    if(away.lengthSq()<.001)away.set(0,0,-1);
    lateral.set(-away.z,0,away.x).normalize();
    if(lateral.lengthSq()<.001)lateral.set(1,0,0);
    up.crossVectors(lateral,away);
    flat.setFromUnitVectors(zAxis,normal.copy(away).negate());
    for(let i=0;i<count;i++){
      const f=pieces[next++%cap];
      const angle=bias+i*2.399963+rand(-.21,.21);
      const big=i<4, skimmer=i%4===2;
      const x=Math.cos(angle), y=skimmer?-Math.abs(Math.sin(angle))-.23:Math.sin(angle);
      radial.copy(lateral).multiplyScalar(x).addScaledVector(up,y).normalize();
      const power=(big?rand(8,12):rand(12,18))*(finisher?1.18:1);
      // Start outside the skin so silhouettes read even on the frozen frame.
      f.p.copy(point).addScaledVector(radial,scale*rand(.68,1.37))
        .addScaledVector(away,-scale*rand(.65,1.17));
      f.v.copy(radial).multiplyScalar(power).addScaledVector(away,rand(-3.7,3.1));
      f.v.y+=skimmer?-1.6:2.3;
      f.v.y=clamp(f.v.y,-16,10.4);
      f.axis.set(rand(-1,1),rand(-1,1),rand(-1,1)).normalize();
      f.spin=rand(8,18)*(big?.72:1.35);
      f.q.copy(flat).multiply(rot.setFromAxisAngle(zAxis,angle+rand(-.53,.53)))
        .premultiply(axis.setFromAxisAngle(f.axis,rand(-1,1)));
      f.age=0;f.life=rand(1.02,1.37)+(big?.18:0);f.hits=0;
      f.ink=steel[(i+next)%steel.length];f.tint.set(tint);
      f.length=(big?rand(.55,.89):rand(.19,.49))*scale;
      const w=f.length*rand(.28,.58),h=f.length*rand(.064,.11);
      f.h=h;
      f.p.y=Math.max(.045+f.length*.55,f.p.y);
      const notch=rand(.11,.35);
      const poly=[[-.54,-.26],[-.2,-.56],[.53,-.36],[.31,.46],[.04,notch],[-.44,.38]];
      for(let j=0;j<6;j++){
        const a=poly[j][0]*f.length,b=poly[j][1]*w;
        f.vertices[j].set(a*.98,b*.96,-h);
        f.vertices[j+6].set(a,b,h*.39);
        f.vertices[j+12].set(a*.78,b*.65,h);
      }
    }
    if(!group.parent)scene.add(group);
    render();
  }
  const worldUp=vec(),foot=vec();
  function rebound(f){
    worldUp.set(0,1,0).applyQuaternion(rot.copy(f.q).invert());
    let low=0;
    for(const v of f.vertices){
      const d=v.dot(worldUp);
      if(d<low){low=d;foot.copy(v)}
    }
    const penetration=.032-low-f.p.y;
    if(penetration<=0)return;
    f.p.y+=penetration;
    if(f.v.y>=0)return;
    if(f.hits===0&&f.v.y<-3){
      foot.applyQuaternion(f.q).add(f.p);
      for(let j=0;j<3;j++){
        const s=sparks[nextSpark++%sparkCap];
        s.p.copy(foot);s.v.copy(f.v).multiplyScalar(rand(1.14,2.16));
        s.v.x+=rand(-2,2);s.v.z+=rand(-2,2);s.v.y=rand(.73,3.13);
        s.life=rand(.12,.23);
      }
    }
    f.v.y*=f.hits===0?-.34:f.hits===1?-.19:0;
    f.v.x*=.77;f.v.z*=.77;f.spin*=-.56;f.hits++;
  }
  function update(dt){
    if(!group.parent||!(dt>0)||!Number.isFinite(dt))return;
    if(dt>1.7){clear();return}
    let left=dt;
    while(left>1e-7){
      const step=Math.min(1/90,left);left-=step;
      for(const f of pieces){
        if(f.life<=0)continue;
        f.age+=step;f.life-=step;
        f.v.multiplyScalar(Math.exp(-step*1.46));f.v.y-=31*step;
        f.p.addScaledVector(f.v,step);
        f.q.premultiply(axis.setFromAxisAngle(f.axis,step*f.spin)).normalize();
        if(f.p.y<f.length*.71+.032)rebound(f);
      }
      for(const s of sparks){
        if(s.life<=0)continue;
        s.life-=step;s.v.y-=30*step;s.p.addScaledVector(s.v,step);
        if(s.p.y<.045){s.p.y=.045;s.v.y*=-.3}
      }
    }
    render();
  }
  const tail=vec(),wing=vec(),a=vec(),b=vec();
  function render(){
    let live=false;
    for(const f of pieces){
      if(f.life<=0)continue;
      live=true;
      const fade=Math.min(1,f.life/.16);
      for(let j=0;j<18;j++)corners[j].copy(f.vertices[j]).multiplyScalar(fade).applyQuaternion(f.q).add(f.p);
      top.set(0,0,f.h*fade).applyQuaternion(f.q).add(f.p);
      base.set(0,0,-f.h*fade).applyQuaternion(f.q).add(f.p);
      const glow=Math.max(0,1-f.age/.74);
      hot.setRGB(1.65,.13+.67*glow,.032+.17*glow).lerp(f.tint,.24*glow)
        .multiplyScalar(glow*glow+.038);
      for(let j=0;j<6;j++){
        const k=(j+1)%6, chipped=j>=2&&j<=4;
        const bevel=chipped?heat:metal;
        const side=chipped&&j!==2?heat:metal;
        metal.face(top,corners[12+j],corners[12+k],f.ink);
        metal.face(base,corners[k],corners[j],back);
        side.face(corners[j],corners[k],corners[6+k],side===heat?hot:back);
        side.face(corners[j],corners[6+k],corners[6+j],side===heat?hot:f.ink);
        bevel.face(corners[6+j],corners[6+k],corners[12+k],chipped?hot:edge);
        bevel.face(corners[6+j],corners[12+k],corners[12+j],chipped?hot:edge);
      }
    }
    for(const s of sparks){
      if(s.life<=0)continue;
      live=true;
      const t=Math.min(1,s.life/.12);
      tail.copy(s.p).addScaledVector(s.v,-.066*t);tail.y=Math.max(.044,tail.y);
      hot.setRGB(1.65*t,.58*t*t,.064*t);
      wing.set(-s.v.z,0,s.v.x).setLength(.038*t);
      a.copy(s.p).add(wing);b.copy(s.p).sub(wing);
      heat.face(tail,a,b,hot);
      a.copy(s.p);b.copy(s.p);a.y+=.058*t;b.y-=.034*t;
      heat.face(tail,a,b,hot);
    }
    metal.flush(pivot);heat.flush(pivot);
    if(!live)group.removeFromParent();
  }
  function clear(){
    for(const p of pieces)p.life=0;
    for(const s of sparks)s.life=0;
    group.removeFromParent();
    next=nextSpark=0;
  }
  return {strike,update,clear,roots:()=>group.parent?roots:empty};
}
