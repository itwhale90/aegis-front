import {factoryMap,buildMap,legend} from './factory-map.mjs';
import {factoryBattle,MAPS} from './stages.mjs';
import {blocked} from './industrial.mjs';

export const DRAFT='aegis-front:editor:v1', LIBRARY='aegis-front:maps:v1';
export const kinds=Object.values(legend);
export function template(){
 const {name,tiles,heights,objective}=factoryMap;
 const positions=Object.fromEntries(Object.values(factoryBattle().units).map(({id,x,y})=>[id,{x,y}]));
 return structuredClone({version:1,name,tiles,heights,objective,positions});
}
export function checkDesign(d){
 const grid=(rows,test)=>Array.isArray(rows)&&rows.length===factoryMap.height&&rows.every(row=>Array.isArray(row)&&row.length===factoryMap.width&&row.every(test));
 if(d?.version!==1||typeof d.name!=='string'||!d.name.trim()||d.name.length>24||
 !grid(d.tiles,t=>kinds.includes(t))||!grid(d.heights,n=>Number.isInteger(n)&&n>=0&&n<=4))throw Error('맵 이름 또는 지형 데이터가 올바르지 않습니다.');
 const ids=Object.keys(factoryBattle().units),used=new Set();
 if(Object.keys(d.positions??{}).length!==ids.length)throw Error('배치된 기체 수를 확인하세요.');
 for(const p of [d.objective,...ids.map(id=>d.positions[id])]){
  const {x,y}=p??{},tile=d.tiles[y]?.[x],k=x+','+y;
  if(!Number.isInteger(x)||!Number.isInteger(y)||!tile||blocked(tile)||tile==='fire'||used.has(k))throw Error('기체와 목표는 서로 다른 안전한 칸에 배치하세요.');
  used.add(k);
 }
 return d;
}
export function testBattle(d){
 checkDesign(d);
 const s=factoryBattle();
 MAPS.custom=buildMap(structuredClone(d));
 s.mapId='custom';s.objective={x:d.objective.x,y:d.objective.y};
 for(const [id,{x,y}] of Object.entries(d.positions))Object.assign(s.units[id],{x,y});
 s.log=['편집 맵 테스트 · '+d.name];
 return s;
}
