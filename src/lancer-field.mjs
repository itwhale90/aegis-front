import {makeEscort,poseEscort} from './escort-model.mjs';
import * as T from '../assets/three/three.module.min.js';
import {makeLancer,animateLancer} from './lancer-model.mjs';
import {DIRS} from './data.mjs';
import {dockBeamDirection} from './planning.mjs';
import {boardProjection} from './board-projection.mjs';

const button=document.getElementById('lancer-toggle');
button.hidden=false;
const standard=makeLancer(),retro=makeLancer({retro:true});
const squad=new URLSearchParams(location.search).get('field')==='squad';
const escorts={};
if(squad){
 button.setAttribute('aria-label','편대 표현');
 button.querySelector('[data-look=detail]').textContent='픽셀 3D';
 for(const type of ['line','shield','scout'])escorts[type]=makeEscort(type);
}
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
let look=renderer?'detail':'sprite';
let enabled=!!renderer;
let action=null,frame=0,shown,ui;
const mounts=new Map();
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
export function setStyle(value){
 look=renderer?value:'sprite';
 enabled=look!=='sprite';
}
export function begin(event,state){
 if(state.units[event.id]&&(squad||state.units[event.id].type==='cannon')){
  action={event,start:performance.now(),fire:null};
 }
}
export function end(){action=null;}
export function fire(id){
 if(action?.event.id===id)action.fire=performance.now();
}
export function mount(id){return enabled?mounts.get(id):null;}
export function update(state,view){
 shown=state;
 ui=view;
 for(const item of button.children){
  item.disabled=ui.busy||(!renderer&&item.dataset.look!=='sprite');
  item.setAttribute('aria-pressed',String(item.dataset.look===look));
 }
 document.body.classList.toggle('field-pixel',enabled&&look!=='normal');
 document.body.classList.toggle('field-3d',enabled);
 if(enabled)paint();
}
function drawUnit(sprite,unit,projection,clip,t){
 const detail=look==='detail';
 const escort=escorts[unit.type];
 const model=escort??(detail?retro:standard);
 const event=action?.event.id===unit.id?action.event:null;
 const preview=!escort&&unit.id===shown.selected&&dockBeamDirection(shown,ui,ui.hover);
 const aiming=!!(preview||event?.dir||['shot','bash','melee'].includes(event?.kind));
 const aim=event?.dir||preview||unit.facing;
 let [dx,dy]=DIRS[aim]||DIRS[unit.team==='ally'?'E':'W'];
 if(['shot','bash','melee'].includes(event?.kind)){
  dx=event.to.x-event.from.x;
  dy=event.to.y-event.from.y;
 }
 const v=projection.vector(dx,dy);
 const pitch=projection.iso?ui.tilt*Math.PI/180:.28;
 const yaw=projection.iso?Math.atan2(-v.x,v.y/Math.sin(pitch)):(dx<0?1:-1)*1.23;
 const signature=[look,projection.iso,yaw,pitch,clip,t,unit.team,aiming].join('/');
 let canvas=sprite.querySelector('canvas');
 if(canvas?.dataset.pose===signature)return;
 if(!canvas){
  canvas=document.createElement('canvas');

  sprite.append(canvas);
 }
 canvas.dataset.pose=signature;
 canvas.classList.toggle('flight-model',detail&&projection.iso);
 for(const entry of models)entry.root.visible=entry===model;
 if(escort)poseEscort(model,clip,t,aiming);
 else {
  animateLancer(model,clip,t);
  model.root.position.z=0;
  model.chest.position.y=detail ? .40 : .2;
  // In the flight variant, aim the whole chassis and keep the barrel parallel to it.
  model.hips.rotation.y=detail ? (aiming ? 0 : -.22) : -.16;
  model.turret.rotation.y=detail ? 0 : (aiming ? 0 : .32)-model.hips.rotation.y;
  model.gun.rotation.x=detail ? 0 : aiming ? -model.hips.rotation.x-model.chest.rotation.x : -.19;
 }
 if(detail){
  // Keep the recessed team lights readable after downsampling.
  model.glow.emissive.setHex(unit.team==='ally'?0x008aff:0xff230a);
 }else model.glow.emissive.setHex(unit.team==='ally'?0x188eff:0xff230a);
 model.glow.color.setHex(unit.team==='ally'?0x69e8ff:0xff684a);
 model.glow.emissiveIntensity=clip===2?1.9:detail?1.45:.85;
 const center=new T.Vector3(0,escort ? 1.65 : detail ? 1.73 : 2.28,0);
 camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(18).add(center);
 camera.zoom=escort ? .90 : detail ? .92 : 1;
 camera.updateProjectionMatrix();
 camera.lookAt(center);
 renderer.render(scene,camera);
 const size=look==='normal'?256:detail?104:80;
 if(canvas.width!==size)canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 ctx.clearRect(0,0,size,size);
 ctx.imageSmoothingQuality='high';
 ctx.drawImage(surface,0,0,size,size);
 if(size!==256)pixelFinish(ctx,size,look==='bold'||detail,detail);
 const point=model.muzzle.getWorldPosition(new T.Vector3()).project(camera);
 if(clip===1)return;
 const pos=mounts.get(unit.id)??{};
 pos.x=point.x*55;
 pos.y=-point.y*55;
 mounts.set(unit.id,pos);
}
function paint(){
 cancelAnimationFrame(frame);
 if(!enabled)return;
 const now=performance.now();
 const projection=boardProjection(shown,ui.view,ui.rotation,ui.tilt);
 let active=false;
 for(const unit of Object.values(shown.units)){
  if((!squad&&unit.type!=='cannon')||unit.hp<=0)continue;
  const current=action?.event.id===unit.id?action:null;
  const motion=ui.draftMotion?.id===unit.id?ui.draftMotion:null;
  const moving=['move','jump'].includes(current?.event.kind);
  let clip=0,t=0;
  if(!reduced.matches){
   if(moving||motion&&now<motion.started+motion.duration){
    clip=1;
    t=moving ? .5 : (now-motion.started)/motion.duration;
    active=true;
   }else if(current?.fire!=null){
    clip=3;
    t=Math.min(1,.22+(now-current.fire)/840);
    active=t<1;
   }else if(current?.event.kind==='beam'){
    clip=2;
    t=Math.min(.4,(now-current.start)/660);
    active=true;
   }
  }
  const selector=moving?'#fx .mech-sprite[data-mech='+unit.type+']':'#board [data-unit="'+unit.id+'"] .mech-sprite';
  for(const sprite of document.querySelectorAll(selector))drawUnit(sprite,unit,projection,clip,t);
 }
 if(active)frame=requestAnimationFrame(paint);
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
