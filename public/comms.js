// Soft cartilage is independent of the metal seal. Local u points towards
// the back of the skull, v is vertical and h measures relief from the cheek.
const tau=2*Math.PI,{sin,cos,max,min}=Math;
const mix=(a,b,t)=>a+(b-a)*t;
const sat=t=>min(1,max(0,t));
const outline=[
 [.054,.002],[.064,.036],[.058,.073],[.039,.095],[.011,.097],
 [-.017,.088],[-.037,.071],[-.047,.048],[-.045,.029],[-.04,.017],
 [-.043,.003],[-.039,-.022],[-.042,-.055],[-.032,-.079],[-.013,-.088],
 [.007,-.083],[.022,-.064],[.039,-.042]
];
function auricle(index,s,tri){
 const man=index%2,scale=man?1.02:.96;
 const x0=[.195,.215,.188,.218][index];
 const base=[0xcc8c7c,0x9e6555,0xcc776e,0x9b5536][index];
 const rgb=[base>>16,(base>>8)&255,base&255];
 function ear(u,v,h,value=1,red=0){
   const k=scale;
   const p=[s*(x0+(.265*u+.231*v+h)*k),3.58+.948*k*v,.046+k*(.21*h-.986*u-.137*v)];
   const t=value*(s>0?1:.905);
   const tone=(j,z)=>min(255,max(0,Math.round(t*rgb[j]+z*red)));
   p.flesh=true;p.tone=(tone(0,15)<<16)|(tone(1,-12)<<8)|tone(2,-9);return p
 }
 function bridge(a,b,d){if(s>0)tri(a,b,d,a.tone,b.tone,d.tone);else tri(a,d,b,a.tone,d.tone,b.tone)}
 function grid(prev,line){
   if(!prev)return;
   for(let j=0;j<prev.length;j++){
     const k=(j+1)%prev.length;
     bridge(prev[j],prev[k],line[j]);bridge(line[j],prev[k],line[k])
   }
 }
 // Smooth the pinna perimeter without making the lobule a scaled oval.
 const edge=outline.flatMap(([x,y],j)=>{
   const [X,Y]=outline[(j+1)%outline.length];
   return [[mix(x,X,.26),mix(y,Y,.26)],[mix(x,X,.74),mix(y,Y,.74)]]
 });
 // Medial attachment, rolled helix, scapha, antihelix and concha.
 const sections=[
   [.05,-.065,.64],[.68,-.042,.69],[.91,.001,.82],[1,.026,.97],
   [.988,.038,1.06],[.913,.047,1.1],[.834,.045,1.015],[.774,.028,.82],
   [.686,.019,.77],[.56,.033,.93],[.457,.031,.89],[.36,.018,.68],
   [.22,.009,.54],[.11,.012,.61]
 ];
 let prev;
 for(const [r,z,shade] of sections){
   const next=edge.map(([x,y])=>{
     const u=mix(-.013,x,r),v=mix(-.014,y,r);
     const lobe=sat((-y-.041)/.034)*sat((r-.41)/.376);
     const body=.019+.023*Math.sqrt(max(0,1-r*r));
     const ridge=mix(z,body,lobe);
     const ao=.9-.22*sat((v+.032)/.079)+.075*sat((-v-.041)/.036);
     return ear(u,v,ridge+.003*sin(u*57),mix(shade,.99,lobe)*ao,.44+.51*(1-sat(shade)))
   });
   grid(prev,next);prev=next
 }
 const floor=ear(-.013,-.014,.01,.54,.91);
 for(let i=0;i<prev.length;i++)bridge(prev[i],prev[(i+1)%prev.length],floor);
 // Tragus and antitragus, then the bifurcation above the ear canal.
 function fold(path){
   let prev;
   for(let i=0;i<path.length;i++){
     const [x,y,h,r]=path[i],a=path[max(0,i-1)],b=path[min(path.length-1,i+1)];
     const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
     const next=Array.from({length:8},(_,j)=>{
       const q=tau*j/8,radius=r*cos(q);
       return ear(x-radius*sin(angle),y+radius*cos(angle),h+sin(q)*r,.81+.17*sin(q),.63)
     });
     grid(prev,next);prev=next
   }
 }
 fold([[-.036,.02,.018,.002],[-.031,.008,.029,.011],[-.026,-.008,.034,.012],[-.031,-.023,.027,.009],[-.031,-.031,.018,.002]]);
 fold([[-.016,-.049,.021,.003],[-.011,-.046,.031,.007],[-.004,-.039,.038,.008],[.014,-.028,.038,.009],[.019,-.006,.034,.008],[.018,.024,.03,.008],[.029,.056,.023,.001]]);
 fold([[.019,.01,.032,.005],[.012,.022,.035,.007],[-.007,.032,.027,.006],[-.023,.036,.022,.002]]);
 return ear(-.013,-.063,.031)
}

// Pilots have offset comms over the upper helix, leaving the ear canal
// and lower pinna readable from the side and in rear three-quarter view.
export function comms({index,tri}){
 const shell=[0x57464a,0x344868,0x77132b,0x195552][index],ink=0x1d1720,metal=0x554b56;
 const edge=[0xe0a45c,0x9abcec,0xf46f68,0xfabc4a][index],pale=[0xffebbc,0xd6e9ff,0xffc487,0xffe69f][index];
 const light=[0xff831c,0x10a9ff,0xff0b61,0x07ceba][index],sol=index===3;
 for(const s of [1,-1]){
   const anchor=auricle(index,s,tri),gear=sol||s>0;
   const ox=[.233,.252,.226,.252][index]+(s>0?[.02,.006,.031,.011][index]:.004);
   function p(u,v,h){
     const x=u*.85,y=v*.81;
     return [s*(ox+.433*x+.825*h+min(0,y)*.12),3.634+y,.066-.932*x+.463*h]
   }
   function face(a,b,c,color){
     const vertices=[a.slice(),b.slice(),c.slice()];
     for(const v of vertices){v.trim=true;if(color===light)v.light=.74}
     if(s<0)vertices.reverse();
     tri(...vertices,color,color,color)
   }
   function strip(a,b,color){
     for(let j=0;j<a.length;j++){
       const k=(j+1)%a.length,c=typeof color==='function'?color(j):color;
       face(a[j],a[k],b[k],c);face(a[j],b[k],b[j],c)
     }
   }
   function bevel(coords,front,back,k,border=metal){
     const mid=coords.reduce((a,[x,y])=>[a[0]+x/coords.length,a[1]+y/coords.length],[0,0]);
     let winding=0;
     for(let i=0;i<coords.length;i++){
       const a=coords[i],b=coords[(i+1)%coords.length];winding+=a[0]*b[1]-b[0]*a[1]
     }
     if(winding<0)coords.reverse();
     const row=(t,d)=>coords.map(([x,y])=>p(mix(mid[0],x,t),mix(mid[1],y,t),d));
     const sets=[row(1,back),row(1,front-min(.005,(front-back)*.48)),row(.855,front)];
     if(front-back>.02){
       const rim=row(1,back+.005);strip(sets[0],rim,metal);
       const line=row(1,back+.009);strip(rim,line,edge);strip(line,sets[1],shell);
     }else strip(sets[0],sets[1],metal);
     strip(sets[1],sets[2],border);
     for(let j=1;j<coords.length-1;j++){
       face(sets[2][0],sets[2][j],sets[2][j+1],k);face(sets[0][0],sets[0][j+1],sets[0][j],metal)
     }
   }
   // A continuous spindle with an insulating pad, stepped bezel, radial
   // vents, luminous annulus and a faceted optical insert.
   const radius=gear?1:.76,N=24;
   let last,pad;
   for(const [z,r,k] of [
     [-.063,.042,ink],[-.022,.069,metal],[-.013,.075,shell],[.011,.074,ink],
     [.018,.076,edge],[.031,.074,j=>j%3?shell:ink],[.038,.068,metal],
     [.039,.062,j=>j%6===0?pale:edge],[.045,.061,shell],[.046,.049,shell],
     [.041,.047,metal],[.041,.041,ink],[.044,.038,light],[.043,.034,light],
     [.046,.031,ink],[.049,.024,edge],[.053,.015,light],[.058,.011,metal],[.06,.008,ink]
   ]){
     const line=Array.from({length:N},(_,j)=>p(radius*r*cos(tau*j/N),radius*r*sin(tau*j/N),z));
     if(last)strip(last,line,k);else pad=line;last=line
   }
   for(let j=0;j<N;j++){
     const i=(j+1)%N;
     face(last[j],last[i],p(0,0,.063),j>7&&j<11?pale:light);
     face(pad[i],pad[j],p(0,0,-.069),metal)
   }
   for(const j of [-1,1]){
     const shield=[[.02*j,-.055],[.029*j,-.067],[.068*j,-.033],[.066*j,-.012],[.051*j,-.033]];
     bevel(shield,.044,.024,shell,edge);
   }
   // Tapered cheek rail with a recessed optical vein.
   bevel([[-.158,-.148],[-.051,-.039],[-.019,.011],[-.082,.084],[-.107,.023]],.036,.012,shell,metal);
   bevel([[-.146,-.126],[-.064,-.033],[-.033,.014],[-.078,.071],[-.102,.018]],.042,.034,ink,edge);
   bevel([[-.127,-.087],[-.069,-.019],[-.055,.011],[-.079,.04],[-.094,.006]],.044,.041,light,edge);
   if(gear&&!sol){
     const count=2;
     for(let j=0;j<count;j++){
       const z=j*.021,x=.206-j*.038,y=[.203,.109,.212][index]+(index===0?.127:.088)*j;
       const rise=(t,w)=>[x*t-z+w*y,.037+t*(y-.037)-w*x];
       const layer=(v,q,width,d,color,side)=>bevel([rise(v,0),rise(.41,width),rise(q,0),rise(.39,-width)],d,d-.013,color,side);
       layer(-.022,1,.186,.035-j*.012,shell,metal);
       layer(.042,.978,.137,.041-j*.012,edge,pale);
       layer(.21,1.009,.074,.045-j*.012,light,ink)
     }
   }else if(sol){
     bevel([[-.06,.045],[-.036,.096],[.028,.138],[.069,.041],[.028,.033],[-.027,.044]],.04,.005,edge,ink);
     bevel([[-.045,.05],[-.025,.093],[.021,.117],[.054,.049],[.028,.041],[-.027,.051]],.046,.035,shell,edge);
   }
   if(sol&&s>0){
     // Suspended from the actual lobe, not the surface of the visor.
     const pos=(u,y,h)=>[anchor[0]+h+.21*u,anchor[1]+y,anchor[2]-u];
     let prior;
     for(let i=0;i<=24;i++){
       const q=tau*i/24,row=Array.from({length:6},(_,j)=>{
         const w=tau*j/6;
         return pos((.022+.0036*cos(w))*sin(q),-.032+(.032+.0036*cos(w))*cos(q),.004+.0036*sin(w))
       });
       if(prior)strip(prior,row,edge);prior=row
     }
     const points=[[0,-.057],[.021,-.081],[0,-.126],[-.021,-.081]];
     for(const d of [-1,1])for(let j=0;j<4;j++){
       const a=pos(...points[j],.004),b=pos(...points[(j+1)%4],.004);
       face(d<0?a:b,d<0?b:a,pos(0,-.084,.004+d*.015),[edge,pale,0x72eacf,metal][j])
     }
   }
 }
}
