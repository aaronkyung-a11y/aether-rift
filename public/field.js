// Horizontal dimensions in world metres, shared by physics, radar and both
// renderers. Live ES bindings let a sortie change the field without forcing
// the title, peer protocol or the eight original stages onto the larger map.
export const STANDARD_RADIUS=72,METRO_RADIUS=144;
export let metropolis=false,FIELD_RADIUS=STANDARD_RADIUS,DECK_RADIUS=86,FIELD_SPAN=176;
export let ENEMY_RADIUS=FIELD_RADIUS-2, SPAWN_RADIUS=FIELD_RADIUS-4;
// Allow for height, the gun mount and rocket launch arc at opposite edges.
export let SHOT_REACH=2*FIELD_RADIUS+16;
export function selectField(wide){
 metropolis=!!wide;
 FIELD_RADIUS=metropolis?METRO_RADIUS:STANDARD_RADIUS;
 DECK_RADIUS=FIELD_RADIUS+14;FIELD_SPAN=2*DECK_RADIUS+4;
 ENEMY_RADIUS=FIELD_RADIUS-2;SPAWN_RADIUS=FIELD_RADIUS-4;
 SHOT_REACH=2*FIELD_RADIUS+16
}
export function bound(p,r=FIELD_RADIUS){
 const d=Math.hypot(p.x,p.z);
 if(d>r){p.x*=r/d;p.z*=r/d}
}
// Peer coordinates always use the original duel arena, even on a late
// network event arriving after we have switched to a single-player map.
export function inField(x,z){return Math.hypot(x,z)<=STANDARD_RADIUS+.01}
