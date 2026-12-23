import {STANDARD_RADIUS,DECK_RADIUS,FIELD_SPAN,metropolis} from './field.js';
import {ground,formations,shelfColor} from './terrain.js';
import {arenaLights,makeSunShadows} from './arena-light.js';

// All scene directions use -Z as azimuth zero. Both renderers read exactly
// the same horizon, deck and runway positions, including across azimuth -PI.
const TAU=Math.PI*2, cos=Math.cos, sin=Math.sin;
export const W=4096,H=1728,Y=977,F=W/TAU,R=STANDARD_RADIUS+14;
export const SHELF=R+43;
const originalSpan=R*2+4,weather=originalSpan*.5;
const surface=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')};
function fallbackSky(c){
  const gradient=c.createLinearGradient(0,0,0,H);
  [[0,'#060d27'],[.24,'#203662'],[.41,'#7d658e'],[.53,'#ffad7a'],[.66,'#664861'],[1,'#0a172b']].forEach(([v,s])=>gradient.addColorStop(v,s));
  c.fillStyle=gradient;c.fillRect(0,0,W,H);
  let n=139;const random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
  const sx=.45*W,sy=Y-112,light=c.createRadialGradient(sx,sy,15,sx,sy,319);
  light.addColorStop(0,'#fffce1');light.addColorStop(.2,'#ffbd7daa');light.addColorStop(1,'#ffac6700');c.fillStyle=light;c.fillRect(0,0,W,H);
  for(let i=0;i<3;i++){
    for(let x=0;x<W;){
      const w=15+random()*(22+i*20),h=(52+random()*(100+i*87))*(Math.abs(x-sx)<140?.39:1),y=Y+i*39-h;
      c.fillStyle=['#755769','#463e5a','#282d47'][i];c.fillRect(x,y,w,H-y+1);
      c.fillStyle='#ffc78b66';c.fillRect(x,y,w,1);c.fillStyle='#9af3ff61';
      for(let r=y+7;r<H;r+=7)if(random()<.58)c.fillRect(x+5,r,w*.5,1.1);
      x+=w-.33;
    }
  }
}

export function panorama(skies,canvas,scale=1){
  const target=canvas||document.createElement('canvas');
  target.width=W*scale;target.height=H*scale;
  const ctx=target.getContext('2d'),zone=skies?.zone||0,imgs=Array.from(skies||[]).filter(img=>img&&(img.naturalWidth||img.width));
  ctx.scale(scale,scale);
  // Keep the source panorama in display RGB on both paths. Leave highlight
  // headroom around stars, fire and the moon for gunfire and target markers.
  function grade(){
    ctx.globalCompositeOperation='source-over';
    const air=ctx.createLinearGradient(0,0,0,H);
    air.addColorStop(0,'#060e211d');
    air.addColorStop(.4,zone===1?'#08152d24':'#0c102016');
    air.addColorStop(.59,zone===2?'#180d1723':'#10193021');
    air.addColorStop(.81,'#020c1e44');air.addColorStop(1,'#03091b55');
    ctx.fillStyle=air;ctx.fillRect(0,0,W,H);
    // Scatter the source across the horizon on the panorama, not on the
    // screen. Turning under the sun cannot bleach a target or a tracer.
    const light=arenaLights[skies?.city?3:zone];
    const x=imgs.length?W*.5+light.azimuth*F:.45*W;
    const band=ctx.createRadialGradient(x,Y-108,40,x,Y-108,670);
    band.addColorStop(0,light.glow+'20');band.addColorStop(.34,light.glow+'13');
    band.addColorStop(1,light.glow+'00');ctx.fillStyle=band;
    ctx.fillRect(0,0,W,H);
    // Continue the scattering lobe where moonlight wraps past azimuth pi.
    if(x>W-670){ctx.save();ctx.translate(-W,0);ctx.fillRect(W,0,670,H);ctx.restore()}
    return target;
  }
  if(!imgs.length){
    fallbackSky(ctx);
    if(zone){ctx.globalCompositeOperation='color';ctx.fillStyle=['','#36cfee','#ef3801','','#e69857','#448dad','#5b6383','#9058f7'][zone];ctx.fillRect(0,0,W,H)}
    return grade();
  }
  // An overlap on either side hides the two horizon joints. Extend the polar
  // edges with a gradual atmospheric fade for extreme vertical free-look.
  // Frame the forward landmark just left of the reticle. The offset is
  // baked into both hemispheres, so yaw still wraps once around the world.
  const half=W/2,overlap=88,width=half+2*overlap,offset=[0,242,116,0,415,365,432,380][zone];
  const layer=surface(width*scale,H*scale);
  layer.scale(scale,scale);
  function panel(img,horizon,reverse=false){
    const height=zone>=4?[0,0,0,0,797,834,770,800][zone]:zone?792:Math.max(914,Math.min(1090,Math.round(width*img.height/img.width)));
    const top=Y-Math.round(height*horizon),bottom=top+height;
    layer.globalCompositeOperation='source-over';
    layer.fillStyle='#11192d';layer.fillRect(0,0,width,H);
    // The reverse hemisphere reuses the far horizon, leaving the unique
    // landmark (Earth, gateway, carrier or wreck) in the forward view only.
    const start=reverse?[.33,.34,.256,.31][zone-4]*img.width:0;
    const span=img.width-start-(reverse&&zone===6?.1*img.width:0);
    if(reverse){layer.save();layer.translate(width,0);layer.scale(-1,1)}
    layer.drawImage(img,start,0,span,img.height,0,top,width,height);
    layer.drawImage(img,start,0,span,2,0,0,width,top+1);
    layer.drawImage(img,start,img.height-2,span,2,0,bottom-1,width,H-bottom+1);
    if(reverse)layer.restore();
    const pole=layer.createLinearGradient(0,0,0,H);
    pole.addColorStop(0,zone===2?'#210d11':'#080e20');pole.addColorStop((top-65)/H,zone===2?'#351919ef':'#131d35ef');pole.addColorStop((top+89)/H,'#18234200');
    pole.addColorStop((bottom-92)/H,'#111a3000');pole.addColorStop((bottom+55)/H,zone===2?'#34171af8':'#111a30f8');pole.addColorStop(1,zone===2?'#230d12':'#061120');
    layer.fillStyle=pole;layer.fillRect(0,0,width,H);
  }
  panel(imgs[1]||imgs[0],[.69,.532,.623,0,.606,.642,.538,.61][zone],zone>=4&&(!imgs[1]||imgs[1]===imgs[0]));
  ctx.drawImage(layer.canvas,offset-width/2,0,width,H);
  ctx.drawImage(layer.canvas,offset+W-width/2,0,width,H);
  panel(imgs[0],skies?.city?.726:([.69,.602,.598,0,.606,.642,.538,.61][zone]));
  layer.globalCompositeOperation='destination-in';
  const mask=layer.createLinearGradient(0,0,width,0),d=2*overlap/width;
  for(const [x,a] of [[0,0],[d*.23,.1],[d*.77,.9],[d,1],[1-d,1],[1-d*.77,.9],[1-d*.23,.1],[1,0]])mask.addColorStop(x,'rgba(255,255,255,'+a+')');
  layer.fillStyle=mask;layer.fillRect(0,0,width,H);
  ctx.drawImage(layer.canvas,offset+(W-width)/2,0,width,H);
  layer.canvas.width=layer.canvas.height=1;
  return grade();
}

// Tangential deck deflectors, generator stacks and recessed landing lights.
// Each box is [x,y,z,width,height,depth,color,angle,luminous].
export function gantries(){
  // Keep each runway plate and floodlight at human scale on the longer rim.
  const list=[],count=9*Math.round(TAU*(R-1)/4.2/9);
  for(let i=0;i<count;i++){
    const a=i*TAU/count,dx=sin(a),dz=cos(a),amber=i%3===1,light=amber?0xff962e:0x62eaff;
    function unit(r,y,o,w,h,d,c,l=false){r+=R-49;list.push([dx*r+dz*o,y,dz*r-dx*o,w,h,d,c,a,l])}
    unit(48,.21,0,4.22,.42,1.2,0x1d283e);
    unit(47.83,.45,0,4.09,.09,1.13,0x647286);
    unit(47.36,.27,0,3.63,.112,.04,0x101b2d);
    unit(47.323,.28,0,2.8,.068,.04,light,true);
    if(i%3===0){
      unit(47.84,.71,1.76,.52,.57,.88,0x303d53);
      unit(47.84,1.01,1.76,.48,.085,.78,0xff873f,true);
      unit(47.84,1.1,1.76,.52,.085,.86,0x39495a);
    }
    if(i%9===1||i%9===5){
      // Tall structures stay out beyond the entire camera orbit.
      const tall=i%9===1,bar=tall?8.4:4.9,r=66.5;
      // Joined service walkway keeps the outer floodlight rigs grounded
      // above the city at close range and when the pilot is airborne.
      unit(57,-.52,0,3.18,1.03,17.4,0x2d3a4d);
      unit(r,-.59,0,tall?7.3:4.02,1.18,4.83,0x223044);
      unit(57,.07,-1.35,.11,.14,16.8,light,true);
      unit(57,.07,1.35,.11,.14,16.8,light,true);
      unit(r,bar*.5,0,2.12,bar,2.56,0x233043);
      unit(r,bar*.5,0,2.55,bar*.76,1.75,0x394a60);
      unit(r-1.3,bar*.51,0,.71,bar*.73,.15,0x101927);
      unit(r-1.4,bar*.51,0,.14,bar*.6,.05,light,true);
      unit(r,bar,0,3.45,.49,2.7,0x5e6e83);
      unit(r,bar+.69,0,3.12,.92,2,0x212b40);
      for(let n=-2;n<=2;n++)unit(r-1.04,bar+.69,n*.58,.46,.47,.12,0xffdcb1,true);
      unit(r,bar+1.27,0,3.7,.24,2.6,0x35445d);
      unit(r,bar+2.16,-1.4,.13,1.97,.13,0x525672);
      unit(r,bar+3.19,-1.4,.21,.2,.21,0xff472b,true);
      if(tall){
        // Power feeds, segmented banding and exposed cooling banks.
        unit(r+.33,bar+1.61,.79,1.23,.51,.88,0x596a7d);
        unit(r+.33,bar+2.01,.79,.79,.35,.65,0x293e54);
        for(let k=0;k<3;k++){
          unit(r,1.16+k*2.11,0,2.77,.19,2.09,0x5d7081);
          unit(r,1.04+k*2.11,0,2.66,.1,1.96,0x162134);
        }
        for(let s of [-1,1]){
          unit(r+1,bar*.25,s*2.3,2.28,bar*.62,2.9,0x273348);
          unit(r+1,bar*.57,s*2.3,2.28,.21,3.2,0x54697f);
          unit(r-.5,bar*.43,s*2.3,1.84,.082,.08,0x85e6ff,true);
          for(let j=0;j<4;j++)unit(r-.21,1.04+.55*j,s*2.3,1.56,.3,.21,0x101d31);
          unit(r-.17,bar*.28,s*3.21,.15,bar*.57,.16,0x8a6b51);
        }
      }
    }
  }
  return list;
}
export function buildArena(T,scene,renderer,skies){
  const sun=new T.DirectionalLight();
  sun.castShadow=renderer.shadowMap.enabled;
  const mobileShade=sun.castShadow?null:makeSunShadows(T);
  if(mobileShade)scene.add(mobileShade.mesh);
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.bias=-.00018;sun.shadow.normalBias=.067;
  const key=new T.DirectionalLight();
  const rim=new T.DirectionalLight();
  scene.background=new T.Color(0x172034);scene.fog=new T.FogExp2(0);
  const hemi=new T.HemisphereLight();
  scene.add(sun,key,rim,hemi);
  const add=(geo,material)=>{const mesh=new T.Mesh(geo,material);scene.add(mesh);return mesh};
  const scale=(!renderer.shadowMap.enabled||renderer.capabilities.maxTextureSize<4096)?.5:1;
  let isCity=!!skies?.city,zone=skies?.zone||0,sourceA=skies?.[0],sourceB=skies?.[1];
  const panoramaMap=new T.CanvasTexture(panorama(skies,null,scale));
  panoramaMap.wrapS=T.RepeatWrapping;
  panoramaMap.colorSpace=T.NoColorSpace;
  panoramaMap.minFilter=T.LinearFilter;panoramaMap.generateMipmaps=false;
  // A low-pass panorama follows the map change. It can be sampled on mobile
  // without floating point framebuffers or per-frame cubemap captures.
  const env=surface(256,108);
  const mirror=new T.CanvasTexture(env.canvas);
  mirror.wrapS=T.RepeatWrapping;mirror.colorSpace=T.NoColorSpace;
  scene.userData.armorReflection=mirror;
  function reflectSky(){
    env.imageSmoothingQuality='medium';
    env.drawImage(panoramaMap.image,0,0,256,108);
    mirror.needsUpdate=true;
  }
  reflectSky();
  // Draw camera rays at far depth in clip space. A camera-centred sphere
  // can overflow low-precision normalize() and clip at short far planes.
  const sky=add(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false,toneMapped:false,
    uniforms:{pano:{value:panoramaMap},slope:{value:F/H},horizon:{value:1-Y/H}},
    vertexShader:`varying vec3 ray;
      void main(){
        vec2 slopeXY=position.xy/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        ray=vec3(slopeXY,-1.)*mat3(viewMatrix);
        gl_Position=vec4(position.xy,1.,1.);
      }`,
    fragmentShader:`varying vec3 ray;
      uniform sampler2D pano;
      uniform float slope, horizon;
      void main(){vec3 d=normalize(ray);
      float azimuth=dot(d.xz,d.xz)>.000001?atan(d.x,-d.z):0.;
      vec2 uv=vec2(.5+azimuth*.159154943,horizon+asin(clamp(d.y,-1.,1.))*slope);
      gl_FragColor=texture2D(pano,uv);}`
  }));sky.frustumCulled=false;sky.renderOrder=1;
  const surfaceMap=new T.CanvasTexture(ground(zone,2048*scale));
  surfaceMap.anisotropy=Math.min(8*scale,renderer.capabilities.getMaxAnisotropy());surfaceMap.colorSpace=T.SRGBColorSpace;
  const floorMaterial=new T.MeshStandardMaterial({map:surfaceMap,roughness:.62,metalness:.36,bumpMap:surfaceMap,bumpScale:.055});
  // A tiny tile gives the last few metres of foreground more texels than
  // the full arena map. Hardware mipmapping suppresses aliasing at range.
  let state=451733;
  const grains=new Uint8Array(128*128*4);
  const rnd=()=>((state=Math.imul(1664525,state)+1013904223)>>>0)/4294967296;
  for(let y=0;y<128;y++){
    const brush=rnd();
    for(let x=0;x<128;x++){
      const i=(x+y*128)*4;
      grains[i]=rnd()*255;grains[i+1]=255*(.58*brush+.42*rnd());
      grains[i+2]=255*(.5+.23*sin(x*.392699+1.11*sin(y*.098175))+.27*rnd()-.135);
      grains[i+3]=255;
    }
  }
  const grain=new T.DataTexture(grains,128,128,T.RGBAFormat);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;
  grain.generateMipmaps=true;grain.needsUpdate=true;
  const emission={value:0},surfaceType={value:0};
  floorMaterial.onBeforeCompile=shader=>{
    shader.uniforms.terrainEmission=emission;
    shader.uniforms.surfaceType=surfaceType;
    shader.uniforms.terrainPano={value:mirror};shader.uniforms.terrainDetail={value:grain};
    shader.fragmentShader=`uniform float terrainEmission, surfaceType;
      uniform sampler2D terrainPano, terrainDetail;
    `+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec3 microFinish=texture2D(terrainDetail,vMapUv*${(FIELD_SPAN*.18).toFixed(2)}).rgb-.5;
      float brushing=surfaceType<.5?microFinish.g*.21:microFinish.b*.13;
      float relief=microFinish.r*(surfaceType>1.5?.41:.24)+brushing;
      if(surfaceType<2.5||surfaceType>3.5)diffuseColor.rgb*=1.+relief;`);
    // Only saturated lamps and lava can glow. Preserve texture on snow,
    // scuffed paint and highlights even when the sun is at grazing angles.
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float peak=max(diffuseColor.r,diffuseColor.b);
      float chroma=peak-min(min(diffuseColor.r,diffuseColor.g),diffuseColor.b);
      float lightMask=smoothstep(.29,.88,peak)*smoothstep(.11,.49,chroma);
      totalEmissiveRadiance+=diffuseColor.rgb*(.14+terrainEmission*lightMask);
      roughnessFactor=clamp(roughnessFactor+.055-.18*peak,.46,.9);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      vec3 shine=reflectedLight.directSpecular;
      float brightest=max(shine.r,max(shine.g,shine.b));
      reflectedLight.directSpecular=shine/(1.+3.4*brightest);
      // Subdued sky reflection on wet steel and polished ice. The ash
      // and opaque city asphalt keep their original diffuse response.
      if(surfaceType<1.5||abs(surfaceType-5.)<.5||surfaceType>6.5){
        vec3 dir=normalize(vViewPosition);
        vec3 bounce=reflect(-dir,normal)*mat3(viewMatrix);
        float az=dot(bounce.xz,bounce.xz)>.00001?atan(bounce.x,-bounce.z):0.;
        vec2 uv=vec2(.5+az*.159154943,.4346+asin(clamp(bounce.y,-1.,1.))*.37725);
        vec3 envSample=texture2D(terrainPano,uv,1.45).rgb;
        float edge=1.-clamp(dot(dir,normal),0.,1.);
        float glaze=(.018+.165*edge*edge)*(1.+relief)*(surfaceType>.5?1.:.68);
        if(surfaceType>6.5)glaze*=.5;
        reflectedLight.indirectSpecular+=envSample*envSample*glaze;
      }`);
  };
  const geo=new T.CircleGeometry(R,144),uv=geo.attributes.uv;
  const uvScale=2*R/originalSpan;
  for(let i=0;i<uv.count;i++)uv.setXY(i,.5+uvScale*(uv.getX(i)-.5),.5+uvScale*(uv.getY(i)-.5));
  const floor=add(geo,floorMaterial);
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
  const parts=gantries(),o=new T.Object3D(),cube=new T.BoxGeometry(1,1,1);
  // Fade-free near clipping prevents the perimeter's lamps and low rocks
  // crossing the shoulder camera during a boost against the map edge.
  function clipClose(shader){
    shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',
      '#include <clipping_planes_fragment>\n if(gl_FragCoord.w>.2) discard;');
  }
  const dock=[];
  for(const luminous of [false,true]){
    const array=parts.filter(a=>a[8]===luminous);
    const mesh=new T.InstancedMesh(cube,luminous?new T.MeshBasicMaterial({toneMapped:false}):new T.MeshStandardMaterial({roughness:.46,metalness:.42}),array.length);
    array.forEach(([x,y,z,w,h,d,color,ry],i)=>{
      o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,ry,0);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(color))
    });
    mesh.material.onBeforeCompile=clipClose;
    mesh.frustumCulled=false;mesh.receiveShadow=!luminous;mesh.castShadow=!luminous;scene.add(mesh);dock.push(mesh)
  }
  const dust=new T.BufferGeometry(),pts=new Float32Array(400*3);
  for(let j=0;j<pts.length;j+=3){pts[j]=Math.random()*originalSpan-weather;pts[j+1]=Math.random()*21;pts[j+2]=Math.random()*originalSpan-weather}
  const a=new T.BufferAttribute(pts,3);dust.setAttribute('position',a);
  // Non-additive weather with bounded pixel size and near-camera fade.
  // A single particle must never grow into a screen-sized luminous quad.
  // Always submit GL_POINTS. Triangles would connect unrelated embers
  // across the camera and gl_PointCoord is only defined for points.
  const ash=new T.Points(dust,new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(0xffbb7f)},diameter:{value:2.4},rain:{value:0}},
    transparent:true,depthWrite:false,toneMapped:false,blending:T.NormalBlending,
    vertexShader:`uniform float diameter,rain;
      varying float opacityAtDepth;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        float d=max(-p.z,0.);
        opacityAtDepth=.52*smoothstep(2.,6.,d)*(1.-smoothstep(38.,66.,d));
        gl_PointSize=clamp((18.+rain*5.)*diameter/max(d,1.),1.,diameter);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`uniform vec3 tint;
      uniform float rain;
      varying float opacityAtDepth;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        q.x=(q.x+rain*q.y*.23)*(1.+rain*7.);
        gl_FragColor=vec4(tint,opacityAtDepth*(1.-smoothstep(.14,1.,dot(q,q))));
        #include <colorspace_fragment>
      }`
  }));
  ash.frustumCulled=false;scene.add(ash);
  // Keep one reusable outer shell; only its modest triangle buffer is
  // rebuilt on biome change. Its flat colors match the CPU geometry.
  const shelf=add(new T.RingGeometry(R-.1,SHELF,144,9),new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide}));
  shelf.rotation.x=-Math.PI/2;shelf.position.y=-.025;
  const cliffs=add(new T.BufferGeometry(),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));
  cliffs.material.onBeforeCompile=clipClose;
  let activeRadius;
  function style(){
    activeRadius=DECK_RADIUS;
    // Reuse the original floor mesh on both maps, but match its surface
    // texture and sun frustum to the physical extent chosen for the sortie.
    const shadowRange=activeRadius+3,sourceDistance=activeRadius+48;
    Object.assign(sun.shadow.camera,{left:-shadowRange,right:shadowRange,top:shadowRange,bottom:-shadowRange,near:1,far:2*sourceDistance});
    sun.shadow.camera.updateProjectionMatrix();
    floor.scale.setScalar(activeRadius/R);
    const tile=(activeRadius/R)*(originalSpan/FIELD_SPAN);
    surfaceMap.repeat.setScalar(tile);surfaceMap.offset.setScalar((1-tile)*.5);
    const ice=zone===1;
    for(const part of dock)part.visible=!zone&&!isCity;
    shelf.visible=cliffs.visible=!!zone;
    const shelfPositions=shelf.geometry.attributes.position;
    if(!shelf.geometry.attributes.color)shelf.geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(shelfPositions.count*3),3));
    const colors=shelf.geometry.attributes.color,tint=new T.Color();
    for(let i=0;i<shelfPositions.count;i++){
      const distance=Math.hypot(shelfPositions.getX(i),shelfPositions.getY(i));
      tint.setHex(shelfColor(zone,(distance-R)/(SHELF-R)));colors.setXYZ(i,tint.r,tint.g,tint.b);
    }
    colors.needsUpdate=true;
    cliffs.geometry.dispose();
    const shape=new T.BufferGeometry(),pos=[],col=[],color=new T.Color();
    if(zone){
      for(const {faces} of formations(zone))for(const [p,q,r,c] of faces){
        color.set(c);pos.push(...p,...q,...r);
        for(let j=0;j<3;j++)col.push(color.r,color.g,color.b);
      }
      shape.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      shape.setAttribute('color',new T.Float32BufferAttribute(col,3));
    }
    cliffs.geometry=shape;
    // Sun, key, rim, sky, reflected ground,
    // particle accent, surface emission, bump scale, metalness, roughness.
    const lighting=[
      [0xffd3a1,0xc0e6ff,0x67bcff,0xc7dcfc,0x77788e,0xffbb7f,.48,.055,.36,.62],
      [0xbfe5ff,0xa4f6fc,0x8b7eff,0xa8deff,0x5ca5cb,0xcdf5ff,.07,.024,.14,.48],
      [0xffac77,0xffdbc8,0xff5424,0xbebad8,0xd75327,0xff6925,.68,.108,.12,.77],
      [0xddeaff,0x9ac7ff,0x7adfff,0xb1d6ff,0x797a91,0xafe3ff,.48,.055,.36,.62],
      [0xffbb80,0xb6c9fa,0xff9161,0xd7e1fc,0xb17352,0xffc791,.18,.087,.062,.81],
      [0xaacfe9,0x99e4fa,0x8ec5ff,0xa3c3da,0x5a8490,0xc2edff,.42,.026,.40,.47],
      [0xe0eeff,0xacc4f0,0xffd1a4,0x9ba7c6,0x696c83,0xb9cdf5,.29,.088,.085,.82],
      [0xe5c0ff,0xacc8ff,0xf06bff,0xc2b8f9,0x80548c,0xe1afff,.59,.051,.32,.55]
    ];
    const area=isCity?3:zone;
    const [day,fill,edge,up,down,mote,glow,relief,metal,rough]=lighting[area];
    const light=arenaLights[area];
    sun.color.set(day);key.color.set(fill);rim.color.set(edge);
    sun.position.fromArray(light.sun).multiplyScalar(sourceDistance);
    key.position.fromArray(light.fill);rim.position.fromArray(light.rim);
    sun.intensity=light.power;key.intensity=light.fillPower;rim.intensity=light.rimPower;
    hemi.color.set(up);hemi.groundColor.set(down);hemi.intensity=light.ambient;
    scene.fog.color.set(light.haze);scene.fog.density=light.density;
    surfaceType.value=area;
    emission.value=glow;
    floorMaterial.bumpScale=relief;
    floorMaterial.metalness=metal;
    floorMaterial.roughness=rough;
    const rain=zone===5;
    ash.material.uniforms.tint.value.set(mote);
    ash.material.uniforms.diameter.value=rain?12:ice?2.9:2.25;
    ash.material.uniforms.rain.value=rain?1:0;
    dust.setDrawRange(0,metropolis?0:rain?400:zone===6?0:134);
  }
  style();
  return function updateArena(t,dt,camera,current,cast){
    const next=current?.zone??zone;
    if(current&&(activeRadius!==DECK_RADIUS||next!==zone||current[0]!==sourceA||current[1]!==sourceB||!!current.city!==isCity)){
      sourceA=current[0];sourceB=current[1];
      panorama(current,panoramaMap.image,scale);panoramaMap.needsUpdate=true;reflectSky();
      if(activeRadius!==DECK_RADIUS||next!==zone||isCity!==!!current.city){
        isCity=!!current.city;zone=next;ground(zone,2048*scale,surfaceMap.image);surfaceMap.needsUpdate=true;style();
      }
    }

    mobileShade?.draw(cast,isCity?3:zone);
    if(zone===6)return;
    const drift=zone===1?2.37:zone===2?1.72:zone===5?5.6:zone===4?5.2:1;
    const vertical=zone===5?-29:zone===1?-drift:zone===4?.46:drift;
    for(let i=0;i<dust.drawRange.count*3;i+=3){
      pts[i]+=drift*dt*(.91+(i%11)*.11);if(pts[i]>weather)pts[i]-=originalSpan;
      pts[i+1]+=vertical*dt*(.44+(i%13)*.04);
      if(pts[i+1]>21)pts[i+1]=.2;
      if(pts[i+1]<0)pts[i+1]=21;
    }
    a.needsUpdate=true;
  }
}
