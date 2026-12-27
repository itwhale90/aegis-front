import {shaftAxis} from './setup.mjs';
import {flightPose} from '../../../web/src/mechs/humanoid.mjs';
import {Euler,Quaternion,Vector3} from '../../../assets/three/three.module.min.js';

const lanceRest=new Quaternion().setFromEuler(new Euler(.11,.09,0));
const across=new Vector3(1,0,0);
const shaft=shaftAxis().applyQuaternion(lanceRest);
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
 flightPose(root,hover);
 const lance=root.getObjectByName('lance');
 if(lance){
  if(hover)setLanceRest(lance);
  else lance.quaternion.identity();
 }
}
