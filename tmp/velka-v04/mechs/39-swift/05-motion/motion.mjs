import {flightClips,pilot,pulse,track} from '../../../../../web/src/mechs/red-motion.mjs';

export const clips=flightClips({
 attack:{label:'쌍검 교차 베기',duration:1,peak:.5}
});

const left=[-16,-16,-3,.51,-1.96,.72],right=[14,-15,6,.65,.97,-1.09];
// Both blades cross in projection at a single beat. The low blade sweeps
// inside the lead arc, behind its cutting plane. Keep one damage event.
const high=[10,14,17,.63,.28,1.23],low=[-11,-17,20,-.72,.12,-1.2];
const slash=[[0,left],[.29,[-19,7,8,-.93,-1.31,.83]],[.37,[-14,11,13,-.81,-.78,.95]],
 [.5,high],[.525,high],[.68,[5,-13,19,.36,1.38,1.56]],[.76,[2,-15,16,.55,1.14,1.53]],[1,left]];
const rising=[[0,right],[.29,[18,-15,5,1.18,.85,-1.15]],[.37,[13,-16,10,.76,.41,-1.26]],
 [.5,low],[.525,low],[.68,[-5,6,20,-.85,-1.1,-1.48]],[.76,[-1,3,19,-.87,-.68,-1.4]],[1,right]];

export const sample=pilot({profile:'scout',stance:.02,gesture(id,t,speed,brake){
 const attack=id==='attack';
 const coil=attack?pulse(t,0,.26,.33,.5):0;
 const cut=attack?pulse(t,.33,.5,.525,.81):0;
 const follow=attack?pulse(t,.5,.68,.7,1):0;
 const glide=(pose,s)=>[pose[0]+s*(2*speed+4*brake),pose[1]+8*speed+4*brake,
  pose[2]-18*speed+3*brake,pose[3]-.34*speed,pose[4]+s*((s<0?.87:1.36)*speed+.25*brake),pose[5]+s*.45*speed];
 const hands=attack?[track(t,slash),track(t,rising)]:[glide(left,-1),glide(right,1)];
 return {
  hands,turn:-.52*coil+.02*cut+.57*follow,lean:-.24*coil+.11*cut+.084*follow,
  roll:.18*coil-.19*follow,push:-5*coil+10*cut+2*follow,lift:8*coil+2*cut-5*follow,
  brace:.58*coil+.73*cut,stride:.24*coil-.12*cut+.47*follow,thrust:.57*coil+cut
 };
}});
