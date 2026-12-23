// Breech hardware is a child of the existing mount. The moving parts are
// cosmetic: the real rail socket and the solver's line of fire never shift.
import {BufferGeometry,Float32BufferAttribute,Color,Mesh,MeshStandardMaterial} from './three.module.js';

let finish,sleeve,shutter;
function machine(rail){
 const positions=[],colors=[],tint=new Color();
 function face(a,b,c,d,hex){
   positions.push(...a,...b,...c,...a,...c,...d);
   tint.setHex(hex);
   for(let i=0;i<6;i++)colors.push(tint.r,tint.g,tint.b)
 }
 function block(x,y,z,w,h,l,col){
   const box=[];
   for(let i=0;i<8;i++)box.push([x+(i&1?.5:-.5)*w,y+(i&2?.5:-.5)*h,z+(i&4?.5:-.5)*l]);
   for(const [a,b,c,d] of [[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[1,3,7,5],[0,4,6,2]])
     face(box[a],box[b],box[c],box[d],col)
 }
 if(rail){
   // A pair of exposed rams, a dark guide shoe and brass inspection stripes.
   // Use separate bores so the back of the moving charge chamber stays visible.
   for(const sign of [-1,1]){
     const x=sign*.405;
     block(x,0,0,.16,.205,.326,0x1f3246);
     block(x,0,.49,.105,.127,.76,0xadbfc7);
     block(x,0,.178,.181,.235,.066,0xdfa553);
     block(x,0,.026,.178,.236,.065,0x788492);
     block(x,0,-.173,.154,.192,.052,0xa9c1cc);
     block(x,0,-.208,.086,.121,.032,0x445065);
   }
 }else{
   // A sprung cover over each outboard ejection port. Hinge axis = local Z.
   block(0,-.148,0,.048,.296,.626,0x2a3748);
   block(0,-.153,0,.064,.204,.57,0x8a9daf);
   block(0,-.262,0,.078,.052,.626,0xeb9b52);
   for(const z of [-.263,.263])block(0,0,z,.106,.087,.14,0xb9c0c9)
 }
 const geo=new BufferGeometry();
 geo.setAttribute('position',new Float32BufferAttribute(positions,3));
 geo.setAttribute('color',new Float32BufferAttribute(colors,3));
 geo.computeVertexNormals();return geo
}

export function driveBreech(u,mount,i){
 if(u.type!==1&&u.type!==4)return;
 const rail=u.type===1,side=i?1:-1;
 let piece=mount.breech;
 if(!piece){
   finish??=new MeshStandardMaterial({vertexColors:true,metalness:.58,roughness:.32});
   piece=mount.breech=new Mesh(rail?(sleeve??=machine(true)):(shutter??=machine(false)),finish);
   piece.name=(rail?'railBuffer':'caseDoor')+side;
   if(rail)u.hardware[i].add(piece);
   else{
     const hand=i?u.weapon:u.weaponL;
     piece.position.set(side*.59,.136,-.28);
     hand.getObjectByName(hand.name+'Plates').add(piece)
   }
 }
 if(rail){
   // The barrel moves in -Z. Compensate most of that travel on the
   // outer guides, with the receiver taking the slower return impulse.
   piece.position.z=-1.095+mount.slide.x*.78-.205*mount.shock.x
 }else{
   const age=mount.openAge??1;
   const t=Math.max(0,Math.min(1,(age-.048)/.096));
   piece.rotation.z=side*1.88*(1-t*t*(3-2*t))
 }
}
