export const DRAG_THRESHOLD=6;
export const dragged=(start,point)=>Math.hypot(point.x-start.x,point.y-start.y)>=DRAG_THRESHOLD;
export function wheelFactor(delta,mode=0,pageHeight=800){
 const pixels=delta*(mode===1?16:mode===2?pageHeight:1);
 return Math.exp(-Math.max(-240,Math.min(240,pixels))*.0018);
}

// Pointer capture starts only after the drag threshold so an ordinary click stays intact.
export function installMapGestures({viewport,canPan,onStart,onEnd,onZoom,onTwist}){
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
 const fingers=new Map();
 let pair=null,touchMoved=false,touchFrame=0;
 function measure(){
  const [a,b]=fingers.values();
  const dx=b.x-a.x,dy=b.y-a.y;
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(dx,dy),angle:Math.atan2(dy,dx)};
 }
 function transform(){
  cancelAnimationFrame(touchFrame);
  touchFrame=0;
  if(!pair||fingers.size!==2)return;
  const next=measure();
  if(Math.min(pair.distance,next.distance)>16){
   const delta=next.angle-pair.angle;
   const radians=Math.atan2(Math.sin(delta),Math.cos(delta));
   onTwist(radians*2/Math.PI,next.distance/pair.distance,pair);
  }
  viewport.scrollLeft+=pair.x-next.x;
  viewport.scrollTop+=pair.y-next.y;
  pair=next;
 }
 function startTouchMotion(){
  blockedClick=true;
  for(const id of fingers.keys()){
   if(!viewport.hasPointerCapture(id))viewport.setPointerCapture(id);
  }
  if(!touchMoved){touchMoved=true;onStart?.();}
 }
 viewport.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch')return;
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(fingers.size>1){
   startTouchMotion();
   pair=fingers.size===2?measure():null;
  }
 },true);
 window.addEventListener('pointermove',e=>{
  const last=fingers.get(e.pointerId);
  if(!last)return;
  const point={x:e.clientX,y:e.clientY};
  if(fingers.size===1){
   if(!touchMoved&&!dragged(last,point))return;
   if(!touchMoved)startTouchMotion();
   viewport.scrollLeft+=last.x-point.x;
   viewport.scrollTop+=last.y-point.y;
  }
  fingers.set(e.pointerId,point);
  if(pair&&!touchFrame)touchFrame=requestAnimationFrame(transform);
 },true);
 function releaseTouch(e){
  if(!fingers.has(e.pointerId))return;
  if(touchFrame)transform();
  fingers.delete(e.pointerId);
  pair=fingers.size===2?measure():null;
  if(e.type==='pointercancel')blockedClick=true;
  if(!fingers.size&&touchMoved){touchMoved=false;onEnd?.(true);}
 }
 window.addEventListener('pointerup',releaseTouch,true);
 window.addEventListener('pointercancel',releaseTouch,true);
 window.addEventListener('blur',()=>{
  fingers.clear();pair=null;
  if(touchMoved){touchMoved=false;onEnd?.(true);}
 });
 viewport.addEventListener('contextmenu',e=>{
  if(fingers.size||e.pointerType==='touch'){e.preventDefault();e.stopImmediatePropagation();}
 },true);
 // A fresh press is always a new intention, even if cancellation produced no click.
 window.addEventListener('pointerdown',()=>{if(!session&&!fingers.size){flushWheel();blockedClick=false;}},true);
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

export function installMapOrbit({viewport,enabled,anchorAt,onStart,onOrbit,onEnd,onRightClick}){
 let session=null,frame=0,suppress=false;
 const flush=()=>{
  if(frame)cancelAnimationFrame(frame);frame=0;
  if(!session?.moved)return;
  const dx=session.point.x-session.last.x,dy=session.point.y-session.last.y;
  session.last=session.point;
  if(dx||dy)onOrbit(dx/180,-dy*.24,session.anchor);
 };
 function finish(event,applyLast=false){
  if(!session||event&&event.pointerId!==session.id)return;
  if(applyLast){
   session.point={x:event.clientX,y:event.clientY};
   if(!session.moved&&dragged(session.start,session.point)){session.moved=true;onStart();}
  }
  flush();
  const {id,moved}=session;session=null;
  if(viewport.hasPointerCapture(id))viewport.releasePointerCapture(id);
  suppress=true;
  if(moved)onEnd();
  else if(applyLast&&onRightClick)onRightClick(event);
 }
 viewport.addEventListener('pointerdown',event=>{
  if(event.button!==2)return;
  suppress=false;
  if(!enabled()||session||!event.isPrimary)return;
  const r=viewport.getBoundingClientRect();
  if(event.clientX>=r.left+viewport.clientWidth||event.clientY>=r.top+viewport.clientHeight)return;
  const point={x:event.clientX,y:event.clientY};
  session={id:event.pointerId,start:point,last:point,point,anchor:anchorAt(event),moved:false};
 });
 window.addEventListener('pointermove',event=>{
  if(event.pointerId!==session?.id)return;
  if(!(event.buttons&2)){finish(event);return;}
  const point={x:event.clientX,y:event.clientY};
  if(!session.moved){
   if(!dragged(session.start,point))return;
   session.moved=true;viewport.setPointerCapture(event.pointerId);onStart();
  }
  event.preventDefault();session.point=point;
  if(!frame)frame=requestAnimationFrame(flush);
 },{capture:true,passive:false});
 window.addEventListener('pointerup',event=>finish(event,true),true);
 window.addEventListener('pointercancel',event=>finish(event),true);
 viewport.addEventListener('lostpointercapture',event=>finish(event));
 window.addEventListener('blur',()=>finish());
 viewport.addEventListener('contextmenu',event=>{
  if(!suppress&&!session)return;
  event.preventDefault();event.stopImmediatePropagation();suppress=false;
 },true);
 window.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||!session?.moved)return;
  finish();event.preventDefault();event.stopImmediatePropagation();
 },true);
}

export function installKeyboardCamera({viewport,enabled,canOrbit,onStart,onOrbit,onEnd}){
 const directions={KeyW:[0,-1],KeyA:[-1,0],KeyS:[0,1],KeyD:[1,0]};
 const turns={KeyQ:-1,KeyE:1};
 const pressed=new Set();
 let frame=0,last=0,nextTurn=0;
 function move(elapsed){
  let x=0,y=0,turn=0;
  for(const code of pressed){
   const [dx,dy]=directions[code]??[0,0];x+=dx;y+=dy;turn+=turns[code]??0;
  }
  if(turn&&canOrbit()&&performance.now()>=nextTurn){
   onOrbit(turn*.5);
   nextTurn=performance.now()+270;
  }
  x=Math.sign(x);y=Math.sign(y);
  const length=Math.hypot(x,y)||1;
  const distance=elapsed*.84;
  viewport.scrollLeft+=distance*x/length;viewport.scrollTop+=distance*y/length;
 }
 function stop(){
  pressed.clear();if(!frame)return;
  cancelAnimationFrame(frame);frame=0;onEnd();
 }
 function tick(now){
  if(!enabled()||!pressed.size){stop();return;}
  move(Math.max(0,Math.min(32,now-last)));last=now;
  frame=requestAnimationFrame(tick);
 }
 window.addEventListener('keydown',event=>{
  if(!(directions[event.code]||turns[event.code]&&canOrbit())||event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.isComposing||
     event.target.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])')||!enabled())return;
  event.preventDefault();
  if(pressed.has(event.code))return;
  pressed.add(event.code);
  if(turns[event.code]){onOrbit(turns[event.code]*.5);nextTurn=performance.now()+380;}
  if(frame)return;
  onStart();move(1000/30);last=performance.now();frame=requestAnimationFrame(tick);
 });
 window.addEventListener('keyup',event=>{pressed.delete(event.code);if(!pressed.size)stop();});
 window.addEventListener('blur',stop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
}
