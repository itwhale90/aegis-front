// Exactly one transaction in flight. No live game state lives in the worker.
// Godot Web filesystem sync may still be pending on immediate reload.
const slot='aegis-front:godot-alpha2:v1';
window.readAlpha=()=>{try{return localStorage.getItem(slot)||''}catch{return ''}};
window.writeAlpha=data=>{try{localStorage.setItem(slot,data);return true}catch{return false}};
const storySlot='aegis-front:godot-alpha2:story:v1';
window.readStory=()=>{try{return localStorage.getItem(storySlot)||''}catch{return ''}};
window.writeStory=data=>{try{localStorage.setItem(storySlot,data);return true}catch{return false}};
let worker;
window.cancelOrder=()=>{worker?.terminate(); worker=null};
window.battleResult='';
window.sendOrder=payload=>{
 window.battleResult='';
 try{
  if(!worker){
   worker=new Worker('rules.js');
   worker.onmessage=e=>window.battleResult=e.data;
   worker.onerror=()=>{worker.terminate();worker=null;window.battleResult='{}'};
  }
  worker.postMessage(payload);
 }catch{window.battleResult='{}'}
};
window.mapResult='';
// The editor hands off a draft in the fragment. Never send it to the server.
try{
 const host=window.parent;
 const hash=host.location.hash;
 if(hash.startsWith('#map=')&&hash.length<3145728){
  const data=decodeURIComponent(hash.slice(5));
  host.history.replaceState(null,'',host.location.pathname+host.location.search);
  if(new TextEncoder().encode(data).length<=1048576)window.mapResult=data;
 }
}catch{/* An embedded field may have a cross-origin parent. */}
window.pickDesign=()=>{
 window.mapResult='';
 const file=document.createElement('input');
 file.type='file';
 file.accept='.json,application/json';
 file.onchange=async()=>{
  const map=file.files[0];
  if(!map)return;
  try{window.mapResult=map.size<=1048576?(await map.text()||'null'):'null'}
  catch{window.mapResult='null'}
 };
 file.click();
};
