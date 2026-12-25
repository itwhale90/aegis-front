import {structures} from './tile-links.mjs';
import {terrain,key,elevationAt,mapOf} from './stages.mjs';
import {DIRS} from '../battle/data.mjs';

export function buildingAt(s,x,y){
 return !!mapOf(s).tiles&&Number.isInteger(x)&&Number.isInteger(y)&&structures.includes(terrain(x,y,s));
}
export const solid=t=>structures.includes(t)||t==='tank';
export const blocked=t=>solid(t)||t==='furnace';
export const fireCost=(s,path)=>path.slice(1).filter(p=>terrain(p.x,p.y,s)==='fire').length;

export function walkRange(s,u,limit,occupied){
 const best=new Map(), queue=[{x:u.x,y:u.y,d:0,path:[{x:u.x,y:u.y}],burn:0}];
 const {width,height}=mapOf(s);
 while(queue.length){
  queue.sort((a,b)=>a.d-b.d||a.burn-b.burn);
  const p=queue.shift();
  if(best.has(key(p.x,p.y)))continue;
  best.set(key(p.x,p.y),p);
  if(p.d>=limit)continue;
  for(const [dx,dy] of Object.values(DIRS)){
   const x=p.x+dx,y=p.y+dy;
   if(x<0||x>=width||y<0||y>=height||best.has(key(x,y))||occupied.has(key(x,y)))continue;
   const t=terrain(x,y,s),rise=elevationAt(s,x,y)-elevationAt(s,p.x,p.y);
   const d=p.d+(t==='rubble'?2:1),burn=p.burn+Number(t==='fire');
   if(blocked(t)||rise>1||rise< -2||d>limit||burn>=u.hp+(u.shieldHp??0))continue;
   queue.push({x,y,d,burn,path:[...p.path,{x,y}]});
  }
 }
 best.delete(key(u.x,u.y));
 return [...best.values()];
}

export function forcedStep(s,t,x,y,blocker){
 const tile=terrain(x,y,s),drop=elevationAt(s,t.x,t.y)-elevationAt(s,x,y);
 if(solid(tile)||blocker||drop< -1)return {extra:1,collision:{x,y,kind:blocker?'unit':drop< -1?'ledge':'wreck',damage:1,...(blocker?{targetId:blocker.id}:{})}};
 if(tile==='furnace')return {pushTo:{x,y},fatal:true,extra:0};
 return {pushTo:{x,y},extra:Math.max(0,drop-2)+Number(tile==='fire')};
}

export function fuelBlast(s,cells,hits){
 const tanks=cells.filter(c=>terrain(c.x,c.y,s)==='tank');
 if(!tanks.length)return {};
 const splash=new Map(),{width,height}=mapOf(s);
 for(const tank of tanks)for(const [dx,dy] of Object.values(DIRS)){
  const x=tank.x+dx,y=tank.y+dy,k=key(x,y);
  if(x<0||x>=width||y<0||y>=height)continue;
  splash.set(k,(splash.get(k)??0)+2);
  if(!cells.some(p=>p.x===x&&p.y===y))cells.push({x,y});
 }
 for(const u of Object.values(s.units)){
  const damage=splash.get(key(u.x,u.y));
  if(!damage||u.hp<=0)continue;
  const hit=hits.find(h=>h.id===u.id);
  if(hit)hit.damage+=damage;
  else hits.push({id:u.id,damage});
 }
 return {tanks};
}
