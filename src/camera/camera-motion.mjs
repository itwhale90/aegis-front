import {boardProjection,normalizeRotation,clampTilt,DEFAULT_TILT} from './board-projection.mjs';

// A logical stop is 45°. Only the four axis-aligned stops get the 12° offset.
export const stopAngle=index=>index/2+(index%2?12/90:0);
export const snapAngle=value=>normalizeRotation(stopAngle(Math.round(normalizeRotation(value)*2)));

// One quarter-turn is 1. A small dead band prevents chatter near the midpoint.
export function turnAccumulator(){
 let pending=0;
 return delta=>{
  pending+=delta;
  const steps=Math.sign(pending)*Math.floor((Math.abs(pending)+.21)*2);
  if(!steps)return 0;
  pending-=steps*.5;
  return steps*.5;
 };
}

export function createCamera({ui,state,viewport,clampZoom,draw,finish}){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let motion=null,frame=0;
 const projection=()=>boardProjection(state(),ui.view,ui.rotation,ui.tilt);
 function tick(now){
  const m=motion;
  const progress=Math.min(1,Math.max(0,(now-m.start)/m.duration));
  const ease=m.softStart?progress*progress*(3-2*progress):1-(1-progress)**3;
  const lerp=(a,b)=>progress===1?b:a+(b-a)*ease;
  // Retain any pan applied by WASD or the moving midpoint of a pinch.
  m.x-=viewport.scrollLeft-m.left;
  m.y-=viewport.scrollTop-m.top;
  m.angle=lerp(m.from,m.to);
  ui.rotation=normalizeRotation(m.angle);
  ui.tilt=lerp(m.pitch,m.tilt);
  const p=projection(),point=p.ground(m.anchor.x,m.anchor.y);
  // At intermediate angles the map can be wider than either end of a turn.
  const current=m.follow?.(p);
  ui.cellSize=current?.zoom??lerp(m.size,m.zoom);
  ui.cameraMoving=progress<1;
  ui.cameraTurning=ui.cameraMoving&&m.from!==m.to;
  draw();
  const scale=ui.cellSize/80;
  if(m.frame){
   viewport.scrollLeft=current?.left??lerp(m.startLeft,m.frame.left);
   viewport.scrollTop=current?.top??lerp(m.startTop,m.frame.top);
  }else{
   viewport.scrollLeft=point.x*scale-m.x*(m.fit?1-ease:1);
   viewport.scrollTop=(point.y-m.anchor.z*p.verticalScale)*scale-m.y*(m.fit?1-ease:1);
  }
  m.left=viewport.scrollLeft;m.top=viewport.scrollTop;
  if(progress===1)motion=null;
  else frame=requestAnimationFrame(tick);
  finish();
 }
 function settle(){
  if(!motion)return;
  cancelAnimationFrame(frame);
  tick(Infinity);
 }
 function move({turn=0,pitch=0,anchor,zoom,fit=false,reset=false,framing=null}){
  const p=projection(),scale=ui.cellSize/80;
  const from=ui.rotation;
  // Retain queued steps even when crossing the 0° boundary.
  const remaining=motion?motion.to-motion.angle:0;
  const to=reset?Math.round(from/4)*4:stopAngle(Math.round((from+remaining+turn)*2));
  const tilt=reset?DEFAULT_TILT:clampTilt((motion?.tilt??ui.tilt)+pitch);
  const target=framing?.(boardProjection(state(),ui.view,to,tilt));
  const size=target?.zoom??clampZoom(zoom??motion?.zoom??ui.cellSize);
  if(!target&&!fit&&from===to&&tilt===ui.tilt&&size===ui.cellSize){
   cancelAnimationFrame(frame);motion=null;
   if(ui.cameraMoving){ui.cameraMoving=false;ui.cameraTurning=false;draw();}
   finish();return;
  }
  const left=viewport.scrollLeft,top=viewport.scrollTop;
  if(fit)anchor={...p.inverse(p.width/2,p.height/2),z:0};
  if(!anchor){
   const s=state(),unit=s.units[s.selected];
   const pivot=unit?.hp>0?unit:s.objective;
   const at=p.point(pivot);
   if(turn||reset){
    if(Math.abs(at.x*scale-left)<=viewport.clientWidth/2&&Math.abs(at.y*scale-top)<=viewport.clientHeight/2)
     anchor={x:pivot.x*80+40,y:pivot.y*80+40,z:p.lift(pivot.x,pivot.y)/p.verticalScale};
   }
   anchor??={...p.inverse(left/scale,top/scale),z:0};
  }
  const at=p.ground(anchor.x,anchor.y);
  const x=anchor.screenX===undefined?at.x*scale-left:anchor.screenX-viewport.clientWidth/2;
  const y=anchor.screenY===undefined?(at.y-anchor.z*p.verticalScale)*scale-top:anchor.screenY-viewport.clientHeight/2;
  cancelAnimationFrame(frame);
  motion={softStart:!motion&&from!==to,start:performance.now(),duration:from===to?155:240,from,to,angle:from,pitch:ui.tilt,tilt,size:ui.cellSize,zoom:size,anchor,left,top,x,y,fit,frame:target,follow:turn||pitch||reset?framing:null,startLeft:left,startTop:top};
  if(reduced.matches)settle();
  else frame=requestAnimationFrame(tick);
 }
 return {move,settle,get active(){return !!motion;},get zoom(){return motion?.zoom??ui.cellSize;}};
}
