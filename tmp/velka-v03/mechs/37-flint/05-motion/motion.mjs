import {flightClips,pilot,pulse,burst} from '../../../../../web/src/mechs/red-motion.mjs';

export const clips=flightClips({
 attack:{label:'정밀 5연사',duration:1,peak:.4,shots:[.22,.31,.4,.49,.58]}
});

export const sample=pilot({agility:1,stance:.1,gesture(id,t,speed,brake){
 const aim=id==='attack'?pulse(t,0,.205,.7,1):0;
 const kick=id==='attack'?burst(t,clips.attack.shots):0;
 return {
  turn:.31*aim-.033*kick,lean:.057*aim-.039*kick,push:2*aim-1.85*kick,
  lift:-1.8*aim+.64*kick,brace:aim,thrust:.32*aim+.33*kick,
  hands:[
   [-6+4*aim,-17+14*aim+3*speed+5*brake,14+9*aim-2.4*kick-7*speed+3*brake,
    .17*(1-aim)-.064*kick+.22*speed,.49-.445*aim-.58*speed,-.1+.11*aim],
   [7+4*aim,-19+7*aim+6*speed,10-11*aim-9*speed+7*brake,.15+.27*speed,.19+.27*aim,.16+.21*aim]
  ]
 };
}});
