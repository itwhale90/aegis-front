import {createMechRenderer,paintNames} from './mech-renderer.mjs';
import {tempestRenderer,seconds} from './tempest-model.mjs';
import {loadField,playStrike,rangedPhase} from './package-field.mjs';
import {packaged} from '../../../core/battle/roster.mjs';
import {DIRS,chassis} from '../../../core/battle/data.mjs';
import {dockBeamDirection} from '../../../core/battle/planning.mjs';
import {idleFrames,idleYaw} from './idle-frames.mjs';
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
const rigs=new Map(),loading=new Set();
export function canStrike(unit){
 const model=packaged(unit);
 return enabled&&model?.strike&&rigs.has(model.id)&&action?.event.id===unit.id;
}
export async function playLance(unit,target,impact,release,leadContact){
 const model=packaged(unit),heroRig=rigs.get(model.id);
 const combo=action.event.bonus&&model.actions?.combo;
 const motion=combo||unit.moved&&model.movingStrike||model.strike;
 await playStrike(heroRig.clips[motion],phase=>{
  action.strike={motion,target,phase};
  paint();
 },impact,release,action.speed,combo?leadContact:null);
}
let action=null,frame=0,shown,ui;
const viewport=document.getElementById('map-viewport');
const idle=idleFrames((canvas,spec,yaw)=>{
 if(spec.modelId)return rigs.get(spec.modelId).draw(canvas,yaw,spec.pitch,spec.pose,spec.phase,null,spec.team);
 return render(canvas,{...spec,yaw,clip:0,t:0,aiming:false});
},()=>enabled&&ui&&!ui.busy&&!ui.cameraMoving&&!ui.pointerHeld&&!action&&
 (!ui.draftMotion||performance.now()>=ui.draftMotion.started+ui.draftMotion.duration));
let culled=false;
export function refreshVisible(){
 if(culled&&enabled&&!ui?.cameraMoving)paint();
}
const mounts=new Map();
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
export function setStyle(value){
 if(paintPreview){paintLevel=Number(value);return;}
 look=renderer?value:'sprite';
 enabled=look!=='sprite';
}
export function begin(event,state,speed=1){
 if(state.units[event.id]&&(squad||state.units[event.id].type==='cannon')){
  action={event,speed,start:performance.now(),fire:null};
 }
}
const reactions=new Map();
export function react(id,{type,duration,hold}){
 if(!enabled||reduced.matches)return;
 const speed=action?.speed??1;
 const victim=shown.units[id],event=action?.event;
 const blocked=victim?.guarding||type==='blocked'||(event?.protectedId&&event.targetId===id)||
  event?.hits?.some(h=>h.id===id&&h.blocked);
 const block=blocked&&packaged(victim)?.actions?.block;
 reactions.set(id,{motion:type==='defeat'?'down':block||'hit',start:performance.now()+hold/speed,ms:(duration-hold)/speed});
 paint();
}
export async function deployGuard(unit){
 const motion=packaged(unit)?.actions?.shield;
 if(!motion||!canStrike(unit)||reduced.matches)return;
 const current=action,peak=rigs.get(unit.mech).clips[motion].peak;
 const start=performance.now();
 while(action===current){
  const phase=Math.min(peak,(performance.now()-start)*current.speed/790);
  current.strike={motion,phase};
  paint();
  if(phase===peak)break;
  await new Promise(requestAnimationFrame);
 }
}
export function end(){action=null;reactions.clear();}
export function prepareFire(id,windup,interval){
 if(action?.event.id!==id||!enabled||reduced.matches)return;
 const model=packaged(shown.units[id]);
 const clip=rigs.get(model?.id)?.clips[model.actions?.[action.event.kind]??model.strike];
 if(!clip?.shots)return;
 action.start=performance.now();
 action.ranged={shots:clip.shots,round:-1,windup,interval,recovery:action.event.kind==='beam'?740:300};
 paint();
 return true;
}
export function fire(id){
 if(action?.event.id!==id)return;
 action.fire=performance.now();
 if(action.ranged){
  const r=action.ranged;
  r.round=Math.min(r.round+1,r.shots.length-1);
  paint();
 }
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
 const hero=packaged(unit),heroRig=hero&&rigs.get(hero.id);
 if(hero&&clip===1&&ui.draftMotion?.id===unit.id){
  const leg=flightSegment(ui.draftMotion,t);
  dx=leg.dx;dy=leg.dy;t=leg.t;
 }
 const v=projection.vector(dx,dy);
 const pitch=projection.iso?ui.tilt*Math.PI/180:.28;
 let yaw=projection.iso?Math.atan2(-v.x,v.y/Math.sin(pitch)):aiming?Math.atan2(-dx,dy):(dx<0?1:-1)*1.23;
 const strike=event&&action.strike;
 if(hero&&!heroRig){
  if(!loading.has(hero.id)){
   loading.add(hero.id);
   loadField(hero,renderer).then(rig=>{rigs.set(hero.id,rig);paint()})
    .catch(error=>console.warn(hero.name+' 3D 준비 실패',error));
  }
  return;
 }
 const resting=!event&&!reaction&&!clip&&!aiming;
 if(resting&&projection.iso&&ui.cameraTurning)yaw=idleYaw(yaw);
 const pose=unit.guarding&&hero?.actions?.shield||'hover';
 const phase=pose==='hover'?0:heroRig.clips[pose].peak;
 const signature=[pose,reaction?.motion,unit.mech,strike?.motion,strike?.phase,paintLevel,unit.type,look,projection.iso,yaw,pitch,clip,t,unit.team,aiming].join('/');
 let canvas=sprite.querySelector('canvas');
 const spec=resting&&{pose,phase,variant:[pose,hero?.id??unit.type,unit.team,look,paintLevel,pitch].join('/'),
  type:unit.type,team:unit.team,look,paint:paintLevel,pitch,modelId:hero?.id};
 if(resting&&projection.iso&&!ui.cameraMoving&&!ui.busy&&!ui.pointerHeld&&look==='detail')idle.warm(spec);
 if(canvas?.dataset.pose===signature)return;
 if(!canvas){
  canvas=document.createElement('canvas');
  sprite.append(canvas);
 }
 canvas.dataset.pose=signature;
 canvas.classList.toggle('flight-model',detail&&projection.iso);
 let point;
 if(resting){
  const entry=idle.get(spec,yaw),source=entry.canvas;
  if(canvas.width!==source.width||canvas.height!==source.height){
   canvas.width=source.width;canvas.height=source.height;
  }
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(source,0,0);
  if(hero){canvas.dataset.motion=pose;canvas.style.transform='';}
  point=entry.point;
 }else if(hero){
  const firing=event&&aiming&&clip>=2&&(hero.actions?.[event.kind]??hero.strike);
  const motion=reaction?.motion??strike?.motion??(clip===1?'boost':firing||pose);
  canvas.dataset.motion=motion;
  point=heroRig.draw(canvas,yaw,pitch,motion,reaction?.phase??strike?.phase??(motion===pose?phase:Math.max(0,t)),strike?.target,unit.team);
 }
 else point=render(canvas,{type:unit.type,team:unit.team,paint:paintLevel,look,yaw,pitch,clip,t,aiming,reaction});
 if(clip===1||!point){mounts.delete(unit.id);return;}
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
 // The stage padding places the viewport centre at (scrollLeft, scrollTop).
 // Leave a full sprite of overscan so panning never reveals a stale pose.
 const scale=ui.cellSize/80,margin=128*scale+20;
 const left=viewport.scrollLeft,top=viewport.scrollTop;
 const halfW=viewport.clientWidth/2+margin,halfH=viewport.clientHeight/2+margin;
 culled=false;
 let active=false;
 for(const actor of Object.values(shown.units)){
  const unit=packaged(actor)||chassis(actor.type)===actor.type?actor:{...actor,type:chassis(actor.type)};
  if((!squad&&unit.type!=='cannon')||unit.hp<=0)continue;
  const current=action?.event.id===unit.id?action:null;
  const motion=ui.draftMotion?.id===unit.id?ui.draftMotion:null;
  const moving=['move','jump'].includes(current?.event.kind);
  let clip=0,t=0;
  if(!reduced.matches){
   if(current?.event.kind==='salvo'){
    clip=3;t=Math.min(1,(now-current.start)*current.speed/(seconds[3]*1000));active||=t<1;
   }else if(moving||motion&&now<motion.started+motion.duration){
    clip=1;
    t=moving ? .5 : (now-motion.started)/motion.duration;
    active=true;
   }else if(current?.ranged){
    clip=current.event.kind==='beam'?2:3;
    t=rangedPhase(current,now);
    active||=t<1;
   }else if(current?.fire!=null){
    clip=unit.type==='tempest'?2:3;
    t=Math.min(1,.22+(now-current.fire)*current.speed/840);
    active||=t<1;
   }else if(current?.event.kind==='beam'){
    clip=2;
    t=Math.min(.4,(now-current.start)*current.speed/660);
    active=true;
   }
  }
  const response=reactions.get(unit.id);
  let reaction;
  if(response&&!reduced.matches){
   t=Math.min(1,Math.max(0,(now-response.start)/response.ms));
   // Keep the plates closed through the hit if guard was already raised.
   const block=packaged(unit)?.actions?.block;
   const phase=block&&response.motion===block?(unit.guarding ? .49+.19*t:.49+.51*t):t;
   reaction={motion:response.motion,phase};
   if(t<1)active=true;
  }
  if(!current&&!clip&&!reaction&&unit.id!==shown.selected){
   const at=projection.point(unit);
   if(Math.abs(at.x*scale-left)>halfW||Math.abs(at.y*scale-top)>halfH){
    culled=true;continue;
   }
  }
  const selector=moving?'#fx .mech-sprite[data-mech='+JSON.stringify(packaged(unit)?.id??unit.type)+']':'#board [data-unit="'+unit.id+'"] .mech-sprite';
  for(const sprite of document.querySelectorAll(selector))drawUnit(sprite,unit,projection,clip,t,reaction);
 }
 if(active)frame=requestAnimationFrame(paint);
}
