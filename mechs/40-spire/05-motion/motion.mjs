import {flightClips,pilot,pulse,burst} from '../../../web/src/mechs/red-motion.mjs';

export const clips=flightClips({
 attack:{label:'보조 소총 2연사',duration:1,peak:.4,shots:[.4,.525]},
 beam:{label:'어깨포 관통 빔',duration:1.6,peak:.5,shots:[.5]}
});

export const sample=pilot({profile:'cannon',stance:.025,gesture(id,t,speed,brake){
 const aim=id==='attack'?pulse(t,0,.39,.67,1):0;
 const kick=id==='attack'?burst(t,clips.attack.shots):0;
 const lock=id==='beam'?pulse(t,.04,.42,.78,1):0;
 const recoil=id==='beam'?pulse(t,.5,.56,.59,.82):0;
 const sink=id==='beam'?pulse(t,0,.29,.35,.5):0;
 return {
  turn:.24*aim-.032*kick-.025*lock,lean:.046*aim-.048*kick+.025*lock+.11*sink-.14*recoil,
  push:aim-1.5*kick-4*sink-6*recoil,lift:-aim-3*sink-4*lock+2*recoil,
  brace:aim*.55+lock,stride:.25*lock+.09*aim-.07*recoil,thrust:aim*.28+.53*lock+.55*recoil,
  cannon:[-.23*(1-lock)+.16*speed-.04*brake,6*recoil],
  hands:[
   [-7+5*aim-4*lock,-18+14*aim+5*speed,13+10*aim-2*kick-5*speed+4*brake-5*lock,
    .22*(1-aim)-.067*kick+.11*speed+.26*lock,.22-.17*aim-.35*speed-.55*lock,-.08],
   [7+4*aim,-18+7*lock+4*speed,9-8*aim-8*speed+6*brake+8*lock,.21-.19*lock,.29-.41*lock,.18]
  ]
 };
}});
