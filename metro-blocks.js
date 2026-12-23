// The north approach is reserved for the walker. The two long sightlines
// along x=0 and z=64 stay open at street level across the entire map.
export const additions=[];
for(const side of [-1,1]){
 for(const [x,z,w,d,y] of [
   [39,-68,15,15,22],[27,-102,10,15,7],[68,-48,16,12,7.4],
   [70,-93,12,17,31],[91,-28,12,12,16],[115,-45,11,11,6.4],
   [81,14,12,13,21],[122,18,10,17,7.6],[87,44,18,12,6.2],
   [26,48,10,9,7.4],[58,40,9,11,16],[51,111,10,11,11],
   [19,115,12,12,25]
 ]){
   // Offset alternating towers to create two different skyline envelopes.
   const dz=y>10&&side<0?7:0;
   additions.push({x:x*side,z:z+dz,w,d,h:y+(y>12&&side<0?4:0),kind:'arcology'})
 }
}
export const spanZ=80;
for(const side of [-1,1]){
 additions.push({x:54*side,z:spanZ,w:68,d:13,h:8.15,kind:'causeway'});
 additions.push({x:13*side,z:spanZ,w:3.6,d:11.8,h:7.25,kind:'pier',span:true})
}
additions.push({x:0,z:spanZ,w:40,d:13,h:8.15,bottom:7.25,kind:'flyover',span:true});
export const blockName=(b,id)=>(b.kind?'Arc '+b.kind+' ':id<8?'Metro ':'Battery ')+id;

// Construct each section as a separate batched model so that a single
// impact can retire the deck and both supports while leaving the cut ends.
export function buildMetroBlock(frame,b,id){
 const {x,z,w,d,h,kind}=b,F=frame(x,z);
 const ink=0x142336,slate=0x394a5c,edge=0x7b929f,ice=0x7debff,gold=0xffbb68;
 const pulse=x<0?ice:0xff8966;
 if(kind==='arcology'){
   const cladding=[0x395269,0x334553,0x6c6b63,0x646573][id%4];
   F.box(0,0,0,w,h,d,cladding);
   const tiers=Math.max(2,Math.floor(h/2.7));
   const side0=Math.round(Math.atan2(-x,-z)*2/Math.PI);
   for(let j=0;j<4;j++){
     const facade=frame(x,z,j*Math.PI/2);
     const breadth=j%2?d:w,out=(j%2?w:d)*.5;
     // Vertical steel ribs bound each floor. Window bands share one strip
     // per row for the lower render budget on the long-range approach.
     for(const sign of [-1,1]){
       facade.panel(sign*(breadth*.5-.57),.32,out+.09,.48,h-.54,edge,'stone');
       facade.panel(sign*(breadth*.5-.97),.32,out+.06,.14,h-.54,ink,'stone')
     }
     for(let row=0;row<tiers;row++){
       const y=.58+row*(h-1)/tiers,height=(h-1)/tiers*.61;
       facade.panel(0,y,out+.025,breadth-2.25,height,0x12283f,'stone');
       const lit=row===tiers-1||((row*7+id+j)%3===0);
       if(lit){
         const strip=(breadth-2.64)/4;
         const k=(row+j+id)%3-1;
         const top=row===tiers-1;
         const light=top?pulse:(row+j)%2?0xffd698:0x78b6d1;
         facade.panel(k*strip,y+.12,out+.065,strip*1.7,top?.28:.23,light);
         if(!top){
           const behind=k>=0?-1.5:1.5;
           facade.panel(strip*behind,y+.07,out+.067,strip*.49,height*.71,light)
         }
       }
     }
     // Uneven light stacks, transfer girders and exposed conduits give
     // the towers distinct profiles without extra materials / draw calls.
     const flank=(j+id)%2?1:-1;
     const rib=(breadth*.5-1.53)*flank;
     facade.panel(0,h-.52,out+.124,breadth-.64,.34,ink,'stone');
     facade.panel(0,h-.41,out+.135,breadth*.73,.095,pulse);
     facade.panel(rib,.3,out+.104,.72,h-.46,ink,'stone');
     facade.panel(rib,h*.19,out+.16,.185,h*.76,pulse);
     if(h>9){
       for(let k=0;k<3;k++){
         const m=h*.24+.3;
         facade.bar(rib*.84,k*m+2,-rib*.79,(k+1)*m+2,out+.15,.44,edge,'stone');
         if(id%2)facade.bar(-rib*.79,k*m+2,rib*.84,(k+1)*m+2,out+.153,.33,edge,'stone');
       }
       facade.panel(0,4.6,out+.19,breadth-.65,.65,ink,'stone');
       facade.panel(0,4.74,out+.21,breadth-.75,.11,edge,'stone');
     }else{
       for(let k=0;k<3;k++)facade.panel(-rib*.68,1.4+k*.35,out+.1,1.44,.14,edge,'stone')
     }
     if((j-side0+4)%4===0){
       facade.box(0,1.21,out+.24,breadth*.56,2.85,.42,ink,true);
       facade.panel(0,1.24,out+.47,breadth*.53,.095,pulse);
       facade.text('R'+String(id-19).padStart(2,'0'),0,1.7,out+.5,Math.min(4.9,breadth*.46),pulse)
     }
   }
   for(const sign of [-1,1]){
     F.top(0,h+.012,sign*(d/2-.42),w-.78,.15,gold,'lit');
     F.top(sign*(w/2-.42),h+.012,0,.15,d-.78,gold,'lit')
   }
   return
 }
 if(kind==='pier'){
   F.box(0,0,0,w,h,d,slate);
   for(const side of [-1,1]){
     const sideView=frame(x,z,side===1?0:Math.PI);
     sideView.panel(0,.1,d/2+.015,w-.23,6.97,ink,'stone');
     for(const sign of [-1,1])sideView.panel(sign*1.48,.31,d/2+.06,.19,6.25,0xff612b);
     for(let k=0;k<4;k++){
       for(const sign of [-1,1])
         sideView.bar(0,1.16+k*1.32,sign*1.17,.61+k*1.32,d/2+.10,.23,gold)
     }
     const inner=frame(x,z,side*Math.PI/2);
     inner.panel(0,.71,w/2+.06,d-.35,.18,ice);
     for(let j=-2;j<=2;j++)inner.panel(j*2.2,1.24,w/2+.04,.21,5.64,edge,'stone')
   }
   return
 }
 const elevated=kind==='flyover';
 if(!elevated){
   F.box(0,0,0,w,h-.92,d-.02,slate);
   for(let k=-w/2+1;k<w/2;k+=4.4){
     F.box(k,0,0,1.13,h-.86,d+.12,edge);
   }
 }
 const segments=Math.ceil(w/5.8),lane=w/segments;
 for(let i=0;i<segments;i++){
   const dx=-w/2+(i+.5)*lane;
   F.box(dx,h-.90,0,lane,.90,d,0x263548,elevated);
   F.top(dx,h+.014,0,lane,.18,gold);
   for(const sign of [-1,1]){
     F.top(dx,h+.014,sign*2.98,lane*.62,.12,edge);
     F.top(dx,h+.014,sign*5.85,lane,.17,0xbfe0e8);
     F.box(dx,h-.59,sign*6.51,lane-.10,.14,.1,ice,false,'lit')
   }
   if(elevated){
     for(const sign of [-1,1])F.box(dx,h-.95,sign*4.95,lane-.26,.05,.19,ice,true,'lit')
   }
 }
 for(const side of [-1,1]){
   const view=frame(x,z,side===1?0:Math.PI);
   if(elevated){
     view.panel(0,h-.86,6.58,14.4,.84,ink,'stone');
     view.text('METRO 1',0,h-.79,6.61,4.62,ice);
     for(const sign of [-1,1]){
       view.bar(sign*4.15,h-.22,sign*4.72,h-.69,6.61,.14,ice);
       view.bar(sign*4.72,h-.69,sign*5.29,h-.22,6.61,.14,ice)
     }
   }else{
     for(let end=-1;end<=1;end+=2){
       view.panel(end*(w*.5-4.81),2.4,6.61,8.2,2.76,ink,'stone');
       view.text('EXIT',end*(w*.5-4.81),3,6.67,5.8,ice)
     }
   }
 }
}
