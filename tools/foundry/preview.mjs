import {rollerEffects} from './roller-fx.mjs';
import * as T from '../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {inkPass} from '../../web/src/mechs/pixel-ink.mjs';
import {fieldFrame} from '../../web/src/mechs/humanoid.mjs';

export async function preview(renderer,bytes,palette,{jetsOn=()=>true,mini=()=>false,resolution=320,effects,clips,road=true,lines={outer:3,inner:2}}={}){
 const {scene,animations}=await new GLTFLoader().parseAsync(
  bytes instanceof ArrayBuffer?bytes:bytes.slice().buffer,'');
 const animate=effects?.(scene);
 const roller=road?rollerEffects(scene,clips,animations):null;
 const meshes=[];
 scene.traverse(o=>{
  if(!o.isMesh)return;
  if(['ceramic','plasma','filament'].includes(o.material.name))o.userData.targetTone=o.material.name;
  meshes.push({o,gray:o.material});
 });
 const body=meshes.filter(({o})=>!o.userData.previewEffect);
 const sweep=roller?.sweep;
 const ink=inkPass(meshes,{position:new T.Vector3(-3,6,4)},{position:new T.Vector3(2,4,-4)},true,
  sweep?{...palette,...sweep.postPalette}:palette);
 const mixer=new T.AnimationMixer(scene);
 const camera=new T.OrthographicCamera(-1,1,1,-1,1,700);
 const jets=meshes.filter(({o})=>o.name.startsWith('Jet_'));
 let selected,action;
 function sample(key,t){
  if(selected!==key){
   mixer.stopAllAction();selected=key;
   const clip=animations.find(a=>a.name===key);
   action=clip?mixer.clipAction(clip).reset().setLoop(T.LoopOnce,1).play():null;
   if(action)action.clampWhenFinished=true;
  }
  if(action){
   action.paused=false;mixer.setTime(action.getClip().duration*t);
  }
 }
 // Include transplants that extend past the host's camera frame. Sample once
 // per clip, not every draw, and keep both panels at one scale throughout.
 const bounds=new Map();
 function fit(key,pitch){
  if(!bounds.has(key)){
   const corners=[],v=new T.Vector3();
   for(let f=0;f<=(key==='rest'?0:20);f++){
    sample(key,f/20);scene.updateMatrixWorld(true);
    for(const {o} of body){
     if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
     const {min,max}=o.geometry.boundingBox;
     for(let k=0;k<8;k++){
      v.set(k&1?max.x:min.x,k&2?max.y:min.y,k&4?max.z:min.z).applyMatrix4(o.matrixWorld);
      corners.push(Math.hypot(v.x,v.z),Math.abs(v.y-fieldFrame.centerY));
     }
    }
   }
   bounds.set(key,new Float32Array(corners));
  }
  const p=bounds.get(key),sin=Math.abs(Math.sin(pitch)),cos=Math.cos(pitch);
  let radius=0;
  for(let i=0;i<p.length;i+=2)radius=Math.max(radius,p[i],p[i]*sin+p[i+1]*cos);
  return Math.ceil(radius*2.07);
 }
 // Pan only when a tip leaves the safe area. Measure both panels together
 // in view space so a new loadout never shrinks or offsets one view alone.
 const box=new T.Box3(),matrix=new T.Matrix4();
 function measure(bounds,key,t,basis){
  sample(key,t);scene.updateMatrixWorld(true);
  for(const {o} of body){
   if(o.name.startsWith('Jet_')&&!jetsOn())continue;
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
   matrix.multiplyMatrices(basis,o.matrixWorld);
   bounds.union(box.copy(o.geometry.boundingBox).applyMatrix4(matrix));
  }
 }
 function draw(canvas,key,t,yaw,pitch,span,frame,pan){
  sample(key,t);
  animate?.(key,t);
  const small=mini(),size=small?fieldFrame.size:resolution;
  const grounded=!!roller?.floor&&!small&&!frame.focus;
  if(canvas.classList?.contains('grounded')!==grounded)canvas.classList?.toggle('grounded',grounded);
  roller?.animate(key,t,jetsOn()&&!small);
  for(const {o} of jets)o.visible=key!=='rest'&&jetsOn();
  const center=new T.Vector3(0,fieldFrame.centerY,0);
  if(pan)center.add(pan);
  if(!small&&!frame.focus&&roller?.sweep&&key==='attack')center.z-=roller.sweep.surge(t);
  // Follow the animated joint in each GLB, using the gallery's local offsets.
  const anchor=frame.focus&&scene.getObjectByName(frame.focus);
  if(anchor)anchor.localToWorld(center.fromArray(frame.offset));
  const c=Math.cos(pitch);
  camera.position.set(-Math.sin(yaw)*c,Math.sin(pitch),Math.cos(yaw)*c).multiplyScalar(280).add(center);
  camera.lookAt(center);camera.updateMatrixWorld();
  Object.assign(camera,{left:-span/2,right:span/2,top:span/2,bottom:-span/2});
  camera.updateProjectionMatrix();
  if(canvas.width!==size||canvas.height!==size)canvas.width=canvas.height=size;
  const render=ctx=>ink(renderer,scene,camera,ctx,size,small?fieldFrame.lines:lines);
  const cutting=sweep&&!small&&jetsOn()&&key==='attack';
  if(sweep)sweep.paint(canvas,render,cutting&&!frame.focus?t:0);
  else render(canvas.getContext('2d'));
  if(cutting)sweep.draw(canvas,camera,t,!frame.focus);
  if(!small&&!frame.focus)roller?.floor?.(canvas,camera,key,t,jetsOn());
 }
 function jointPosition(key,t,name){
  sample(key,t);
  return scene.getObjectByName(name).getWorldPosition(new T.Vector3());
 }
 return {draw,fit,measure,jointPosition,animations,count:body.length,dispose(){
  mixer.stopAllAction();mixer.uncacheRoot(scene);ink.dispose();
  for(const {o,gray} of meshes){o.geometry.dispose();gray.dispose()}
 }};
}

export function framing(samples,yaw,pitch,base){
  const basis=new T.Matrix4().makeRotationFromEuler(new T.Euler(-pitch,-yaw,0,'YXZ'));
  const view=basis.clone().setPosition(0,fieldFrame.centerY,0).invert(),bounds=new T.Box3();
  for(const [model,key,t] of samples)model.measure(bounds,key,t,view);
  const offset=k=>{
   const margin=base/2-7,min=bounds.min[k]+margin,max=bounds.max[k]-margin;
   return max>min?(min+max)/2:T.MathUtils.clamp(0,max,min);
  };
  return new T.Vector3(offset('x'),offset('y'),0).applyMatrix4(basis);
}
