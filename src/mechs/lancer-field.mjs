import {createMechRenderer,paintNames} from './mech-renderer.mjs';
import {tempestRenderer,seconds} from './tempest-model.mjs';
import {loadRegulus,playStrike} from './regulus.mjs';
import {DIRS,isRegulus} from '../battle/data.mjs';
import {dockBeamDirection} from '../battle/planning.mjs';
import {flightSegment} from '../effects/trial-flight.mjs';
import {boardProjection} from '../camera/board-projection.mjs';

const button=document.getElementById('lancer-toggle');
const field=new URLSearchParams(location.search).get('field');
const squad=field!=='lancer';
const paintPreview=field==='paint';
const previewMode=paintPreview||field==='squad'||field==='lancer';
// Keep the original finish in comparison labs. Live battles use booster paint.
let paintLevel=previewMode ? 0 : 1;
if(paintPreview){
 button.setAttribute('aria-label','피아 도색');
 button.replaceChildren();
 for(const [i,label] of paintNames.entries()){
  const option=document.createElement('button');
  option.dataset.look=String(i);
  option.textContent=label;
  button.append(option);
 }
}
if(field==='squad'){
 button.setAttribute('aria-label','편대 표현');
 button.querySelector('[data-look=detail]').textContent='픽셀 3D';
}
const {render,renderer}=createMechRenderer(squad,squad?tempestRenderer():null);
export const available=!!renderer;
button.hidden=!previewMode;
let look=renderer?'detail':'sprite';
let enabled=!!renderer;
let heroRig,loading;
export function canStrike(unit){
 return enabled&&heroRig&&isRegulus(unit)&&action?.event.id===unit.id;
}
export async function playLance(unit,target,impact,release){
 const motion=unit.moved?'rush':'thrust';
 await playStrike(heroRig.clips[motion],phase=>{
  action.strike={motion,target,phase};
  paint();
 },impact,release);
}
let action=null,frame=0,shown,ui;
const mounts=new Map();
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
export function setStyle(value){
 if(paintPreview){paintLevel=Number(value);return;}
 look=renderer?value:'sprite';
 enabled=look!=='sprite';
}
export function begin(event,state){
 if(state.units[event.id]&&(squad||state.units[event.id].type==='cannon')){
  action={event,start:performance.now(),fire:null};
 }
}
const reactions=new Map();
export function react(id,{type,duration,hold}){
 if(!enabled||reduced.matches)return;
 reactions.set(id,{motion:type==='defeat'?'down':'hit',start:performance.now()+hold,ms:duration-hold});
 paint();
}
export function end(){action=null;reactions.clear();}
export function fire(id){
 if(action?.event.id===id)action.fire=performance.now();
}
export function mount(id){return enabled?mounts.get(id):null;}
export function update(state,view){
 shown=state;
 ui=view;
 if(previewMode)for(const item of button.children){
  item.disabled=ui.busy||(!renderer&&item.dataset.look!=='sprite');
  item.setAttribute('aria-pressed',String(item.dataset.look===(paintPreview?String(paintLevel):look)));
 }
 document.body.classList.toggle('field-pixel',enabled&&look!=='normal');
 document.body.classList.toggle('field-3d',enabled);
 if(enabled)paint();
}
function drawUnit(sprite,unit,projection,clip,t,reaction){
 const detail=look==='detail';
 const event=action?.event.id===unit.id?action.event:null;
 const preview=unit.type==='cannon'&&unit.id===shown.selected&&dockBeamDirection(shown,ui,ui.aimLocked?ui.target:ui.hover);
 const aiming=!!(preview||event?.dir||['salvo','shot','bash','melee'].includes(event?.kind));
 const aim=event?.dir||preview||unit.facing;
 let [dx,dy]=DIRS[aim]||DIRS[unit.team==='ally'?'E':'W'];
 if(['salvo','shot','bash','melee'].includes(event?.kind)){
  dx=event.to.x-event.from.x;
  dy=event.to.y-event.from.y;
 }
 if(isRegulus(unit)&&clip===1&&ui.draftMotion?.id===unit.id){
  const leg=flightSegment(ui.draftMotion,t);
  dx=leg.dx;dy=leg.dy;t=leg.t;
 }
 const v=projection.vector(dx,dy);
 const pitch=projection.iso?ui.tilt*Math.PI/180:.28;
 const yaw=projection.iso?Math.atan2(-v.x,v.y/Math.sin(pitch)):aiming?Math.atan2(-dx,dy):(dx<0?1:-1)*1.23;
 const strike=event&&action.strike;
 if(isRegulus(unit)&&!heroRig){
  loading??=loadRegulus(renderer).then(rig=>{heroRig=rig;paint()}).catch(error=>console.warn('레귤루스 3D 준비 실패',error));
  return;
 }
 const signature=[reaction?.motion,unit.mech,strike?.motion,strike?.phase,paintLevel,unit.type,look,projection.iso,yaw,pitch,clip,t,unit.team,aiming].join('/');
 let canvas=sprite.querySelector('canvas');
 if(canvas?.dataset.pose===signature)return;
 if(!canvas){
  canvas=document.createElement('canvas');

  sprite.append(canvas);
 }
 canvas.dataset.pose=signature;
 canvas.classList.toggle('flight-model',detail&&projection.iso);
 if(isRegulus(unit)){
  const motion=reaction?.motion??strike?.motion??(clip===1?'boost':'hover');
  canvas.dataset.motion=motion;
  heroRig.draw(canvas,yaw,pitch,motion,reaction?.phase??strike?.phase??Math.max(0,t),strike?.target);
  return;
 }
 const point=render(canvas,{type:unit.type,team:unit.team,paint:paintLevel,look,yaw,pitch,clip,t,aiming,reaction});
 if(clip===1)return;
 const pos=mounts.get(unit.id)??{};
 pos.x=point.x*55;
 pos.y=-point.y*55;
 if(point.ports)pos.ports=point.ports.map(p=>({x:p.x*55,y:-p.y*55}));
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
   if(current?.event.kind==='salvo'){
    clip=3;t=Math.min(1,(now-current.start)/(seconds[3]*1000));active||=t<1;
   }else if(moving||motion&&now<motion.started+motion.duration){
    clip=1;
    t=moving ? .5 : (now-motion.started)/motion.duration;
    active=true;
   }else if(current?.fire!=null){
    clip=unit.type==='tempest'?2:3;
    t=Math.min(1,.22+(now-current.fire)/840);
    active||=t<1;
   }else if(current?.event.kind==='beam'){
    clip=2;
    t=Math.min(.4,(now-current.start)/660);
    active=true;
   }
  }
  const response=reactions.get(unit.id);
  let reaction;
  if(response&&!reduced.matches){
   t=Math.min(1,Math.max(0,(now-response.start)/response.ms));
   reaction={motion:response.motion,phase:t};
   if(t<1)active=true;
  }
  const selector=moving?'#fx .mech-sprite[data-mech='+(isRegulus(unit)?'regulus':unit.type)+']':'#board [data-unit="'+unit.id+'"] .mech-sprite';
  for(const sprite of document.querySelectorAll(selector))drawUnit(sprite,unit,projection,clip,t,reaction);
 }
 if(active)frame=requestAnimationFrame(paint);
}
