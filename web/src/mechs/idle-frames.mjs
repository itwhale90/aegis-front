import {stopAngle} from '../camera/camera-motion.mjs';

// A cardinal facing offsets the camera yaw by an odd multiple of 45°.
// Use the exact eight resting angles plus in-betweens only while turning.
const tau=Math.PI*2;
const wrap=a=>((a%tau)+tau)%tau;
const stop=i=>wrap(stopAngle(i)*Math.PI/2-Math.PI/4);
const stops=Array.from({length:8},(_,i)=>stop(i));
const angles=[...stops];
for(const [i,start] of stops.entries()){
 const span=wrap(stop(i+1)-start),steps=Math.round(span/(Math.PI/18));
 for(let j=1;j<steps;j++)angles.push(wrap(start+span*j/steps));
}
export function idleYaw(yaw){
 const a=wrap(yaw);
 let best=0,min=Infinity;
 for(const angle of angles){
  const d=Math.abs(a-angle),distance=Math.min(d,tau-d);
  if(distance<min){min=distance;best=angle;}
 }
 return best>Math.PI?best-tau:best;
}

// Store only final raster images and model-local muzzle coordinates. Do not
// retain unit objects, live canvases, animation times or attack targets.
export function idleFrames(draw,canWarm){
 const frames=new Map(),pending=new Map(),queued=new Set();
 const limit=24*1024*1024;
 let bytes=0,scheduled=false;
 const key=(variant,yaw)=>variant+'/'+wrap(yaw).toFixed(7);
 function get(spec,yaw){
  const id=key(spec.variant,yaw);
  let entry=frames.get(id);
  if(entry)frames.delete(id);
  else{
   const canvas=document.createElement('canvas');
   pending.delete(id);
   const point=draw(canvas,spec,yaw);
   entry={canvas,point,bytes:canvas.width*canvas.height*4};
   bytes+=entry.bytes;
   while(bytes>limit&&frames.size){
    const oldest=frames.keys().next().value;
    bytes-=frames.get(oldest).bytes;
    frames.delete(oldest);
   }
  }
  frames.set(id,entry);
  return entry;
 }
 function schedule(){
  if(scheduled||!pending.size||!globalThis.requestIdleCallback)return;
  scheduled=true;
  requestIdleCallback(deadline=>{
   scheduled=false;
   if(!canWarm()||document.hidden)return;
   // Bound idle work even on a high-end GPU. Each miss can stall on readback.
   let budget=2;
   while(pending.size&&budget&&deadline.timeRemaining()>6){
    const [id,job]=pending.entries().next().value;
    pending.delete(id);
    if(!frames.has(id)){get(job.spec,job.yaw);budget--;}
   }
   schedule();
  });
 }
 function warm(spec){
  if(!globalThis.requestIdleCallback)return;
  if(!queued.has(spec.variant)){
   queued.add(spec.variant);
   if(queued.size>24){
    // Discard obsolete work when the player repeatedly changes the tilt.
    const oldest=queued.values().next().value;
    queued.delete(oldest);
    for(const angle of angles)pending.delete(key(oldest,angle));
   }
   for(const angle of angles){
    const id=key(spec.variant,angle);
    if(!frames.has(id))pending.set(id,{spec,yaw:angle>Math.PI?angle-tau:angle});
   }
  }
  schedule();
 }
 return {get,warm};
}
