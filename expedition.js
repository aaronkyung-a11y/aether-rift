// Solo-only IDs never enter persisted mission indices or the duel protocol.
import {commanders} from './operations.js';
export const METRO=8,RAID=9;
export const title=id=>id===RAID?'레비아탄':id===METRO?'광역도시':'';
export function expedition(id){
 const city=(types,hp)=>({zone:3,types,hp});
 if(id===METRO)return [city([2,6,7,8],1150),city([6,8,9,2,7],1430),
   {...city([8,9],1080),style:1,boss:commanders[1],bossHP:13600}];
 return [city([2,9,6,7],1080),city([],0),city([],0),
   {...city([9,6],1020),style:3,boss:{...commanders[3],name:'LEVIATHAN   /   CORE',ko:'레비아탄',tag:'CORE',color:'#ff752f',
     patterns:[[5,1,3,2,0],[5,3,2,5,1,0,4]]},bossHP:14600}]
}
export function formation(id,round){
 if(id===RAID)return [[0,-40],[-10,-47],[11,-43],[3,-61]];
 return [null,[[0,84],[-10,92],[7,76],[15,87]],[[4,15],[-21,7],[13,-5],[-5,-15],[6,-33]],[[0,-82]]][round]
}
