import {initial,key,terrain} from '../../core/maps/stages.mjs';
import {apply,moveOptions,totalHealth,traceBeam} from '../../core/battle/rules.mjs';
import {icon} from '../../web/src/mechs/sprites.mjs';

const flat=document.getElementById('flat');
const angled=document.getElementById('angled');
const hold=document.getElementById('hold');
const clear=document.getElementById('clear');
const result=document.getElementById('beam-result');
const cells=Array.from({length:35},(_,i)=>({x:4+i%7,y:2+Math.floor(i/7)}));
const buildings=[{x:8,y:5,height:93},{x:9,y:2,height:84}];
const fire=document.getElementById('fire-beam');
const reset=document.getElementById('reset-beam');
const record=document.getElementById('beam-record');
const heightAt=(x,y)=>y!==4?0:({7:2,8:1,9:1}[x]??0);
const records=new Map();
let blocking=true,state=scenario(true),fired=null;

function scenario(blocking){
 const state=initial();
 state.phase='enemy';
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

function draw(svg,project,state,trace,unblocked,destinations){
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
  if(y===4&&[7,8,9,10].includes(x)){
   const [labelX,labelY]=project(x-.27,y+.22);
   annotations.push(`<text x="${labelX}" y="${labelY+3}" text-anchor="middle" class="board-label" style="fill:#ffdc91;font-size:12px">${['0','½','1'][heightAt(x,y)]}</text>`);
  }
  if(status!=='clear') overlays.push(polygon(ground(x,y,.45),`fill="none" stroke="${outline}" stroke-width="2" ${status==='protected'?'stroke-dasharray="5 4"':''}`)+mark);
  const move=destinations.has(cell);
  const input=move?`data-move-target="${x}" role="button" tabindex="0" aria-label="포격기 이동 · ${x===9?'반 칸 계단':'평지'}"`:'';
  return `<g data-cell="${cell}" data-path="${status}" ${input}>${polygon(ground(x,y),`fill="${move?'#554d38':fill}" stroke="${move?'#ffdc91':'#101d24'}" stroke-width="${move?2.5:1.5}"`)}${inset}</g>`;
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

function summarize(trace,damageOf=id=>trace.hits.find(hit=>hit.id===id)?.damage??0){
 if(trace.stop?.kind==='elevation'){
  const aegis=damageOf('a1'),warden=damageOf('a3');
  if(blocking&&aegis!==warden)return `단차 차단 · 아이기스 피해 ${aegis} · 워든 피해 ${warden}`;
  return `단차 차단 · ${blocking?'아이기스·워든':'워든'} 피해 ${warden}`;
 }
 return trace.hits.map(hit=>hit.blocked
  ?`아이기스 차단 · 피해 ${damageOf(hit.id)} · ${damageOf('a3')===0?'워든 보호':`워든 피해 ${damageOf('a3')}`}`
  :`워든 피격 · 피해 ${damageOf(hit.id)}`).join(' / ');
}

function render(){
 const trace=fired??traceBeam(state,'e1','W',{heightAt});
 // Compare with a clear line to identify which tiles and units were spared.
 const clearLine=scenario(false);
 Object.assign(clearLine.units.e1,state.units.e1);
 const unblocked=traceBeam(clearLine,'e1','W');
 const gun=state.units.e1;
 const destinations=new Set(moveOptions(state,'e1').filter(({x,y,d})=>y===4&&[9,10].includes(x)&&x!==gun.x&&d<=1).map(({x,y})=>key(x,y)));
 for(const [svg,project] of views) draw(svg,project,state,trace,unblocked,destinations);
 hold.setAttribute('aria-pressed',String(blocking));
 clear.setAttribute('aria-pressed',String(!blocking));
 fire.disabled=gun.acted;
 reset.disabled=!gun.acted&&!gun.moved;
 result.textContent=`${fired?'실제 결과':'미리보기'} · ${fired?records.get(gun.x).actual:summarize(trace)}`;
 record.hidden=!records.size;
 record.tBodies[0].replaceChildren();
 for(const [x,report] of [...records].sort(([a],[b])=>b-a)){
  const row=record.tBodies[0].insertRow();
  for(const value of [x===10?'평지 0':'계단 ½칸',report.preview,report.actual]) row.insertCell().textContent=value;
 }
}

function setup(nextBlocking){
 if(blocking!==nextBlocking) records.clear();
 blocking=nextBlocking;
 state=scenario(blocking);
 fired=null;
 render();
}
hold.addEventListener('click',()=>setup(true));
clear.addEventListener('click',()=>setup(false));
reset.addEventListener('click',()=>setup(blocking));
for(const [svg] of views){
 function move(target){
  const cell=target.closest('[data-move-target]');
  if(!cell) return;
  const action=apply(state,{type:'move',id:'e1',x:Number(cell.dataset.moveTarget),y:4},true);
  if(!action.events.length) return;
  state=action.state;
  render();
 }
 svg.addEventListener('click',event=>move(event.target));
 svg.addEventListener('keydown',event=>{
  if(!['Enter',' '].includes(event.key))return;
  event.preventDefault();
  move(event.target);
  if(!fire.disabled)fire.focus();
 });
}
fire.addEventListener('click',()=>{
 const before=state;
 const preview=summarize(traceBeam(before,'e1','W',{heightAt}));
 const action=apply(before,{type:'beam',id:'e1',dir:'W'},true,{heightAt});
 const event=action.events.find(event=>event.kind==='beam');
 if(!event)return;
 state=action.state;
 fired=event;
 const actual=summarize(event,id=>totalHealth(before.units[id])-totalHealth(state.units[id]));
 records.set(state.units.e1.x,{preview,actual});
 render();
});
render();
