// Opt-in clock for embedded previews. Never patch the browser's frame APIs:
// controls and async loading may need to finish even in a background tab.
const embedded=typeof window!=='undefined'&&window.parent!==window;
const pending=new Map();
let pausedAt=null,elapsed=0,serial=0;
export const previewActive=()=>pausedAt===null;
export const previewTime=()=>(pausedAt??performance.now())-elapsed;

function schedule(id,entry){
 entry.frame=requestAnimationFrame(now=>{
  pending.delete(id);
  entry.callback(now-elapsed);
 });
}
export function previewFrame(callback){
 if(!embedded)return requestAnimationFrame(callback);
 const id=++serial,entry={callback};
 pending.set(id,entry);
 if(previewActive())schedule(id,entry);
 return id;
}
export function cancelPreviewFrame(id){
 if(!embedded)return cancelAnimationFrame(id);
 const entry=pending.get(id);
 if(entry){
  cancelAnimationFrame(entry.frame);
  pending.delete(id);
 }
}

if(embedded)window.addEventListener('message',({source,origin,data})=>{
 if(source!==parent||origin!==location.origin||data?.type!=='studio:visibility'||typeof data.active!=='boolean')return;
 const {active}=data;
 if(active!==previewActive()){
  if(active){
   elapsed+=performance.now()-pausedAt;
   pausedAt=null;
   pending.forEach((entry,id)=>schedule(id,entry));
  }else{
   pausedAt=performance.now();
   for(const entry of pending.values())cancelAnimationFrame(entry.frame);
  }
  window.dispatchEvent(new Event('previewvisibilitychange'));
 }
 parent.postMessage({type:'studio:visibility-ack',active},origin);
});
