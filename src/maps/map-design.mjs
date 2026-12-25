import {factoryMap,buildMap,legend} from './factory-map.mjs';
import {factoryBase,MAPS} from './stages.mjs';
import {CLASSES,chassis} from '../battle/data.mjs';
import {validMech,mechOf} from '../battle/roster.mjs';
import {blocked} from './industrial.mjs';

export const DRAFT='aegis-front:editor:v1', LIBRARY='aegis-front:maps:v1';
export const kinds=Object.values(legend);
export function template(){
 const {name,tiles,heights,objective}=factoryMap;
 const positions=Object.fromEntries(Object.values(factoryBase().units).map(({id,x,y,type,team})=>[id,{x,y,type,team}]));
 return structuredClone({version:2,name,tiles,heights,objective,positions});
}

export const minSize=4,maxSize=40;
const dimension=n=>Number.isInteger(n)&&n>=minSize&&n<=maxSize;
export function readDesign(d){
 if(d?.version===1){
  const legacy=template().positions;
  if(!d.positions||Object.keys(d.positions).length!==Object.keys(legacy).length)throw Error('기존 배치 정보를 확인하세요.');
  d={...d,version:2,positions:Object.fromEntries(Object.entries(legacy).map(([id,{team,type}])=>[id,{...d.positions[id],team,type}]))};
 }
 return checkDesign(d);
}
export function checkDesign(d){
 const h=d?.tiles?.length,w=d?.tiles?.[0]?.length;
 const grid=(rows,test)=>Array.isArray(rows)&&rows.length===h&&rows.every(row=>Array.isArray(row)&&row.length===w&&row.every(test));
 if(d?.version!==2||!dimension(w)||!dimension(h)||typeof d.name!=='string'||!d.name.trim()||d.name.length>24||
 !grid(d.tiles,t=>kinds.includes(t))||!grid(d.heights,n=>Number.isInteger(n)&&n>=0&&n<=4))throw Error('맵 이름 또는 지형 데이터가 올바르지 않습니다.');
 if(!d.positions||typeof d.positions!=='object'||Array.isArray(d.positions))throw Error('기체 목록을 확인하세요.');
 for(const [id,p] of Object.entries(d.positions)){
  if(!/^[ae][1-9][0-9]*$/.test(id)||p?.team!==(id[0]==='a'?'ally':'enemy')||!Object.hasOwn(CLASSES,p.type)||!validMech(p))throw Error('기체 종류와 진영을 확인하세요.');
 }
 const used=new Set();
 for(const p of [d.objective,...Object.values(d.positions)]){
  const {x,y}=p??{},tile=d.tiles[y]?.[x],k=x+','+y;
  if(!Number.isInteger(x)||!Number.isInteger(y)||!tile||blocked(tile)||tile==='fire'||used.has(k))throw Error('기체와 목표는 서로 다른 안전한 칸에 배치하세요.');
  used.add(k);
 }
 return d;
}
export function resizeDesign(source,w,h){
 if(!dimension(w)||!dimension(h))throw Error('가로와 세로는 각각 4~40칸입니다.');
 const d=structuredClone(source);
 for(const layer of ['tiles','heights']){
  d[layer]=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>source[layer][y]?.[x]??(layer==='tiles'?'floor':0)));
 }
 const free=new Map();
 d.tiles.forEach((row,y)=>row.forEach((t,x)=>{if(!blocked(t)&&t!=='fire')free.set(y*w+x,{x,y});}));
 const moved=[];
 for(const p of [d.objective,...Object.values(d.positions)]){
  if(p.x>=w||p.y>=h)moved.push(p);
  else free.delete(p.y*w+p.x);
 }
 if(moved.length>free.size)throw Error('배치할 빈칸이 부족합니다. 먼저 기체를 줄이거나 더 큰 맵을 선택하세요.');
 for(const p of moved){
  const distance=q=>Math.abs(q.x-p.x)+Math.abs(q.y-p.y);
  const cell=[...free.values()].reduce((a,b)=>distance(a)<=distance(b)?a:b);
  Object.assign(p,cell);free.delete(cell.y*w+cell.x);
 }
 return {design:checkDesign(d),moved:moved.length};
}
export function checkTeams(d){
 const teams=new Set(Object.values(d.positions).map(p=>p.team));
 if(teams.size!==2)throw Error('테스트하려면 아군과 적군이 각각 한 기 이상 필요합니다.');
}
export function testBattle(data){
 const d=readDesign(data);checkTeams(d);
 const s=factoryBase(),base=Object.values(s.units);
 MAPS.custom=buildMap(structuredClone(d));
 s.mapId='custom';s.objective={x:d.objective.x,y:d.objective.y};
 s.units=Object.fromEntries(Object.entries(d.positions).map(([id,{x,y,team,type,mech}])=>{
  const model=base.find(u=>u.type===chassis(type)&&u.team==='ally'),side=team==='ally'?'E':'W';
  return [id,{...model,...(mech?{mech}:{}),type,hp:CLASSES[type].hp,id,x,y,team,facing:side,spriteSide:side,name:(team==='enemy'?'적 ':'')+(mech?mechOf({mech}).name:CLASSES[type].name)+' '+id.slice(1)}];
 }));
 s.selected=Object.values(s.units).find(u=>u.team==='ally').id;
 s.log=['편집 맵 테스트 · '+d.name];
 return s;
}
