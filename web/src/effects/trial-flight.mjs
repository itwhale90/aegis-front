import {distance,repositionPath,reachable} from '../../../core/battle/rules.mjs';
import {flightTime,flightPose} from './flight-motion.mjs';

// Trial validation may rewind to the turn origin. Only animate the visible trip.
export function trialLegs(s,id,result){
 const unit=s.units[id],dest=result.state.units[id];
 const events=result.events.filter(e=>e.kind==='move'||e.kind==='jump');
 if(!s.pendingMove||(!s.pendingMove.jump&&!events.some(e=>e.kind==='jump')&&events.length===1))return events;
 const current={...s,units:{...s.units,[id]:{...unit,travel:null,moved:false}}};
 const jumping=result.state.pendingMove?.jump;
 const travel=(kind,path)=>({kind,path});
 const start={x:unit.x,y:unit.y},end={x:dest.x,y:dest.y};
 const launches=reachable(current,id,true);
 const canJump=p=>launches.some(q=>!distance(p,q));
 if(jumping&&canJump(end))return [travel('jump',[start,end])];
 const via=jumping?result.state.pendingMove.path.at(-2):end;
 const finish=jumping?[travel('jump',[via,end])]:[];
 if(!distance(start,via))return finish;
 const path=repositionPath(current,unit,via,{visual:true});
 if(path.length>1)return [travel('move',path),...finish];
 if(canJump(via))return [travel('jump',[start,via]),...finish];
 // A ledge can make a return jump unavoidable. Join the two walk paths at
 // the old takeoff instead of replaying a detour through the starting tile.
 if(!s.pendingMove.jump)return events;
 const prev=s.pendingMove.path.at(-2);
 const back=travel('jump',[start,prev]);
 if(!distance(prev,via))return [back,...finish];
 const link=repositionPath(current,{...unit,...prev},via,{visual:true});
 return link.length>1?[back,travel('move',link),...finish]:events;
}

export const jumpTime=cells=>440+Math.min(3,cells)*80;
export function jumpSamples(cells){
 const peak=52+Math.min(cells,3)*10;
 return Array.from({length:25},(_,i)=>{
  const t=i/24,u=Math.max(0,Math.min(1,(t-.125)/.75));
  const lift=t<.125?-6*Math.sin(t*8*Math.PI):t>.875?-5*Math.sin((t-.875)*8*Math.PI):4*peak*u*(1-u);
  return {t,lift,distance:u*u*(3-2*u)};
 });
}

export function flyoverHeight(s,id,p){
 return Object.values(s.units).some(v=>v.id!==id&&v.team===s.units[id].team&&v.hp>0&&v.x===p.x&&v.y===p.y)?20:0;
}

export function trialMotion(s,id,result,delta,projection){
 const route=trialLegs(s,id,result);
 // A click while still flying replaces the remaining route. Trim waypoints
 // already passed instead of racing to the last requested destination first.
 const first=route[0];
 if(projection&&first?.kind==='move'&&Math.hypot(delta.dx,delta.dy)>1){
  const start=projection.point(first.path[0]);
  const gap=p=>{const q=projection.point(p);return Math.hypot(q.x-start.x-delta.dx,q.y-start.y-delta.dy);};
  let i=0;
  while(i<first.path.length-2&&gap(first.path[i+1])<gap(first.path[i]))i++;
  const anchor=projection.point(first.path[i]);
  delta={dx:delta.dx+start.x-anchor.x,dy:delta.dy+start.y-anchor.y};
  route[0]={...first,path:first.path.slice(i)};
 }
 const legs=route.map(e=>{
  const jump=e.kind==='jump',cells=jump?distance(e.path[0],e.path.at(-1)):e.path.length-1;
  const heights=jump?[]:e.path.map(p=>flyoverHeight(s,id,p));
  return {jump,path:e.path,heights,ms:jump?jumpTime(cells):flightTime(s.units[id].type,cells)};
 });
 return {id,...delta,legs,duration:legs.reduce((n,l)=>n+l.ms,0),started:performance.now()};
}

// Aim along the current segment and restart the booster cycle at takeoff.
const travelProgress=t=>flightPose(t,.24,.30).distance;
export function flightSegment(motion,phase){
 let elapsed=Math.max(0,phase)*motion.duration;
 for(const leg of motion.legs){
  if(elapsed>leg.ms&&leg!==motion.legs.at(-1)){elapsed-=leg.ms;continue}
  const {path}=leg,t=Math.min(1,elapsed/leg.ms),n=path.length-1;
  const i=leg.jump?0:Math.min(n-1,Math.floor(travelProgress(t)*n));
  return {dx:path[i+1].x-path[i].x,dy:path[i+1].y-path[i].y,t};
 }
}

export function projectFlight(motion,projection){
 const frames=[];
 let elapsed=0;
 for(const {path,jump,ms,heights=[]} of motion.legs){
  const points=path.map(p=>projection.point(p));
  if(!elapsed){points[0].x+=motion.dx;points[0].y+=motion.dy}
  const n=points.length-1;
  const samples=jump?jumpSamples(distance(path[0],path[n])):Array.from({length:8*n+1},(_,i)=>{
   const t=i/(8*n);return {t,distance:travelProgress(t),lift:0};
  });
  for(const {t,distance:d,lift} of samples){
   if(!t&&elapsed)continue;
   const index=Math.min(n-1,Math.floor(n*d)),a=points[index],b=points[index+1],u=n*d-index;
   const smooth=u*u*(3-2*u);
   const hop=(heights[index]||0)*(1-smooth)+(heights[index+1]||0)*smooth;
   frames.push({x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,lift:lift+hop,offset:(elapsed+t*ms)/motion.duration,
    heading:jump?Math.PI/2+(Math.atan2(b.y-a.y,b.x-a.x)-Math.PI/2)*Math.sin(Math.PI*t):Math.atan2(b.y-a.y,b.x-a.x),
    power:jump?Math.min(1,t*7,(1-t)*6):flightPose(t,.24,.30).power});
  }
  elapsed+=ms;
 }
 return frames;
}
