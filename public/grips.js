import {gauntlet} from './gauntlet.js';

// The socket is part of the forearm. The moving palm overlaps its tapered
// end even when the blade is pitched or the two guns converge.
function socket({bake,graphite,metal,colors},elbow,s){
  const {ink,gold,shade}=colors;
  let previous;
  for(const [material,y,r] of [
    [null,.026,.055],[graphite,.053,.102],[metal,.079,.133],
    [ink,.112,.153],[gold,.129,.176],[shade,.16,.178],[ink,.185,.149]
  ]){
    const ring=[],indices=[];
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6,k=(j+1)%12;
      ring.push([.071*s+r*Math.cos(a),-1.01+y,.21+r*Math.sin(a)]);
      indices.push(j,12+j,k,k,12+j,12+k)
    }
    if(previous)bake(elbow,material,previous.concat(ring),indices);
    previous=ring
  }
}

// Chamfered knuckles cover the flexor joints. The segmented inner liners
// follow the actual grip diameter, leaving a break between each finger.
function fingers({bake,type,graphite,colors},hand,s,open,y,radius){
  const {ink,gold,enamel,shade}=colors;
  const mass=type===1?1.045:type===4?.99:1;
  // The sword can roll to any angle against an octagonal hilt. Seat
  // its pads on the apothem so they touch even at the middle of a flat.
  const inner=(type===0?radius*Math.cos(Math.PI/8):radius)-.002;
  const point=(x,y,z)=>[s*x,y,z];
  function strip(a,b,m){
    const n=a.length,index=[];
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      index.push(j,k,n+j,k,n+k,n+j)
    }
    bake(hand,m,a.concat(b),s<0?index.reverse():index)
  }
  for(let j=0;j<4;j++){
    const z=(.149-.1*j)*1.12*mass,up=[.002,0,.008,.029][j];
    let last;
    for(const [m,x,h,w] of [
      [null,.192,.028,.021],[ink,.229,.006,.041],[gold,.238,-.014,.047],
      [enamel,.225,-.062,.044],[shade,open?.202:.187,-.11,.036],
      [ink,open?.157:.133,-.127,.022]
    ]){
      const ring=[[0,-.62],[0,.62],[.017,1],[.058,.82],[.058,-.82],[.017,-1]]
        .map(([d,t])=>point((x-d-.005*j)*mass,(h+up)*1.095*mass,z+w*t*mass));
      if(last)strip(last,ring,m);
      last=ring
    }
    if(open)continue;
    last=null;
    for(let k=0;k<=4;k++){
      const a=-k*Math.PI/4;
      const ring=[radius+.042,inner].flatMap((r,i)=>[-1,1].map(t=>{
        return point(r*Math.cos(a),y+r*Math.sin(a),z+t*(i?-1:1)*.038*mass)
      }));
      if(last)strip(last,ring,graphite);
      last=ring
    }
  }
}

// The inner brace ties both ends of the handle directly to the stationary
// receiver. Only the barrel assembly slides and spins during a burst.
function brace({fin,rib,bolt,nickel,colors},gun,s){
  const {ink,gold,shade}=colors;
  rib(gun,ink,-s*.189,-.123,-.167,.115,.167,.694);
  rib(gun,gold,-s*.224,-.118,-.167,.058,.082,.553);
  for(const d of [-1,1]){
    const z=-.167+.301*d;
    fin(gun,shade,-s*.486,-.029,z,-s*.071,-.204,z,.155,.116,.6);
    fin(gun,gold,-s*.481,-.023,z+d*.049,-s*.117,-.18,z+d*.049,.053,.043,.58);
    bolt(gun,-s*.448,-.023,z+d*.058,.041,nickel,d)
  }
}

export function fitGrip(f,elbow,s){
  const {type,joint,root,movingParts,buffers}=f;
  const mobile=type===0||type===4;
  socket(f,elbow,s);
  let hand=elbow;
  if(mobile){
    const wrist=joint(elbow,'wrist'+s,.071*s,-1.01,.21);
    movingParts.push([elbow,wrist]);
    const grip=root.getObjectByName(s>0?'weapon':'weaponL');
    wrist.quaternion.copy(grip.quaternion);
    if(type===4)brace(f,grip,s);
    // Roll only the fingers around the true sword axis. Its edge and the
    // trail and collision sockets remain rigidly attached to the weapon.
    hand=type===0?joint(wrist,'palm'+s,0,-.023,0):wrist
  }
  const y=type===0?-.023:type===4?-.012:-.018;
  const radius=type===0?.089:type===4?.0785:.084;
  const open=!mobile&&s<0;
  const start=buffers.get(hand)?.pos.length||0;
  gauntlet(f,hand,s,true);
  const {pos}=buffers.get(hand);
  // Fit the inner facets of the glove around the handle before inserting
  // the softer liner. Leave the free hand on the two controller rigs open.
  if(!open)for(let i=start;i<pos.length;i+=3){
    const x=pos[i],dy=pos[i+1]-y,r=Math.hypot(x,dy);
    if(r>0&&r<radius+.016){
      const k=(radius+.016)/r;
      pos[i]=x*k;pos[i+1]=y+dy*k
    }
  }
  fingers(f,hand,s,open,y,radius);
  // Bake fixed hands into their elbows and compensate the sword roll
  // origin once, so no extra nodes or updates are needed for the fingers.
  if(type===0){
    for(let i=start+1;i<pos.length;i+=3)pos[i]-=hand.position.y
  }else if(!mobile)for(let i=start;i<pos.length;i+=3){
    pos[i]+=.071*s;pos[i+1]-=1.01;pos[i+2]+=.21
  }
}
