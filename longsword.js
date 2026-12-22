// Fluted twin blades. The recessed centre carries a luminous fuller held
// between two plainer flats, with a bright cutting bevel on either side.
// These stations are measured along the exact collision ray in blades.js.
export function longsword({root,bake,mat,glow,pin,colors}){
 const {enamel,gold,rim,ink,shade,jewel}=colors;
 const edge=mat(0xfff5d8,.38,.21),flat=mat(0x93acbe,.56,.29),dark=mat(0x314259,.69,.32);
 const amber=glow(0xff892d,1.61),hot=glow(0xffe6b3,1.5),both=[-1,1];
 for(const s of both){
   const h=root.getObjectByName(s<0?'weaponL':'weapon'),y=-.023;
   const cylinder=(m,z,r,l)=>pin(h,m,0,y,z,2*r,l,2*r,Math.PI/2);
   cylinder(ink,0,.089,.73);
   for(let j=0;j<8;j++)cylinder(j===0||j===7?gold:shade,-.257+j*.079,.099,.021);
   cylinder(gold,.356,.127,.108);cylinder(jewel,.425,.092,.045);
   cylinder(dark,-.34,.168,.12);cylinder(rim,-.419,.178,.044);
   const ribs=[[.43,.42,.62],[.73,.85,1],[.82,1,1],[1.01,.86,.93],[1.28,.86,.88],[2.71,.51,.62],[3.04,.325,.48],[3.3,.002,.005]];
   for(const d of both)for(const up of both){
     const rows=ribs.map(([z,w,t])=>[[0,.064],[.017,.063],[.03,.046],[.046,.059],[.117,.025],[.157,.016],[.182,0]].map(([x,e])=>[d*w*x,y+up*t*e,-z]));
     const strips=[hot,amber,dark,flat,edge,rim];
     for(let j=1;j<rows.length;j++){
       const a=rows[j-1],b=rows[j];
       for(let k=0;k<strips.length;k++){
         const ix=[0,1,2,2,1,3];
         if(d*up<0)ix.reverse();
         bake(h,j===1?gold:strips[k],[a[k],a[k+1],b[k],b[k+1]],ix)
       }
     }
   }
   // The backswept quillons run out from the heart and turn up at the tip.
   for(const d of both){
     const rows=[[0,.398,.19,.145],[.165,.426,.153,.116],[.274,.52,.111,.076],[.354,.578,.100,.067],[.504,.626,.076,.045],[.645,.781,.007,.009]];
     let prior;
     for(const [x,z,w,t] of rows){
       const band=[[.06,-1],[.76,-.62],[1,0],[.83,.61],[.32,1],[-.44,.81],[-1,.13],[-.68,-.73]];
       const cur=band.map(([a,b])=>[d*x,y+t*a,-z+w*b]);
       if(prior)for(let k=0;k<cur.length;k++){
         const n=(k+1)%cur.length;const ix=[0,2,1,1,2,3];if(d<0)ix.reverse();
         bake(h,[gold,enamel,shade,gold,rim,gold,shade,enamel][k],[prior[k],prior[n],cur[k],cur[n]],ix)
       }
       prior=cur
     }
     pin(h,gold,0,y+d*.173,-.446,.263,.05,.263);
     pin(h,jewel,0,y+d*.215,-.446,.171,.061,.171);
     pin(h,amber,0,y+d*.247,-.446,.073,.012,.073);
   }
 }
}
