// Arena IDs are persisted in duel rooms. Keep their order stable.
export const zoneNames=['노을의 갑판','셀레네 빙하','칼데라 심층부','제9구역','붉은 협곡','폭풍 해상기지','달 관측소','균열의 성소'];
export const zoneColors=['#ffb977','#83edff','#ff9159','#70ddff','#ffbd80','#76efff','#acd9ff','#e6acff'];

// Weapon patterns: fan, rail, barrage, charge, shock, signature. Enrage starts at 52% armour.
export const commanders=[
 {name:'ABYSS TITAN',ko:'어비스 타이탄',tag:'TITAN',color:'#ff4627',patterns:[[5,0,2,1,4],[5,4,0,2,5,1,4,1]]},
 {name:'IRON BASTION',ko:'아이언 바스티온',tag:'BASTION',color:'#ffb449',patterns:[[5,2,0,2,4],[5,1,2,0,5,4,2]]},
 {name:'POLARIS',ko:'폴라리스',tag:'POLARIS',color:'#6fdbff',patterns:[[5,1,3,1,0],[5,3,1,1,5,3,0]]},
 {name:'ECLIPSE',ko:'이클립스',tag:'ECLIPSE',color:'#cd78ff',patterns:[[5,4,3,1,2,0],[5,4,1,3,5,4,0,2,3]]}
];
const patrol=(zone,types,hp)=>({zone,types,hp});
const clash=(zone,style,hp,types)=>({zone,style,boss:commanders[style],bossHP:hp,types,hp:680+style*75});
// For a boss wave "types" is the pair of wingmen joining at the phase change.
// 2 striker, 6 duellist, 7 railgun, 8 artillery, 9 interceptor.
const route=[
 patrol(4,[2,7,9],790),patrol(3,[6,9,2,7],890),clash(0,0,6800,[9,2]),
 patrol(1,[9,8,9,7],910),patrol(5,[2,6,7,2,9],950),clash(2,1,8150,[9,7]),
 patrol(3,[8,6,6,9,7],990),patrol(0,[6,8,7,2,9],1030),clash(6,2,9700,[6,9]),
 patrol(4,[6,9,9,7,8,2],1030),patrol(5,[8,6,7,9,6,2],1090),clash(7,3,12800,[6,7])
];
const local=[
 [[2,7,9],[8,6,7,9,2],0],[[9,7,9],[7,6,9,6,2],2],
 [[2,8,9],[8,6,2,7,9],1],[[2,7,9],[8,6,7,9,2],0],
 [[6,9,2],[6,8,9,9,2],1],[[2,9,7],[8,9,7,6,2],3],
 [[9,2,7],[7,6,9,2,6],2],[[6,9,7],[8,6,7,6,9],3]
];
export function makeOperation(map){
 if(map===-1)return route;
 const [vanguard,main,style]=local[map];
 return [patrol(map,vanguard,820),patrol(map,main,1140),clash(map,style,11500,route[style*3+2].types)];
}
