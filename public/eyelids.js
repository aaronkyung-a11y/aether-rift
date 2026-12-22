// Upper and lower lid contours measured in the same four portrait crops
// as the face projections. Each path runs from the inner canthus outwards.
const lids=[
 [[[318,287,287],[306,279,291],[292,275,295],[276,276,296],[259,285,292],[252,291,291]],
  [[391,272,272],[403,258,266],[420,248,264],[435,245,261],[449,246,255],[460,247,247]]],
 [[[383,306,306],[369,299,308],[351,292,312],[331,291,314],[312,295,311],[298,305,305]],
  [[473,283,283],[488,270,279],[507,259,276],[527,255,272],[543,255,264],[558,255,255]]],
 [[[371,390,390],[357,380,394],[337,373,396],[318,371,395],[300,374,390],[289,378,378]],
  [[463,378,378],[477,359,372],[499,346,369],[519,340,365],[534,339,356],[549,338,338]]],
 [[[401,279,279],[389,272,281],[368,267,287],[349,269,291],[334,277,292],[321,288,288]],
  [[485,255,255],[498,239,251],[518,230,248],[537,226,245],[552,227,240],[566,231,231]]]
];
const {max,min,sin,abs}=Math;
function curve(p,t,j){
 const u=min(4.9999,max(0,t*5)),i=Math.floor(u),r=u-i;
 const a=p[max(0,i-1)][j],b=p[i][j],c=p[i+1][j],d=p[min(5,i+2)][j];
 return b+.5*r*((c-a)+r*((2*a-5*b+4*c-d)+r*(3*(b-c)+d-a)))
}
// Locate each hair root on its *actual* face triangle, including the
// deformation of the cornea. No surfaces rotate to face the camera.
function locate(faces,u,v){
 for(const [a,b,c] of faces){
   const x=u/800-a.paint[0],y=v/655-a.paint[1],dx=b.paint[0]-a.paint[0],dy=b.paint[1]-a.paint[1];
   const ex=c.paint[0]-a.paint[0],ey=c.paint[1]-a.paint[1],det=dx*ey-dy*ex;
   if(abs(det)<1e-10)continue;
   const l=(x*ey-y*ex)/det,r=(y*dx-x*dy)/det;
   if(l>=-.0001&&r>=-.0001&&l+r<=1.0001)return a.map((n,k)=>n+(b[k]-n)*l+(c[k]-n)*r)
 }
}
export function eyelashes(index,faces,tri){
 const color=[0x301a21,0x150e18,0x230913,0x2d1913][index];
 const long=index%2===0;
 for(const side of [-1,1]){
   const contour=lids[index][side>0?1:0];
   for(const top of [true,false]){
     const count=top?(long?26:18):12;
     for(let i=0;i<count;i++){
       const t=.119+.863*(i+.3*sin(5.75*i))/count;
       const root=locate(faces,curve(contour,t,0),curve(contour,t,top?1:2));
       if(!root)continue;
       const h=(top?(long?.027:.017):.011)*(.51+.52*t)*(.9+.19*sin(i*4.45));
       const r=(top?.00191:.00104)*(long?1:.79),dir=top?1:-1;
       const [x,y,z]=root;
       const pair=(p,w)=>{
         const lift=h*p*(.16+.59*p)*dir;
         const sweep=side*h*p*(.075+t*t*1.025+.067*sin(i*4));
         return [-1,1].map(j=>[x+sweep+j*w*r,y+lift-j*w*r*side*.26,z-.0007+p*h*(1.08-.42*t)])
       };
       let a=pair(0,1.14);
       for(const [p,w] of [[.52,.65],[1,.046]]){
         const b=pair(p,w);
         tri(a[0],a[1],b[0],color);tri(b[0],a[1],b[1],color);
         tri(b[0].slice(),a[1].slice(),a[0].slice(),color);tri(b[1].slice(),a[1].slice(),b[0].slice(),color);
         a=b
       }
     }
   }
 }
}
