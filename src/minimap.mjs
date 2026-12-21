import {mapOf} from './data.mjs';
import {alive} from './rules.mjs';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const SCALE=10;

export function minimapView(map,camera,viewport,cellSize){
 const clip=viewport.clip||{x:0,y:0,width:viewport.width,height:viewport.height};
 const left=(camera.left-viewport.width/2+clip.x)/cellSize,top=(camera.top-viewport.height/2+clip.y)/cellSize;
 const x=clamp(left,0,map.width),y=clamp(top,0,map.height);
 return {x,y,width:Math.max(0,clamp(left+clip.width/cellSize,0,map.width)-x),height:Math.max(0,clamp(top+clip.height/cellSize,0,map.height)-y)};
}
export function minimapPoint(point,rect,map){
 return {x:clamp((point.x-rect.left)/rect.width,0,1)*map.width,y:clamp((point.y-rect.top)/rect.height,0,1)*map.height};
}
export function updateMinimapView(s,cellSize){
 const v=document.getElementById('map-viewport'),frame=document.getElementById('minimap-view');if(!v||!frame)return;
 const r=v.getBoundingClientRect(),left=clamp(-r.left,0,v.clientWidth),top=clamp(-r.top,0,v.clientHeight);
 const right=clamp(innerWidth-r.left,0,v.clientWidth),bottom=clamp(innerHeight-r.top,0,v.clientHeight);
 const box=minimapView(mapOf(s),{left:v.scrollLeft,top:v.scrollTop},{width:v.clientWidth,height:v.clientHeight,clip:{x:left,y:top,width:Math.max(0,right-left),height:Math.max(0,bottom-top)}},cellSize);
 for(const [key,value] of Object.entries(box))frame.setAttribute(key,String(value*SCALE));
 frame.style.display=box.width&&box.height?'':'none';
}
export function renderMinimap(s,ui){
 const host=document.getElementById('minimap');if(!host)return;
 const map=mapOf(s);host.setAttribute('viewBox',`0 0 ${map.width*SCALE} ${map.height*SCALE}`);host.style.aspectRatio=`${map.width}/${map.height}`;
 const terrain=map.terrain.wreck.map(([x,y])=>`<rect x="${x*SCALE}" y="${y*SCALE}" width="10" height="10" fill="#52616b"/>`).join('')+map.terrain.cover.map(([x,y])=>`<rect x="${x*SCALE+1}" y="${y*SCALE+3}" width="8" height="4" fill="#657361"/>`).join('');
 const x=(s.objective.x+.5)*SCALE,y=(s.objective.y+.5)*SCALE;
 const objective=`<path class="mini-objective" d="M${x},${y-6} L${x+6},${y} L${x},${y+6} L${x-6},${y} Z" fill="#ffd27a30" stroke="#ffd27a" stroke-width="1.5"/>`;
 const units=alive(s).map(u=>{
  const x=(u.x+.5)*SCALE,y=(u.y+.5)*SCALE;
  const marker=u.team==='ally'?`<circle class="mini-ally" cx="${x}" cy="${y}" r="2.7" fill="${u.acted?'#6b9c91':'#7df0cc'}"/>`:`<path class="mini-enemy" d="M${x},${y-3.5} L${x+3.5},${y+3} L${x-3.5},${y+3} Z" fill="#ff928c"/>`;
  return `<g data-mini-unit="${u.id}" data-team="${u.team}">${u.id===s.selected?`<circle class="mini-selected" cx="${x}" cy="${y}" r="4.6" fill="none" stroke="#f2ffff" stroke-width="1"/>`:''}${marker}</g>`;
 }).join('');
 host.innerHTML=`<rect width="100%" height="100%" fill="#0b1720"/><g pointer-events="none">${terrain}${objective}${units}<rect id="minimap-view" fill="#ffffff0b" stroke="#f4fbff" stroke-width="1.4" vector-effect="non-scaling-stroke"/></g>`;
 updateMinimapView(s,ui.cellSize);
}
export function installMinimap({getState,getCellSize,onNavigate,onStart=()=>{},onEnd=()=>{}}){
 const host=document.getElementById('minimap'),v=document.getElementById('map-viewport');
 let active=null,suppressUntil=0;
 const navigate=event=>onNavigate(minimapPoint({x:event.clientX,y:event.clientY},host.getBoundingClientRect(),mapOf(getState())));
 const finish=event=>{if(active===null||(event?.pointerId!==undefined&&event.pointerId!==active))return;const id=active;active=null;suppressUntil=performance.now()+800;if(host.hasPointerCapture(id))host.releasePointerCapture(id);onEnd();};
 document.addEventListener('pointerdown',()=>{suppressUntil=0;},true);
 document.addEventListener('click',event=>{if(active!==null||performance.now()<suppressUntil){event.preventDefault();event.stopImmediatePropagation();suppressUntil=0;}},true);
 host.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0||active!==null)return;
  event.preventDefault();event.stopPropagation();active=event.pointerId;host.setPointerCapture(active);host.focus({preventScroll:true});onStart();navigate(event);
 });
 host.addEventListener('pointermove',event=>{if(event.pointerId!==active)return;if(event.pointerType==='mouse'&&!(event.buttons&1)){finish(event);return;}event.preventDefault();event.stopPropagation();navigate(event);});
 host.addEventListener('pointerup',event=>{if(event.pointerId!==active)return;event.preventDefault();event.stopPropagation();navigate(event);finish();});
 host.addEventListener('pointercancel',finish);host.addEventListener('lostpointercapture',finish);window.addEventListener('blur',finish);
 host.addEventListener('dragstart',event=>event.preventDefault());
 document.addEventListener('keydown',event=>{if(active!==null&&event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();finish();}},true);
 host.addEventListener('click',event=>{
  event.preventDefault();event.stopPropagation();
  if(!event.detail){const s=getState();onNavigate({x:s.objective.x+.5,y:s.objective.y+.5});return;}
  onNavigate(minimapPoint({x:event.clientX,y:event.clientY},host.getBoundingClientRect(),mapOf(getState())));
 });
 host.addEventListener('keydown',event=>{
  const s=getState(),m=mapOf(s),size=getCellSize(),dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  if(!dirs[event.key]&&!['Enter',' ','Home'].includes(event.key))return;
  event.preventDefault();event.stopPropagation();
  const step=dirs[event.key],u=s.units[s.selected];
  const point=step?{x:clamp(v.scrollLeft/size+step[0],0,m.width),y:clamp(v.scrollTop/size+step[1],0,m.height)}:event.key==='Home'&&u?{x:u.x+.5,y:u.y+.5}:{x:s.objective.x+.5,y:s.objective.y+.5};
  onNavigate(point);
 });
}
