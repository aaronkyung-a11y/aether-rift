// The particles canvas starts clear. Paint only blast fog and incandescent
// debris here, then let the moving armour show through before drawing any
// weapon trails, tracers, ground contacts or targeting cues.
import {blocked,cityEnabled,groundAt} from './cover.js';
import {blocks} from './city.js';

const sat=n=>Math.min(1,Math.max(0,n));
export const isBlast=e=>e.kind==='explode'||e.kind==='crit'||e.kind==='smolder';

function dustMap(){
  const n=96,tile=document.createElement('canvas');
  tile.width=tile.height=n;
  const g=tile.getContext('2d'),pixels=g.createImageData(n,n),d=pixels.data;
  for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
    const u=(x+.5)*2/n-1,v=(y+.5)*2/n-1,r=Math.hypot(u,v);
    if(r>=1)continue;
    const a=Math.atan2(v,u),grain=(Math.imul(x*113+y*787,1013904223)>>>0)/4294967296;
    const swirl=.038*Math.sin(9*a)+.053*Math.cos(7*a+2)+.028*Math.sin(24*a);
    const radius=r+swirl+.045*(grain-.5);
    const crest=Math.exp(-(((radius-.74)/.055)**2));
    const sheet=Math.exp(-(((radius-.63)/.17)**2));
    const tears=sat(.49+.32*Math.cos(5*a)+.18*Math.sin(21*a)+.14*Math.sin(13*a+15*r));
    d[i]=181+65*crest;d[i+1]=145+61*crest;d[i+2]=121+39*crest;
    d[i+3]=255*sat((.67*crest+.63*sheet)*tears*(.54+grain*.68))*sat((1-r)*10)
  }
  g.putImageData(pixels,0,0);return tile
}

export function makeBlastPass(T){
  const eye=new T.Vector3(),floor=new T.Vector3(),active=[];
  const screen={},chest={};
  let dust,mask;
  // The chase camera can move behind a tower which the game temporarily
  // cuts away for the pilot. In that case use the pilot's line of sight.
  function observer(camera,cast){
    eye.copy(camera.position);
    if(cityEnabled&&cast?.[0]?.userData?.torso){
      const p=cast[0].position;
      floor.set(p.x,p.y+3.99,p.z);
      if(blocked(eye,floor))eye.copy(floor)
    }
  }
  function collect(events,project,span){
    active.length=0;
    for(const e of events){
      const p=e.p;
      if(!isBlast(e))continue;
      e.rim=0;
      if(blocked(eye,p)){
        // An impact just below the far edge of a barricade can eject a
        // few hot chips over its top. Never project the hidden fireball.
        if(e.kind!=='explode'||e.age>.48)continue;
        const level=groundAt(p.x,p.z,Infinity,.12),gap=level-p.y;
        if(level<=0||gap<=0||gap>Math.min(2,e.scale*1.54))continue;
        e.rim=level;e.arrival=gap/19;
        if(e.age<e.arrival||e.age>=e.arrival+.37)continue
      }
      if(!project(p.x,e.rim||p.y,p.z,screen))continue;
      e.sx=screen.x;e.sy=screen.y;e.depth=screen.z;
      e.radius=Math.min(.116*span,screen.s*e.scale*(e.big?3.2:2.2));
      if(e.rim)e.radius*=.39;
      e.power=e.radius*(1-e.age/e.life)*(e.kind==='smolder'?.18:1);
      active.push(e)
    }
    // Budget by projected overlap. Ten simultaneous missiles should light
    // one impact point, without dimming a different hit across the street.
    active.sort((a,b)=>b.power-a.power);
    for(let i=0;i<active.length;i++){
      const e=active[i];
      let cost=0;
      for(let j=0;j<i;j++){
        const b=active[j],r=e.radius+b.radius;
        const d2=(e.sx-b.sx)**2+(e.sy-b.sy)**2;
        if(d2>=r*r)continue;
        if(d2<.006*r*r&&e.kind===b.kind&&Math.abs(e.age-b.age)<.072){
          cost=Infinity;break
        }
        cost+=(1-d2/(r*r))**2
      }
      e.gain=sat((e.depth-2)/4)/(1+cost*1.7)**1.6
    }
    return active
  }
  // Derivative of the perspective projection along the ground X and Z
  // axes. Clip the lit patch to its supporting roof or the nearest facade.
  function spill(c,camera,e,span,focal,project,sprite,soft){
    if(e.rim||e.kind!=='explode'||e.age>.54||e.gain<.04)return;
    const {x,y,z}=e.p,level=groundAt(x,z,y+.075);
    const height=Math.max(0,y-level),energy=sat(1-height/6.4);
    if(!energy||camera.position.y<=level||!project(x,level+.055,z,screen))return;
    if(blocked(eye,floor.set(x,level+.055,z)))return;
    const m=camera.matrixWorld.elements,s=focal/screen.z;
    const radius=Math.min(span*.155/s,1.25+e.scale*2.86+.24*height);
    const qx=(screen.x-c.canvas.width*.5)/focal,qy=(screen.y-c.canvas.height*.5)/focal;
    const intensity=e.gain*energy*sat((screen.z-2)/4)*(soft?.52:1);
    if(intensity<.02||radius*s<2)return;
    c.save();
    c.transform(s*(m[0]+qx*m[8]),s*(-m[4]+qy*m[8]),
      s*(m[2]+qx*m[10]),s*(-m[6]+qy*m[10]),screen.x,screen.y);
    if(cityEnabled){
      let l=-radius,r=radius,f=-radius,b=radius;
      for(const wall of blocks){
        const dx=wall.x-x,dz=wall.z-z,w=wall.w/2,d=wall.d/2;
        const gx=Math.abs(dx)-w,gz=Math.abs(dz)-d;
        if(gx>radius||gz>radius)continue;
        if(wall.h===level&&gx<=0&&gz<=0){
          l=Math.max(l,dx-w);r=Math.min(r,dx+w);f=Math.max(f,dz-d);b=Math.min(b,dz+d)
        }else if(wall.h>level){
          if(gx>gz){if(dx<0)l=Math.max(l,dx+w);else r=Math.min(r,dx-w)}
          else if(dz<0)f=Math.max(f,dz+d);else b=Math.min(b,dz-d)
        }
      }
      c.beginPath();c.rect(l,f,Math.max(0,r-l),Math.max(0,b-f));c.clip()
    }
    const glow=intensity*sat(1-e.age/.35)**2;
    if(glow>.005){
      c.globalAlpha=.86*glow;
      c.drawImage(sprite(e.color),-radius,-radius,2*radius,2*radius);
      const r=.45*radius;
      c.globalAlpha=.72*glow;
      c.drawImage(sprite('#ffdfaf'),-r,-r,2*r,2*r)
    }
    const t=(e.age-height/28)/.42;
    if(!soft&&t>0&&t<1&&height<3.6){
      const r=radius*(1-(1-t)**3);
      c.globalAlpha=.63*intensity*Math.sin(Math.PI*Math.sqrt(t))*(1-height/3.6);
      c.rotate(e.start);c.drawImage(dust??=dustMap(),-r,-r,2*r,2*r)
    }
    c.restore()
  }
  function reveal(c,cast,project,focal,span){
    if(!cast?.length||!active.length)return;
    c.save();c.globalCompositeOperation='destination-out';
    for(const root of cast){
      const node=root.userData?.torso;
      if(!root.visible||!node)continue;
      const p=node.matrixWorld.elements,k=root.scale.x;
      if(!project(p[12],p[13]-.54*k,p[14],chest))continue;
      const size=Math.min(span*.21,k*focal/chest.z);
      let strength=0;
      for(const e of active){
        const dx=(chest.x-e.sx)/(2.4*size+2*e.radius);
        const dy=(chest.y-e.sy)/(3.3*size+2.7*e.radius);
        const overlap=sat((1-dx*dx-dy*dy)*1.6);
        // Leave some hot detail in front of armour, less behind it.
        strength=Math.max(strength,overlap*(.53+.31*sat((e.depth-chest.z)/2)))
      }
      if(strength<.01)continue;
      if(!mask){
        mask=document.createElement('canvas');mask.width=mask.height=64;
        const g=mask.getContext('2d'),grad=g.createRadialGradient(32,32,0,32,32,32);
        grad.addColorStop(0,'#fff');grad.addColorStop(.37,'#fffffff2');
        grad.addColorStop(.68,'#ffffff80');grad.addColorStop(1,'#ffffff00');
        g.fillStyle=grad;g.fillRect(0,0,64,64)
      }
      const rx=2.16*size,ry=3.19*size;
      c.globalAlpha=strength;c.drawImage(mask,chest.x-rx,chest.y-ry,2*rx,2*ry)
    }
    c.restore()
  }
  // Only fragments which have climbed above the edge are visible.
  function rimSparks(e,project,streak,halo,unit,soft){
    const t=(e.age-e.arrival)/.37;
    for(let i=0;i<(soft?3:7);i++){
      const angle=e.start+i*2.4,dx=Math.cos(angle),dz=Math.sin(angle);
      const height=(.68+.32*Math.sin(i*8+e.start))*e.scale;
      const x=e.p.x+dx*t*e.scale,z=e.p.z+dz*t*e.scale,y=e.rim+.025+4*height*t*(1-t);
      if(blocked(eye,floor.set(x,y,z))||!project(x,y,z,screen))continue;
      const q=Math.max(0,t-.083);
      const px=e.p.x+dx*q*e.scale,pz=e.p.z+dz*q*e.scale,py=e.rim+.025+4*height*q*(1-q);
      if(!blocked(eye,floor.set(px,py,pz))&&project(px,py,pz,chest)){
        streak(chest.x,chest.y,screen.x,screen.y,unit*1.15,'#ffd392',.98*(1-t*t))
      }
      halo(screen.x,screen.y,screen.s*.18,'#ff9a49',.68*(1-t))
    }
  }
  // Reject a bright flash outside the view before it can displace the
  // single light illuminating an on-screen impact. Feather both edges.
  function visibility(camera,p){
    if(blocked(eye,p))return 0;
    const m=camera.matrixWorld.elements,x=p.x-m[12],y=p.y-m[13],z=p.z-m[14];
    const depth=-(x*m[8]+y*m[9]+z*m[10]);
    if(depth<=1.25)return 0;
    const lens=camera.projectionMatrix.elements;
    const edge=Math.max(Math.abs((x*m[0]+y*m[1]+z*m[2])*lens[0]),
      Math.abs((x*m[4]+y*m[5]+z*m[6])*lens[5]))/depth;
    return sat((depth-1.25)/3)*sat((1.35-edge)/.35)
  }
  function clear(){active.length=0}
  function dispose(){clear();dust=mask=null}
  return {observer,collect,spill,reveal,rimSparks,visibility,clear,dispose}
}
