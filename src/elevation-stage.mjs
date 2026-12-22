import {CLASSES,MAX_TURN,elevationAt,initial,key,mapOf,terrain} from './data.mjs';
import {alive,apply,at,executeTravel,healthLabel,moveOptions,movePath,shot,startSide,traceBeam,travelPlans} from './rules.mjs';
import {icon} from './sprites.mjs';

const board=document.getElementById('stage-board');
const roster=document.getElementById('stage-roster');
const actions=document.getElementById('stage-actions');
const message=document.getElementById('stage-preview');
const end=document.getElementById('stage-end');
const names={a1:'아이기스',a2:'스트라이더',a3:'워든',a4:'랜서',e1:'적 랜서',e3:'적 워든',e4:'적 기동기'};
const heights=['0','½','1','1½','2'];
const beamLabels={elevation:'▲ 단차 차단',shield:'× 아이기스 차단',wreck:'잔해 차단'};
let state,selected,mode,hover,lastBeam,log,draft,motion;

function setup(){
 state=initial();
 state.mapId='elevation';
 state.objective={...mapOf(state).objective};
 const positions={a1:[4,3],a2:[2,4],a3:[3,3],a4:[2,1],e1:[7,3],e3:[7,1],e4:[5,4]};
 state.units=Object.fromEntries(Object.entries(positions).map(([id,[x,y]])=>[id,{...state.units[id],x,y,name:names[id]}]));
 selected='a2';mode='move';hover=null;lastBeam=null;log=[];draft=null;motion?.cancel();motion=null;
 render();
}

const project=(x,y,h=0)=>[300+(x-y)*54,83+(x+y)*28-h*20];
const height=(x,y)=>elevationAt(state,x,y);
const point=({x,y})=>project(x,y,height(x,y));
const corners=(x,y,h,r=.5)=>[[x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r]].map(([a,b])=>project(a,b,h));
const poly=(points,attrs)=>`<polygon points="${points.map(p=>p.join(',')).join(' ')}" ${attrs}/>`;

function beamText(beam,omitProtection=false){
 const parts=beam.stop?[beamLabels[beam.stop.kind]]:[];
 parts.push(...beam.hits.map(hit=>`${names[hit.id]} 피해 ${hit.damage}`));
 if(!omitProtection&&beam.id==='e1'&&beam.stop?.id==='a1'&&state.units.a3.hp>0&&state.units.a3.y===3&&state.units.a3.x<beam.stop.x)parts.push('워든 보호');
 return parts.join(' · ')||'피격 없음';
}

function command(cmd,enemy=false){
 const result=apply(state,cmd,enemy);
 if(!result.events.length&&result.state===state)return false;
 state=result.state;
 if(draft?.id===cmd.id){
  log.unshift(...draft.events.map(event=>`${names[cmd.id]} ${event.kind==='jump'?'도약':'이동'}`).reverse());
  draft=null;
 }
 const beam=result.events.find(event=>event.kind==='beam');
 if(beam)lastBeam=beam;
 log.unshift(beam?`${names[cmd.id]} 발사 · ${beamText(beam)}`:state.log[0]);
 hover=null;
 return true;
}

function movementPlans(){
 const unit=state.units[selected];
 const walks=new Map(),jumps=new Map();
 if(state.outcome||unit.hp<=0||unit.acted||!['move','jump'].includes(mode))return {walks,jumps};
 for(const tile of moveOptions(state,selected)){
  const path=movePath(state,selected,tile);
  if(path.length>1)walks.set(key(tile.x,tile.y),{path,steps:[{type:'move',x:tile.x,y:tile.y}]});
 }
 if(unit.type==='scout')for(const plan of travelPlans(state,selected,{jumpOnly:true}))jumps.set(key(plan.x,plan.y),plan);
 return {walks,jumps};
}

function cancelDraft(){
 motion?.cancel();motion=null;
 if(draft){state=draft.before;draft=null;}
 hover=null;mode='move';
}

function travel(plan){
 const before=state;
 const result=executeTravel(state,selected,plan.steps);
 if(!result.events.length)return;
 draft??={id:selected,before,events:[]};
 draft.events.push(...result.events);
 state=result.state;
 if(result.events.some(event=>event.kind==='jump'))mode='attack';
 hover=null;render();
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const [x,y]=point(state.units[selected]);
 const frames=[];
 for(const event of result.events){
  const points=event.path.map(point);
  if(!frames.length)frames.push(points[0]);
  if(event.kind==='jump')frames.push([(points[0][0]+x)/2,(points[0][1]+y)/2-48]);
  frames.push(...points.slice(1));
 }
 const traveler=board.querySelector(`[data-unit="${selected}"]`);
 const animation=traveler.animate(frames.map(([a,b])=>({transform:`translate(${a-x}px,${b-y}px)`})),{duration:Math.min(850,(frames.length-1)*125)});
 motion=animation;
 animation.finished.then(()=>{if(motion===animation)motion=null;},()=>{});
}

function aimDirection(unit,target){
 if(unit.x===target.x&&unit.y!==target.y)return target.y>unit.y?'S':'N';
 if(unit.y===target.y&&unit.x!==target.x)return target.x>unit.x?'E':'W';
 return null;
}

function protectedByAegis(projected,beam){
 if(beam?.stop?.id!=='a1')return [];
 const withoutShield={...projected,units:{...projected.units,a1:{...projected.units.a1,hp:0}}};
 const hitIds=new Set(beam.hits.map(hit=>hit.id));
 return traceBeam(withoutShield,'e1','W').hits.map(hit=>hit.id)
  .filter(id=>id!=='a1'&&!hitIds.has(id)&&projected.units[id].team==='ally');
}

function render(){
 const unit=state.units[selected];
 const canAct=!state.outcome&&unit.hp>0&&!unit.acted;
 const {width,height:rows}=mapOf(state);
 const cells=Array.from({length:width*rows},(_,i)=>({x:i%width,y:Math.floor(i/width)})).sort((a,b)=>a.x+a.y-b.x-b.y);
 const {walks,jumps}=movementPlans();
 const targets=new Set(canAct&&mode==='attack'?alive(state).filter(t=>shot(state,selected,t.id)).map(t=>t.id):[]);
 const dir=canAct&&mode==='beam'?aimDirection(unit,hover??{x:unit.x+1,y:unit.y}):null;
 const aimed=dir?traceBeam(state,selected,dir):null;
 const hoverKey=hover&&key(hover.x,hover.y);
 const walking=walks.get(hoverKey);
 const jumping=jumps.get(hoverKey);
 const walkPath=walking?.path??[];
 const planned=walking&&unit.type==='cannon'?apply(state,{type:'move',id:selected,...hover}).state:null;
 const projected=planned??state;
 const plannedBeam=planned?traceBeam(planned,selected,'E'):null;
 const threat=projected.units.e1.hp>0?traceBeam(startSide(projected,'enemy'),'e1','W'):null;
 const protectedIds=protectedByAegis(projected,threat);
 const shown=aimed??plannedBeam??lastBeam??threat;
 const path=new Set(shown?.cells.map(p=>key(p.x,p.y)));
 const danger=new Set(planned?threat?.cells.map(p=>key(p.x,p.y)):[]);
 const protectedCells=new Set(protectedIds.map(id=>projected.units[id]).flatMap(({x,y})=>
  Array.from({length:threat.stop.x-x},(_,i)=>key(x+i,y))));
 const routeColor=mode==='jump'?'#ffdc91':'#94ebf6';
 const layers=[];
 const unitLabels=[];
 const floor=cells.map(({x,y})=>{
  const h=height(x,y),top=corners(x,y,h),belowX=Math.min(h,height(x+1,y)),belowY=Math.min(h,height(x,y+1));
  const right=corners(x,y,belowX),left=corners(x,y,belowY);
  const objective=x===state.objective.x&&y===state.objective.y;
  const cellKey=key(x,y),walkable=mode!=='jump'&&walks.has(cellKey),jumpable=jumps.has(cellKey);
  const movable=walkable||jumpable,inBeam=path.has(cellKey);
  const movement=walkable?'walk':jumpable?'jump':'';
  const [cx,cy]=project(x,y,h);
  const edges=[[[x,y-1],0,1],[[x+1,y],1,2],[[x,y+1],2,3],[[x-1,y],3,0]];
  const rims=edges.map(([[nx,ny],a,b])=>{
   if(nx<0||ny<0||nx>=width||ny>=rows)return '';
   const drop=h-height(nx,ny);
   if(drop<=0)return '';
   return `<polyline class="height-rim" points="${top[a].join(',')} ${top[b].join(',')}" fill="none" stroke="${drop>=2?'#ffe2a0':'#b6ccc9'}" stroke-width="${drop>=2?3:1.8}" ${drop>=2?'':'stroke-dasharray="4 3"'} pointer-events="none"/>`;
  }).join('');
  if(inBeam)layers.push(poly(corners(x,y,h,.43),'fill="#c15e9b55" stroke="#f2a2d8" stroke-width="2"'));
  if(danger.has(key(x,y)))layers.push(poly(corners(x,y,h,.37),'fill="none" stroke="#ff995c" stroke-width="2" stroke-dasharray="2 4"'));
  if(protectedCells.has(key(x,y))){
   layers.push(poly(corners(x,y,h,.43),'fill="#408e7055" stroke="#9df2cc" stroke-width="2" stroke-dasharray="5 4"'));
  }
  const shades=['#30444d','#3e575e','#4c625f','#586961','#666e5d'];
  return `<g class="tile" role="button" tabindex="0" aria-label="${x+1}열 ${y+1}행 높이 ${heights[h]}${walkable?' · 이동':jumpable?' · 도약':''}" data-cell="${x},${y}" data-available="${movable}" data-movement="${movement}">
   ${h>belowX?poly([top[1],top[2],right[2],right[1]],'fill="#23343d" stroke="#15252d"'):''}
   ${h>belowY?poly([top[2],top[3],left[3],left[2]],'fill="#344b53" stroke="#15252d"'):''}
   ${poly(top,`fill="${movement==='jump'?'#554b32':objective?'#72603a':shades[h]}" stroke="${movement==='jump'?'#ffdc91':walkable?routeColor:'#192a32'}" stroke-width="${movable?2:1.5}"`)}
   ${rims}
   <text x="${cx}" y="${cy+4}" text-anchor="middle" class="map-text">${objective?'◆':h?heights[h]:terrain(x,y,state)==='cover'?'▱':''}</text>
  </g>`;
 }).join('');
 const beams=shown?.cells??[];
 if(beams.length){
  const from=shown.from??(planned?planned.units[selected]:aimed?unit:state.units.e1),to=beams.at(-1);
  const flightHeight=height(from.x,from.y);
  const points=[project(from.x,from.y,flightHeight),project(to.x,to.y,flightHeight)];
  layers.push(`<polyline points="${points.map(p=>p.join(',')).join(' ')}" fill="none" stroke="#ffc9ef" stroke-width="3" ${aimed||planned||!lastBeam?'stroke-dasharray="6 4"':''}/>`);
  if(shown.stop){
   const [x,y]=point(shown.stop);
   layers.push(`<text x="${x+16}" y="${y+11}" class="map-text" style="fill:#ffda91">${shown.stop.kind==='elevation'?'▲':'×'}</text>`);
  }
 }
 if(walking){
  const points=walkPath.map(point);
  layers.push(`<polyline data-route="walk" points="${points.map(p=>p.join(',')).join(' ')}" fill="none" stroke="#94ebf6" stroke-width="4"/>`);
 }
 if(jumping){
  const points=jumping.path.map(point);
  const [a,b]=points.slice(-2);
  const mid=[(a[0]+b[0])/2+14,Math.min(a[1],b[1])-48];
  if(points.length>2)layers.push(`<polyline points="${points.slice(0,-1).map(p=>p.join(',')).join(' ')}" fill="none" stroke="#ffdc91" stroke-width="3"/>`);
  layers.push(`<path data-route="jump" d="M ${a.join(' ')} Q ${mid.join(' ')} ${b.join(' ')}" fill="none" stroke="#ffdc91" stroke-width="4" stroke-dasharray="6 4"/>`);
 }
 const tokens=alive(state).sort((a,b)=>a.x+a.y-b.x-b.y).map(u=>{
  const [x,y]=point(u);
  const color=u.id===selected?'#fff0a6':targets.has(u.id)?'#ffbc9a':u.team==='ally'?'#8debc9':'#ee8e89';
  const safe=protectedIds.includes(u.id);
  unitLabels.push(`<text x="${x}" y="${y+19}" class="map-text" text-anchor="middle" style="fill:${color}">${names[u.id]}${safe?' · 보호':''}</text>`);
  return `<g class="token" ${mode==='jump'?'pointer-events="none"':''} data-unit="${u.id}" role="button" tabindex="0" aria-label="${names[u.id]}" data-cell="${u.x},${u.y}">
   ${poly(corners(u.x,u.y,height(u.x,u.y),.32),`fill="#101c26" stroke="${color}" stroke-width="2"`)}
   <g transform="translate(${x} ${y-23})">${icon(u,[],null,u.team==='ally'?'E':'W','boost')}</g>
  </g>`;
 }).join('');
 board.innerHTML=`${floor}<g pointer-events="none">${layers.join('')}</g>${tokens}<g pointer-events="none">${unitLabels.join('')}</g>`;
 document.getElementById('stage-turn').textContent=state.outcome?state.outcome==='victory'?'작전 성공':'작전 실패':`TURN ${state.turn} / ${MAX_TURN}`;
 document.getElementById('stage-unit').textContent=`${names[selected]} · ${healthLabel(unit)}${unit.acted?' · 행동 완료':draft?' · 행동 대기 중':''}`;
 const forecast=[];
 if(aimed)forecast.push(`빔 예상 · ${beamText(aimed)}`);
 if(walking||jumping)forecast.push([walking?`이동 ${walkPath.length-1}칸`:null,jumping?`${jumping.path.length>2?`이동 ${jumping.path.length-2}칸 + `:''}도약 1회`:null,`높이 ${heights[height(hover.x,hover.y)]}`].filter(Boolean).join(' · '));
 if(plannedBeam)forecast.push(`이동 후 동쪽 빔 · ${beamText(plannedBeam)}`);
 if(threat&&(planned||!forecast.length&&!lastBeam)){
  const protection=protectedIds.length?` · ${protectedIds.map(id=>names[id]).join('·')} 보호`:'';
  forecast.push(`적 빔 예고 · ${beamText(threat,true)}${protection}`);
 }
 if(!forecast.length&&lastBeam)forecast.push(`최근 발사 · ${beamText(lastBeam)}`);
 message.textContent=forecast.join('\n');
 end.disabled=!!state.outcome;
 updateButtons(roster,alive(state).filter(u=>u.team==='ally').map(u=>({id:u.id,label:names[u.id],active:u.id===selected})));
 updateButtons(actions,[
  {id:'move',label:'이동',active:mode==='move',disabled:!canAct||unit.travel==='jump'},
  ...(unit.type==='scout'?[{id:'jump',label:'도약',active:mode==='jump',disabled:!canAct||unit.travel==='jump'}]:[]),
  {id:'attack',label:CLASSES[unit.type].attackName??'사격',active:mode==='attack',disabled:!canAct},
  ...(unit.type==='cannon'?[{id:'beam',label:'빔 조준',active:mode==='beam',disabled:!canAct}]:[]),
  ...(unit.type==='shield'?[{id:'shield',label:'방어',disabled:!canAct}]:[]),
  {id:'wait',label:'대기 / 점령',disabled:!canAct},
  {id:'undo',label:'행동 취소',disabled:!draft}
 ]);
 const list=document.getElementById('stage-log');
 list.replaceChildren(...log.slice(0,12).map(text=>Object.assign(document.createElement('li'),{textContent:text})));
}

function updateButtons(container,items){
 const old=new Map([...container.children].map(button=>[button.dataset.action,button]));
 for(const {id,label,active,disabled} of items){
  const button=old.get(id)??document.createElement('button');
  button.dataset.action=id;button.textContent=label;button.disabled=!!disabled;
  if(active!==undefined)button.setAttribute('aria-pressed',String(active));
  if(!old.has(id))container.append(button);
  old.delete(id);
 }
 for(const button of old.values())button.remove();
}

function select(id){if(id!==selected)cancelDraft();selected=id;mode='move';hover=null;render();}
roster.addEventListener('click',event=>{if(event.target.dataset.action)select(event.target.dataset.action);});
actions.addEventListener('click',event=>{
 const action=event.target.dataset.action;
 if(!action)return;
 if(action==='undo')cancelDraft();
 else if(motion)return;
 else if(action==='shield'||action==='wait')command({type:action,id:selected});
 else mode=action;
 hover=null;render();
});

function cellOf(event){
 const target=event.target.closest('[data-cell]');
 if(!target)return null;
 const [x,y]=target.dataset.cell.split(',').map(Number);
 return {x,y};
}
function interact(event){
 const target=cellOf(event);
 if(!target||state.outcome)return;
 const unit=state.units[selected],other=at(state,target.x,target.y);
 if(other?.team==='ally'&&other.id!==selected){select(other.id);return;}
 if(motion)return;
 if(mode==='beam'){
  const dir=aimDirection(unit,target);
  if(dir)command({type:'beam',id:selected,dir});
 }else if(other?.team==='ally'){select(other.id);return;}
 else if(mode==='attack'&&other)command({type:'attack',id:selected,target:other.id});
 else if((mode==='move'||mode==='jump')&&!other){
  const {walks,jumps}=movementPlans(),cell=key(target.x,target.y);
  const plan=(mode==='move'?walks.get(cell):null)??jumps.get(cell);
  if(plan){travel(plan);return;}
 }
 render();
}
board.addEventListener('click',interact);
board.addEventListener('keydown',event=>{
 if(event.key==='Enter'||event.key===' '){event.preventDefault();interact(event);}
});
board.addEventListener('pointermove',event=>{
 if(motion)return;
 const next=cellOf(event);
 if(next?.x===hover?.x&&next?.y===hover?.y)return;
 hover=next;render();
});
board.addEventListener('pointerleave',()=>{if(!motion){hover=null;render();}});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&draft){cancelDraft();render();}
});

end.addEventListener('click',()=>{
 cancelDraft();
 state=startSide(state,'enemy');
 if(state.units.e1.hp>0)command({type:'beam',id:'e1',dir:'W'},true);
 for(const id of ['e3','e4']){
  if(state.outcome||state.units[id].hp<=0)continue;
  const targets=alive(state).filter(u=>u.team==='ally'&&shot(state,id,u.id));
  if(targets.length)command({type:'attack',id,target:targets[0].id},true);
 }
 if(!state.outcome){state=startSide(state,'ally');state.turn++;if(state.turn>MAX_TURN)state.outcome='defeat';}
 mode='move';hover=null;render();
});
document.getElementById('stage-reset').addEventListener('click',setup);
setup();
