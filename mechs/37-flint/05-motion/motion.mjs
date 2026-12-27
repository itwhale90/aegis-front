import {flightClips,pilot,pulse,burst} from '../../../web/src/mechs/red-motion.mjs';

export const clips=flightClips({
 attack:{label:'정밀 5연사',duration:1,peak:.4,shots:[.22,.31,.4,.49,.58]}
});

export const sample=pilot({profile:'line',stance:.07,gesture(id,t,speed,brake){
 const aim=id==='attack'?pulse(t,0,.205,.7,1):0;
 const kick=id==='attack'?burst(t,clips.attack.shots):0;
 return {
  turn:.39*aim-.045*kick,lean:.105*aim-.053*kick,push:2*aim-1.85*kick,
  lift:-2.4*aim+.64*kick,brace:aim,stride:.15*aim-.06*kick,thrust:.32*aim+.33*kick,
  hands:[
   [-12+8*aim-speed,-18+13*aim-2*speed+2*brake,19+4*aim-2.4*kick-speed+3*brake,
    .18*(1-aim)-.085*kick+.38*speed,.28*(1-aim),-.1+.1*aim],
   [14-aim,-12+4*speed,19-20*aim-12*speed+5*brake,.15+.27*speed,.19+.27*aim,.16+.21*aim]
  ]
 };
}});
