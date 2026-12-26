import {validMech,hasAbility} from './roster.mjs';
import {comboReadyAt} from './traits.mjs';
import {CLASSES,DIRS,SAVE_VERSION} from './data.mjs';
import {BUILDING_HP,deployRegulus,factoryOperation,terrain,MAPS} from '../maps/stages.mjs';
import {faceToward,spriteSide} from './rules.mjs';
import {deployment,regulusSpawn,factoryReserves} from '../maps/factory-map.mjs';
export const FACTORY_BACKUP='aegis-front:backup:factory-before-regulus:v1';
export const SAVE_KEY='aegis-front:v1';
export const BACKUP_KEY='aegis-front:backup:rules-v1';
const PREVIOUS_HP={shield:34,scout:20,line:28,cannon:16};
const LEGACY_HP={...PREVIOUS_HP,scout:22,cannon:24};
const VERSION_5_HP={shield:8,scout:5,line:7,cannon:4};
function maxHp(type,version){
 if(version===1)return LEGACY_HP[type];
 if(version<5)return PREVIOUS_HP[type];
 if(version===5)return VERSION_5_HP[type];
 const unit=CLASSES[type];
 return unit.hp+(version===6?(unit.shieldHp??0):0);
}
const point=(p,map=MAPS.legacy)=>p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.x<map.width&&p.y>=0&&p.y<map.height;
const shield=v=>v===null||v===undefined||(DIRS[v.dir]&&Number.isInteger(v.charge)&&v.charge>0&&v.charge<=2);
export const valid=s=>validFormat(s,false);
function validFormat(s,legacy){
 const version=legacy||SAVE_VERSION,map=version<4?MAPS.legacy:MAPS[s?.mapId];if(!map)return false;
 if(s.buildingHp!==undefined&&(!map.tiles||!s.buildingHp||typeof s.buildingHp!=='object'||Array.isArray(s.buildingHp)||
  !Object.entries(s.buildingHp).every(([k,h])=>Number.isInteger(h)&&h>=0&&h<=BUILDING_HP&&map.terrain.wreck.some(p=>p.join(',')===k))))return false;
 if(map.tiles&&(!Array.isArray(s.destroyedTanks)||new Set(s.destroyedTanks).size!==s.destroyedTanks.length||
  !s.destroyedTanks.every(k=>map.terrain.tank.some(p=>p.join(',')===k))))return false;
 const factory=map===MAPS.factory,hero=s?.units?.[regulusSpawn.id];
 if(factory&&(!deployment.every(([id])=>s.units?.[id])||
  hero&&(hero.mech!==regulusSpawn.mech||hero.type!==regulusSpawn.type||hero.team!=='ally')))return false;
 const extraTempest=['elevation','wide'].includes(s?.mapId)&&s.units?.a5?.type==='tempest';
 const reserves=factory?factoryReserves.filter(({id,mech})=>s.units[id]?.team==='ally'&&s.units[id].mech===mech):[];
 const expected=factory?deployment.length+Number(!!hero)+reserves.length:(map.unitCount??9)+Number(extraTempest);
 if(!(s?.version===version&&s.phase==='player'&&Number.isInteger(s.turn)&&s.turn>0&&s.units&&Object.keys(s.units).length===expected))return false;
 if(!Object.entries(s.units).every(([id,u])=>validMech(u)&&id===u.id&&CLASSES[u.type]&&['ally','enemy'].includes(u.team)&&Number.isInteger(u.hp)&&u.hp>=0&&u.hp<=maxHp(u.type,version)&&(version<7||Number.isInteger(u.shieldHp)&&u.shieldHp>=0&&u.shieldHp<=(u.hp>0?(CLASSES[u.type].shieldHp??0):0))&&point(u,map)&&shield(u.shield)&&(version===1||DIRS[u.facing]&&typeof u.charged==='boolean'&&(!u.travel||u.travel==='jump'&&u.type==='scout'&&u.moved))&&(version<3||typeof u.guarding==='boolean')))return false;
 if(!Array.isArray(s.log)||!s.log.every(l=>typeof l==='string')||s.objective?.x!==map.objective.x||s.objective?.y!==map.objective.y)return false;
 if(s.selected!==null&&!s.units[s.selected])return false;
 if(![null,'victory','defeat'].includes(s.outcome))return false;
 const occupied=Object.values(s.units).filter(u=>u.hp>0).map(u=>`${u.x},${u.y}`);
 if(new Set(occupied).size!==occupied.length)return false;
 if(s.fireOrders!==undefined&&(!s.fireOrders||typeof s.fireOrders!=='object'||Array.isArray(s.fireOrders)||
  !Object.entries(s.fireOrders).every(([id,o])=>s.units[id]?.team==='enemy'&&o&&
   (s.units[id].type==='cannon'?Object.hasOwn(DIRS,o.dir):s.units[id].type==='tempest'&&point(o.center,map)))))return false;
 if(Object.values(s.units).some(u=>u.withdraw&&(u.type!=='scout'||!hasAbility(u,'skirmish')||u.acted||s.pendingMove?.id===u.id)))return false;
 for(const u of Object.values(s.units)){
  if(u.bladeGuard!==undefined&&(u.bladeGuard!==true||!hasAbility(u,'riposte')))return false;
  if(u.comboReady!==undefined&&(u.comboReady!==true||!hasAbility(u,'riposte')||s.pendingMove?.id!==u.id))return false;
 }
 if(s.pendingMove){
  const p=s.pendingMove,u=s.units[p.id];
  if(!u||u.team!=='ally'||u.hp<=0||u.acted||!u.moved||!point(p.origin,map)||!shield(p.origin.shield)||terrain(p.origin.x,p.origin.y,version<4?{mapId:'legacy'}:s)==='wreck')return false;
  if(version>=2&&(!DIRS[p.origin.facing]||typeof p.origin.charged!=='boolean'))return false;
  if(!!u.comboReady!==comboReadyAt(u,p.origin))return false;
  if(p.jump!==undefined&&(p.jump!==true||version<7||u.travel!=='jump'||u.type!=='scout'))return false;
  if(!Array.isArray(p.path)||p.path.length<2||p.path.length>CLASSES[u.type].move+1+(p.jump?1:0)||!p.path.every(v=>point(v,map)))return false;
  if(p.path[0].x!==p.origin.x||p.path[0].y!==p.origin.y||p.path.at(-1).x!==u.x||p.path.at(-1).y!==u.y)return false;
  if(p.path.some((v,i)=>{
   if(!i)return false;
   const distance=Math.abs(v.x-p.path[i-1].x)+Math.abs(v.y-p.path[i-1].y);
   return p.jump&&i===p.path.length-1?distance<1||distance>3:distance!==1;
  }))return false;
 }
 return true;
}
export function load(storage,initial=factoryOperation){try{
 const raw=storage.getItem(SAVE_KEY);if(!raw)return {state:initial()};let s=JSON.parse(raw),note;
 if([1,2,3,4,5,6].includes(s.version)&&validFormat(s,s.version)){
  const sourceVersion=s.version,migrated=structuredClone(s);migrated.version=SAVE_VERSION;if(sourceVersion<4)migrated.mapId='legacy';
  if(migrated.mode==='suppress')migrated.mode='attack';
  for(const u of Object.values(migrated.units)){
   const oldMax=maxHp(u.type,sourceVersion);
   const {hp,shieldHp=0}=CLASSES[u.type];
   const total=Math.ceil(u.hp/oldMax*(hp+shieldHp));
   u.hp=Math.min(total,hp);u.shieldHp=Math.max(0,total-hp);
   u.facing=u.facing||u.shield?.dir||(u.team==='ally'?'E':'W');u.charged=u.charged??(u.type==='cannon'&&!u.moved);
   u.guarding=sourceVersion>=3?u.guarding:u.type==='shield'&&u.shield?.charge===2;u.shield=null;
  }
  if(migrated.pendingMove){const p=migrated.pendingMove,u=migrated.units[p.id],o=p.origin;o.facing=o.facing||o.shield?.dir||u.facing;o.charged=o.charged??(u.type==='cannon');o.guarding=sourceVersion>=3?!!o.guarding:u.type==='shield'&&o.shield?.charge===2;o.shield=null;const last=p.path.at(-1),previous=p.path.at(-2);faceToward(u,{x:u.x+last.x-previous.x,y:u.y+last.y-previous.y});}
  if(sourceVersion<4&&migrated.mode==='shield'){migrated.mode='move';delete migrated.draft;}
  const backup=sourceVersion===1?BACKUP_KEY:`aegis-front:backup:rules-v${sourceVersion}`;
  try{if(!storage.getItem(backup))storage.setItem(backup,raw);}catch{return {state:migrated,warning:'이전 저장 백업 실패 · 원본을 보호하기 위해 자동 저장을 중지했습니다.'};}
  s=migrated;note='이전 전투 백업 완료 · 기존 전장과 진행 유지 · 체력을 새 기준으로 환산';
 }
 if(!valid(s))return {state:initial(),warning:'저장 형식이 맞지 않습니다. 기존 저장은 덮어쓰지 않습니다.'};
 if(s.mapId==='factory'&&!s.outcome&&!s.units[regulusSpawn.id]){
  try{if(!storage.getItem(FACTORY_BACKUP))storage.setItem(FACTORY_BACKUP,raw);}
  catch{return {state:s,warning:'산업단지 백업 실패 · 원본 보호를 위해 합류와 자동 저장을 보류했습니다.'};}
  if(deployRegulus(s)){
   if(s.turn===1&&s.revision===0&&!s.pendingMove&&!s.draft?.target&&!s.draft?.menu&&!s.draft?.dockWeapon&&s.selected==='a1'&&s.mode==='move')s.selected=regulusSpawn.id;
   note='레귤루스 합류 · 기존 전투 백업 완료';
  }
 }
 if(s.pendingMove&&!s.pendingMove.origin.spriteSide){
  const {id,origin}=s.pendingMove;origin.spriteSide=spriteSide({...origin,team:s.units[id].team});
 }
 return {state:{...s,mode:['move','attack','jump','beam','salvo','shield','wait'].includes(s.mode)?s.mode:'move'},note};
}catch{return {state:initial(),warning:'저장 데이터를 읽지 못했습니다. 기존 저장은 덮어쓰지 않습니다.'};}}
export function save(storage,s,draft){try{storage.setItem(SAVE_KEY,JSON.stringify(draft?{...s,draft}:s));return true;}catch{return false;}}
