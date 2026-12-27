import {flightClips,pilot,pulse,track} from '../../../../../web/src/mechs/red-motion.mjs';

export const clips=flightClips({
 attack:{label:'방패 돌진',duration:1.2,peak:.5},
 block:{label:'차폐 장갑 전개',duration:1.2,peak:.4}
});

const rest=[6,-13,18,-.08,.26,.075],guard=[-6,-7,22,-.045,0,.02];
const blow=[-4,-4,24,-.018,0,0];
const shield={
 attack:[[0,rest],[.29,[10,-11,14,-.13,.48,.18]],[.5,blow],[.54,blow],
  [.68,[-4,-8,20,-.18,.07,.03]],[1,rest]],
 block:[[0,rest],[.32,guard],[.49,guard],[.55,[-5,-9,20,-.16,.04,.02]],[.68,guard],[1,rest]]
};

export const sample=pilot({agility:.77,stance:-.12,gesture(id,t,speed,brake){
 const wind=id==='attack'?pulse(t,0,.27,.32,.5):0;
 const ram=id==='attack'?pulse(t,.32,.5,.54,.84):0;
 const ward=id==='block'?pulse(t,0,.32,.68,1):0;
 const jolt=id==='block'?pulse(t,.49,.55,.56,.68):0;
 const hand=shield[id]?track(t,shield[id]):[6+4*speed,-13+6*speed+5*brake,18+3*brake,
  -.08+.14*speed-.23*brake,.26+.18*speed,.075+.09*speed];
 return {
  turn:.31*wind-.67*ram-.65*ward+.055*jolt,lean:-.11*wind+.09*ram-.075*ward-.12*jolt,
  push:-6*wind+11*ram-6*jolt,lift:-3*wind+1.5*ram-3*ward-1.5*jolt,
  brace:ram+ward,thrust:ram+.38*ward+.5*jolt,
  hands:[[-7-4*ram,-17+5*ward+4*speed,10+5*wind-12*ram-6*speed,.18,-.34-.32*ram,-.18],hand]
 };
}});
