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
 const x=viewport.x||0,y=viewport.y||0;
 return rect.x<x+padding||rect.y<y+padding||rect.x+rect.width>x+viewport.width-padding||rect.y+rect.height>y+viewport.height-padding;
}
export function focusIfOutside(id){
 return focusNodeIfOutside(id&&document.querySelector(`[data-unit="${id}"]`));
}
export function focusNodeIfOutside(node,block='center'){
 if(!node)return false;
 const rect=node.getBoundingClientRect();
 const v=document.getElementById('map-viewport')?.getBoundingClientRect();
 const viewport=v?{x:Math.max(0,v.left),y:Math.max(0,v.top),width:Math.max(0,Math.min(innerWidth,v.right)-Math.max(0,v.left)),height:Math.max(0,Math.min(innerHeight,v.bottom)-Math.max(0,v.top))}:{width:innerWidth,height:innerHeight};
 if(!needsFocus(rect,viewport))return false;
 node.scrollIntoView({block,inline:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 return true;
}

let focusFrame;
export function stopFocus(){
 cancelAnimationFrame(focusFrame);
}
export function focusNext(id){
 stopFocus();
 const v=document.getElementById('map-viewport');
 const node=document.querySelector('#board [data-unit="'+id+'"]');
 const point=node?.getScreenCTM();
 if(!v||!point)return;
 const rect=v.getBoundingClientRect(),left=v.scrollLeft,top=v.scrollTop;
 const dx=point.e-rect.left-rect.width/2,dy=point.f-rect.top-rect.height/2;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(!reduced)node.querySelector('.selected-corners')?.animate([{opacity:1},{opacity:.28},{opacity:1}],{duration:440});
 if(Math.abs(dx)<rect.width*.19&&Math.abs(dy)<rect.height*.19)return;
 const start=performance.now();
 const step=now=>{
  const t=reduced?1:Math.min(1,Math.max(0,(now-start)/320)),k=t*t*(3-2*t);
  v.scrollTo({left:left+dx*k,top:top+dy*k,behavior:'instant'});
  if(t<1)focusFrame=requestAnimationFrame(step);
 };
 step(start);
}
