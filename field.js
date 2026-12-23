// Horizontal dimensions in world metres, shared by physics, radar and both renderers.
export const FIELD_RADIUS=72, DECK_RADIUS=86, FIELD_SPAN=176;
export const ENEMY_RADIUS=FIELD_RADIUS-2, SPAWN_RADIUS=FIELD_RADIUS-4;
// Allow for height, the gun mount and rocket launch arc at opposite edges.
export const SHOT_REACH=2*FIELD_RADIUS+16;
export function bound(p,r=FIELD_RADIUS){
 const d=Math.hypot(p.x,p.z);
 if(d>r){p.x*=r/d;p.z*=r/d}
}
// Coordinates are rounded to centimetres for the 15 Hz duel snapshots.
export function inField(x,z){return Math.hypot(x,z)<=FIELD_RADIUS+.01}
