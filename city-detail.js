// A building stays opaque and depth tested while it dissolves. Screen-space
// coverage is stable while the game is frozen and does not require a second pass.
const coverage=`
  #include <clipping_planes_fragment>
  if (streetVisibility < .9999) {
    float screenNoise = fract(52.982 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))));
    if (screenNoise >= streetVisibility) discard;
  }`;

// Their texture coordinates are local to each individual window. The
// eye-dependent inset reveals a side wall when looking into a room obliquely.
// A low-resolution reflection is shared with the mech armor and roadway.
const glassVertex=`
  attribute vec3 roomLocal;
  varying vec3 roomPoint;
  varying vec3 roomView;
  varying vec2 roomWall;
`;
const glassFragment=`
  varying vec3 roomPoint;
  varying vec3 roomView;
  varying vec2 roomWall;
  uniform sampler2D streetSky;
`;
const glaze=`
  #include <color_fragment>
  if (roomPoint.z>0.) {
    vec2 uvRoom=roomPoint.xy;
    vec3 eye=normalize(roomView);
    vec3 n=vec3(roomWall.x,0.,roomWall.y);
    vec2 tangent=vec2(n.z,-n.x);
    float incidence=clamp(dot(eye,n),0.,1.);
    vec2 depthUV=uvRoom-.159*vec2(dot(eye.xz,tangent),eye.y)/max(.36,incidence);
    float ledge=abs(uvRoom.x-.5);
    float trim=max(ledge,abs(uvRoom.y-.5));
    float interior=1.-smoothstep(.45,.495,max(abs(depthUV.x-.5),abs(depthUV.y-.5)));
    float seed=roomPoint.z;
    float cafe=smoothstep(.1,.4,diffuseColor.g+diffuseColor.r);
    float desk=1.-smoothstep(.21,.25,depthUV.y);
    float column=1.-smoothstep(.03,.07,abs(depthUV.x-fract(seed*.413)));
    float slats=smoothstep(.08,.18,depthUV.y)*(1.-smoothstep(.45,.53,depthUV.y));
    float shades=smoothstep(.025,.085,abs(fract(depthUV.x*5.)-.5));
    float roomLight=.64+.4*depthUV.y-.30*desk-.31*column-.24*slats*(1.-shades);
    roomLight*=.48+.52*interior;
    float tube=(1.-smoothstep(.014,.038,abs(depthUV.y-.886)))*(1.-smoothstep(.26,.36,abs(depthUV.x-.5)));
    vec3 shine=reflect(-eye,n);
    vec2 skyUv=vec2(.5+atan(shine.x,-shine.z)*.159155,.434+asin(clamp(shine.y,-.99,.99))*.377);
    vec3 sky=textureLod(streetSky,skyUv,1.).rgb;
    float edge=1.-incidence;
    vec3 reflected=sky*sky*(.14+.55*edge*edge);
    vec3 pane=diffuseColor.rgb*roomLight+vec3(.44,.46,.47)*tube*cafe;
    pane+=min(reflected,vec3(.18,.23,.29))+.018*vec3(.3,.6,1.)*uvRoom.y;
    pane*=1.-.58*smoothstep(.445,.49,trim);
    float transom=1.-smoothstep(.008,.024,abs(uvRoom.x-.49));
    pane*=1.-.41*transom;
    diffuseColor.rgb=max(pane,vec3(.003));
  }`;

export function facade(base,fade,sky,windows){
  const mat=base.clone();
  mat.customProgramCacheKey=()=>windows?'districtGlassV6':'districtShellV6';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.streetVisibility=fade;
    shader.fragmentShader='uniform float streetVisibility;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',coverage);
    if(!windows)return;
    shader.uniforms.streetSky=sky;
    shader.vertexShader=glassVertex+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      roomPoint=roomLocal;
      roomView=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
      roomWall=normal.xz;`);
    shader.fragmentShader=glassFragment+shader.fragmentShader.replace('#include <color_fragment>',glaze)
  };
  return mat;
}

// Street illumination comes from broad reflections in the wet aggregate.
// Keep the specular lobe bounded even at a grazing angle to the lamps.
export function pave(mat,sky){
  mat.customProgramCacheKey=()=>'districtStreetV6';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.streetSky=sky;
    shader.fragmentShader='uniform sampler2D streetSky;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float wetPatch=smoothstep(.03,.060,diffuseColor.b);
        roughnessFactor=.74-.35*wetPatch;`)
      .replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        vec3 spec=reflectedLight.directSpecular;
        reflectedLight.directSpecular=spec/(1.+4.7*max(max(spec.r,spec.g),spec.b));
        vec3 vision=inverseTransformDirection(normalize(-vViewPosition),viewMatrix);
        vec3 ray=vec3(vision.x,-vision.y,vision.z);
        vec2 panoUv=vec2(.5+atan(ray.x,-ray.z)*.159155,.434+asin(clamp(ray.y,-.99,.99))*.377);
        vec3 cityLight=textureLod(streetSky,panoUv,2.5).rgb;
        float glancing=clamp(1.-ray.y,0.,1.);
        totalEmissiveRadiance+=cityLight*cityLight*(.09+.34*wetPatch)*glancing*glancing;
      `)
  };
}
