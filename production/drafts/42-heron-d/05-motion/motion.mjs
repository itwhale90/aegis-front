import {rifleClips,rifleSolver,sampleRifle} from '../../../../web/src/mechs/sd-rifle.mjs';
export const clips={...rifleClips,rest:{label:'중립',duration:1,peak:0},carry:{...rifleClips.hover,label:'원화 파지'}};
const settled={swivel:-10,yaw:98,pitch:9.6,roll:16,handle:[-1.55,.18,1.16],hold:[-11.7,-4.7,19.2],pole:[1,-1.05,-.91]};
const rigs=new WeakMap();
// D04 calf outlets inherit the authored SD-02 exhaust vector. At rest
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
export function sample(root,id,t){
 const state=sampleRifle(root,'standard',id==='carry'?'hover':id,t);
 if(id==='rest'){
  // Neutral hands hang under the palms. The rifle poses use the original grip pivots.
  for(const side of ['L','R']){
   const s=side==='L'?-1:1;
   const node=k=>root.getObjectByName(k+side);
   const digits=node('digits'),tips=node('tips');
   digits.rotation.set(Math.PI/2,0,1.28*s,'ZXY');
   digits.position.set(-s*2.64,-5.4,.55);
   tips.rotation.set(Math.PI/2,0,.69*s,'ZXY');
   tips.position.set(-s*1.52,-4.31,.55);
   node('thumb').position.set(s*.42,-1.66,3.24);
   node('vernier').scale.setScalar(.001);
  }
  root.getObjectByName('weapon').scale.setScalar(.001);
  root.updateMatrixWorld(true);
  return state;
 }
 vectorJets(root,id,t);
 if(id!=='carry')return state;
 let rig=rigs.get(root);
 if(!rig){
  const bones={},links={};
  root.getObjectByName('Hull').traverse(o=>{
   if(!o.isMesh){bones[o.name]=o;links[o.name]=o.position.clone()}
  });
  rig={bones,solve:rifleSolver(links,'standard','C',undefined,settled)};
  rigs.set(root,rig);
 }
 const {bones,solve}=rig;
 solve('hover',t,k=>bones[k].quaternion.clone(),(k,q)=>bones[k].quaternion.copy(q));
 {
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
