import {flightClips,pilot,pulse,track} from '../../../web/src/mechs/red-motion.mjs';

export const clips=flightClips({
 attack:{label:'방패 돌진',duration:1.2,peak:.5},
 block:{label:'차폐 장갑 전개',duration:1.2,peak:.4}
});

const rest=[9,-11,20,-.08,-.14,.04],guard=[-6,-7,23,-.045,0,.02];
const blow=[-4,-4,24,-.018,0,0];
const shield={
 attack:[[0,rest],[.29,[10,-11,14,-.13,.18,.18]],[.5,blow],[.54,blow],
  [.66,[-4,-8,24,-.055,.01,.02]],[.74,[-5,-7,23,-.045,0,.025]],[1,rest]],
 block:[[0,rest],[.32,guard],[.49,guard],[.55,[-5,-9,23,-.16,.04,.02]],[.68,guard],[1,rest]]
};

export const sample=pilot({profile:'shield',stance:-.12,gesture(id,t,speed,brake){
 const wind=id==='attack'?pulse(t,0,.27,.32,.5):0;
 const ram=id==='attack'?pulse(t,.32,.5,.54,.98):0;
 const impact=id==='attack'?pulse(t,.54,.63,.65,.79):0;
 const ward=id==='block'?pulse(t,0,.32,.68,1):0;
 const jolt=id==='block'?pulse(t,.49,.55,.56,.68):0;
 const hand=shield[id]?track(t,shield[id]):[rest[0]+4*speed,rest[1]+6*speed+5*brake,rest[2]+3*brake,
  rest[3]+.14*speed-.23*brake,rest[4]+.18*speed,rest[5]+.09*speed];
 return {
  turn:.31*wind-.67*ram-.65*ward+.055*jolt,lean:-.11*wind+.09*ram-.075*ward-.12*jolt,
  push:-6*wind+11*ram-6*jolt-4*impact,lift:-3*wind+1.5*ram-3*ward-1.5*jolt-2*impact,
  brace:ram+ward,stride:-.22*ram-.16*ward,thrust:ram+.38*ward+.5*jolt,
  hands:[[-16+2*ram,-16+3*ward+3*speed,10+7*wind-12*ram-6*speed,.45,-.41-.28*ram,-.32],hand]
 };
}});
