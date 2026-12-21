import {wideInitial as initial,CLASSES,DIRS,terrain,MAPS} from './data.mjs';
import {faceToward} from './rules.mjs';
export const SAVE_KEY='aegis-front:v1';
export const BACKUP_KEY='aegis-front:backup:rules-v1';
const LEGACY_HP={scout:22,cannon:24};
const point=(p,map=MAPS.legacy)=>p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.x<map.width&&p.y>=0&&p.y<map.height;
const shield=v=>v===null||v===undefined||(DIRS[v.dir]&&Number.isInteger(v.charge)&&v.charge>0&&v.charge<=2);
export const valid=s=>validFormat(s,false);
function validFormat(s,legacy){
 const version=legacy||4,map=version<4?MAPS.legacy:MAPS[s?.mapId];if(!map)return false;
 if(!(s?.version===version&&s.phase==='player'&&Number.isInteger(s.turn)&&s.turn>0&&s.units&&Object.keys(s.units).length===9))return false;
 if(!Object.entries(s.units).every(([id,u])=>u&&id===u.id&&CLASSES[u.type]&&['ally','enemy'].includes(u.team)&&Number.isFinite(u.hp)&&u.hp>=0&&u.hp<=(version===1?(LEGACY_HP[u.type]||CLASSES[u.type].hp):CLASSES[u.type].hp)&&point(u,map)&&shield(u.shield)&&(version===1||DIRS[u.facing]&&typeof u.charged==='boolean'&&(!u.travel||u.travel==='jump'&&u.type==='scout'&&u.moved))&&(version<3||typeof u.guarding==='boolean')))return false;
 if(!Array.isArray(s.log)||!s.log.every(l=>typeof l==='string')||s.objective?.x!==map.objective.x||s.objective?.y!==map.objective.y)return false;
 if(s.selected!==null&&!s.units[s.selected])return false;
 if(![null,'victory','defeat'].includes(s.outcome))return false;
 const occupied=Object.values(s.units).filter(u=>u.hp>0).map(u=>`${u.x},${u.y}`);
 if(new Set(occupied).size!==occupied.length)return false;
 if(s.pendingMove){
  const p=s.pendingMove,u=s.units[p.id];
  if(!u||u.team!=='ally'||u.hp<=0||u.acted||!u.moved||!point(p.origin,map)||!shield(p.origin.shield)||terrain(p.origin.x,p.origin.y,{mapId:version<4?'legacy':s.mapId})==='wreck')return false;
  if(version>=2&&(!DIRS[p.origin.facing]||typeof p.origin.charged!=='boolean'))return false;
  if(!Array.isArray(p.path)||p.path.length<2||p.path.length>CLASSES[u.type].move+1||!p.path.every(v=>point(v,map)))return false;
  if(p.path[0].x!==p.origin.x||p.path[0].y!==p.origin.y||p.path.at(-1).x!==u.x||p.path.at(-1).y!==u.y)return false;
  if(p.path.some((v,i)=>i>0&&Math.abs(v.x-p.path[i-1].x)+Math.abs(v.y-p.path[i-1].y)!==1))return false;
 }
 return true;
}
export function load(storage){try{
 const raw=storage.getItem(SAVE_KEY);if(!raw)return {state:initial()};let s=JSON.parse(raw),note;
 if([1,2,3].includes(s.version)&&validFormat(s,s.version)){
  const sourceVersion=s.version,migrated=structuredClone(s);migrated.version=4;migrated.mapId='legacy';
  for(const u of Object.values(migrated.units)){
   const oldMax=sourceVersion===1?(LEGACY_HP[u.type]||CLASSES[u.type].hp):CLASSES[u.type].hp;
   u.hp=Math.ceil(u.hp/oldMax*CLASSES[u.type].hp);u.facing=u.facing||u.shield?.dir||(u.team==='ally'?'E':'W');u.charged=u.charged??(u.type==='cannon'&&!u.moved);
   u.guarding=sourceVersion===3?u.guarding:u.type==='shield'&&u.shield?.charge===2;u.shield=null;
  }
  if(migrated.pendingMove){const p=migrated.pendingMove,u=migrated.units[p.id],o=p.origin;o.facing=o.facing||o.shield?.dir||u.facing;o.charged=o.charged??(u.type==='cannon');o.guarding=sourceVersion===3?!!o.guarding:u.type==='shield'&&o.shield?.charge===2;o.shield=null;const last=p.path.at(-1),previous=p.path.at(-2);faceToward(u,{x:u.x+last.x-previous.x,y:u.y+last.y-previous.y});}
  if(migrated.mode==='shield'){migrated.mode='move';delete migrated.draft;}
  const backup=sourceVersion===1?BACKUP_KEY:`aegis-front:backup:rules-v${sourceVersion}`;
  try{if(!storage.getItem(backup))storage.setItem(backup,raw);}catch{return {state:migrated,warning:'이전 저장 백업 실패 · 원본을 보호하기 위해 자동 저장을 중지했습니다.'};}
  s=migrated;note='이전 전투 백업 완료 · 기존 12×9 전장과 진행 상태 유지';
 }
 if(!valid(s))return {state:initial(),warning:'저장 형식이 맞지 않습니다. 기존 저장은 덮어쓰지 않습니다.'};
 return {state:{...s,mode:['move','attack','jump','suppress','beam','shield','wait'].includes(s.mode)?s.mode:'move'},note};
}catch{return {state:initial(),warning:'저장 데이터를 읽지 못했습니다. 기존 저장은 덮어쓰지 않습니다.'};}}
export function save(storage,s,draft){try{storage.setItem(SAVE_KEY,JSON.stringify(draft?{...s,draft}:s));return true;}catch{return false;}}
