// Keep a single live uniform for the base frame, bay and detached plates.
// Changing the comparison mode does not swap materials or recompile shaders.
export const armorLight={value:1};
export function armorLightEnabled(){return armorLight.value===1}
export function setArmorLight(enabled){armorLight.value=enabled?1:0}

// Approximate reflection of an elongated skylight above the horizon and a
// sunlit bank on the opposite flank. Both follow the world-space reflected
// ray, so rolling a wrist moves the highlight across the barrel. Dampen the
// response on bright facets and non-metals, preserving the painted recesses.
export const armorLightGLSL=`
    float backLight=.6;
    #if NUM_DIR_LIGHTS > 0
      float keyDot=dot(normalize(vViewPosition),directionalLights[0].direction);
      backLight=clamp(.5-1.15*keyDot,.18,1.);
    #endif
    float alloy=clamp((metalnessFactor-.21)*3.3,0.,1.);
    float elevated=dir.y-.21*dir.x-.33;
    float window=1./(1.+elevated*elevated*(54.+154.*(1.-roughnessFactor)));
    float flank=max(0.,dot(dir,vec3(-.82,.49,-.29)));
    float bank=flank*flank*flank*flank;
    float rollOff=1./(1.+2.4*max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b));
    float gain=armorLight*enamel*alloy*backLight*rollOff*(1.-roughnessFactor)*(.45+1.9*rim*rim);
    outgoingLight+=gain*reflectTint*(vec3(.69,.88,1.)*(.26+1.46*window)+vec3(1.,.79,.55)*1.24*bank);
`;
