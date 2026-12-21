export const DRAG_THRESHOLD=6;
export const dragged=(start,point)=>Math.hypot(point.x-start.x,point.y-start.y)>=DRAG_THRESHOLD;
export function wheelFactor(delta,mode=0,pageHeight=800){
 const pixels=delta*(mode===1?16:mode===2?pageHeight:1);
 return Math.exp(-Math.max(-240,Math.min(240,pixels))*.0018);
}

// Pointer capture starts only after the drag threshold so an ordinary click stays intact.
export function installMapGestures({viewport,canPan,onStart,onEnd,onZoom}){
 let session=null,blockedClick=false,wheelFrame=0,wheelDelta=0,wheelAnchor=null;
 const flushWheel=()=>{
  if(wheelFrame)cancelAnimationFrame(wheelFrame);wheelFrame=0;
  const delta=wheelDelta;wheelDelta=0;if(delta)onZoom(wheelFactor(delta),wheelAnchor);
 };
 const finish=(event,cancelled=false)=>{
  if(!session||event.pointerId!==session.id)return;
  if(!cancelled)update(event);
  const ended=session;session=null;
  if(ended.moved||cancelled)blockedClick=true;
  viewport.classList.remove('map-dragging');
  if(viewport.hasPointerCapture(ended.id))viewport.releasePointerCapture(ended.id);
  onEnd?.(ended.moved);
 };
 const update=event=>{
  if(!session||event.pointerId!==session.id)return;
  const point={x:event.clientX,y:event.clientY};
  if(!session.moved&&dragged(session.start,point)){
   session.moved=true;blockedClick=true;
   try{viewport.setPointerCapture(session.id);}catch{/* A cancelled pointer is finished below. */}
   if(session.pan)viewport.classList.add('map-dragging');
   onStart?.();
  }
  if(!session.moved)return;
  event.preventDefault();
  if(session.pan){viewport.scrollLeft=session.left+session.start.x-point.x;viewport.scrollTop=session.top+session.start.y-point.y;}
 };
 // A fresh press is always a new intention, even if cancellation produced no click.
 window.addEventListener('pointerdown',()=>{if(!session){flushWheel();blockedClick=false;}},true);
 viewport.addEventListener('pointerdown',event=>{
  if(event.pointerType==='touch'||event.button!==0||!event.isPrimary||session)return;
  const r=viewport.getBoundingClientRect();
  if(event.clientX>=r.left+viewport.clientWidth||event.clientY>=r.top+viewport.clientHeight)return;
  session={id:event.pointerId,start:{x:event.clientX,y:event.clientY},left:viewport.scrollLeft,top:viewport.scrollTop,pan:canPan(event),moved:false};
 },true);
 window.addEventListener('pointermove',event=>{
  if(!session||event.pointerId!==session.id)return;
  if(!(event.buttons&1)){finish(event,true);return;}update(event);
 },{capture:true,passive:false});
 window.addEventListener('pointerup',event=>finish(event),true);
 window.addEventListener('pointercancel',event=>finish(event,true),true);
 viewport.addEventListener('lostpointercapture',event=>finish(event,true));
 window.addEventListener('blur',()=>{if(session)finish({pointerId:session.id},true);});
 window.addEventListener('keydown',event=>{
  if(!session||event.key!=='Escape')return;
  finish({pointerId:session.id},true);event.preventDefault();event.stopImmediatePropagation();
 },true);
 document.addEventListener('click',event=>{
  if(!blockedClick||event.detail===0)return;
  blockedClick=false;event.preventDefault();event.stopImmediatePropagation();
 },true);
 viewport.addEventListener('dragstart',event=>event.preventDefault());
 viewport.addEventListener('wheel',event=>{
  if(!event.deltaY)return;
  event.preventDefault();if(session)return;
  wheelDelta+=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?viewport.clientHeight:1);
  wheelAnchor={x:event.clientX,y:event.clientY};
  if(wheelFrame)return;
  wheelFrame=requestAnimationFrame(flushWheel);
 },{passive:false});
}
