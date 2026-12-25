import * as T from '../assets/three/three.module.min.js';
import {GLTFLoader} from '../assets/three/GLTFLoader.js';
import {bladePoint} from './regulus-strike.mjs';
import {inkPass} from './regulus-ink.mjs';
import {sampleRegulus} from './regulus-motion.mjs';
import {contactPoints,sweepPath,trainingDrone} from './regulus-target.mjs';

// Display the downloadable rig. Sample poses by phase to keep live effects in sync.
export const regulusFile=new URL('../art/regulus/regulus-r15.glb',import.meta.url).href;

export async function createRegulusView(canvas,{training=false}={}){
 const size=canvas.width,g=canvas.getContext('2d');
 // Ink works on a square pixel grid. Crop the central strip for the gallery.
 const buffer=training?document.createElement('canvas'):canvas;
 if(training)buffer.width=buffer.height=size;
 const ctx=buffer.getContext('2d'),crop=(size-canvas.height)/2;
 const [{scene:root},{effects},{finishEffects}]=await Promise.all([
  new GLTFLoader().loadAsync(regulusFile),
  import('./regulus-effects.mjs'),import('./regulus-finish.mjs')
 ]);
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,600);
 const renderer=new T.WebGLRenderer({alpha:true,antialias:false});
 renderer.setSize(size,size,false);
 scene.add(root);
 const key=new T.DirectionalLight(),rim=new T.DirectionalLight();
 key.position.set(-3,6,4);rim.position.set(2,4,-4);
 const meshes=[];
 root.traverse(o=>{if(o.isMesh)meshes.push({o,gray:o.material})});
 const target=training?trainingDrone(meshes):null;
 if(target)scene.add(target.drone);
 const ink=inkPass(meshes,key,rim,true);
 const contacts=contactPoints(root,15),path=sweepPath(root,15);
 const at=name=>root.getObjectByName(name).getWorldPosition(new T.Vector3());
 const project=v=>{
  const p=v.clone().project(camera);
  return [Math.round((1+p.x)*size/2),Math.round((1-p.y)*size/2)-crop];
 };
 // Use a fixed gate for attacks. Close-ups instead follow the neck through the motion.
 const gates={hover:[151,59,5],boost:[222,62,14],thrust:[272,62,44],rush:[326,66,60],
  hit:[172,58,-4],down:[190,49,-4]};
 const hull=meshes.filter(({o})=>!o.userData.targetTone&&!o.name.startsWith('Lance_'));
 const mount=root.getObjectByName('lance');
 const side=new T.Vector3(-.70,0,.78).normalize();
 return ({motion,phase,angle,frame='full',card=false,lines,fx=true})=>{
  // Defeat shrinks the entire rig. Inspect intact parts without changing playback.
  const inspectIntact=frame!=='full'&&motion==='down';
  const state=sampleRegulus(root,inspectIntact?'hover':motion,inspectIntact?0:phase,false,15);
  const inspect=frame==='lance';
  for(const {o} of hull)o.visible=!inspect;
  let [span,y,z]=training?[330,71,62]:gates[motion];
  if(target){
   target.drone.visible=true;
   target.place(contacts.rush,state.attack??{seconds:-1,hold:0,rush:true});
  }
  const center=new T.Vector3(0,y,z);
  if(inspect){
   // Roll around the grip axis.
   span=card?89:75;
   center.copy(bladePoint(root,57));
   const axis=bladePoint(root).sub(center).normalize();
   const normal=side.clone().transformDirection(mount.matrixWorld).applyAxisAngle(axis,angle);
   camera.up.crossVectors(normal,axis).applyAxisAngle(normal,.38);
   center.addScaledVector(camera.up,card?10:4);
   camera.position.copy(center).addScaledVector(normal,265);
  }else{
   if(frame!=='full'){
    center.copy(at('neck'));
    span=frame==='face'?48:121;
    center.y+=frame==='face'?13:-15;
   }
   camera.up.set(0,1,0);
   camera.position.set(-265*Math.sin(angle),0,265*Math.cos(angle)).add(center);
  }
  Object.assign(camera,{left:-span/2,right:span/2,top:span/2,bottom:-span/2});
  camera.lookAt(center);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  ink(renderer,scene,camera,ctx,size,lines);
  if(training){
   g.clearRect(0,0,size,canvas.height);
   const base=at('Regulus_R1');base.y=-5;
   g.fillStyle='#030717aa';g.beginPath();g.ellipse(...project(base),22,3,0,0,2*Math.PI);g.fill();
   g.drawImage(buffer,0,-crop);
  }
  if(fx&&frame==='full'){
   effects(g,motion,phase,state,project,at,root,size/span,contacts[motion],path);
   finishEffects(g,phase,state,project,at,root,size/span,contacts[motion]);
  }
 };
}
