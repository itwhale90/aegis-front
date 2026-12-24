import * as T from '../assets/three/three.module.min.js';
import {makeLancer,animateLancer} from './lancer-model.mjs';
import {DIRS} from './data.mjs';
import {dockBeamDirection} from './planning.mjs';
import {boardProjection} from './board-projection.mjs';

const button=document.getElementById('lancer-toggle');
button.hidden=false;
const model=makeLancer();
const scene=new T.Scene();
const camera=new T.OrthographicCamera(-5,5,5,-5,.1,60);
const key=new T.DirectionalLight(0xffeee1,2.3);
key.position.set(-4,8,3);
scene.add(model.root,key,new T.HemisphereLight(0xfff1ff,0x907890,1.8));
const surface=document.createElement('canvas');
const context=surface.getContext('webgl2',{alpha:true,antialias:true});
const renderer=context?new T.WebGLRenderer({canvas:surface,context,alpha:true,antialias:true}):null;
renderer?.setSize(256,256,false);
let enabled=!!renderer;
if(!enabled){
 button.textContent='3D 지원 필요';
 button.disabled=true;
}
let action=null,frame=0,shown,ui;
const mounts=new Map();
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
export function toggle(){
 enabled=!enabled;
 button.textContent=enabled?'랜서 3D':'랜서 2D';
 button.setAttribute('aria-pressed',String(enabled));
}
export function begin(event,state){
 if(state.units[event.id]?.type==='cannon'){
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
 button.disabled=ui.busy||!renderer;
 document.body.classList.toggle('field-3d',enabled);
 if(enabled)paint();
}
function drawUnit(sprite,unit,projection,clip,t){
 const event=action?.event.id===unit.id?action.event:null;
 const preview=unit.id===shown.selected&&dockBeamDirection(shown,ui,ui.hover);
 const aiming=!!(preview||event?.dir||event?.kind==='shot');
 const aim=event?.dir||preview||unit.facing;
 let [dx,dy]=DIRS[aim]||DIRS[unit.team==='ally'?'E':'W'];
 if(event?.kind==='shot'){
  dx=event.to.x-event.from.x;
  dy=event.to.y-event.from.y;
 }
 const v=projection.vector(dx,dy);
 const pitch=projection.iso?ui.tilt*Math.PI/180:.28;
 const yaw=projection.iso?Math.atan2(-v.x,v.y/Math.sin(pitch)):(dx<0?1:-1)*1.23;
 const signature=[yaw,pitch,clip,t,unit.team,aiming].join('/');
 let canvas=sprite.querySelector('canvas');
 if(canvas?.dataset.pose===signature)return;
 if(!canvas){
  canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  sprite.append(canvas);
 }
 canvas.dataset.pose=signature;
 animateLancer(model,clip,t);
 model.turret.rotation.y=aiming?0:.32;
 model.gun.rotation.x=aiming?0:-.19;
 model.root.position.z=0;
 model.hips.rotation.y=-.16;
 model.turret.rotation.y+=.16;
 if(aiming)model.gun.rotation.x-=model.hips.rotation.x+model.chest.rotation.x;
 model.glow.emissive.setHex(unit.team==='ally'?0x188eff:0xff230a);
 model.glow.color.setHex(unit.team==='ally'?0x69e8ff:0xff684a);
 model.glow.emissiveIntensity=clip===2?1.9:.85;
 const center=new T.Vector3(0,2.28,0);
 camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(18).add(center);
 camera.lookAt(center);
 renderer.render(scene,camera);
 const ctx=canvas.getContext('2d');
 ctx.clearRect(0,0,256,256);
 ctx.drawImage(surface,0,0);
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
  if(unit.type!=='cannon'||unit.hp<=0)continue;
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
  const selector=moving?'#fx .mech-sprite[data-mech=cannon]':'#board [data-unit="'+unit.id+'"] .mech-sprite';
  for(const sprite of document.querySelectorAll(selector))drawUnit(sprite,unit,projection,clip,t);
 }
 if(active)frame=requestAnimationFrame(paint);
}

