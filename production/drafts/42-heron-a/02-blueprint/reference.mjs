// Approximate paint bounds in 01-reference/original.png (1254 x 1254).
// Left, top, right, bottom; exclude the antenna, outer ink and ground shadow.
export const reference={
 yaw:28,pitch:11,clip:'carry',phase:.25,
 source:{size:1254,head:[528,211,698,333],cap:[555,211,698,282],sole:1102,tolerancePP:1},
 parts:{
  head:o=>o.parent.name==='neck'&&!/^(Neck|Antenna)/.test(o.name),
  cap:o=>o.parent.name==='neck'&&o.material.name==='ivory'
 },
 feet:o=>/^ankle[LR]$/.test(o.parent.name)
};
