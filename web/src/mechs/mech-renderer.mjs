import {makeEscort,poseEscort} from './escort-model.mjs';
import * as T from '../../../assets/three/three.module.min.js';
import {makeLancer,animateLancer} from './lancer-model.mjs';

export const paintNames=['현재','부분','확장','어깨만'];

export function createMechRenderer(squad,guest=null){
const standard=makeLancer(),retro=makeLancer({retro:true});
const escorts={};
if(squad){
 for(const type of ['line','shield','scout'])escorts[type]=makeEscort(type);
}
if(guest)escorts[guest.type]=guest.model;
const scene=new T.Scene();
const models=[standard,retro,...Object.values(escorts)];
for(const model of Object.values(escorts))scene.add(model.root);
const camera=new T.OrthographicCamera(-5,5,5,-5,.1,60);
const key=new T.DirectionalLight(0xffeee1,2.3);
key.position.set(-4,8,3);
scene.add(standard.root,retro.root,key,new T.HemisphereLight(0xfff1ff,0x907890,1.8));
const surface=document.createElement('canvas');
const context=surface.getContext('webgl2',{alpha:true,antialias:true});
const renderer=context?new T.WebGLRenderer({canvas:surface,context,alpha:true,antialias:true}):null;
renderer?.setSize(256,256,false);

// Swap whole armor panels without changing shared materials or the ink shells.
const panels=new Map();
const enamel={
 ally:new T.MeshStandardMaterial({color:0x297bc9,flatShading:true,roughness:.8}),
 enemy:new T.MeshStandardMaterial({color:0xd44335,flatShading:true,roughness:.8})
};
function paintArmor(model,team,level){
 if(!level&&!panels.has(model))return;
 if(!panels.has(model)){
  const parts=[];
  model.root.traverse(mesh=>{
   if(mesh.userData.paintLevel||mesh.userData.shoulder)parts.push({mesh,base:mesh.material});
  });
  panels.set(model,parts);
 }
 for(const {mesh,base} of panels.get(model)){
  const {shoulder,paintLevel}=mesh.userData;
  const tinted=shoulder ? level===2||level===3 : level!==3&&level>=paintLevel;
  mesh.material=tinted?enamel[team]:base;
 }
}

function render(canvas,{type,team='ally',look='detail',yaw,pitch,clip=0,t=0,aiming=false,aligned=false,paint=0,flightLean=null,detailSize=104,framing=null,reaction=null}){
 const detail=look==='detail'||look==='clean';
 const escort=escorts[type];
 const model=escort??(detail?retro:standard);
 paintArmor(model,team,paint);
 for(const entry of models)entry.root.visible=entry===model;
 const custom=guest&&model===guest.model;
 if(custom)guest.pose(model,clip,t);
 else if(escort)poseEscort(model,clip,t,aiming);
 else {
  animateLancer(model,clip,t);
  model.root.position.z=0;
  model.chest.position.y=detail ? .40 : .2;
  // In the flight variant, aim the whole chassis and keep the barrel parallel to it.
  model.hips.rotation.y=detail ? (aiming ? 0 : -.22) : -.16;
  model.turret.rotation.y=detail ? 0 : (aiming ? 0 : .32)-model.hips.rotation.y;
  model.gun.rotation.x=detail ? 0 : aiming ? -model.hips.rotation.x-model.chest.rotation.x : -.19;
 }
 if(!custom){
  if(detail){
   // Keep the recessed team lights readable after downsampling.
   model.glow.emissive.setHex(team==='ally'?0x008aff:0xff230a);
  }else model.glow.emissive.setHex(team==='ally'?0x188eff:0xff230a);
  model.glow.color.setHex(team==='ally'?0x69e8ff:0xff684a);
  model.glow.emissiveIntensity=clip===2?1.9:detail?1.45:.85;
 }
 if(aligned)model.hips.rotation.y=0;
 if(flightLean!==null)model.hips.rotation.x=flightLean-(custom?model.chest.rotation.x:0);
 const center=new T.Vector3(0,custom ? 0 : escort ? 1.65 : detail ? 1.73 : 2.28,0);
 camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(18).add(center);
 camera.zoom=framing??(escort ? .90 : detail ? .92 : 1);
 camera.updateProjectionMatrix();
 camera.lookAt(center);
 // Shared rigs must be restored before another unit of the same type renders.
 const hips=model.hips;
 const rest=reaction&&hips?{rotation:hips.rotation.clone(),y:hips.position.y}:null;
 if(rest){
  const down=reaction.motion==='down',t=reaction.phase;
  const recoil=Math.sin(Math.PI*Math.sqrt(t))*(1-t);
  hips.rotation.x+=-.46*recoil+(down?.59*t*t:0);
  hips.rotation.z+=.18*recoil+(down?.32*t:0);
  hips.position.y-=.17*recoil+(down?.48*t*t:0);
 }
 try{renderer.render(scene,camera);}
 finally{if(rest){hips.rotation.copy(rest.rotation);hips.position.y=rest.y;}}
 const size=(look==='normal'||look==='clean')?256:detail?detailSize:80;
 if(canvas.width!==size)canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 ctx.clearRect(0,0,size,size);
 ctx.imageSmoothingQuality='high';
 ctx.drawImage(surface,0,0,size,size);
 if(custom&&guest.finish)guest.finish(ctx,size);
 else if(size!==256)pixelFinish(ctx,size,look==='bold'||detail,detail);
 if(custom){
  if(clip?.outputs?.length)guest.preview(renderer,scene,camera,clip);
  return guest.project(camera);
 }
 const point=model.muzzle.getWorldPosition(new T.Vector3()).project(camera);
 return point;
}
return {render,renderer,available:!!renderer};
}

// Keep the coverage mask immutable so the outline grows by exactly one pixel.
const armor=[[23,15,30],[57,41,61],[96,73,95],[142,109,128],[183,148,155],[225,193,187],[255,233,211]];
const porcelain=[[21,13,29],[48,34,53],[80,58,80],[115,86,108],[150,115,134],[184,146,157],[213,177,173],[240,206,193],[255,232,216]];
function pixelFinish(ctx,size,bold,detail){
 const image=ctx.getImageData(0,0,size,size);
 const p=image.data;
 const alpha=new Uint8Array(size*size);
 for(let i=0;i<alpha.length;i++)alpha[i]=p[i*4+3];
 for(let j=0;j<alpha.length;j++){
  const i=j*4;
  if(alpha[j]<128){
   p[i+3]=0;
   if(!bold||!((j%size>0&&alpha[j-1]>=128)||(j%size<size-1&&alpha[j+1]>=128)||alpha[j-size]>=128||alpha[j+size]>=128))continue;
   p.set(armor[0],i);
  }else{
   const r=p[i],g=p[i+1],b=p[i+2];
   const light=(r+2*g+b)/4;
   if(detail&&b>r+16&&b>g+10){
    p.set(b>175?[126,203,255]:[68,108,174],i);
   }else if(detail&&Math.max(r,g,b)-Math.min(r,g,b)<72){
    p.set(porcelain[Math.min(8,Math.floor(Math.max(0,light-12)/27))],i);
   }else if(Math.max(r,g,b)-Math.min(r,g,b)<62){
    p.set(armor[Math.min(6,Math.floor(light/37))],i);
   }else{
    for(let k=i;k<i+3;k++)p[k]=Math.round(p[k]/32)*32;
   }
  }
  p[i+3]=255;
 }
 ctx.putImageData(image,0,0);
}
