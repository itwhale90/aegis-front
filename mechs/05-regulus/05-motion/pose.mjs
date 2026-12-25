import {Euler,Quaternion,Vector3} from '../../../assets/three/three.module.min.js';

const lanceRest=new Quaternion().setFromEuler(new Euler(.11,.09,0));
const across=new Vector3(1,0,0);
const shaft=new Vector3(.78,-.34,.70).normalize().applyQuaternion(lanceRest);
// Align the row of fingers with the shaft, then roll the palm just enough to
// expose the curled fingertips. Only the glove meshes rotate about the grip.
const closedGrip=new Quaternion().setFromUnitVectors(across,shaft)
 .multiply(new Quaternion().setFromAxisAngle(across,-10*Math.PI/180));

export function fitLanceGrip(glove,detailed){
 for(const part of glove){
  if(detailed)part.quaternion.copy(closedGrip);
  else part.quaternion.identity();
 }
}

export function setLanceRest(mount){mount.quaternion.copy(lanceRest)}

// Both comparison models use the same neutral joints and local axes.
export function setRegulusPose(root,hover){
 // Pitch around the pelvis without changing the authored rest transforms.
 const body=root.getObjectByName('Regulus_R1');
 const pitch=hover ? .135 : 0;
 body.rotation.x=pitch;
 body.position.set(0,57.35*(1-Math.cos(pitch)),-57.35*Math.sin(pitch));
 for(const sign of [-1,1]){
  const side=sign<0?'L':'R';
  const set=(name,x,z=0)=>root.getObjectByName(name+side).rotation.set(hover?x:0,0,hover?z:0);
  set('hip',sign<0 ? -.31 : -.2,sign*.155);
  set('knee',sign<0 ? .94 : .88);
  set('ankle',.04);
  set('jetMount',sign<0 ? .18 : .46,sign<0 ? -.05 : -.54);
  set('booster',.16,-sign*.09);
  set('shoulder',sign<0 ? -.15 : -.08,sign*.084);
  set('elbow',-.26);
  set('wrist',sign<0 ? .41 : .34,-sign*.084);
 }
 const lance=root.getObjectByName('lance');
 if(lance){
  if(hover)setLanceRest(lance);
  else lance.quaternion.identity();
 }
}
