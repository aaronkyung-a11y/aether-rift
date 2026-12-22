import {makeFallenPilot} from './fallen-pilot.js';
import {makeRelease} from './release.js';
import {blocked,repel,groundAt,ledgeDrift} from './cover.js';

// Physical debris uses the live armor geometry in both renderers. Each wreck
// owns its transforms and a single fading copy of each finish, never the buffers.
export function makeWrecks(T,scene,fx,play){
  const live=[],hulls=new WeakMap(),owners=new WeakSet();
  const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const rand=(a,b)=>a+(b-a)*Math.random();
  const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
  // Weld repeated triangle corners within two millimetres for collision.
  // Retaining the thin protrusions lets a gun barrel or fin rock onto its side.
  function support(geometry){
    if(hulls.has(geometry))return hulls.get(geometry);
    const p=geometry.attributes.position,keys=new Set(),points=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const key=(Math.round(x*512)*16384+Math.round(y*512))*16384+Math.round(z*512);
      if(!keys.has(key)){keys.add(key);points.push(x,y,z)}
    }
    const packed=new Float32Array(points);
    hulls.set(geometry,packed);
    return packed;
  }

  function snapshot(original,w){
    // Do not clone userData. The live controllers hold references to the
    // original skeleton, recoil pivots and animation closures.
    let node;
    if(original.isMesh){
      const source=original.material;
      if(!w.finishes.has(source)){
        const mat=source.clone();
        mat.userData.armorCharge=w.power;
        mat.onBeforeCompile=source.onBeforeCompile;
        mat.customProgramCacheKey=source.customProgramCacheKey;
        w.finishes.set(source,mat);
      }
      node=new T.Mesh(original.geometry,w.finishes.get(source));
      node.castShadow=original.castShadow;node.receiveShadow=original.receiveShadow;
    }else node=new T.Group();
    node.name=original.name;
    node.position.copy(original.position);node.quaternion.copy(original.quaternion);node.scale.copy(original.scale);
    if(node.name)w.bones.set(node.name,{node,q:node.quaternion.clone(),p:node.position.clone()});
    for(const child of original.children){
      if(!child.visible||/^(jet|bladeFx|bladeR)/.test(child.name))continue;
      node.add(snapshot(child,w));
    }
    return node;
  }

  const angle=new T.Euler(0,0,0,'YXZ'),offset=new T.Quaternion();
  function bend(w,name,x,y,z,weight=1){
    const joint=w.bones.get(name);if(!joint)return;
    const q=offset.setFromEuler(angle.set(x,y,z,'YXZ'));
    joint.node.quaternion.copy(joint.q).slerp(q,weight);
  }
  const ramp=(t,a,b)=>ease((t-a)/(b-a));
  const axisY=vec(0,1,0),qFall=new T.Quaternion(),pivotOffset=vec();
  const vecToWorld=(w,x,y,z)=>vec(x,y,z).applyQuaternion(w.rest);
  // Constrain the actual current silhouette to the pavement. Each support
  // buffer is shared. This keeps a heavy elbow, bent shin or shoulder from
  // passing through the deck when the residual frame tips over.
  function supportHeight(w){
    let lowest=Infinity;
    w.frame.traverseVisible(o=>{
      if(!o.isMesh||!o.geometry.attributes.position)return;
      for(let p=o.parent;p&&p!==w.frame;p=p.parent)
        if(p.name==='weapon'||p.name==='weaponL'||p.name==='wing1'||p.name==='wing-1')return;
      const m=o.matrixWorld.elements,v=support(o.geometry);
      const a=m[1],b=m[5],c=m[9],d=m[13];
      let min=Infinity;
      for(let i=0;i<v.length;i+=3){
        const p=v[i]*a+v[i+1]*b+v[i+2]*c;if(p<min)min=p
      }
      lowest=Math.min(lowest,d+min)
    });
    return lowest
  }
  // Rest pose offsets in radians, fitted against the exposed armour after
  // the hatches open. Each tuple is roll, trailing hip/knee/spread, then
  // leading hip/knee/spread. Both heels and one arm form a stable tripod.
  const landingAngles=[
    [2.099,0.73307,0.26822,-0.07701,-0.05539,0.03004,-0.02115],
    [2.099,0.71006,0.36665,-0.14951,-0.09134,0.01734,-0.02589],
    [2.87,.36984,-.14972,.3214,-.16858,.02011,-.02915],
    [2.084,.5635,.06856,.04662,-.21707,.02422,-.05393],
    [2.099,0.67538,0.29504,-0.08243,-0.10867,0.02759,-0.03478],
    [2.099,0.66597,0.2501,-0.08224,-0.11853,0.00745,-0.03367],
    [2.099,.59536,.27134,-.08987,-.21606,.02482,-.05342],
    [2.187,.50487,.00633,.18659,-.19477,-.00917,-.04392],
    [2.879,.45281,-.03034,.11141,-.19025,.01931,-.03211],
    [2.141,.48137,.27269,.25103,-.18891,.02047,-.04791]
  ];
  function loadBearing(w){
    const frame=w.frame,t=w.age-w.touch,s=w.side;
    const reaction=ramp(w.age,0,.1)*(1-ramp(w.age,.12,.43));
    const air=ramp(w.age,0,.23),fail=ramp(t,.018,.39),tilt=ramp(t,.195,.67),drop=ramp(t,.495,1.21);
    const momentum=1-Math.exp(-w.age*4.9);
    const brace=ramp(t,.29,.65)*(1-ramp(t,.73,1.1));
    const spring=t>1.17?Math.sin((t-1.17)*27)*Math.exp(-10*(t-1.17)):0;
    const swing=tilt*.21+drop*(w.angles[0]-.36)-.059*spring;
    // The free shoulder folds toward the impact side. The other arm tries
    // to catch the frame, and the boot on that side skids forward.
    const body=w.bones.get('body');
    if(body)body.node.position.copy(body.p).multiplyScalar(1-air);
    bend(w,'body',0,0,0,air);
    const lean=-.14*reaction+.15*fail-.46*tilt-.93*drop+.08*spring;
    frame.quaternion.copy(w.rest).multiply(qFall.setFromEuler(angle.set(lean,s*(.09*fail+.22*drop),s*(.15*fail+swing),'YXZ')));
    pivotOffset.set(0,w.hips,0).applyQuaternion(frame.quaternion);
    const move=w.travel.clone().multiplyScalar(momentum);
    const skid=vecToWorld(w,-s*(.17*fail+.44*drop),0,-.23*tilt-.48*drop).multiplyScalar(w.scale);
    frame.position.x=move.x+skid.x-pivotOffset.x;
    frame.position.z=move.z+skid.z-pivotOffset.z;
    bend(w,'torso',w.local.z*.31*reaction+.31*fail-.22*tilt+.08*drop,
      -s*(.23*reaction+.115*fail-.26*drop),s*(.17*reaction+.21*brace-.08*drop),ramp(w.age,0,.145));
    bend(w,'neck',-.32*reaction+.53*fail+.37*drop,-s*(.21*fail+.32*drop),s*.33*tilt,air);
    const open=ramp(t,.235,.575);
    w.open(open);
    const helm=w.bones.get('neck');
    if(helm)helm.node.position.copy(helm.p).add(vec(-s*.42*open,.075*open,-.47*open));
    for(const d of [-1,1]){
      const failed=d===-s,load=ramp(t,failed?0:.068,failed?.35:.43);
      const deadLeg=failed?-.295*load+.28*drop:-1.32*load+.68*drop;
      const knee=failed?1.82*load-.43*drop:1.93*load-.67*drop;
      const settle=failed?ramp(t,.54,1.16):ramp(t,.935,1.49),joint=failed?4:1;
      bend(w,'hip'+d,deadLeg-.12*air+.14*reaction+w.angles[joint]*settle,d*(.18*load+.36*drop),d*(.123+.105*load+.12*drop+w.angles[joint+2]*settle),air);
      bend(w,'knee'+d,.19*air+knee+w.angles[joint+1]*settle,0,d*.16*drop,air);
      bend(w,'ankle'+d,0,0,0,air);
      const shoulder=w.bones.get('arm'+d);
      if(shoulder)shoulder.node.position.copy(shoulder.p).add(vec(d*.36*open,-.17*open,-.127*open));
      bend(w,'arm'+d,-.21+.63*reaction-(failed?1.09:.2)*brace+(failed?.82:-.29)*drop,
        d*(.18+.25*fail),d*(.24+.41*reaction+.41*tilt+(failed?-.61:.44)*drop),air);
      bend(w,'armCap'+d,0,0,0,air);
      bend(w,'wrist'+d,0,0,0,air);
      bend(w,'elbow'+d,-.44-.6*reaction-(failed?.25:.83)*fail+.17*drop,0,.12*d,air);
      bend(w,'wing'+d,.39*air,.35*d*fail,d*(.11*air+.48*fail),air)
    }
    w.group.updateMatrixWorld(true);
    const low=supportHeight(w);
    const base=w.ground+.018+Math.max(0,w.altitude-12*w.age*w.age);
    const goal=frame.position.y+base-low;
    // A planted boot carries weight while joints buckle. Weapons and rear
    // fins have their own contacts, so neither can lift the entire frame.
    frame.position.y=goal;
    w.group.updateMatrixWorld(true);
  }

  function location(w,name){
    const n=w.bones.get(name)?.node;
    return n?n.getWorldPosition(vec()):w.core.clone();
  }
  function detach(w,name,energy,heavy=false){
    const obj=w.bones.get(name)?.node;
    if(!obj)return;
    const coords=[],bounds=new T.Box3(),point=vec();
    obj.traverse(n=>{
      w.bones.delete(n.name);
      if(!n.isMesh)return;
      const vertices=support(n.geometry);
      for(let i=0;i<vertices.length;i+=3){
        point.fromArray(vertices,i).applyMatrix4(n.matrixWorld);
        coords.push(point.x,point.y,point.z);bounds.expandByPoint(point);
      }
    });
    if(!coords.length){obj.removeFromParent();return}
    const center=bounds.getCenter(vec()),pivot=new T.Group();
    pivot.name='debris-'+name;
    pivot.position.copy(center).sub(w.group.position);
    // Preserve the full affine transform. Non-uniform armour scales can
    // shear a rotated child, which decomposing into TRS would lose.
    obj.matrixAutoUpdate=false;
    obj.matrix.copy(obj.matrixWorld);
    obj.matrix.elements[12]-=center.x;
    obj.matrix.elements[13]-=center.y;
    obj.matrix.elements[14]-=center.z;
    obj.matrixWorldNeedsUpdate=true;
    pivot.add(obj);w.group.add(pivot);
    let inertia=0,radius=0;
    const pts=new Float32Array(coords.length);
    for(let i=0;i<coords.length;i+=3){
      point.fromArray(coords,i).sub(center).toArray(pts,i);
      const rr=point.lengthSq();inertia+=rr;radius=Math.max(radius,rr);
    }
    radius=Math.sqrt(radius)+.02;
    inertia=Math.max(.045,1.95*inertia/pts.length);

    const away=center.clone().sub(w.core);away.y=0;
    if(away.lengthSq()<.04)away.set(rand(-1,1),0,rand(-1,1));
    away.normalize();
    const lateral=name.endsWith('-1')||name==='weaponL'?-1:1;
    const outward=vecToWorld(w,lateral,0,-.27);
    if(w.critical)energy*=1.18;
    const velocity=away.multiplyScalar(.84*energy).addScaledVector(outward,1.9*energy)
      .addScaledVector(w.dir,heavy?.61:1.49);
    velocity.y=heavy?rand(-1.41,-.45):rand(.23,1.74)*energy;
    const spin=vec(rand(-1,1),rand(-.5,.5),rand(-1,1)).normalize()
      .multiplyScalar(rand(3,6.6)*(heavy?.57:1)*energy);
    w.pieces.push({pivot,pts,radius,velocity,spin,inertia,heavy,bounces:0,sleep:false});
    return center;
  }

  function reveal(w){
    const p=w.pilot.root,scale=w.pilotScale;
    p.scale.setScalar(scale);p.visible=true;
    const exit=w.group.position.clone().addScaledVector(w.travel,.79);
    exit.y=w.ground;
    const front=vecToWorld(w,0,0,1);
    exit.addScaledVector(front,.28*w.scale);
    repel(exit,.34);
    // Pick a clear arc for the released safety harness at alley corners.
    const aim=exit.clone().setY(w.ground+.45);
    let best=Infinity;
    const step=.92+.32*(w.scale-1);
    // Check the actual resting line including the final roll of the shoulders.
    // On a roof a longer path along the ledge is preferable to empty space.
    for(const angle of [.32,0,.73,-.8,1.27,-1.33,1.62,-1.62,2.04,-2.08,2.6,-2.6,3.1]){
      const dir=front.clone().applyAxisAngle(axisY,angle*w.side);
      const end=aim.clone().addScaledVector(dir,step+(w.player?3.98:3.26)*scale);
      end.addScaledVector(vec(dir.z,0,-dir.x),1.29*scale*w.side);
      if(blocked(aim,end,.47)||Math.hypot(end.x,end.z)>47)continue;
      const cost=w.ground>0&&groundAt(end.x,end.z,w.ground+.1)<w.ground?1:0;
      if(cost<best){
        p.quaternion.copy(w.rest).multiply(qFall.setFromAxisAngle(axisY,angle*w.side));
        best=cost;if(!cost)break
      }
    }
    p.position.copy(exit).sub(w.group.position);
    w.origin=p.position.clone();w.group.add(p);
    w.chest=p.getObjectByName('Suit-chest');
    w.pilotY=w.ground;w.dropY=0;
    w.escape=vec(0,0,step).applyQuaternion(p.quaternion);
    if(w.ground>0){
      p.position.add(w.escape);w.pilot.pose(1.44);
      const at=w.chest.getWorldPosition(vec());
      if(groundAt(at.x,at.z,w.ground+.04)<w.ground){
        w.drift=ledgeDrift(new T.Box3().setFromObject(p,true),w.ground);
      }
      p.position.copy(w.origin);
    }
    w.pilot.pose(0);w.group.updateMatrixWorld(true);
    // Use the buckled cockpit at release, not the upright frame's height.
    // This raises the suit to its hatch without stretching a human pilot.
    const geo=w.chest.geometry;
    if(!geo.boundingBox)geo.computeBoundingBox();
    const centre=geo.boundingBox.getCenter(vec()).applyMatrix4(w.chest.matrixWorld);
    w.seat=Math.max(0,location(w,'torso').y-centre.y);
  }
  function collapse(w,h){
    const t=w.age-w.touch,s=w.side;
    if(t<1.73)loadBearing(w);
    if(!w.hit&&w.age>=.068){
      w.hit=true;
      const a=location(w,'wing'+(-s));
      fx.burst(a,'explode','#ff7929',w.big?1.12:w.critical?.85:.64);
      play?.('rupture',a);
      if(w.big||w.critical)fx.burst(location(w,'arm'+s),'hit','#ffbc6b',1);
    }
    if(!w.dropped&&w.age>.102){
      w.dropped=true;
      detach(w,'weapon',.76,true);detach(w,'weaponL',.68,true);
    }
    if(!w.powerLoss&&w.age>=.153){
      w.powerLoss=true;
      w.core=location(w,'torso');
      detach(w,'wing'+(-s),1.11);
      if(w.touch>.15)fx.burst(w.core,'hit','#ffad58',.7)
    }
    if(!w.landed&&t>=0){
      w.landed=true;
      if(w.touch>.14){
        fx.burst(location(w,'knee'+(-s)).setY(w.ground+.025),'land','#ddad8f',1.17);
        play?.('landing',w.group.position)
      }
    }
    if(!w.knee&&t>=.305){
      w.knee=true;
      const pt=location(w,'knee'+(-s)).setY(w.ground+.06);
      fx.burst(pt,'land','#b19e8b',.79);fx.burst(pt,'hit','#feb662',.5);
      play?.('heavy',pt);
      detach(w,'wing'+s,.59,true)
    }
    if(t>=w.release){
      if(!w.origin)reveal(w);
      const k=t-w.release;
      if(k<1.59){
        const slide=ramp(k,0,.316);
        const p=w.pilot.root;
        p.position.copy(w.origin).addScaledVector(w.escape,slide);
        if(w.drift)p.position.addScaledVector(w.drift,ramp(k,.23,1.13));
        p.position.y+=w.seat*(1-slide);
        w.pilot.pose(k);
      }
      // At a narrow parapet there may be no clear horizontal exit on top.
      // Let the released suit continue under gravity once its mass goes over.
      if(w.ground>0&&k>.316){
        const body=w.chest.getWorldPosition(vec());
        const floor=w.drift||w.dropY>0?groundAt(body.x,body.z,w.pilotY+.035):w.ground;
        if(floor<w.pilotY){
          w.dropY+=24*h;
          w.pilotY=Math.max(floor,w.pilotY-w.dropY*h);
          if(w.pilotY===floor){
            play?.('fall',body.setY(floor));
            fx.burst(body,'land','#bbab97',.62);
          }
        }
        w.pilot.root.position.y=w.origin.y+w.pilotY-w.ground;
      }
      if(!w.hand&&k>.738){w.hand=true;play?.('fall',w.pilot.root.getWorldPosition(vec()))}
    }
    if(!w.scraped&&t>.78){
      w.scraped=true;
      const arm=location(w,'arm'+(-s));arm.y=w.ground+.07;
      fx.burst(arm,'hit','#ffb45c',.73);
    }
    if(!w.crashed&&t>=1.074){
      w.crashed=true;
      const pt=location(w,'torso');pt.y=w.ground+.075;
      fx.burst(pt,'land','#bbab97',w.big?1.62:1.16);
      fx.burst(pt,'hit','#f2ac54',.91);
      play?.('crash',pt);
      const vent=location(w,'torso').add(vec(0,.53*w.scale,0));
      fx.burst(vent,'smolder','#ff812c',w.big?1.38:w.player?1:.62)
    }
  }

  const axis=vec(),up=vec(),arm=vec(),turn=new T.Quaternion();
  function impact(w,p,point,speed){
    if(w.impacts<=0||w.age<w.nextImpact||speed<5)return;
    w.impacts--;w.nextImpact=w.age+(w.big?.155:.16);
    const finalBlast=w.big&&p.heavy&&!w.lastBlast;
    if(finalBlast){
      w.lastBlast=true;
      fx.burst(point,'explode','#ff6427',.82);
      play?.('heavy',point);
    }else{
      fx.burst(point,'land','#ffad60',p.heavy?.64:.37);
      if(p.heavy||w.big)fx.burst(point,'hit','#ff9438',.36);
      play?.(p.heavy?'landing':'crack',point);
    }
  }
  function integrate(w,p,h){
    if(p.sleep)return;
    const {pivot,velocity:v,spin}=p,pos=pivot.position,rot=pivot.quaternion;
    const drag=Math.exp(-h*.88);
    v.x*=drag;v.z*=drag;v.y-=34*h;
    pos.addScaledVector(v,h);
    const speed=spin.length();
    if(speed>.001){
      axis.copy(spin).multiplyScalar(1/speed);
      rot.premultiply(turn.setFromAxisAngle(axis,speed*h)).normalize();
    }
    const x=pos.x+w.group.position.x,z=pos.z+w.group.position.z;
    const floorY=groundAt(x,z,w.ground+.1);
    if(pos.y+w.group.position.y>p.radius+floorY||x*x+z*z>49*49)return;
    // Solve the lowest vertex against the deck. Off-centre impulses
    // transfer vertical momentum into tumbling around the contact edge.
    up.set(0,1,0).applyQuaternion(turn.copy(rot).invert());
    const pts=p.pts;
    let min=Infinity,foot=0;
    for(let i=0;i<pts.length;i+=3){
      const y=up.x*pts[i]+up.y*pts[i+1]+up.z*pts[i+2];
      if(y<min){min=y;foot=i}
    }
    const gap=pos.y+w.group.position.y+min-floorY-.016;
    if(gap>=0)return;
    pos.y-=gap;
    arm.fromArray(pts,foot).applyQuaternion(rot);
    const normalSpeed=v.y+spin.z*arm.x-spin.x*arm.z;
    if(normalSpeed<0){
      const restitution=p.bounces===0?(p.heavy?.12:.23):.14;
      const impulse=-(1+restitution)*normalSpeed/(1+(arm.x*arm.x+arm.z*arm.z)/p.inertia);
      v.y+=impulse;
      spin.x-=arm.z*impulse/p.inertia;
      spin.z+=arm.x*impulse/p.inertia;
      if(-normalSpeed>4&&p.bounces++===0)
        impact(w,p,vec(x+arm.x,floorY+.024,z+arm.z),-normalSpeed);
    }
    const friction=Math.exp(-h*11);
    v.x*=friction;v.z*=friction;
    spin.multiplyScalar(Math.exp(-h*6.4)).clampLength(0,13);
    if(v.lengthSq()<.105&&spin.lengthSq()<.27)p.sleep=true;
  }

  function discard(w){
    w.group.removeFromParent();
    w.group.clear();
    for(const mat of w.finishes.values())mat.dispose();
    w.finishes.clear();w.pieces.length=0;w.bones.clear();
  }
  function begin(root,direction,big=false,player=false,critical=false){
    if(!root||owners.has(root))return;
    owners.add(root);
    if(live.length>=4){
      const index=live.findIndex(a=>!a.big&&!a.player);
      discard(live.splice(Math.max(index,0),1)[0]);
    }
    const dir=vec().copy(direction||vec(0,0,-1));
    if(!Number.isFinite(dir.lengthSq())||dir.lengthSq()<1e-8)dir.set(0,0,-1);
    dir.normalize();const vertical=dir.y;dir.y=0;
    if(dir.lengthSq()<1e-8)dir.set(0,0,-1);
    dir.normalize();
    const w={group:new T.Group(),bones:new Map(),finishes:new Map(),pieces:[],big,player,critical,age:0,dir,vertical,
      impacts:big?4:2,nextImpact:0,core:vec(),power:{value:1},release:.355};
    w.group.name='wreck';
    root.updateWorldMatrix(true,true);
    const frame=w.frame=snapshot(root,w);
    root.matrixWorld.decompose(w.group.position,frame.quaternion,frame.scale);
    frame.position.set(0,0,0);
    w.local=dir.clone().applyQuaternion(frame.quaternion.clone().invert());
    w.side=Math.abs(w.local.x)>.15?Math.sign(w.local.x):(Math.random()<.5?-1:1);
    w.scale=frame.scale.x;w.rest=frame.quaternion.clone();
    w.hips=w.bones.get('hip1').p.y*w.scale;
    w.ground=groundAt(w.group.position.x,w.group.position.z,w.group.position.y+.04);
    w.altitude=Math.max(0,w.group.position.y-w.ground);
    w.touch=Math.sqrt(w.altitude/12);
    w.duration=w.touch+(big?5.85:player?5.1:3.85);
    const q=w.group.position.clone().addScaledVector(w.dir,(critical?1.22:.72)*(big?.57:1));
    repel(q,.74,w.group.position);
    w.travel=q.sub(w.group.position).setY(0).clampLength(0,1.42);
    w.open=makeRelease(T,w.bones.get('torsoPlates').node);
    const type=root.userData.type;
    w.angles=landingAngles[type]||landingAngles[0];
    w.pilotScale=Math.min(1.14,w.scale);
    w.pilot=makeFallenPilot(T,player?[0,1,4,5].indexOf(type):4,w.side);
    w.pilot.root.quaternion.copy(w.rest);
    w.pilot.root.traverse(n=>{
      if(!n.isMesh)return;
      if(!w.finishes.has(n.material)){
        const finish=n.material.clone();finish.onBeforeCompile=n.material.onBeforeCompile;
        w.finishes.set(n.material,finish)
      }
      n.material=w.finishes.get(n.material)
    });
    w.group.add(frame);scene.add(w.group);
    root.visible=false;root.removeFromParent();
    w.group.updateMatrixWorld(true);
    // A critical freeze can show the initial snapshot before the first
    // physics step. Clear any boot overlap inherited from the live stride.
    const lift=w.ground+.018-supportHeight(w);
    if(lift>0){frame.position.y+=lift;frame.updateMatrixWorld(true)}
    w.core=location(w,'torso');
    live.push(w);return w;
  }

  function update(dt){
    if(!(dt>0)||!Number.isFinite(dt))return;
    for(let i=live.length-1;i>=0;i--){
      const w=live[i];
      let remaining=Math.min(dt,w.duration-w.age);
      while(remaining>1e-8){
        const h=Math.min(1/90,remaining);
        w.age+=h;remaining-=h;
        for(const p of w.pieces)integrate(w,p,h);
        collapse(w,h);
      }
      if(w.age>=w.duration-1e-7){
        discard(w);live.splice(i,1);continue;
      }
      // A short brown-out, one intermittent contact, then dead optics.
      w.power.value=1-ramp(w.age,.046,.24)+.42*ramp(w.age,.25,.28)*(1-ramp(w.age,.28,.41));
      const fade=ease(1-(w.duration-w.age)/.46);
      if(fade>0)for(const [source,mat] of w.finishes){
        if(!mat.transparent){mat.transparent=true;mat.needsUpdate=true}
        mat.opacity=(1-fade)*source.opacity;
        mat.color.copy(source.color).multiplyScalar(1-fade*.77);
      }
      w.group.updateMatrixWorld(true);
    }
  }
  function clear(){for(const w of live)discard(w);live.length=0}
  function roots(){return live.map(w=>w.group)}
  function shadows(){
    const ground=[];
    for(const w of live){
      const fade=ease((w.duration-w.age)/.46);
      const pt=location(w,'torso');
      const put=(position,k,y=w.ground)=>ground.push({position,visible:true,ground:y,scale:{x:k*fade}});
      pt.y=w.ground+Math.max(0,w.altitude-12*w.age*w.age);
      put(pt,w.scale*(1+.34*ramp(w.age-w.touch,.4,1.4)));
      if(w.origin){
        const body=w.chest.getWorldPosition(vec());
        put(body.setY(w.pilotY),w.pilotScale*(.36+.34*ramp(w.age-w.touch,.64,1.52)),groundAt(body.x,body.z,w.ground+.04))
      }
    }
    return ground;
  }
  return {begin,update,clear,roots,shadows};
}
