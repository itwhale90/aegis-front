import * as T from '../../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../../assets/three/GLTFLoader.js';
import {flightPose,fieldFrame} from './humanoid.mjs';
import {inkPass} from './pixel-ink.mjs';

// Absolute phase sampling, common to the GLB bake, turntable and field.
export function sampleBody(root,id,t,peak){
 const wave=Math.sin(t*Math.PI*2),pulse=(at,w)=>Math.max(0,1-Math.abs(t-at)/w)**2;
 const speed=id==='boost'?Math.sin(Math.PI*t)**2:0;
 const brake=id==='boost'?pulse(.8,.2):0;
 const hit=id==='hit'?pulse(peak,.28):0,down=id==='down'?t*t:0;
 const aim=pulse(peak,.36);
 flightPose(root);
 const body=root.getObjectByName('waist').parent;
 const hip=root.getObjectByName('hipL').position.y;
 body.rotation.set(.135+.38*speed-.29*brake-.33*hit+.63*down,0,.24*hit-.4*down);
 body.position.set(0,-hip,0).applyQuaternion(body.quaternion)
  .add(new T.Vector3(0,hip+(id==='hover'?2.35*wave:3*speed-25*down),-9*hit));
 return {aim,speed,hit,down};
}

export function standardRig(clips,sample,palette,prepareField){
 async function setup(url,shared){
  const [{scene:root},{id:mechId,rig,frames=[]}]=await Promise.all([new GLTFLoader().loadAsync(url),
   fetch(new URL('../mech.json',url)).then(r=>r.json())]);
  const renderer=shared??new T.WebGLRenderer({alpha:true});
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,1,600);
  scene.add(root);
  const animateField=shared&&prepareField?.(root);
  const objects=[];
  root.traverse(o=>{if(o.isMesh)objects.push({o,gray:o.material})});
  const ink=inkPass(objects,{position:new T.Vector3(-3,6,4)},{position:new T.Vector3(2,4,-4)},true,palette,shared?undefined:mechId);
  // Animated digits move relative to the hand. Follow their local contact point.
  const socket=tip=>({
   mount:root.getObjectByName(tip?.node??rig.weapon),
   muzzle:tip?new T.Vector3(...tip.offset):new T.Vector3(...rig.tip).normalize().multiplyScalar(rig.length)
  });
  const primary=socket(rig.trackedTip);
  const tips=new Map(Object.entries(rig.trackedTips??{}).map(([clip,tip])=>[clip,socket(tip)]));
  // Inspection frames keep the focused subtree intact, including articulated digits.
  const isolates=new Map();
  if(!shared)for(const shot of frames.filter(v=>v.inspect&&v.focus)){
   const node=root.getObjectByName(shot.focus),meshes=new Set();
   node.traverse(o=>{if(o.isMesh)meshes.add(o)});
   isolates.set(shot,{node,meshes});
  }
  let isolated;
  const lunges=new WeakMap();
  const plumes=objects.filter(({o})=>o.name.startsWith('Jet_'));
  return {clips,frames,draw(canvas,yaw,pitch,id,t,target,team,showEffects=true,lines=fieldFrame.lines,shot){
   const n=shared?fieldFrame.size:canvas.width,span=shared?fieldFrame.span:shot?.clipSpan?.[id]??shot?.span??175;
   if(canvas.width!==n||canvas.height!==n)canvas.width=canvas.height=n;
   const center=new T.Vector3(0,fieldFrame.centerY,0);
   const isolate=isolates.get(shot);
   if(isolated!==isolate){
    for(const {o} of objects)o.visible=!isolate||isolate.meshes.has(o);
    isolated=isolate;
   }
   const pose=isolate?sample(root,'hover',0):sample(root,id,t);
   if(animateField){animateField(pose);root.updateMatrixWorld(true);}
   for(const {o} of plumes)o.visible=showEffects&&!isolate;
   if(isolate){
    new T.Box3().setFromObject(isolate.node,true).getCenter(center);
   }else if(shot?.focus){
    const anchor=root.getObjectByName(shot.focus);
    anchor.getWorldPosition(center);
    if(shot.offset)center.add(new T.Vector3(...shot.offset));
   }
   cam.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(280).add(center);
   cam.lookAt(center);cam.updateMatrixWorld(true);
   Object.assign(cam,{left:-span/2,right:span/2,top:span/2,bottom:-span/2});cam.updateProjectionMatrix();
   ink(renderer,scene,cam,canvas.getContext('2d'),n,lines);
   const {mount,muzzle}=tips.get(id)??primary;
   const v=mount.localToWorld(muzzle.clone()).project(cam);
   if(shared){
    canvas.style.transform='';
    if(target){
     const peak=clips[id].peak;
     // Measure reach once at contact. Following the moving fingertip on every
     // frame would pull the torso forward again when the fingers curl back.
     if(!lunges.has(target)){
      sample(root,id,peak);
      const end=mount.localToWorld(muzzle.clone()).project(cam);
      lunges.set(target,{x:target.x-end.x*n/2,y:target.y+end.y*n/2});
      sample(root,id,t);
     }
     const offset=lunges.get(target);
     const weight=T.MathUtils.smoothstep(t,peak-.21,peak)*(1-T.MathUtils.smoothstep(t,peak+.045,peak+.39));
     if(weight)canvas.style.transform='translate('+offset.x*weight+'px,'+offset.y*weight+'px)';
    }
   }
   // Field mounts use a 55-unit half span for the standard sprite.
   return {x:v.x*n/110,y:v.y*n/110};
  }};
 }
 return {createFieldRig:setup,async createView(canvas,url){
  const rig=await setup(url);
  return ({motion,phase,angle,lines,frame})=>{
   const shot=rig.frames.find(v=>v.id===frame);
   rig.draw(canvas,-angle,T.MathUtils.degToRad(shot?.pitch??0),motion,phase,null,null,true,lines,shot);
  };
 }};
}
