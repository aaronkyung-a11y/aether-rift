// A lap repeats four readable silhouettes. HP is already role-adjusted.
// Arena IDs and campaign wave data are deliberately independent of this mode.
const roster=[
  {name:'홍련',type:6,hp:1500,range:20},
  {name:'해무',type:7,hp:1650,range:24},
  {name:'성채',type:8,hp:2100,range:21},
  {name:'비연',type:9,hp:1800,range:18}
];

export function hunterSpec(kills=0){
  const frame=roster[kills%roster.length];
  return {...frame,hp:Math.min(2400,frame.hp+120*Math.floor(kills/roster.length))};
}

const FAN=0,RAIL=1,BARRAGE=2,CHARGE=3;
const telegraph=[.6,.94,1.04,.84];
const recovery=[.88,1.18,1.38,1.25];
const levels=[
  {speed:.85,warning:1.18,recovery:1.25},
  {speed:1,warning:1,recovery:1},
  {speed:1.1,warning:.9,recovery:.83}
];

// Sample movement every tick. Latch the attack, warning and recovery *together*
// at wind-up, before advancing e.cycle. Never re-aim or cancel on input here.
export function decideHunter(e,s,dist,difficulty=1,altitude=0){
  const level=levels[difficulty],beat=e.cycle%4;
  const hurt=e.hp<.44*e.max;
  // React to visible commitments rather than the player's buttons. In
  // particular, releasing the trigger does not instantly turn off flanking.
  const slow=Math.hypot(s.v?.x||0,s.v?.z||0)<3.5;
  const braced=s.fort>0||s.charge>.42||slow&&(s.heat>34||s.chain>=2&&s.chainTime>0);
  const spent=s.exhausted||s.hot>0;
  let attack,speed,ideal,strafe;

  switch(e.type){
    case 6:{
      // A cross-deck lunge, a reset out of sword reach, then another pass.
      // Existing rush collision stops working above 3.2 m or beyond ~30 m.
      const canReach=dist<27&&altitude<3.2;
      attack=canReach&&(beat===0||beat===2||beat===3&&spent)?CHARGE:FAN;
      speed=hurt?10.2:9.25;
      ideal=spent||braced?5.7:beat%2===0?7:11.5;
      strafe=braced?.96:beat%2===0?.49:.82;
      break;
    }
    case 7:
      // The railgun retreats diagonally when crowded; a point-blank shot
      // would begin behind the target, so cover the retreat with a burst.
      attack=dist<10||beat===2&&dist<22&&!braced?FAN:RAIL;
      speed=hurt?7.7:6.7;
      ideal=beat%2===0?25:20;
      strafe=braced?.95:beat%2===0?.5:.78;
      break;
    case 8:
      // Force a planted enemy off the deck. Stagger salvos with a spread
      // even against a fixed target, and don't shell an airborne pilot.
      attack=altitude<3.9&&(beat===0||beat===2||beat===3&&braced)?BARRAGE:FAN;
      speed=hurt?5.65:4.65;
      ideal=beat%2===0?17:11;
      strafe=braced?.72:.4;
      break;
    case 9:
      // A low, fast flyby alternates with a wide turn. Twin projectiles
      // lead a boost, while an occasional marked salvo breaks a held orbit.
      attack=altitude<3.9&&beat===2&&dist>=9&&!s.dashing?BARRAGE:FAN;
      speed=hurt?11.35:10.35;
      ideal=spent||beat===0?9:beat===2?14:18;
      strafe=1;
      break;
    default:throw new RangeError('Unsupported hunter frame');
  }

  // Keep the flank trackable near the shoulder camera. The game's approach
  // term is independent of strafe, so normalize their combined speed here.
  speed*=level.speed;
  strafe=Math.min(strafe,1.5*dist/speed);
  const radial=Math.min(1,Math.abs(dist-ideal)/7);
  speed/=Math.max(1,Math.hypot(radial,strafe));
  const wait=telegraph[attack]*level.warning;
  const interval=attack===FAN&&e.type===9?.68:recovery[attack];
  const cooldown=interval*level.recovery*(hurt?.92:1);
  return {attack,wait,cooldown,speed,ideal,strafe};
}
