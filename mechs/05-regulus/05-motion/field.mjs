import {fieldFrame} from '../../../web/src/mechs/humanoid.mjs';
import {Vector3} from '../../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../../assets/three/GLTFLoader.js';
import {prepareRig,clips} from './view.mjs';
import {sampleRegulus} from './motion.mjs';
import {effects} from './effects.mjs';
import {finishEffects} from './finish.mjs';

const ease=x=>{const u=Math.max(0,Math.min(1,x));return u*u*(3-2*u)};
export async function createFieldRig(url,sharedRenderer){
 const {scene:root}=await new GLTFLoader().loadAsync(url);
 const {size,span,centerY,lines}=fieldFrame;
 const {camera,renderer,scene,ink,contacts,at,path,project}=prepareRig(root,size,sharedRenderer);
 Object.assign(camera,{left:-span/2,right:span/2,top:span/2,bottom:-span/2});
 camera.updateProjectionMatrix();
 const center=new Vector3(0,centerY,0);
 return {clips,draw(canvas,yaw,pitch,motion,t,target,team,showEffects=true){
  if(canvas.width!==size||canvas.height!==size)canvas.width=canvas.height=size;
  const state=sampleRegulus(root,motion,t,false,15);
  // Travel is already projected along the board path. Preserve the short lunge only.
  center.z=motion==='boost'?state.z:0;
  const tip=contacts[motion];
  if(tip)yaw+=Math.atan2(tip.x,tip.z)*state.aim;
  camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
   .multiplyScalar(280).add(center);
  camera.lookAt(center);
  camera.updateMatrixWorld(true);
  const ctx=canvas.getContext('2d');
  ink(renderer,scene,camera,ctx,size,lines);
  if(showEffects)effects(ctx,motion,t,state,project,at,root,size/span,tip,path);
  if(showEffects)finishEffects(ctx,t,state,project,at,root,size/span,tip);
  canvas.style.transform='';
  if(tip&&target){
   // Match the blade to the actual projected target even across a height step.
   const [x,y]=project(tip),dt=t-clips[motion].peak;
   const weight=ease(1+dt/.14)*ease((.39-dt)/.29);
   canvas.style.transform='translate('+((target.x+size/2-x)*weight)+'px,'+((target.y+size/2-y)*weight)+'px)';
  }
 }};
}
