import {initial,key,terrain} from './data.mjs';
import {traceBeam} from './rules.mjs';
import {icon} from './sprites.mjs';

const flat=document.getElementById('flat');
const angled=document.getElementById('angled');
const hold=document.getElementById('hold');
const clear=document.getElementById('clear');
const result=document.getElementById('beam-result');
const cells=Array.from({length:35},(_,i)=>({x:4+i%7,y:2+Math.floor(i/7)}));

function scenario(blocking){
 const state=initial();
 const positions={e1:[10,4],a1:[7,blocking?4:3],a3:[5,4],a2:[4,6]};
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

function draw(svg,project,state,trace,unblocked){
 const path=new Set(trace.cells.map(({x,y})=>key(x,y)));
 const protectedPath=new Set(unblocked.cells.map(({x,y})=>key(x,y)).filter(cell=>!path.has(cell)));
 const hits=new Map(trace.hits.map(hit=>[hit.id,hit]));
 const protectedUnits=new Set(unblocked.hits.filter(hit=>!hits.has(hit.id)).map(hit=>hit.id));
 const units=Object.values(state.units);
 const ground=(x,y,r=.5)=>[[x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r]].map(([x,y])=>project(x,y));
 const colors={floor:'#293b43',cover:'#42514e',wreck:'#353b43'};
 const tiles=cells.map(({x,y})=>{
  const cell=key(x,y),type=terrain(x,y,state);
  const status=path.has(cell)?'beam':protectedPath.has(cell)?'protected':'clear';
  const fill={beam:'#663951',protected:'#235049',clear:colors[type]}[status];
  const outline={beam:'#f69acf',protected:'#79d9bc',clear:'#536773'}[status];
  const [cx,cy]=project(x,y);
  const inset=type==='floor'?'':polygon(ground(x,y,.23).map(([px,py])=>[px,py-4]),`fill="${type==='wreck'?'#7b7a76':'#78827a'}" stroke="#152329" stroke-width="3"`);
  const mark=trace.stop?.x===x&&trace.stop.y===y?`<text x="${cx}" y="${cy+17}" text-anchor="middle" class="board-label" style="fill:#ffd7ed">×</text>`:'';
  return `<g data-cell="${cell}" data-path="${status}">${polygon(ground(x,y),`fill="${fill}" stroke="#101d24" stroke-width="1.5"`)}${inset}${status==='clear'?'':polygon(ground(x,y,.45),`fill="none" stroke="${outline}" stroke-width="2" ${status==='protected'?'stroke-dasharray="5 4"':''}`)}${mark}</g>`;
 }).join('');
 const gun=state.units.e1;
 // The visible crop ends before the rule's full beam range.
 const last=trace.cells.filter(cell=>cell.x>=4).at(-1);
 const [gx,gy]=project(gun.x,gun.y);
 const [ex,ey]=project(last.x,last.y);
 const line=`<path d="M ${gx} ${gy} L ${ex} ${ey}" fill="none" stroke="#ffd2fc" stroke-width="3" opacity=".9"/>`;
 const labels={e1:'적 랜서',a1:'아이기스',a3:'워든',a2:'스트라이더'};
 const ordered=units.sort((a,b)=>project(a.x,a.y)[1]-project(b.x,b.y)[1]);
 const tokens=ordered.map(unit=>{
  const [x,y]=project(unit.x,unit.y),hit=hits.get(unit.id),safe=protectedUnits.has(unit.id);
  const label=labels[unit.id]+(hit?.blocked?` · 차단 −${hit.damage}`:hit?` · 피격 −${hit.damage}`:safe?' · 보호':'');
  const rim=safe?'#abffe0':hit?'#ffc0e8':unit.team==='enemy'?'#ff9b98':'#b9edff';
  return `<g data-unit="${unit.id}" data-status="${hit?.blocked?'blocked':hit?'hit':safe?'protected':'ready'}">
   ${polygon(ground(unit.x,unit.y,.34),`fill="#08161d88" stroke="${rim}" stroke-width="2"`)}
   <g transform="translate(${x} ${y-(unit.type==='shield'?23:29)})">${icon(unit,ordered,null,unit.team==='enemy'?'W':'E','boost')}</g>
   <text text-anchor="middle" x="${x}" y="${y+31}" class="board-label" style="fill:${rim}">${label}</text>
  </g>`;
 }).join('');
 svg.innerHTML=`${tiles}${line}${tokens}`;
}

function render(blocking){
 const state=scenario(blocking);
 const trace=traceBeam(state,'e1','W');
 const unblocked=traceBeam(scenario(false),'e1','W');
 for(const [svg,project] of views) draw(svg,project,state,trace,unblocked);
 hold.setAttribute('aria-pressed',String(blocking));
 clear.setAttribute('aria-pressed',String(!blocking));
 result.textContent=trace.hits.map(hit=>{
  const label=hit.id==='a1'?'아이기스':'워든';
  return hit.blocked?`${label} 차단 · 피해 ${hit.damage} · 워든 보호`:`${label} 피격 · 피해 ${hit.damage}`;
 }).join(' / ');
}

hold.addEventListener('click',()=>render(true));
clear.addEventListener('click',()=>render(false));
render(true);
