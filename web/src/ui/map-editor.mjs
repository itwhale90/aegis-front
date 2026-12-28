import {paintGround,sides} from '../../../core/maps/tile-links.mjs';
import {template,readDesign,resizeDesign,checkTeams,checkDesign,kinds,DRAFT,LIBRARY} from '../../../core/maps/map-design.mjs';
import {factorySurface} from '../terrain/factory-surface.mjs';

import {baseSpriteSource,spriteSheetSize} from '../mechs/sprites.mjs';
import {classTraits,mechOf} from '../../../core/battle/traits.mjs';
import {roster as models,artPath} from '../../../core/battle/roster.mjs';

const $=s=>document.querySelector(s),board=$('#board');
const say=text=>$('output').textContent=text;
let tool='move',team='ally',model=mechOf({type:'line'});
let d=template(),mode='ground',brush='road',level=1,pick=null,drag=null;
const past=[],future=[];
try{const raw=sessionStorage.getItem(DRAFT);if(raw)d=readDesign(JSON.parse(raw));}catch{say('편집본을 읽지 못했습니다. 기본 맵을 엽니다.');}
function cache(){
 try{sessionStorage.setItem(DRAFT,JSON.stringify(d));return true;}
 catch{say('임시 저장 실패 · 브라우저 저장 공간을 확인하세요.');return false;}
}
function refresh(){
 $('#undo').disabled=!past.length;$('#redo').disabled=!future.length;
}
function record(before){
 if(JSON.stringify(before)===JSON.stringify(d))return;
 past.push(before);if(past.length>80)past.shift();future.length=0;cache();refresh();
}
function historyStep(from,to){
 if(!from.length)return;
 to.push(d);d=from.pop();pick=null;cache();render();say('');
}
$('#undo').onclick=()=>historyStep(past,future);
$('#redo').onclick=()=>historyStep(future,past);
$('#name').oninput=e=>{d.name=e.target.value;if(d.name.trim())cache();say('');};
const tiles=kinds.map(t=>factorySurface(0,0,t));
const icon=t=>'<rect width="80" height="80" fill="'+t.fill+'"/>'+t.detail;
const colors={ally:'#81d6ff',enemy:'#ff887a'};
const labels={depot:'창고',relay:'통신탑',silo:'저장고',grate:'철망',pad:'착륙장',floor:'바닥',road:'도로',wreck:'공장',cover:'엄폐',rubble:'잔해',stairs:'계단',high:'고지',fire:'화재',furnace:'용광로',tank:'탱크'};
const same=(a,b)=>a.x===b.x&&a.y===b.y;
function occupant(p){return same(p,d.objective)?'goal':Object.keys(d.positions).find(id=>same(d.positions[id],p));}
function renderCell(b){
 const {x,y}=b.point,t=factorySurface(x,y,d.tiles[y][x],d),h=d.heights[y][x],id=occupant(b.point),u=d.positions[id];
 let art=icon(t),label='';
 if(h)art+='<rect width="80" height="80" fill="#85dafa" opacity="'+h*.085+'"/>';
 if(u){
  const mech=mechOf(u),{url,frame}=baseSpriteSource(u.type),size=spriteSheetSize(u.type);
  const rim=u.team==='ally'?'<circle cx="40" cy="40" r="35"/>':'<path d="M40 2L78 40L40 78L2 40Z"/>';
  art+='<g fill="#101b29" stroke="'+colors[u.team]+'" stroke-width="6">'+rim+'</g>';
  art+=mech.original?'<image href="'+artPath(mech,mech.original)+'" x="5" y="5" width="70" height="70"/>':'<svg x="10" y="10" width="60" height="60" viewBox="'+frame.join(' ')+'"><image href="'+url+'" width="'+size.width+'" height="'+size.height+'"/></svg>';
  label=(u.team==='ally'?'아군 ':'적군 ')+mech.name;
 }else if(id){art+='<path d="M40 6L74 40L40 74L6 40Z" fill="#503723" stroke="#ffdc70" stroke-width="8"/><circle cx="40" cy="40" r="12" fill="#ffdc70"/>';label='중계기';}
 if(mode==='height'||h&&!u)art+='<text x="4" y="31" stroke="#14252d" stroke-width="7" paint-order="stroke" fill="white" font-size="32">'+h/2+'</text>';
 b.classList.toggle('picked',!!pick&&pick===id);
 b.title=(x+1)+'열 '+(y+1)+'행 · '+t.name+' · 높이 '+h/2+' '+label;
 b.setAttribute('aria-label',b.title);
 b.innerHTML='<svg viewBox="0 0 80 80">'+art+'</svg>';
}
function buildGrid(){
 const w=d.tiles[0].length,h=d.tiles.length;
 $('#width').value=w;$('#height').value=h;
 $('#dimensions').textContent=w+' × '+h;
 const count=side=>Object.values(d.positions).filter(p=>p.team===side).length;
 $('#allies').textContent='● 아군 '+count('ally');$('#enemies').textContent='◆ 적군 '+count('enemy');
 if(board.dataset.size===w+'x'+h)return;
 board.dataset.size=w+'x'+h;board.replaceChildren();
 board.style.gridTemplateColumns='repeat('+w+',1fr)';
 board.style.aspectRatio=w+' / '+h;
 board.style.minWidth=w*23+'px';
 board.style.maxWidth='max('+w*23+'px, '+Math.round(w/h*76)+'dvh)';
 for(let y=0;y<d.tiles.length;y++)for(let x=0;x<d.tiles[y].length;x++){
 const b=document.createElement('button');b.point={x,y};b.dataset.cell=x+','+y;board.append(b);
}
}
$('#resize').onsubmit=e=>{
 e.preventDefault();
 try{
  const {design,moved}=resizeDesign(d,$('#width').valueAsNumber,$('#height').valueAsNumber);
  const shrink=design.tiles.length<d.tiles.length||design.tiles[0].length<d.tiles[0].length;
  if(shrink&&!confirm('오른쪽과 아래쪽의 잘리는 지형을 삭제합니다.'+(moved?' 기체와 목표 중 '+moved+'개를 가까운 빈칸으로 옮깁니다.':'')+' 계속할까요?'))return;
  const old=d;d=design;pick=null;record(old);render();say('크기를 변경했습니다.');$('#width').blur();$('#height').blur();
 }catch(error){say(error.message);}
};
function choice(host,text,active,fn){
 const b=document.createElement('button');b.textContent=text;b.ariaPressed=String(active);
 b.onclick=()=>{fn();pick=null;say('');render();};host.append(b);
}
function tools(){
 document.querySelectorAll('[data-tab]').forEach(b=>b.ariaPressed=String(mode===b.dataset.tab));
 $('#hint').textContent=mode==='ground'?'칸을 눌러 칠하세요. 마우스로 드래그할 수도 있습니다.':mode==='height'?'선택한 높이로 칠합니다. 계단은 반 칸씩 이어주세요.':pick?'목적지를 누르세요. 다른 기체를 누르면 자리를 바꿉니다.':'기체나 중계기를 선택한 뒤 목적지를 누르세요.';
 $('#tools').replaceChildren();
 const roster=$('#roster');roster.hidden=mode!=='units';roster.replaceChildren();
 if(mode==='units'){
  const hints={move:pick?'옮길 칸을 누르세요. 점유된 칸은 자리를 바꿉니다.':'기체나 중계기를 선택한 뒤 목적지를 누르세요.',add:'빈칸에 추가하고, 기체를 누르면 진영과 종류를 교체합니다.',delete:'삭제할 기체를 누르세요. ↶ 로 되돌릴 수 있습니다.'};
  $('#hint').textContent=hints[tool];
  for(const [key,text] of [['move','이동'],['add','추가·교체'],['delete','삭제']])choice(roster,text,tool===key,()=>tool=key);
  if(tool==='add'){
   for(const [side,text] of [['ally','● 아군'],['enemy','◆ 적군']])choice(roster,text,team===side,()=>team=side);
   for(const entry of models){
    const n=Object.values(d.positions).filter(p=>p.team===team&&mechOf(p)===entry).length;
    choice($('#tools'),entry.name+' · '+classTraits[entry.type].name+' '+n,model===entry,()=>model=entry);
   }
  }else if(tool==='move')choice($('#tools'),pick?'선택 취소':'◇ 중계기',!!pick,()=>{});
  if(tool==='move')$('#tools button').onclick=()=>{pick=pick?null:'goal';render();};
  return;
 }
 for(const item of mode==='ground'?tiles:[0,1,2,3,4]){
  const b=document.createElement('button');
  if(mode==='ground'){
   b.innerHTML='<svg viewBox="0 0 80 80">'+icon(item)+'</svg>'+labels[item.kind];
   b.title=item.name;b.dataset.kind=item.kind;b.ariaPressed=String(item.kind===brush);
   b.onclick=()=>{brush=item.kind;tools();say(item.name);};
  }else{
   b.textContent=item/2+'칸';b.dataset.level=item;b.ariaPressed=String(item===level);
   b.onclick=()=>{level=item;tools();say('');};
  }
  $('#tools').append(b);
 }
}
function render(){
 buildGrid();$('#name').value=d.name;tools();refresh();Array.from(board.children).forEach(renderCell);
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{mode=b.dataset.tab;pick=null;say('');render();});
function paint(b){
 const {x,y}=b.point,grid=mode==='height'?d.heights:d.tiles,value=mode==='height'?level:brush;
 if(grid[y][x]===value)return;
 const old=grid[y][x],prior=d.heights[y][x];
 if(mode==='height')grid[y][x]=value;else paintGround(d,x,y,value);
 try{if(occupant(b.point))checkDesign(d);}
 catch(e){grid[y][x]=old;d.heights[y][x]=prior;say(e.message);return;}
 renderCell(b);
 for(const [dx,dy] of sides)if(d.tiles[y+dy]?.[x+dx])renderCell(board.children[(y+dy)*d.tiles[0].length+x+dx]);
}
function place(b){
 const id=occupant(b.point);
 if(tool!=='move'){
  if(id==='goal'){say('중계기는 이동 도구로 옮겨주세요.');return;}
  if(tool==='delete'&&!id)return;
  const before=structuredClone(d);
  if(id)delete d.positions[id];
  if(tool==='add'){
   const prefix=team==='ally'?'a':'e';
   let i=1;while(d.positions[prefix+i])i++;
   const next=id?.startsWith(prefix)?id:prefix+i;
   d.positions[next]={...b.point,team,type:model.type,mech:model.id};
  }
  try{checkDesign(d);}catch(e){d=before;say(e.message);return;}
  record(before);render();say(tool==='delete'?'기체 삭제 완료':model.name+' 배치 완료');return;
 }
 if(!pick||pick===id){pick=pick?null:id;render();say(pick&&d.positions[pick]?mechOf(d.positions[pick]).name:'');return;}
 const before=structuredClone(d),pos=k=>k==='goal'?d.objective:d.positions[k],old={x:pos(pick).x,y:pos(pick).y};
 Object.assign(pos(pick),b.point);if(id)Object.assign(pos(id),old);
 try{checkDesign(d);}catch(e){d=before;say(e.message);return;}
 pick=null;record(before);render();say('배치 변경 완료');
}
board.onpointerdown=e=>{
 const b=e.target.closest('button');if(!b||e.button||drag||mode==='units'||e.pointerType==='touch')return;
 say('');drag={id:e.pointerId,before:structuredClone(d),last:b.point};board.setPointerCapture(e.pointerId);paint(b);
};
board.onpointermove=e=>{
 if(drag?.id!==e.pointerId)return;
 const b=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-cell]');if(!b)return;
 const {x,y}=drag.last,dx=b.point.x-x,dy=b.point.y-y,n=Math.max(Math.abs(dx),Math.abs(dy));
 for(let i=1;i<=n;i++)paint(board.children[Math.round(y+dy*i/n)*d.tiles[0].length+Math.round(x+dx*i/n)]);
 drag.last=b.point;
};
board.onlostpointercapture=board.onpointercancel=board.onpointerup=e=>{
 if(drag?.id===e.pointerId){record(drag.before);drag=null;}
};
board.onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(mode==='units')place(b);
 else if(!e.detail||e.pointerType==='touch'){const before=structuredClone(d);paint(b);record(before);}
};
$('#blank').onclick=()=>{
 const before=structuredClone(d);d.tiles.forEach(row=>row.fill('floor'));d.heights.forEach(row=>row.fill(0));
 pick=null;record(before);render();say('배치를 유지하고 지형을 초기화했습니다.');
};
function library(){
 const maps=JSON.parse(localStorage.getItem(LIBRARY)??'[]');
 if(!Array.isArray(maps))throw Error('맵 목록을 읽지 못했습니다.');
 return maps.map(readDesign);
}
$('#export-map').onclick=()=>{
 try{
  checkDesign(d);checkTeams(d);
  const file=new Blob([JSON.stringify(d)],{type:'application/json'});
  const link=document.createElement('a');
  link.href=URL.createObjectURL(file);link.download=d.name.trim()+'.json';
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  say('Alpha 전장 선택에서 이 JSON 파일을 불러올 수 있습니다.');
 }catch(e){say(e.message);}
};
$('#save').onclick=()=>{
 try{
  d.name=d.name.trim();checkDesign(d);const maps=library(),index=maps.findIndex(m=>m.name===d.name);
  if(index>=0&&!confirm('같은 이름의 맵을 덮어쓸까요?'))return;
  if(index<0)maps.push(d);else maps[index]=d;
  localStorage.setItem(LIBRARY,JSON.stringify(maps));cache();render();say('이 브라우저에 저장했습니다.');
 }catch(e){say('저장 실패 · '+e.message);}
};
$('#load').onclick=()=>{
 try{
  $('#list').replaceChildren();
  for(const [i,m] of [template(),...library()].entries()){
   const b=document.createElement('button');b.textContent=(i?'':'기본 · ')+m.name;
   b.onclick=()=>{const before=d;d=structuredClone(m);pick=null;record(before);render();$('dialog').close();say('맵을 불러왔습니다.');};
   $('#list').append(b);
  }
  $('dialog').showModal();
 }catch(e){say(e.message);}
};
$('#close').onclick=()=>$('dialog').close();
$('#play').onclick=()=>{
 try{
  checkDesign(d);checkTeams(d);
  if(!cache())return;
  const game=document.querySelector('header a').href;
  const target=new URL(game);
  if(target.hostname==='127.0.0.1'&&target.port==='4392'){
   target.hash='map='+encodeURIComponent(JSON.stringify(d));
   window.open(target.href,'_blank','noopener');
  }else{
   $('#export-map').click();
   say('맵 파일을 내려받았습니다. 게임 실행 → 자유 작전 → 맵 파일 불러오기에서 선택하세요.');
  }
 }catch(e){say(e.message);}
};
render();
