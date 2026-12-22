// Separate hip shields protect the two leg sockets. Cut the sheet in its
// curved local coordinates so enamel, liner and tooling all move together.
export function tassets({type,root,joint,movingParts,bake,mat,P,S,L,metal,nickel,graphite}){
 const lyra=type===0,kael=type===1,rhea=type===4,sol=type===5;
 const edge=mat(lyra?0xe5ac55:kael?0x8bb2ca:rhea?0xf35e79:0xe4ab4a,.57,.247);
 const shell=mat(lyra?0xecece3:kael?0x405671:rhea?0xa21236:0x0e655c,.32,.317);
 const band=lyra?mat(0x213755,.44,.29):kael?graphite:rhea?mat(0x380d24,.45,.29):mat(0x103332,.38,.314);
 const body=root.getObjectByName('body');
 for(const s of [-1,1]){
   const mount=joint(body,'fauld'+s,s*.627,3.785,-.216);
   movingParts.push([body,mount]);
   // A common pivot carries a shaped metal outer leaf and the crest panel.
   const h=lyra?1.66:kael?.933:rhea?1.225:1.846;
   function section(t,u,d){
     const w=kael?.276*(.85+.15*Math.sin(Math.PI*t)):
       (.15+.224*Math.sin(t**.82*Math.PI))*(1-.42*t)*(t>.88?.98-(t-.88)*7.73:1);
     const ridge=.07*(1-u*u)+.047*(1-Math.abs(u)),v=u*w;
     const x=.082+(.48+(rhea?.24:kael?-.14:.044))*t+.065*Math.sin(t*Math.PI);
     const z=-.052-t*(lyra?.906:kael?.364:rhea?.759:.786)-.132*Math.sin(t*Math.PI);
     const pitch=.39+(.245+.21*t)*t;
     return [s*(x+v*(.85-.22*pitch)+(ridge+d)*pitch),
       .044-h*t+v*(rhea?.53:.16)*(1-t),z+v*pitch-(ridge+d)*.86];
   }
   function quad(k,a,b,c,d,flip=false){
     let ix=[0,1,2,0,2,3];
     if((s<0)!==flip)ix.reverse();
     bake(mount,k,[a,b,c,d],ix)
   }
   const ts=[0,.082,.109,.247,.269,.456,.68,.822,.86,.88,.997];
   const xs=[-1,-.936,-.855,-.573,-.149,0,.1,.585,.845,.926,1];
   for(let i=0;i<ts.length-1;i++){
     const t=ts[i],v=ts[i+1];
     for(let j=0;j<xs.length-1;j++){
       const a=xs[j],b=xs[j+1];
       const k=i===1||i===3?graphite:i===0?metal:j===0||j===9?nickel:j===1||j===8||i===7?edge:
         i>=9?(lyra?P:band):j===4?edge:j===5?metal:j===6?(sol?band:P):shell;
       const H=u=>Math.abs(u)>.99?-.051:Math.abs(u)>.92?-.009:0;
       quad(k,section(t,a,H(a)),section(t,b,H(b)),section(v,b,H(b)),section(v,a,H(a)));
       quad(S,section(t,a,-.095),section(t,b,-.095),section(v,b,-.095),section(v,a,-.095),true)
     }
     for(const f of [-1,1])
       quad(graphite,section(t,f,-.051),section(t,f,-.095),section(v,f,-.095),section(v,f,-.051),f<0)
   }
   const mark=(k,l,r,t,u,p,d)=>quad(k,section(t,l,d),section(t+p,r,d),section(u+p,r,d),section(u,l,d));
   mark(band,-.77,-.218,.336,.403,-.033,.011);
   mark(L,-.743,-.278,.347,.368,-.033,.018);
   for(let i=0;i<3;i++)mark(i===1?edge:metal,.217,.727,.36+i*.063,.385+i*.063,.043,.013);
   if(sol||lyra){
     for(const b of [-1,1]){
       mark(edge,b<0?-.621:.081,b<0?-.081:.621,b<0?.616:.743,b<0?.644:.771,b<0?.133:-.133,.014);
     }
   }
 }
}
