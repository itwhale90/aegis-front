import {rifleClips,rifleSolver,sampleRifle} from '../../../../web/src/mechs/sd-rifle.mjs';
export const clips={...rifleClips,carry:{...rifleClips.hover,label:'원화 파지'}};
const display={swivel:-17,yaw:97,pitch:10.8,roll:13,handle:[-1,-.52,.63],hold:[-11,-3.3,20.25],pole:[1,-.8,-.16]};
const settled={swivel:-10,yaw:98,pitch:9.6,roll:16,handle:[-1.55,.18,1.16],hold:[-11.7,-4.7,19.2],pole:[1,-1.05,-.91]};
const rigs=new WeakMap();
// A07+ calf outlets inherit the authored SD-02 exhaust vector. At rest
// splay the pair slightly and pitch the toes. At speed use the flight solver.
function vectorJets(root,id,t){
 const phase=id==='accelerate'?t*.5:id==='brake' ? .5+t*.5:id==='boost'?t:0;
 const flight=['carry','hover','boost','accelerate','brake'].includes(id);
 const x=flight?Math.max(0,1-Math.min(phase/.31,(1-phase)/.24)):1-Math.min(1,Math.min(t,1-t)/.18);
 const mix=x*x*(3-2*x);
 for(const s of ['L','R']){
  const mount=root.getObjectByName('vector'+s);
  if(!mount)continue;
  const jet=root.getObjectByName('nozzle'+s);
  const axis=jet.position.clone().normalize().applyQuaternion(jet.parent.getWorldQuaternion(jet.quaternion.clone()));
  const aim=axis.clone().set(s==='L'?-.59:.59,-.86,-.13).normalize();
  axis.lerp(aim,mix).normalize().applyQuaternion(mount.parent.getWorldQuaternion(mount.quaternion.clone()).invert());
  mount.quaternion.setFromUnitVectors(aim.set(0,-1,0),axis);
  root.getObjectByName('ankle'+s).rotateX(.16*mix);
 }
 root.updateMatrixWorld(true);
}
export const sample=(root,id,t)=>sampleRevision(root,id,t,'a10');
// Historical samples are for regression tests. The study replays each archived GLB.
export function sampleRevision(root,id,t,version){
 const state=sampleRifle(root,'standard',id==='carry'?'hover':id,t);
 vectorJets(root,id,t);
 if(id!=='carry')return state;
 let rig=rigs.get(root);
 if(!rig||rig.version!==version){
  const bones={},links={};
  root.getObjectByName('Hull').traverse(o=>{
   if(!o.isMesh){bones[o.name]=o;links[o.name]=o.position.clone()}
  });
  const final=version==='a10';
  rig={version,bones,final,solve:rifleSolver(links,'standard','C',undefined,final?settled:display)};
  rigs.set(root,rig);
 }
 const {bones,solve}=rig;
 solve('hover',t,k=>bones[k].quaternion.clone(),(k,q)=>bones[k].quaternion.copy(q));
 if(rig.final){
  // Mild bank of the carried weapon. Keep the helmet level and contacts rigid.
  const {waist,neck}=bones;
  const head=waist.quaternion.clone().multiply(neck.quaternion);
  waist.rotateZ(-.052);
  neck.quaternion.copy(waist.quaternion).invert().multiply(head);
  for(const s of ['L','R']){
   const mount=bones['vector'+s],world=mount.getWorldQuaternion(mount.quaternion.clone());
   bones['hip'+s].rotateX(.060);
   bones['knee'+s].rotateX(.064);
   bones['ankle'+s].rotateX(-.052);
   mount.quaternion.copy(mount.parent.getWorldQuaternion(mount.quaternion.clone())).invert().multiply(world);
  }
 }
 root.updateMatrixWorld(true);
 return state;
}
