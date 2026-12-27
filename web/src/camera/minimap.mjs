import {coversMap,dockHeight} from './overview.mjs';
import {mapOf} from '../../../core/maps/stages.mjs';
import {alive} from '../../../core/battle/rules.mjs';
import {boardProjection} from './board-projection.mjs';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const SCALE=10;

function clipFrame(points,width,height){
 for(const [axis,edge,sign] of [['x',0,1],['x',width,-1],['y',0,1],['y',height,-1]]){
  const clipped=[];
  for(let i=0;i<points.length;i++){
   const a=points[(i+points.length-1)%points.length],b=points[i];
   const outsideA=(a[axis]-edge)*sign<0,outsideB=(b[axis]-edge)*sign<0;
   if(outsideA!==outsideB){
    const t=(edge-a[axis])/(b[axis]-a[axis]);
    clipped.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,[axis]:edge});
   }
   if(!outsideB)clipped.push(b);
  }
  points=clipped;
 }
 return points;
}

export function minimapView(map,camera,viewport,cellSize){
 const clip=viewport.clip||{x:0,y:0,width:viewport.width,height:viewport.height};
 const left=(camera.left-viewport.width/2+clip.x)/cellSize,top=(camera.top-viewport.height/2+clip.y)/cellSize;
 const x=clamp(left,0,map.width),y=clamp(top,0,map.height);
 return {x,y,width:Math.max(0,clamp(left+clip.width/cellSize,0,map.width)-x),height:Math.max(0,clamp(top+clip.height/cellSize,0,map.height)-y)};
}
export function minimapPoint(point,rect,map){
 return {x:clamp((point.x-rect.left)/rect.width,0,1)*map.width,y:clamp((point.y-rect.top)/rect.height,0,1)*map.height};
}
export function updateMinimapView(s,cellSize,view,rotation,tilt){
 const v=document.getElementById('map-viewport'),frame=document.getElementById('minimap-view');if(!v||!frame)return;
 const r=v.getBoundingClientRect(),left=clamp(-r.left,0,v.clientWidth),top=clamp(-r.top,0,v.clientHeight);
 const right=clamp(innerWidth-r.left,0,v.clientWidth),bottom=clamp(innerHeight-r.top,0,v.clientHeight);
 const projection=boardProjection(s,view,rotation,tilt);
 const panel=frame.closest('.minimap-panel');
 if(panel&&!panel.dataset.dragging)panel.hidden=coversMap(projection,v,cellSize,dockHeight());
 if(view==='angled'){
  const points=[[left,top],[right,top],[right,bottom],[left,bottom]].map(([x,y])=>{
   const p=projection.inverse((v.scrollLeft-v.clientWidth/2+x)*80/cellSize,(v.scrollTop-v.clientHeight/2+y)*80/cellSize);
   return {x:p.x*SCALE/80,y:p.y*SCALE/80};
  });
  const map=mapOf(s),clipped=clipFrame(points,map.width*SCALE,map.height*SCALE);
  frame.setAttribute('points',clipped.map(p=>`${p.x},${p.y}`).join(' '));frame.style.display=right>left&&bottom>top&&clipped.length>=3?'':'none';return;
 }
 const box=minimapView(mapOf(s),{left:v.scrollLeft,top:v.scrollTop},{width:v.clientWidth,height:v.clientHeight,clip:{x:left,y:top,width:Math.max(0,right-left),height:Math.max(0,bottom-top)}},cellSize);
 for(const [key,value] of Object.entries(box))frame.setAttribute(key,String(value*SCALE));
 frame.style.display=box.width&&box.height?'':'none';
}
export function renderMinimap(s,ui){
 const host=document.getElementById('minimap');if(!host)return;
 const map=mapOf(s);host.setAttribute('viewBox',`0 0 ${map.width*SCALE} ${map.height*SCALE}`);host.style.aspectRatio=`${map.width}/${map.height}`;
 const terrain=(map.terrain.furnace??[]).map(([x,y])=>`<rect x="${x*SCALE}" y="${y*SCALE}" width="10" height="10" fill="#bd6939"/>`).join("")+map.terrain.wreck.filter(([x,y])=>s.buildingHp?.[x+","+y]!==0).map(([x,y])=>`<rect x="${x*SCALE}" y="${y*SCALE}" width="10" height="10" fill="#52616b"/>`).join('')+map.terrain.cover.map(([x,y])=>`<rect x="${x*SCALE+1}" y="${y*SCALE+3}" width="8" height="4" fill="#657361"/>`).join('');
 const x=(s.objective.x+.5)*SCALE,y=(s.objective.y+.5)*SCALE;
 const objective=`<path class="mini-objective" d="M${x},${y-6} L${x+6},${y} L${x},${y+6} L${x-6},${y} Z" fill="#ffd27a30" stroke="#ffd27a" stroke-width="1.5"/>`;
 const units=alive(s).map(u=>{
  const position=!ui.busy&&s.pendingMove?.id===u.id?s.pendingMove.origin:u;
  const x=(position.x+.5)*SCALE,y=(position.y+.5)*SCALE;
  const marker=u.team==='ally'?`<circle class="mini-ally" cx="${x}" cy="${y}" r="2.7" fill="${u.acted?'#6b9c91':'#7df0cc'}"/>`:`<path class="mini-enemy" d="M${x},${y-3.5} L${x+3.5},${y+3} L${x-3.5},${y+3} Z" fill="#ff928c"/>`;
  return `<g data-mini-unit="${u.id}" data-team="${u.team}">${u.id===s.selected?`<circle class="mini-selected" cx="${x}" cy="${y}" r="4.6" fill="none" stroke="#f2ffff" stroke-width="1"/>`:''}${marker}</g>`;
 }).join('');
 const frame=ui.view==='angled'?'polygon':'rect';
 const markup=`<rect width="100%" height="100%" fill="#0b1720"/><g pointer-events="none">${terrain}${objective}${units}<${frame} id="minimap-view" fill="#ffffff0b" stroke="#f4fbff" stroke-width="1.4" vector-effect="non-scaling-stroke"/></g>`;
 if(host._markup!==markup){host.innerHTML=markup;host._markup=markup;}
 updateMinimapView(s,ui.cellSize,ui.view,ui.rotation,ui.tilt);
}
export function installMinimap({getState,getCellSize,getView=()=> 'flat',getRotation=()=>0,getTilt=()=>undefined,onNavigate,onStart=()=>{},onEnd=()=>{}}){
 const host=document.getElementById('minimap'),v=document.getElementById('map-viewport');
 let active=null,suppressUntil=0;
 const navigate=event=>onNavigate(minimapPoint({x:event.clientX,y:event.clientY},host.getBoundingClientRect(),mapOf(getState())));
 const finish=event=>{if(active===null||(event?.pointerId!==undefined&&event.pointerId!==active))return;const id=active;active=null;delete host.parentNode.dataset.dragging;suppressUntil=performance.now()+800;if(host.hasPointerCapture(id))host.releasePointerCapture(id);onEnd();};
 document.addEventListener('pointerdown',()=>{suppressUntil=0;},true);
 document.addEventListener('click',event=>{if(active!==null||performance.now()<suppressUntil){event.preventDefault();event.stopImmediatePropagation();suppressUntil=0;}},true);
 host.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0||active!==null)return;
  event.preventDefault();event.stopPropagation();active=event.pointerId;host.parentNode.dataset.dragging="true";host.setPointerCapture(active);host.focus({preventScroll:true});onStart();navigate(event);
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
  const camera=boardProjection(s,getView(),getRotation(),getTilt()).inverse(v.scrollLeft*80/size,v.scrollTop*80/size);
  const point=step?{x:clamp(camera.x/80+step[0],0,m.width),y:clamp(camera.y/80+step[1],0,m.height)}:event.key==='Home'&&u?{x:u.x+.5,y:u.y+.5}:{x:s.objective.x+.5,y:s.objective.y+.5};
  onNavigate(point);
 });
}
