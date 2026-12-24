import * as T from '../assets/three/three.module.min.js';
import {sampleRegulus,clips} from './regulus-motion.mjs';
import {bladePoint} from './regulus-strike.mjs';

const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));

// Stationary until contact. Resolve the socket at the impact frame once,
// instead of following the moving weapon during recovery.
export function contactPoints(root,version=12){
 const points={};
 for(const id of ['rush','thrust']){
  sampleRegulus(root,id,clips[id].peak,false,version);
  points[id]=bladePoint(root);
 }
 sampleRegulus(root,'hover',0);
 return points;
}
// Capture the real edge trajectory, independent of playback FPS or seek order.
export function sweepPath(root,version=12){
 const {duration,peak}=clips.rush;
 const path=[];
 for(let i=0;i<=48;i++){
  const seconds=.06+i*.01;
  sampleRegulus(root,'rush',peak+seconds/duration,false,version);
  path.push({seconds,tip:bladePoint(root),inner:bladePoint(root,66)});
 }
 sampleRegulus(root,'hover',0);
 return path;
}
export function dummyPose({seconds,hold,rush}){
 const dt=seconds-hold;
 const kick=ease(dt/.12)*(1-ease((dt-.23)/.39));
 const lift=ease(dt/.19)*(1-ease((dt-.24)/.4));
 return {z:(rush?21:12)*kick,y:(rush?10:4)*lift,tilt:.52*kick-.15*lift};
}

export function trainingDrone(meshes){
 const drone=new T.Group(),shell=new T.Group();
 shell.position.z=14;drone.add(shell);
 function part(tone,geo,x,y,z){
  const o=new T.Mesh(geo,new T.MeshBasicMaterial());
  o.name='Training_'+tone;o.userData.targetTone=tone;
  o.position.set(x,y,z);shell.add(o);meshes.push({o,gray:o.material});
  return o;
 }
 function drum(tone,r,len,z){
  const o=part(tone,new T.CylinderGeometry(r,r,len,8),0,0,z);
  o.rotation.x=Math.PI/2;
 }
 drum('joint',13,18,2);
 drum('steel',10,5,-8);
 drum('mask',8,3,-11);
 drum('ion',5,2,-13);
 drum('steel',8,3,11);
 drum('ion',5,1,13);
 for(const s of [-1,1]){
  const pod=part('steel',new T.BoxGeometry(16,8,19),0,s*13,3);
  pod.rotation.x=s*.3;
  part('mask',new T.BoxGeometry(10,3,15),0,s*18,4);
  part('ion',new T.BoxGeometry(11,2,13),0,s*18,4);
  part('steel',new T.BoxGeometry(6,15,11),s*12,0,2).rotation.x=-.36;
  part('mask',new T.BoxGeometry(2,9,7),s*15,0,2);
  part('ion',new T.BoxGeometry(1.6,5,4),s*16,0,2);
 }
 drone.visible=false;
 return {drone,place(contact,state){
  const {y,z,tilt}=dummyPose(state);
  drone.position.copy(contact);
  shell.position.set(0,y,14+z);
  shell.rotation.x=tilt;shell.rotation.z=tilt*.38;
 }};
}
