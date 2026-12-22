import {recut} from './anatomy.js';
import {createPilot} from './human.js';

// The detached suit reuses the exact triangles that entered the armour.
// Only immutable panel buffers and their finish are shared between casualties.
const library=new Map();
function panels(T,index){
  if(library.has(index))return library.get(index);
  const source=createPilot(T,index).children[0],suit=source.geometry;
  const cuts=suit.userData.suitPanels,origin={},parts=[];
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  origin.belt=V(0,2.03,0);origin.chest=V(0,2.22,0);origin.helmet=V(0,3.353,0);
  for(const s of [-1,1]){
    const span=(index===0||index===2)?.446:.503;
    origin['arm'+s]=V(span*s,3.111,0);
    origin['sleeve'+s]=V((span+.193)*s,2.538,.019);
    origin['hand'+s]=V((span+.445)*s,1.89,.25);
    origin['thigh'+s]=V(.193*s,2.03,0);
    origin['shin'+s]=V(.3*s,1.075,.032);
    origin['boot'+s]=V(.371*s,.278,-.013);
  }
  for(const [name,v] of Object.entries(origin))recut(name,v,index);
  for(const name of new Set(cuts.map(row=>row[0]))){
    const g=new T.BufferGeometry(),o=origin[name],contact=[];
    const spans=cuts.flatMap(([id,start],i)=>id===name?[[start,cuts[i+1]?.[1]??suit.attributes.position.count]]:[]);
    const count=spans.reduce((sum,[a,b])=>sum+b-a,0);
    for(const [key,attr] of Object.entries(suit.attributes)){
      const width=attr.itemSize,data=new Float32Array(count*width);
      let at=0;
      for(const [start,end] of spans){
        data.set(attr.array.subarray(start*width,end*width),at);
        at+=(end-start)*width;
      }
      g.setAttribute(key,new T.BufferAttribute(data,width));
    }
    g.translate(-o.x,-o.y,-o.z);g.computeBoundingSphere();
    const p=g.attributes.position.array,seen=new Set();
    for(let j=0;j<p.length;j+=3){
      const key=[p[j],p[j+1],p[j+2]].join(',');
      if(!seen.has(key)){seen.add(key);contact.push(p[j],p[j+1],p[j+2])}
    }
    parts.push({name,g,contact:new Float32Array(contact)});
  }
  const entry={parts,origin,material:source.material};
  library.set(index,entry);return entry
}

// Non-uniform cubic interpolation keeps the fall continuous at contact keys.
// Each limb can follow its own timing without depending on the render rate.
function curve(t,a){
  if(t<=a[0])return a[1];
  for(let i=2;i<a.length;i+=2){
    if(t>a[i])continue;
    const w=a[i]-a[i-2],u=(t-a[i-2])/w;
    const m=i>2?(a[i+1]-a[i-3])/(a[i]-a[i-4]):0;
    const n=i<a.length-2?(a[i+3]-a[i-1])/(a[i+2]-a[i-2]):0;
    return a[i-1]+(a[i+1]-a[i-1])*u*u*(3-2*u)+w*u*(1-u)*((1-u)*m-u*n)
  }
  return a[a.length-1]
}
export function makeFallenPilot(T,index=0,side=1){
  const {parts,origin,material}=panels(T,index),root=new T.Group(),body=new T.Group();
  root.name='Released pilot';body.name='Fall trajectory';root.add(body);
  const bones={},V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  for(const {g,name,contact} of parts){
    const b=bones[name]=new T.Mesh(g,material);
    b.name='Suit-'+name;b.castShadow=true;b.receiveShadow=true;
    b.support=contact;body.add(b)
  }
  const delta=V(),unit=V(),direction=V(),bend=V(),elbow=V(),hand=V(),reach=V();
  const belt=bones.belt,chest=bones.chest,head=bones.helmet;
  const axis=new T.Matrix4(),rot=new T.Quaternion();
  const mount=(b,parent,part,base)=>{
    delta.subVectors(origin[part],origin[base]).applyQuaternion(parent.quaternion);
    b.position.copy(parent.position).add(delta);
  };
  // Work in the unscaled carrier frame so the world-space floor is invariant
  // to the wreck's yaw, translation and size. Test actual shell vertices.
  function bottom(b){
    const m=axis.makeRotationFromQuaternion(b.quaternion).elements;
    const p=b.support,x=m[1],y=m[5],z=m[9];
    let h=Infinity;
    for(let i=0;i<p.length;i+=3)h=Math.min(h,x*p[i]+y*p[i+1]+z*p[i+2]);
    return b.position.y+h
  }
  const limbs=[-1,1].map(s=>{
    const fore=V().subVectors(origin['hand'+s],origin['sleeve'+s]);
    const upper=V().subVectors(origin['sleeve'+s],origin['arm'+s]);
    const a=upper.length(),b=fore.length();
    return {s,low:s===-side,upper:upper.normalize(),fore:fore.normalize(),a,b,
      leg:bones['thigh'+s],shin:bones['shin'+s],foot:bones['boot'+s],
      arm:bones['arm'+s],sleeve:bones['sleeve'+s]}
  });
  function brace(l,t){
    const {s,low,a,b,upper,fore,arm,sleeve}=l;
    mount(arm,chest,'arm'+s,'chest');
    const p=arm.position;
    // The bracing hand holds a point on the floor until the elbow gives.
    const anchor=curve(t,[0,0,.45,0,.735,1,1.38,1]);
    const dy=curve(t,[0,1.18,.14,1.04,.26,1.12,.43,.91,.56,.78,.7,1.15]);
    const dz=curve(t,[0,.19,.12,.48,.3,.04,.47,low?.64:-.23,.6,low?.8:.37,.78,.42]);
    hand.set(p.x+s*.405,p.y-dy,p.z+dz);
    const x=low?curve(t,[.45,.86,.74,.68,.85,.71,1.05,.84,1.34,.91])
               :curve(t,[.45,.93,.74,1.15,.94,1.19,1.12,1.02,1.36,1.04]);
    const z=low?curve(t,[.45,1.72,.74,1.51,.84,1.48,1.06,1.8,1.34,1.847])
               :curve(t,[.45,1.4,.74,1.07,.87,1.15,1.08,1.61,1.35,1.65]);
    const y=low?.086:curve(t,[.42,1.2,.59,.88,.74,.42,.89,.107,1.3,.111]);
    hand.lerp(reach.set(x*s,y,z),anchor);
    for(let pass=0;pass<3;pass++){
      direction.subVectors(hand,p);
      const d=Math.max(.17,Math.min(a+b-.003,direction.length()));
      direction.normalize();
      const along=(d*d+a*a-b*b)/(2*d),r=Math.sqrt(Math.max(0,a*a-along*along));
      bend.set(s*(low?.91:.8),curve(t,[0,-.24,.74,-.12,.95,.44,1.13,low?.39:.22,1.35,low?.46:.12]),-1);
      bend.addScaledVector(direction,-bend.dot(direction)).normalize();
      elbow.copy(p).addScaledVector(direction,along).addScaledVector(bend,r);
      unit.subVectors(elbow,p).normalize();arm.quaternion.setFromUnitVectors(upper,unit);
      sleeve.position.copy(elbow);
      unit.copy(p).addScaledVector(direction,d).sub(elbow).normalize();
      sleeve.quaternion.setFromUnitVectors(fore,unit);
      const floor=Math.min(bottom(arm),bottom(sleeve));
      if(floor>-.001)break;
      hand.y+=.009-floor;
    }
  }
  let sampledTime;
  function pose(t){
    t=Math.max(0,Math.min(t,1.44));
    if(sampledTime===t)return root;
    sampledTime=t;
    const key=(...a)=>curve(t,a);
    body.rotation.y=side*key(0,.03,.19,.08,.47,.28,.72,.35,1.18,.42);
    body.position.z=key(0,0,.12,.05,.24,.18,.42,.57,.54,.83,.62,.87,.76,1.1,.95,1.38,1.17,1.44,1.4,1.45);
    body.position.x=side*key(0,0,.18,.02,.42,.19,.55,.21,.78,.31,.93,.36,1.14,.44);
    belt.position.set(0,0,0);
    belt.rotation.set(key(0,0,.44,.15,.55,.23,.74,.84,.965,1.49,1.19,1.5),
      side*key(0,0,.57,.09,.82,.18,1.12,.46,1.36,.4),0,'XYZ');
    mount(chest,belt,'chest','belt');
    const lean=key(0,.04,.11,-.09,.2,.06,.37,.47,.5,.49,.58,.82,.65,.77,.74,1.295,.86,1.49,1.046,1.625,1.11,1.601,1.28,1.626);
    const roll=key(0,0,.14,-.13,.39,.15,.59,.08,.77,.19,.87,.35,1.06,.585,1.2,.49,1.35,.53);
    chest.rotation.set(lean,side*roll,side*key(0,0,.42,-.13,.58,.09,.77,.07,.97,.19,1.29,.12),'XZY');
    mount(head,chest,'helmet','chest');
    rot.setFromEuler(head.rotation.set(key(0,.04,.1,-.25,.27,.21,.45,.07,.57,.34,.69,-.17,.82,-.34,.96,-.52,1.095,.54,1.15,.28,1.29,.44,1.42,.415),
      side*key(0,0,.2,.2,.48,-.2,.83,.18,1.12,.59,1.38,.53),
      side*key(0,0,.29,.13,.54,-.08,1.11,-.21,1.33,-.17),'YXZ'));
    head.quaternion.copy(chest.quaternion).multiply(rot);
    let min=Math.min(bottom(belt),bottom(chest),bottom(head));
    for(const {s,low,leg,shin,foot} of limbs){
      mount(leg,belt,'thigh'+s,'belt');
      const lift=low?key(0,-.08,.21,-.17,.34,-.28,.525,.02,.61,.16,.76,.92,1.03,1.44,1.29,1.47)
                    :key(0,-.1,.21,-.16,.36,-.76,.45,-1.08,.52,-1.13,.6,-.87,.685,-.31,.76,.49,.85,.967,1,1.21,1.23,1.07,1.42,1.09);
      const fold=low?key(0,.135,.23,.3,.38,.82,.51,1.72,.62,1.74,.84,1.85,1.07,1.69,1.29,1.706)
                    :key(0,.15,.18,.16,.31,.5,.435,.22,.525,.923,.692,1.68,.78,1.71,.92,2.32,1.07,2.09,1.29,1.696);
      const fan=s*key(0,.02,.36,.16,.54,.08,.79,.09,1.13,low?.25:.88,1.38,low?.28:.81);
      leg.rotation.set(lift,0,fan,'ZXY');
      mount(shin,leg,'shin'+s,'thigh'+s);
      shin.rotation.set(fold,s*key(0,0,.55,-.16,.87,-.34,1.2,low?-.28:.42),0,'YXZ');
      mount(foot,shin,'boot'+s,'shin'+s);
      foot.rotation.set(Math.max(0,fold-.4),s*key(0,.1,.58,.13,.87,.32,1.24,.5),s*key(0,0,.47,.04,.83,.31,1.15,.89),'YXZ');
      min=Math.min(min,bottom(leg),bottom(shin),bottom(foot));
    }
    for(const b of body.children)b.position.y-=min-.006;
    for(const l of limbs)brace(l,t);
    // The rounded shoulder caps on wider suits can touch down first.
    body.position.y=Math.max(0,.002-Math.min(...limbs.map(l=>Math.min(bottom(l.arm),bottom(l.sleeve)))));
    return root;
  }
  pose(0);return {root,pose}
}
