import {cityEnabled} from './cover.js';
import {blocks} from './city.js';

const half=.27, radius=.108, step=1/180;

// Turn the profile from the spent primer, over the extraction groove and
// neck, then back down inside the case. The bore is open at the front.
function turnedBrass(T){
  const outline=[
    [0,-half],[.039,-half,0x88583a],[radius,-half,0xeeb762],
    [radius,-.235,0xffe1a3],[.084,-.226,0xbb702b],[.084,-.198,0x6d4329],
    [.104,-.185,0xf3ad50],[.099,.131,0xffc05a],[.077,.177,0xffdb84],
    [.077,half,0xe29947],[.060,half,0xffeab4],[.060,-.16,0x462915],[0,-.16,0x201912]
  ];
  const positions=[],colors=[],indices=[],sides=10;
  for(let i=1;i<outline.length;i++){
    const [r,z]=outline[i-1],[s,w,hex]=outline[i];
    const color=new T.Color(hex),start=positions.length/3;
    for(let j=0;j<sides;j++){
      const a=j*2*Math.PI/sides,x=Math.cos(a),y=Math.sin(a);
      positions.push(x*r,y*r,z,x*s,y*s,w);
      colors.push(color.r,color.g,color.b,color.r,color.g,color.b);
      const u=start+j*2,v=start+(j+1)%sides*2;
      if(r)indices.push(u,v,u+1);
      if(s)indices.push(u+1,v,v+1)
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo
}

export function makeCasings(T,scene,onClink){
  const capacity=26,geometry=turnedBrass(T);
  const material=new T.MeshStandardMaterial({
    vertexColors:true,metalness:.54,roughness:.26,emissive:0x301b08
  });
  // One GPU draw call. The software path reads the same geometry and
  // transforms from individual meshes, without walking the whole pool.
  const batch=new T.InstancedMesh(geometry,material,capacity),active=[];
  batch.name='Rhea brass';batch.frustumCulled=false;batch.count=0;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  const pool=Array.from({length:capacity},()=>({
    mesh:new T.Mesh(geometry,material),v:V(),spin:V(),life:0,hit:false,heat:0
  }));
  for(const c of pool)c.mesh.userData.caseTint=new T.Color();
  const turn=new T.Quaternion(),axis=V(),lever=V(),floor=V(0,1,0);
  const normal=V(),inherited=V(),contact=V();
  let cursor=0,carry=0,seed=1971;
  // Independent of combat RNG, including during sustained overdrive.
  function rand(a,b){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return a+(b-a)*seed/4294967296
  }

  function eject(hero,side,velocity,soft=false){
    const gun=side<0?hero.userData.weaponL:hero.userData.weapon;
    if(!gun)return;
    const limit=soft?12:capacity;
    if(soft)for(let i=limit;i<capacity;i++)pool[i].life=0;
    const c=pool[cursor%limit],m=c.mesh;
    cursor=(cursor+1)%limit;
    // The port is fixed to the receiver, behind the moving barrel shroud.
    gun.localToWorld(m.position.set(side*.69,-.063,-.28));
    gun.getWorldQuaternion(m.quaternion);
    m.scale.setScalar(1);
    c.life=soft?.96:1.5;c.hit=false;c.heat=soft?.45:1;
    c.v.set(side*rand(5.2,7.6),0,-rand(1.6,3.6)).applyQuaternion(m.quaternion);
    c.v.y=rand(2.25,3.85);
    c.spin.set(rand(7,13),-side*rand(10,17),side*rand(9,15)).applyQuaternion(m.quaternion);
    if(soft){c.v.multiplyScalar(.7);c.spin.multiplyScalar(.55)}
    if(velocity)c.v.add(inherited.copy(velocity).clampLength(0,14));
    // A gun can reach through a facade while the suit hugs cover.
    resolve(c,true);
    sync()
  }

  // Projection of the rotating cylinder onto a plane normal. Follow the
  // real tilt so the ends don't dip below the ground during a tumble.
  function extent(dot){
    return half*Math.abs(dot)+radius*Math.sqrt(Math.max(0,1-dot*dot))
  }
  function collide(c,n,depth,spawn){
    const p=c.mesh.position;
    p.addScaledVector(n,depth);
    const speed=-c.v.dot(n);
    if(!spawn&&n.y&&speed>2&&!c.hit){
      c.hit=true;
      onClink?.(contact.copy(p).addScaledVector(n,-extent(axis.y)),speed)
    }
    // Off-centre contact on the rim transfers some of the normal
    // impulse into tumbling. lever = (contact - centre) cross normal.
    const d=axis.dot(n),radial=Math.sqrt(Math.max(0,1-d*d));
    lever.crossVectors(axis,n).multiplyScalar(
      -half*T.MathUtils.clamp(d*20,-1,1)+(radial>.001?radius*d/radial:0)
    );
    const approach=speed-lever.dot(c.spin);
    if(approach<=0)return;
    const invInertia=12/(4*half*half+3*radius*radius);
    const impulse=approach*(approach>1.2?1.42:1)/(1+invInertia*lever.lengthSq());
    c.v.addScaledVector(n,impulse);
    c.spin.addScaledVector(lever,impulse*invInertia);
    const rebound=c.v.dot(n);
    c.v.addScaledVector(n,-rebound).multiplyScalar(approach>1.2?.75:.94).addScaledVector(n,rebound);
    c.spin.multiplyScalar(.88)
  }
  function resolve(c,spawn=false){
    const p=c.mesh.position;
    if(!cityEnabled&&p.y>.3)return;
    axis.set(0,0,1).applyQuaternion(c.mesh.quaternion);
    const ey=extent(axis.y);
    if(p.y<ey)collide(c,floor,ey-p.y,spawn);
    if(!cityEnabled)return;
    const ex=extent(axis.x),ez=extent(axis.z);
    for(const b of blocks){
      const x=p.x-b.x,z=p.z-b.z;
      const dx=b.w*.5+ex-Math.abs(x),dz=b.d*.5+ez-Math.abs(z),dy=b.h+ey-p.y;
      if(Math.min(dx,dy,dz)<=0)continue;
      if(dy<=dx&&dy<=dz)collide(c,floor,dy,spawn);
      else if(dx<dz)collide(c,normal.set(x<0?-1:1,0,0),dx,spawn);
      else collide(c,normal.set(0,0,z<0?-1:1),dz,spawn)
    }
  }
  function update(dt){
    if(!active.length||!(dt>0)||!Number.isFinite(dt))return;
    if(dt>1.5){clear();return}
    carry+=dt;
    while(carry+1e-9>=step){
      carry-=step;
      for(const c of pool){
        if(c.life<=1e-9)continue;
        c.life-=step;c.heat*=.978;
        c.v.y-=31*step;
        c.mesh.position.addScaledVector(c.v,step);
        const rate=c.spin.length();
        if(rate>.001){
          axis.copy(c.spin).multiplyScalar(1/rate);
          c.mesh.quaternion.premultiply(turn.setFromAxisAngle(axis,rate*step)).normalize()
        }
        resolve(c)
      }
    }
    sync()
  }
  function sync(){
    active.length=0;
    for(const c of pool){
      if(c.life<=1e-9)continue;
      const m=c.mesh;
      m.scale.setScalar(Math.min(1,c.life/.16));
      m.updateMatrixWorld();
      // Heat belongs to the individual round, including overlapping bursts.
      // MeshStandardMaterial multiplies the vertex alloy by this instance tint.
      const temp=c.heat;
      m.userData.caseTint.setRGB(.89+.69*temp,.87-.30*temp,.81-.62*temp);
      batch.setColorAt(active.length,m.userData.caseTint);
      batch.setMatrixAt(active.length,m.matrixWorld);
      active.push(m)
    }
    batch.count=active.length;
    if(!active.length){batch.removeFromParent();carry=0;return}
    batch.instanceMatrix.needsUpdate=batch.instanceColor.needsUpdate=true;
    if(!batch.parent)scene.add(batch)
  }
  function clear(){
    for(const c of pool)c.life=0;
    cursor=0;sync()
  }
  return {eject,update,clear,roots:()=>active}
}
