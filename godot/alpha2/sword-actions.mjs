// Authored poses use normalized clip phases. The scene clock leaves room for
// approach, pursuit and recovery independent of the playback speed of the GLB.
export const swordActions={
 sword:{
  title:'사선 베기',name:'CRESCENT CUT',clip:'attack',peak:.5,sfx:1,
  duration:2.83,camera:4.62,angle:.14,guardAngle:-.39,motion:'slice',
  hits:[{time:1.06,phase:.50,pose:'cut',limb:'L',power:.95,stop:.098,pitch:1.08}]
 },
 flurry:{
  title:'검방 연격',name:'VAULT BREAK',clip:'combo',peak:.70,sfx:1,
  duration:4.60,camera:4.76,angle:.14,guardAngle:-.38,motion:'air',landing:.34,
  hits:[
   {time:1.08,phase:.20,pose:'bash',limb:'R',power:.54,stop:.060,pitch:.92,sfx:2},
   {time:1.61,phase:.425,pose:'rise',limb:'L',power:.73,stop:.075,pitch:1.18},
   {time:2.66,phase:.70,pose:'slam',limb:'L',power:1.08,stop:.14,pitch:.83}
  ]
 }
};
