import {flightClips,pilot,pulse,track} from '../../../../../web/src/mechs/red-motion.mjs';

export const clips=flightClips({
 attack:{label:'쌍검 교차 베기',duration:1,peak:.5}
});

const left=[-9,-16,13,.52,-1.04,.98],right=[9,-14,14,.38,.66,-1.01];
const cut=[-2,-8,22,-.04,.23,1.29];
// The high cutting edge sweeps over the low parrying arm. Only the lead
// blade touches the target, even while the two silhouettes cross on recovery.
const slash=[[0,left],[.27,[-17,4,12,-.85,-1,.66]],[.37,[-13,9,14,-.89,-.62,.81]],
 [.5,cut],[.525,cut],[.68,[5,-13,19,.25,1.39,1.56]],[.76,[4,-15,18,.36,1.29,1.53]],[1,left]];
const parry=[[0,right],[.27,[-5,-15,18,.18,-.78,-1.34]],[.42,[8,-17,13,.24,.42,-.94]],
 [.56,[14,-10,-6,.43,1.89,-.53]],[.71,[13,-12,-3,.4,1.79,-.6]],[1,right]];

export const sample=pilot({agility:1.22,stance:.02,gesture(id,t,speed,brake){
 const attack=id==='attack';
 const coil=attack?pulse(t,0,.26,.33,.5):0;
 const cut=attack?pulse(t,.33,.5,.525,.81):0;
 const follow=attack?pulse(t,.5,.68,.7,1):0;
 const glide=(pose,s)=>[pose[0]+s*(6*speed+4*brake),pose[1]+7*speed+4*brake,
  pose[2]-20*speed+3*brake,pose[3]+.19*speed,pose[4]+s*(1.81*speed+.32*brake),pose[5]+s*.6*speed];
 const hands=attack?[track(t,slash),track(t,parry)]:[glide(left,-1),glide(right,1)];
 return {
  hands,turn:-.52*coil+.53*cut+.37*follow,lean:-.17*coil+.19*cut+.084*follow,
  roll:.18*coil-.14*follow,push:-5*coil+9*cut+2*follow,lift:8*coil+2*cut-5*follow,
  brace:.58*coil+.73*cut,thrust:.57*coil+cut
 };
}});
