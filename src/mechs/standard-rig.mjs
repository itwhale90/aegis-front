import * as T from '../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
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

export function standardRig(clips,sample,palette){
 async function setup(url,shared){
  const [{scene:root},{rig}]=await Promise.all([new GLTFLoader().loadAsync(url),
   fetch(new URL('../mech.json',url)).then(r=>r.json())]);
  const renderer=shared??new T.WebGLRenderer({alpha:true});
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,1,600);
  scene.add(root);
  const objects=[];
  root.traverse(o=>{if(o.isMesh)objects.push({o,gray:o.material})});
  const ink=inkPass(objects,{position:new T.Vector3(-3,6,4)},{position:new T.Vector3(2,4,-4)},true,palette);
  // Animated digits move relative to the hand. Follow their local contact point.
  const mount=root.getObjectByName(rig.trackedTip?.node??rig.weapon);
  const muzzle=rig.trackedTip?new T.Vector3(...rig.trackedTip.offset):new T.Vector3(...rig.tip).normalize().multiplyScalar(rig.length);
  const plumes=objects.filter(({o})=>o.name.startsWith('Jet_'));
  return {clips,draw(canvas,yaw,pitch,id,t,target,team,showEffects,lines=fieldFrame.lines){
   const n=shared?fieldFrame.size:canvas.width,span=shared?fieldFrame.span:175;
   if(canvas.width!==n||canvas.height!==n)canvas.width=canvas.height=n;
   const center=new T.Vector3(0,fieldFrame.centerY,0);
   sample(root,id,t);
   for(const {o} of plumes)o.visible=showEffects;
   cam.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(280).add(center);
   cam.lookAt(center);cam.updateMatrixWorld(true);
   Object.assign(cam,{left:-span/2,right:span/2,top:span/2,bottom:-span/2});cam.updateProjectionMatrix();
   ink(renderer,scene,cam,canvas.getContext('2d'),n,lines);
   const v=mount.localToWorld(muzzle.clone()).project(cam);
   if(shared){
    const weight=target?Math.max(0,1-Math.abs(t-clips[id].peak)/.14):0;
    canvas.style.transform=weight?'translate('+((target.x-v.x*n/2)*weight)+'px,'+((target.y+v.y*n/2)*weight)+'px)':'';
   }
   // Field mounts use a 55-unit half span for the standard sprite.
   return {x:v.x*n/110,y:v.y*n/110};
  }};
 }
 return {createFieldRig:setup,async createView(canvas,url){
  const rig=await setup(url);
  return ({motion,phase,angle,lines})=>rig.draw(canvas,-angle,0,motion,phase,null,null,true,lines);
 }};
}
