import {alive,at,shot,traceBeam,moveOptions,moveBase} from './rules.mjs';

export function suggestAttack(s,id,targetId,suppress=false){
 const u=s.units[id],target=s.units[targetId];
 if(!u||u.acted||!target||target.team===u.team||target.hp<=0)return null;
 const base=moveBase(s,id),options=moveOptions(s,id);
 if(!options.length)options.push({x:u.x,y:u.y,d:0,path:[{x:u.x,y:u.y}]});
 for(const p of options.sort((a,b)=>a.d-b.d||a.y-b.y||a.x-b.x)){
  const projected={...base,units:{...base.units,[id]:{...base.units[id],x:p.x,y:p.y}}};
  const hit=shot(projected,id,targetId,suppress);if(hit)return {...p,hit};
 }return null;
}
export function aimDirection(u,p){
 const dx=p.x-u.x,dy=p.y-u.y;
 if(!dx&&!dy)return null;
 return Math.abs(dx)>=Math.abs(dy)?dx>0?'E':'W':dy>0?'S':'N';
}
export function directionFor(s,ui){
 const u=s.units[s.selected];
 return u&&!ui.aimLocked&&ui.hover&&['beam','shield'].includes(s.mode)?aimDirection(u,ui.hover)||ui.dir:ui.dir;
}
// Only announced beam attacks are forecast, in the same order as the enemy AI.
export function shieldForecast(s,id,dir){
 const proposed=structuredClone(s),baseline=structuredClone(s);
 proposed.units[id].shield={dir,charge:2};baseline.units[id].shield=null;
 const protectedIds=new Set(),paths=[];let blocks=0;
 for(const e of alive(s).filter(u=>u.team==='enemy'&&u.type==='cannon')){
  const before=traceBeam(baseline,e.id,'W'),after=traceBeam(proposed,e.id,'W');
  if(after.stop?.id===id){
   blocks++;for(const h of before.hits)if(h.id!==id&&s.units[h.id].team==='ally'&&!h.blocked)protectedIds.add(h.id);
   const shield=proposed.units[id].shield;if(shield&&--shield.charge===0)proposed.units[id].shield=null;
  }
  paths.push({id:e.id,...after});
 }
 return {blocks,charge:Math.max(0,2-blocks),protectedIds:[...protectedIds],paths};
}
export function preview(s,ui){
 const u=s.units[s.selected];if(!u||u.hp<=0)return {dir:ui.dir};
 const dir=directionFor(s,ui),target=ui.target&&at(s,ui.target.x,ui.target.y);
 return {dir,target,hit:['attack','suppress'].includes(s.mode)&&target?shot(s,u.id,target.id,s.mode==='suppress'):null,
  beam:s.mode==='beam'?traceBeam(s,u.id,dir):null,
  shield:s.mode==='shield'?shieldForecast(s,u.id,dir):null};
}
export function cancelLevel(s,ui){
 if(ui.inspect)return 'inspect';
 if(ui.target||ui.aimLocked)return 'target';
 if(s.mode!=='move')return 'mode';
 if(s.pendingMove?.id===s.selected)return 'move';
 return s.selected?'selection':null;
}
export const cancelLabel=(s,ui)=>({inspect:'정보 닫기',target:'대상 취소',mode:'행동 취소',move:'이동 취소',selection:'선택 해제'})[cancelLevel(s,ui)]||'취소';
