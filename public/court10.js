// Enamel, under-paint, raised gold surface, burnished bevel, joints,
// jewel, hottest reflection, and fabric, shared by the whole harness.
const courts={
 0:[0xf6f1df,0x607291,0xd79a46,0xffdc8b,0x172038,0xd4142b,0xff7047,0x8c1029],
 1:[0x293e6a,0x141932,0xb88749,0xffdd9c,0x090d1b,0x1faff4,0x8df9ff,0x293781],
 4:[0xad1736,0x46132c,0xe09c5a,0xffdca9,0x210d1e,0xff2257,0xff9795,0x630c23],
 5:[0x16816e,0x093837,0xd2973b,0xffdc7a,0x091920,0x00e2ad,0xb4ffdd,0x044745]
};
export function livery(type,mat,glow){
 const [d,f,g,h,i,j,k,c]=courts[type];
 return {enamel:mat(d,.28,.308),shade:mat(f,.48,.403),gold:mat(g,.608,.289),
   rim:mat(h,.435,.248),ink:mat(i,.352,.438),jewel:glow(j,.717),glint:glow(k,1.74),cloth:mat(c,.038,.72)}
}
