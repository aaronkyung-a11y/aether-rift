// Both the lobby and D1 use this roster. Only the pilot ID enters a room.
// Solo progression can change each of these values before the duel opens.
const frames=[
 {id:'lyra',hp:1060,speed:13.8,interval:.15,slash:3.2,reload:3.6,gun:'쌍검'},
 {id:'kael',hp:1490,speed:9.8,interval:.42,slash:8,reload:6.4,gun:'레일건'},
 {id:'rhea',hp:985,speed:15.6,interval:.083,slash:4.1,reload:4.8,gun:'쌍열포'},
 {id:'sol',hp:1240,speed:11.7,interval:.21,slash:5.5,reload:5.6,gun:'드론'}
];
export const duelArmour=frames.map(frame=>frame.hp*6);
export function duelSpec(pilot){
 const frame=frames.find(p=>p.id===pilot.id);
 if(!frame)throw Error('Unknown pilot');
 return {...pilot,...frame,level:1,alternate:false,moduleName:'표준 프레임'}
}
// Use the expectation of each pilot's usual roll for every landed attack.
// This preserves pilot strengths without a random two-shot opening.
export function duelPower(crit,multiplier){
 return 1+crit/100*(multiplier-1)
}

// One monotonic epoch per client. Use the quickest countdown round trip,
// so a slow initial room join cannot put one player seconds behind the other.
export function launchClock(){
 let rtt=Infinity,started;
 return {
   sample(startAt,serverNow,sent,received){
     const elapsed=received-sent;
     if(elapsed>=rtt)return false;
     rtt=elapsed;
     started=received+(startAt-serverNow)-elapsed/2;
     return true
   },
   get started(){return started}
 }
}

// The invite is the public room code only. Never copy session state or
// existing URL parameters, and keep the code out of HTTP request URLs.
export function inviteLink(href,code){
 if(!/^[A-Z0-9]{6}$/.test(code))throw Error('invalid');
 const page=new URL(href);
 return page.origin+page.pathname+'#invite/'+code
}
export function inviteCode(hash){
 return /^#invite\/([A-Z0-9]{6})$/.exec(hash)?.[1]||''
}
