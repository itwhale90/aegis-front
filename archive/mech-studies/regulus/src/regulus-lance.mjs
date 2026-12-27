import {GLTFLoader} from '../assets/three/GLTFLoader.js';
import {fitLanceGrip} from './regulus-pose.mjs';

// Both mesh sets share the animated grip. The 92-unit contact axis never moves.
export function attachLance(root,weapon){
 const grip=root.getObjectByName('lance');
 const previous=[...grip.children];
 const detailed=[...weapon.getObjectByName('lance').children];
 grip.add(...detailed);
 const glove=grip.parent.children.filter(o=>o.isMesh);
 function chooseLance(useNew){
  fitLanceGrip(glove,useNew);
  for(const part of previous)part.visible=!useNew;
  for(const part of detailed)part.visible=useNew;
 }
 chooseLance(true);
 return chooseLance;
}

export async function loadRegulus(){
 const loader=new GLTFLoader();
 const [{scene:root},{scene:weapon}]=await Promise.all(['r10','lance'].map(
  id=>loader.loadAsync(new URL('../art/regulus/regulus-'+id+'.glb',import.meta.url).href)
 ));
 return {root,chooseLance:attachLance(root,weapon)};
}
