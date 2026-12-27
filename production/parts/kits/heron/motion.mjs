import {rifleClips,rifleSolver,sampleRifle} from '../../../../web/src/mechs/sd-rifle.mjs';

export const clips={...rifleClips,carry:{...rifleClips.hover,label:'원화 파지'}};
const display={swivel:2,yaw:89,pitch:6,roll:18,handle:[-.55,.05,.85],hold:[-13,-3,22],pole:[1.5,-.5,-1]};
const rigs=new WeakMap();
export function sample(root,id,t){
 const state=sampleRifle(root,'standard',id==='carry'?'hover':id,t);
 if(id!=='carry')return state;
 let rig=rigs.get(root);
 if(!rig){
  const bones={},links={};
  root.getObjectByName('Hull').traverse(o=>{
   if(!o.isMesh){bones[o.name]=o;links[o.name]=o.position.clone()}
  });
  rig={bones,solve:rifleSolver(links,'standard','C',undefined,display)};
  rigs.set(root,rig);
 }
 const {bones,solve}=rig;
 solve('hover',t,k=>bones[k].quaternion.clone(),(k,q)=>bones[k].quaternion.copy(q));
 root.updateMatrixWorld(true);
 return state;
}
