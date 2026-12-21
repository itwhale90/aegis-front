import {alive} from './rules.mjs';

export const readyUnits=s=>alive(s).filter(u=>u.team==='ally'&&!u.acted);
export function nextReady(s,afterId=null){
 if(s.outcome||s.phase!=='player')return null;
 const roster=Object.values(s.units).filter(u=>u.team==='ally');
 const ready=new Set(readyUnits(s).map(u=>u.id));
 const start=afterId?roster.findIndex(u=>u.id===afterId):-1;
 for(let n=1;n<=roster.length;n++){
  const u=roster[(start+n+roster.length)%roster.length];
  if(ready.has(u.id))return u.id;
 }return null;
}
export function automaticSelection(before,after){
 if(after.outcome)return null;
 const actor=before.units[before.selected];
 if(actor?.team==='ally'&&!actor.acted&&after.units[actor.id]?.acted)return nextReady(after,actor.id);
 if(before.turn!==after.turn)return nextReady(after);
 return null;
}
export function needsFocus(rect,viewport,padding=0){
 return rect.x<padding||rect.y<padding||rect.x+rect.width>viewport.width-padding||rect.y+rect.height>viewport.height-padding;
}
export function focusIfOutside(id){
 const node=id&&document.querySelector(`[data-unit="${id}"]`);if(!node)return false;
 const rect=node.getBoundingClientRect();
 if(!needsFocus(rect,{width:innerWidth,height:innerHeight}))return false;
 node.scrollIntoView({block:'center',inline:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 return true;
}
