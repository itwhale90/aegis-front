import {frames,makeFrame} from './humanoid-frame.mjs';
import {balanced,fitPose} from '../warden/warden-fit-data.mjs';
export const models={
 warden:{name:'워든',art:'art/warden/v/01-key.png',values:{...balanced}},
 strider:{name:'스트라이더',art:'assets/strider-amber-blade.png',values:{...balanced,
 width:77,height:73,depth:97,span:89,hull:93,waist:104,leg:121,arm:99,
 open0:17,open1:12,swing0:15,swing1:-6,wrist0:12,wrist1:12,turn0:13,turn1:12,barrel:100}}
};
export function frame(){
 return makeFrame(frames.find(f=>f.id==='W'));
}
export function pose(m,v,yaw=0){
 fitPose(m,{...v,yaw});
 const blade=m.handBlade??=m.root.getObjectByName('Socket_HandL')?.children.find(o=>o.name.startsWith('BladeEdge'));
 if(blade){
  m.gun.scale.z=1;
  blade.scale.z=v.barrel/100;
  blade.position.z=.588*(1-v.barrel/100);
 }
 m.root.updateMatrixWorld(true);
}
