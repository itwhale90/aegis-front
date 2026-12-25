import {commonClips} from '../../../src/mechs/humanoid.mjs';
import {sampleBody} from '../../../src/mechs/standard-rig.mjs';

export const clips=commonClips;
export function sample(root,id,t){
 const state=sampleBody(root,id,t,clips[id].peak);
 root.getObjectByName('waist').rotation.x=.10;
 root.getObjectByName('neck').rotation.x=-.10;
 // Leave the bind pivots untouched. Open the shoulders to clear the inner talons.
 for(const [side,sign] of [['L',-1],['R',1]]){
  const node=part=>root.getObjectByName(part+side);
  node('shoulder').rotation.z+=sign*.65;
  node('shoulder').rotation.x+=.10;
  node('elbow').rotation.x-=.095;
  node('wrist').rotation.x+=.03;
  node('wrist').rotation.z-=sign*.74;
  node('wrist').rotation.y=sign*.53;
  node('booster').rotation.x-=.43;
  node('booster').rotation.y=-sign*.12;
  node('hip').rotation.x+=.12;
  node('knee').rotation.x+=.10;
  node('ankle').rotation.x+=.21;
  node('jetMount').rotation.z=sign*.39;
  node('jetMount').rotation.x=-.35;
 }
 root.updateMatrixWorld(true);
 return state;
}
