import {Vector3} from '../assets/three/three.module.min.js';
import {factoryBattle} from './stages.mjs';
import {flightPose,flightTime} from './flight-motion.mjs';
import {clips,sampleRegulus} from './regulus-motion.mjs';
import {bladePoint} from './regulus-strike.mjs';

// Only the local stage borrows a line unit's meter and selection marker.
// Regulus never enters the battle roster, pathfinder, damage rules or save data.
export const lane={start:3,launch:6,enemy:9,y:6};
export function formation(){
 const s=factoryBattle();
 const {start,y,enemy}=lane;
 const places={a1:[5,3],a2:[6,8],a3:[2,5],a4:[1,6],a5:[2,7],e1:[12,6],e2:[11,5],e3:[enemy,y],e4:[11,7]};
 s.units=Object.fromEntries(Object.entries(places).map(([id,[x,y]])=>[id,{...s.units[id],x,y}]));
 s.units.r15={...s.units.a3,id:'r15',name:'레귤루스',x:start,y};
 s.selected='r15';
 return s;
}
export const flightSeconds=flightTime('line',lane.launch-lane.start)/1000;
const ready=.45,launch=ready+flightSeconds+.30;
export const hitTime=launch+clips.rush.duration*clips.rush.peak;
export const endTime=launch+clips.rush.duration;
export const sequences={
 full:[0,endTime+.75],move:[0,launch],rush:[launch,endTime+.75]
};
export const markers={가속:ready+flightSeconds*.41,제동:ready+flightSeconds*.758,돌진:hitTime-.086,명중:hitTime,이탈:hitTime+.34};
export const pixelScale=.54;
const axis=new Vector3(0,1,0);
const clamp=x=>Math.max(0,Math.min(1,x));
function ease(t){const f=clamp(t);return f*f*(3-2*f)}

// Use the measured lance tip relative to the pelvis, not the full turntable
// displacement. Distance units here are board pixels before camera projection.
export function sortieRig(root,cell){
 const sample=(id,t)=>sampleRegulus(root,id,t,false,15);
 const contact=sample('rush',clips.rush.peak);
 const tip=bladePoint(root);
 const angle=-Math.atan2(tip.x,tip.z-contact.z);
 const strikeX=lane.enemy-Math.hypot(tip.x,tip.z-contact.z)*pixelScale/cell;
 const hold=contact.attack.hold;
 function frame(time){
  const after=time-hitTime;
  const dt=Math.max(0,after-hold);
  const moving=time>=ready&&time<ready+flightSeconds;
  const attacking=time>=launch&&time<=endTime;
  const id=moving?'boost':attacking?'rush':'hover';
  const phase=moving?(time-ready)/flightSeconds:attacking?(time-launch)/clips.rush.duration:
   time<ready?1+(time-ready)/clips.hover.duration:time>endTime?(time-endTime)/clips.hover.duration:0;
  const state=sample(id,phase);
  let x=lane.start;
  if(moving)x+=(lane.launch-lane.start)*flightPose(phase,.24,.30).distance;
  else if(time>=ready+flightSeconds)x=lane.launch;
  const wind=ease((after+.86)/.49);
  const dash=clamp(1+after/.33)**1.86;
  const release=ease(dt/.105),settle=ease((dt-.105)/.55);
  x+=-.13*wind+(strikeX-lane.launch+.13)*dash+.12*release+(lane.enemy-1-strikeX-.12)*settle;
  const turn=angle*wind*(1-ease((dt-.13)/.55));
  const recoil=ease(dt/.078)*(1-ease((dt-.12)/.27));
  const health=after>=0;
  const stage=time<ready?'부유':moving?(phase<.57?'가속':'제동'):after<-.33?'조준':
   after<0?'돌진':after<=hold?'명중':dt<.56?'이탈':'복귀';
  return {x,turn,stage,state,id,phase,recoil,health,after};
 }
 // Convert past positions into field space before replaying the blade arc.
 // This keeps the contact and the wake fixed when the chassis changes direction.
 function fieldPoint(p,f){
  const v=p.clone();v.z-=f.state.z??0;
  v.applyAxisAngle(axis,f.turn);v.z+=f.x*cell/pixelScale;
  return v;
 }
 function localPoint(p,f){
  const v=p.clone();v.z-=f.x*cell/pixelScale;
  v.applyAxisAngle(axis,-f.turn);v.z+=f.state.z??0;
  return v;
 }
 const path=[];
 for(let i=0;i<=48;i++){
  const seconds=.06+i*.01,f=frame(hitTime+seconds);
  path.push({seconds,tip:fieldPoint(bladePoint(root),f),inner:fieldPoint(bladePoint(root,66),f)});
 }
 const center=new Vector3(0,tip.y,lane.enemy*cell/pixelScale);
 const trail=f=>f.after>.09&&f.after<.48?path.map(p=>({
  seconds:p.seconds,tip:localPoint(p.tip,f),inner:localPoint(p.inner,f)
 })):[];
 return {frame,trail,fieldPoint,contact:f=>localPoint(center,f),height:tip.y,hold};
}
