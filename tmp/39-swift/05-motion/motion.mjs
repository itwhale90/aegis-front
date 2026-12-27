import {flightClips,pilot,pulse,track} from '../../../web/src/mechs/red-motion.mjs';

export const clips=flightClips({
 attack:{label:'고속 통과 베기',duration:1,peak:.5}
});

// Upper arm and bracer pitch, yaw and roll (radians). Carry the blades
// beside the fists. The tactical renderer owns distance and the return arc.
const left=[-.38,0,-.55,-.5,-.12,-.6],right=[-.41,0,.42,-.76,-.1,.41];
const slash=[
 [0,left],
 [.26,[-1.19,.04,-.38,-1.66,.03,-.35]],
 [.37,[-1.66,0,-.55,-2.26,.13,-.56]],
 [.5,[-.38,0,-.34,-1.83,-.76,-.16]],
 [.64,[.31,0,-.76,-.44,-.65,-.86]],
 [.78,[.12,0,-.55,-.53,-.31,-.63]],
 [1,left]
];
const counter=[
 [0,right],
 [.26,[.09,0,.52,-.41,.14,.62]],
 [.37,[-.08,0,.44,-.63,.13,.55]],
 [.5,[.23,0,.39,-.51,.04,.36]],
 [.64,[-.59,0,.38,-1.39,-.19,.23]],
 [.78,[-.83,0,.44,-1.54,-.07,.3]],
 [1,right]
];

export const sample=pilot({profile:'scout',stance:.02,armMount:true,gesture(id,t,speed,brake){
 const attack=id==='attack';
 const coil=attack?pulse(t,0,.24,.27,.46):0;
 const cut=attack?pulse(t,.26,.47,.56,.74):0;
 const bank=attack?pulse(t,.49,.68,.72,1):0;
 const rest=attack?1-pulse(t,0,.26,.74,1):1-speed-brake;
 const glide=([a,b,c,d,e,f],s)=>[a+.31*speed-.43*brake,b,c+s*.17*brake,
  d+.21*speed-.18*brake,e*(1-speed),f+s*(.18*speed+.21*brake)];
 return {
  hands:attack?[track(t,slash),track(t,counter)]:[glide(left,-1),glide(right,1)],
  turn:.09*coil-.08*cut-.2*bank,lean:.19*rest-.19*coil+.47*cut+.23*bank,
  roll:-.14*coil+.19*cut+.45*bank,push:-5*coil+3*cut,lift:5*coil-3*cut+7*bank,
  legSweep:-.04*rest,brace:.4*coil+.57*cut,stride:.1*rest+.19*coil-.22*cut+.15*bank,thrust:.5*coil+cut+.36*bank,
  wingPitch:-.17*rest+.27-.48*speed-.76*cut-.46*bank
 };
}});
