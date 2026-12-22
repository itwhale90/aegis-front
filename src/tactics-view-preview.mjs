import {initial,key,terrain} from './data.mjs';
import {traceBeam} from './rules.mjs';
import {icon} from './sprites.mjs';

const flat=document.getElementById('flat');
const angled=document.getElementById('angled');
const hold=document.getElementById('hold');
const clear=document.getElementById('clear');
const result=document.getElementById('beam-result');
const cells=Array.from({length:35},(_,i)=>({x:4+i%7,y:2+Math.floor(i/7)}));
const buildings=[{x:8,y:5,height:93},{x:9,y:2,height:84}];
const heightButtons=[...document.querySelectorAll('[data-launch-height]')];
let blocking=true,launchHeight=1;
const heightAt=(x,y)=>y!==4?0:({7:2,8:1,10:launchHeight}[x]??0);

function scenario(blocking){
 const state=initial();
 const positions={e1:[10,4],a1:[7,blocking?4:2],a3:[5,4],a2:[4,6]};
 state.units=Object.fromEntries(Object.entries(positions).map(([id,[x,y]])=>[id,{...state.units[id],x,y}]));
 return state;
}

const views=[
 [flat,(x,y)=>[82+(x-4)*66,82+(y-2)*57]],
 [angled,(x,y)=>[246+(x-4-(y-2))*43,73+(x-4+y-2)*23]]
];

function polygon(points,attributes){
 return `<polygon points="${points.map(point=>point.join(',')).join(' ')}" ${attributes}/>`;
}

function insidePolygon(x,y,points){
 const edges=points.map(([ax,ay],i)=>{
  const [bx,by]=points[(i+1)%points.length];
  return (bx-ax)*(y-ay)-(by-ay)*(x-ax);
 });
 return edges.every(edge=>edge>=0)||edges.every(edge=>edge<=0);
}

function draw(svg,project,state,trace,unblocked){
 const path=new Set(trace.cells.map(({x,y})=>key(x,y)));
 const protectedPath=new Set(unblocked.cells.map(({x,y})=>key(x,y)).filter(cell=>!path.has(cell)));
 const hits=new Map(trace.hits.map(hit=>[hit.id,hit]));
 const protectedUnits=new Set(unblocked.hits.filter(hit=>!hits.has(hit.id)).map(hit=>hit.id));
 const units=Object.values(state.units);
 const ground=(x,y,r=.5)=>[[x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r]].map(([x,y])=>project(x,y));
 const buildingAt=(x,y)=>buildings.some(building=>building.x===x&&building.y===y);
 const colors={floor:'#293b43',cover:'#42514e',wreck:'#353b43'};
 const overlays=[];
 const annotations=[];
 const tiles=cells.map(({x,y})=>{
  const cell=key(x,y),type=terrain(x,y,state);
  const status=path.has(cell)?'beam':protectedPath.has(cell)?'protected':'clear';
  const stopped=trace.stop?.x===x&&trace.stop.y===y;
  const elevationStop=stopped&&trace.stop.kind==='elevation';
  const fill=elevationStop?'#675136':{beam:'#663951',protected:'#235049',clear:buildingAt(x,y)?'#3b4149':colors[type]}[status];
  const outline=elevationStop?'#ffdc91':{beam:'#f69acf',protected:'#79d9bc',clear:'#536773'}[status];
  const inset=type==='floor'?'':polygon(ground(x,y,.23).map(([px,py])=>[px,py-4]),`fill="${type==='wreck'?'#7b7a76':'#78827a'}" stroke="#152329" stroke-width="3"`);
  const [markX,markY]=project(x+.30,y-.24);
  const mark=stopped?`<text x="${markX}" y="${markY+5}" text-anchor="middle" class="board-label" style="fill:${elevationStop?'#ffdc91':'#ffd7ed'}">${elevationStop?'▲':'×'}</text>`:'';
  if(y===4&&[7,8,10].includes(x)){
   const [labelX,labelY]=project(x-.27,y+.22);
   annotations.push(`<text x="${labelX}" y="${labelY+3}" text-anchor="middle" class="board-label" style="fill:#ffdc91;font-size:12px">${['0','½','1'][heightAt(x,y)]}</text>`);
  }
  if(status!=='clear') overlays.push(polygon(ground(x,y,.45),`fill="none" stroke="${outline}" stroke-width="2" ${status==='protected'?'stroke-dasharray="5 4"':''}`)+mark);
  return `<g data-cell="${cell}" data-path="${status}">${polygon(ground(x,y),`fill="${fill}" stroke="#101d24" stroke-width="1.5"`)}${inset}</g>`;
 }).join('');
 const gun=state.units.e1;
 // The visible crop ends before the rule's full beam range.
 const last=trace.cells.filter(cell=>cell.x>=4).at(-1);
 const [gx,gy]=project(gun.x,gun.y);
 const [ex,ey]=project(last.x+(trace.stop?.kind==='elevation' ? .5 : 0),last.y);
 const line=`<path d="M ${gx} ${gy} L ${ex} ${ey}" fill="none" stroke="#ffd2fc" stroke-width="3" opacity=".9"/>`;
 const labels={e1:'적 랜서',a1:'아이기스',a3:'워든',a2:'스트라이더'};
 const labelsLayer=[];
 const tokens=units.map(unit=>{
  const [x,y]=project(unit.x,unit.y),hit=hits.get(unit.id),safe=protectedUnits.has(unit.id);
  const label=labels[unit.id]+(hit?.blocked?` · 차단 −${hit.damage}`:hit?` · 피격 −${hit.damage}`:safe?' · 보호':'');
  const rim=safe?'#abffe0':hit?'#ffc0e8':unit.team==='enemy'?'#ff9b98':'#b9edff';
  overlays.push(polygon(ground(unit.x,unit.y,.34),`fill="none" stroke="${rim}" stroke-width="2"`));
  labelsLayer.push(`<text text-anchor="middle" x="${x}" y="${y+31}" class="board-label" style="fill:${rim}">${label}</text>`);
  return {y,html:`<g data-unit="${unit.id}" data-status="${hit?.blocked?'blocked':hit?'hit':safe?'protected':'ready'}" transform="translate(${x} ${y-(unit.type==='shield'?23:29)})">${icon(unit,units,null,unit.team==='enemy'?'W':'E','boost')}</g>`};
 });
 const scenery=buildings.map(({x,y,height})=>{
  const base=ground(x,y,.46);
  if(svg===flat) return {y:-1,html:polygon(base,'fill="#424e58" stroke="#75818a" stroke-width="2"')};
  const roof=base.map(([px,py])=>[px,py-height]);
  const right=[roof[1],roof[2],base[2],base[1]];
  const left=[roof[2],roof[3],base[3],base[2]];
  const [,depth]=project(x,y);
  const faded=units.some(unit=>{
   const [px,py]=project(unit.x,unit.y);
   return py<depth&&[0,-18,-35].some(offset=>[0,-12,12].some(dx=>
    [roof,right,left].some(face=>insidePolygon(px+dx,py+offset,face))));
  });
  const inset=ground(x,y,.33).map(([px,py])=>[px,py-height]);
  return {y:depth,html:`<g data-building="${x},${y}" data-faded="${faded}" opacity="${faded ? .23 : 1}" stroke="#101c23" stroke-width="2">
   ${polygon(right,'fill="#49535e"')}${polygon(left,'fill="#323e49"')}${polygon(roof,'fill="#727b7d"')}${polygon(inset,'fill="#5a6468" stroke="#939998"')}
  </g>`};
 });
 const depthLayer=[...tokens,...scenery].sort((a,b)=>a.y-b.y).map(({html})=>html).join('');
 svg.dataset.stop=trace.stop?.kind??'none';
 svg.innerHTML=`${tiles}${depthLayer}<g data-overlay="tactical">${line}${overlays.join('')}${annotations.join('')}${labelsLayer.join('')}</g>`;
}

function render(){
 const state=scenario(blocking);
 const trace=traceBeam(state,'e1','W',{heightAt});
 // Compare with a clear line to identify which tiles and units were spared.
 const unblocked=traceBeam(scenario(false),'e1','W');
 for(const [svg,project] of views) draw(svg,project,state,trace,unblocked);
 hold.setAttribute('aria-pressed',String(blocking));
 clear.setAttribute('aria-pressed',String(!blocking));
 for(const button of heightButtons) button.setAttribute('aria-pressed',String(+button.dataset.launchHeight===launchHeight));
 result.textContent=trace.stop?.kind==='elevation'
  ?`단차 차단 · 1칸 턱에서 멈춤 · ${blocking?'아이기스·워든':'워든'} 피해 없음`
  :trace.hits.map(hit=>{
  const label=hit.id==='a1'?'아이기스':'워든';
  return hit.blocked?`${label} 차단 · 피해 ${hit.damage} · 워든 보호`:`${label} 피격 · 피해 ${hit.damage}`;
 }).join(' / ');
}

hold.addEventListener('click',()=>{blocking=true;render();});
clear.addEventListener('click',()=>{blocking=false;render();});
for(const button of heightButtons) button.addEventListener('click',()=>{
 launchHeight=Number(button.dataset.launchHeight);
 render();
});
render();
