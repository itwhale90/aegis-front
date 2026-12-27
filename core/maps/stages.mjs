import {CLASSES,SAVE_VERSION,chassis} from '../battle/data.mjs';

export const TERRAIN={wreck:[[5,0],[5,1],[5,3],[5,5],[5,7],[5,8],[8,6]],cover:[[3,2],[3,6],[7,2],[8,4],[9,6]]};
import {mechOf} from '../battle/roster.mjs';
import {factoryMap,buildMap,deployment,regulusSpawn,factoryModels,factoryReserves} from './factory-map.mjs';
import {redCompanyDesign} from './red-company.mjs';
export const MAPS={
 factory:factoryMap,
 'red-company':buildMap(redCompanyDesign()),
 legacy:{width:12,height:9,objective:{x:10,y:4},terrain:TERRAIN},
 elevation:{orbit:true,width:8,height:6,unitCount:7,objective:{x:7,y:0},terrain:{wreck:[],cover:[[1,2],[6,2]]},heights:[
  [0,0,0,0,1,2,3,4],
  [0,0,0,1,1,2,2,2],
  [0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0],
  [0,0,0,2,2,2,2,0],
  [0,0,1,1,2,2,2,0]
 ]},
 depth:{orbit:true,width:22,height:16,unitCount:16,objective:{x:18,y:4},terrain:{
  wreck:[[4,4],[5,4],[8,5],[13,5],[16,8],[16,9],[5,11],[6,11],[13,12],[19,12]],
  cover:[[3,5],[6,6],[9,6],[12,6],[15,6],[18,6],[6,10],[10,10],[15,10],[18,10]]
 }},
 wide:{width:20,height:15,objective:{x:18,y:7},terrain:{
  wreck:[...[0,1,3,4,5,6,8,9,11,12,13,14].map(y=>[8,y]),...[0,1,2,4,5,6,8,9,10,12,13,14].map(y=>[13,y]),[4,3],[5,12],[17,2],[18,12]],
  cover:[[3,3],[6,2],[7,7],[9,7],[12,7],[14,7],[15,4],[16,10],[11,12],[17,11],[6,10],[10,3],[14,11]]
 }}
};
export const mapOf=s=>MAPS[s?.mapId||'legacy'];
export const elevationAt=(s,x,y)=>mapOf(s).heights?.[y]?.[x]??0;
export const key=(x,y)=>`${x},${y}`;
export const BUILDING_HP=3;
export const intactBuildings=s=>mapOf(s).buildings?.filter(b=>s.buildingHp?.[key(Math.floor(b.x),Math.floor(b.y))]!==0);
export const terrain=(x,y,s)=>mapOf(s).tiles?(s.buildingHp?.[key(x,y)]===0?"rubble":s.destroyedTanks?.includes(key(x,y))?"fire":mapOf(s).tiles[y]?.[x]):mapOf(s).terrain.wreck.some(p=>p[0]===x&&p[1]===y)?'wreck':mapOf(s).terrain.cover.some(p=>p[0]===x&&p[1]===y)?'cover':'floor';
export function initial(){
 const specs=[['a1','shield',2,4,'류 / 아이기스'],['a2','scout',2,6,'린 / 스트라이더'],['a3','line',1,3,'도윤 / 워든'],['a4','cannon',1,4,'세라 / 랜서'],['e1','cannon',10,4,'적 관통기'],['e2','shield',8,2,'적 방패기'],['e3','line',9,6,'적 전열기'],['e4','scout',9,7,'적 기동기'],['e5','line',10,2,'적 수비기']];
 return {version:SAVE_VERSION,mapId:'legacy',turn:1,phase:'player',selected:'a1',mode:'move',layout:'dock',revision:0,log:['중계기 확보 작전 개시. 방패와 포격기의 사선을 확인하십시오.'],units:Object.fromEntries(specs.map(([id,type,x,y,name])=>[id,{id,type,x,y,name,team:id[0]==='a'?'ally':'enemy',hp:CLASSES[type].hp,shieldHp:CLASSES[type].shieldHp??0,moved:false,acted:false,guarding:false,facing:id[0]==='a'?'E':'W',spriteSide:id[0]==='a'?'E':'W',charged:type==='cannon',shield:null,slow:0}])),objective:{...MAPS.legacy.objective},outcome:null};
}
export const relayBattle=()=>deployTempest(elevationInitial(),3,2);
export const wideBattle=()=>deployTempest(wideInitial(),3,8);
function deployTempest(s,x,y){
 const id='a5',type='tempest';
 s.units[id]={...s.units.a3,id,type,name:'템페스트',hp:CLASSES[type].hp,x,y};
 return s;
}
export function wideInitial(){
 const s=initial();s.mapId='wide';s.objective={...MAPS.wide.objective};
 const positions={a1:[3,7],a2:[3,10],a3:[2,6],a4:[2,7],e1:[18,7],e2:[15,6],e3:[16,10],e4:[16,11],e5:[17,4]};
 for(const [id,[x,y]] of Object.entries(positions))Object.assign(s.units[id],{x,y});

 s.log=['광역 중계 기지 · 중앙 사선과 상·하단 우회로를 이용해 중계기를 확보하세요.'];return s;
}
export function elevationInitial(){
 const s=initial();s.mapId='elevation';s.objective={...MAPS.elevation.objective};s.selected='a2';
 const positions={a1:[4,3],a2:[2,4],a3:[3,3],a4:[2,1],e1:[7,3],e3:[7,1],e4:[5,4]};
 s.units=Object.fromEntries(Object.entries(positions).map(([id,[x,y]])=>[id,{...s.units[id],x,y}]));

 s.log=['고가 중계소 · 계단과 도약으로 고지를 확보하고 중앙 빔을 차단하세요.'];
 return s;
}
export function squadInitial(){
 const state=elevationInitial();
 state.units.e4.x=6;
 state.units.a1.y=4;
 state.units.a3.x=2;
 state.selected='a4';
 return state;
}
export function depthInitial(){
 const s=initial();
 const formation=[
  ['a1',8,9],['a2',9,8],['a3',10,7],['a4',11,6],
  ['e1',19,13],['e2',11,9],['e3',2,1],['e4',12,10],['e5',12,8],
  ['e6',5,3,'e1'],['e7',2,4,'e2'],['e8',7,5,'e4'],
  ['e9',9,4,'e3'],['e10',16,11,'e3'],['e11',18,14,'e4'],['e12',20,14,'e2']
 ];
 const units=Object.fromEntries(formation.map(([id,x,y,base=id])=>[id,{...s.units[base],id,x,y}]));
 return {...s,mapId:'depth',units,objective:{...MAPS.depth.objective},selected:'a3',
  log:['광역 기동 시험장 · 시점을 돌려 가까운 기체와 먼 기체를 비교하세요.']};
}
export function flankDrill(){
 const s=initial();s.scenario='flank';s.selected='a2';
 const positions={a1:[6,4],a2:[7,4],a3:[6,2],a4:[3,4],e1:[10,4],e2:[8,4],e3:[0,8],e4:[9,3],e5:[6,6]};
 for(const [id,[x,y]] of Object.entries(positions))Object.assign(s.units[id],{x,y});
 s.log=['돌파 훈련 · 빔 사선의 방패를 우회해 지원 사격과 이동·도약으로 관통기를 노리세요.'];return s;
}

export function factoryBase(){
 const s=wideBattle();
 s.mapId='factory';s.objective={...factoryMap.objective};s.destroyedTanks=[];
 s.units=Object.fromEntries(deployment.map(([id,x,y,source=id])=>[id,{...s.units[source],id,x,y}]));
 s.log=['산업단지 진입 · 중앙 도로의 포격과 남쪽 용광로에 주의하세요.'];
 return s;
}

export function deployDesign(d,mapId){
 const s=factoryBase(),base=Object.values(s.units);
 s.mapId=mapId;s.objective={x:d.objective.x,y:d.objective.y};
 s.units=Object.fromEntries(Object.entries(d.positions).map(([id,{x,y,team,type,mech}])=>{
  const model=base.find(u=>u.type===chassis(type)&&u.team==='ally'),side=team==='ally'?'E':'W';
  const label=mech?mechOf({mech}).name:CLASSES[type].name;
  const name=(team==='enemy'?'적 ':'')+label+(mapId==='custom'?' '+id.slice(1):'');
  return [id,{...model,...(mech?{mech}:{}),type,hp:CLASSES[type].hp,id,x,y,team,facing:side,spriteSide:side,name}];
 }));
 s.selected=Object.values(s.units).find(u=>u.team==='ally').id;
 return s;
}
export function redCompanyBattle(){
 const s=deployDesign(redCompanyDesign(),'red-company');
 s.log=['벨카 연방 · 적색 중대 — 북쪽 도로에서 관통 빔을 쏘고 남쪽 도로의 적 빔을 방패로 막으세요.'];
 return s;
}

export function deployRegulus(s){
 const {id,x,y}=regulusSpawn;
 if(s.mapId!=='factory'||s.units[id]||s.outcome)return false;
 const blocked=new Set([...Object.values(s.units).filter(u=>u.hp>0),s.objective,...(s.pendingMove?.path??[])].map(p=>key(p.x,p.y)));
 const candidates=[];
 for(let j=0;j<factoryMap.height;j++)for(let i=0;i<factoryMap.width/2;i++){
  if(!blocked.has(key(i,j))&&['floor','road','grate'].includes(terrain(i,j,s)))
   candidates.push({x:i,y:j,d:Math.abs(i-x)+Math.abs(j-y)});
 }
 const slot=candidates.sort((a,b)=>a.d-b.d)[0];
 if(!slot)return false;
 const model=Object.values(initial().units).find(u=>u.team==='ally'&&u.type===regulusSpawn.type);
 const hero={...model,...regulusSpawn,x:slot.x,y:slot.y};
 s.units={[id]:hero,...s.units};
 return true;
}
export function factoryBattle(){
 const s=factoryBase();
 for(const [id,mech] of Object.entries(factoryModels)){
  const model=mechOf({mech});
  if(model.type!==s.units[id].type)throw Error('Factory class mismatch '+id);
  Object.assign(s.units[id],{mech,name:model.name});
 }
 deployRegulus(s);
 s.selected=regulusSpawn.id;
 return s;
}

export function factoryOperation(){
 const s=factoryBattle();
 for(const slot of factoryReserves){
  const model=mechOf(slot);
  if(!model)continue;
  const base=Object.values(s.units).find(u=>u.team==='ally'&&u.type===chassis(model.type));
  s.units[slot.id]={...base,...slot,name:model.name,type:model.type,hp:CLASSES[model.type].hp};
 }
 return s;
}
