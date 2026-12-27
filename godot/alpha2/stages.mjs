// The editor, bundled missions and user imports share the same v2 terrain vocabulary.
import {readDesign,checkTeams} from '../../core/maps/map-design.mjs';
import {factoryBattle,factoryOperation,MAPS} from '../../core/maps/stages.mjs';
import {redCompanyDesign} from '../../core/maps/red-company.mjs';
import {buildMap,legend,factoryReserves} from '../../core/maps/factory-map.mjs';
import {valid} from '../../core/battle/storage.mjs';
import {CLASSES} from '../../core/battle/data.mjs';
import {mechOf,registerTrial} from '../../core/battle/roster.mjs';
import {roster as packaged} from './roster.mjs';
import {trials} from './trials.mjs';
export const roster={...packaged,...trials};

// Use the official rules whenever present. Alpha-only packages register locally
// so the web editor, canonical package registry and existing saves stay untouched.
const keysById=new Map();
for(const [key,{id,name,type,field}] of Object.entries(roster)){
 if(Object.hasOwn(CLASSES,key)||keysById.has(id))throw Error('중복된 편성 기체입니다. '+id);
 if(!mechOf({mech:id})&&field)registerTrial({...field,id,name,type,trial:true});
 if(!Object.hasOwn(CLASSES,type)||mechOf({mech:id})?.type!==type)throw Error('기체의 병종을 확인하세요. '+id);
 keysById.set(id,key);
}
export const modelKey=u=>u.mech==null||u.mech===u.type?u.type:keysById.get(u.mech);
export function profile(key){
 if(typeof key!=='string')throw Error('편성할 수 없는 기체입니다.');
 if(Object.hasOwn(CLASSES,key))return {type:key};
 if(!Object.hasOwn(roster,key))throw Error('편성할 수 없는 기체입니다.');
 return {type:roster[key].type,mech:roster[key].id};
}

// Each rectangle is [tile, x, y, width, height, elevation]. Later marks overlay earlier ones.
const layouts=[
 {
  id:'dock',name:'해안 보급창',size:[12,12],objective:[10,5],
  marks:[
   ['G',0,0,12,2],['G',0,10,12,2],['=',0,5,12],['=',6,0,1,12],
   ['D',2,2],['D',4,2],['R',9,2],['c',7,3],['c',2,6],['c',8,5],
   ['T',5,4],['r',7,4],['S',7,7],['#',4,8],['f',8,8],
   ['D',2,9],['D',9,9],['T',5,9],['P',10,5]
  ],
  allies:[['line',3,5],['shield',3,6],['sniper',2,4],['scout',3,8]],
  enemies:[['line',6,5],['scout',7,2],['shield',8,6],['cannon',10,7]]
 },
 {
  id:'ridge',name:'능선 중계망',size:[20,16],objective:[17,3],
  marks:[
   ['=',0,8,20],['=',10,0,1,16],['=',17,6,1,9],
   ['s',1,1,7,5,1],['h',2,2,5,3,2],['c',5,4,1,1,2],
   ['s',12,1,7,5,1],['h',13,2,5,3,2],['P',17,3,1,1,2],['R',15,2,1,1,2],
   ['R',8,2],['D',11,5],['c',6,6],['c',14,6],['r',9,7,3],['T',8,7],['c',12,8],
   ['#',2,10,3],['D',8,10],['T',12,10],['S',15,10],['R',3,13],
   ['G',6,12,9,2],['c',7,12],['c',13,13],['r',10,14,3],['D',17,14]
  ],
  allies:[['sniper',5,3],['regulus',4,6],['rampart',4,8],['cannon',2,8],['fenrir',4,9],['tempest',3,12]],
  enemies:[['scout',9,3],['sniper',13,3],['line',9,6],['shield',11,8],['cannon',16,8],
   ['scout',10,11],['tempest',14,12],['line',14,4],['shield',17,5],['line',11,14]]
 },
 {
  id:'siege',name:'제철소 포위전',size:[24,18],objective:[20,9],
  marks:[
   ['=',0,3,24],['=',0,9,24],['=',0,14,24],['=',4,0,1,18],['=',19,0,1,18],
   ['G',9,0,6,18],['X',10,0,4,2],['X',10,5,4,3],['X',10,11,4,2],['X',10,16,4,2],
   ['=',9,3,6],['=',9,9,6],['=',9,14,6],['c',8,3],['c',15,3],
   ['s',1,5,5,3,1],['h',2,6,3,1,2],['s',18,5,5,3,1],['h',19,6,3,1,2],
   ['S',7,5],['R',16,5],['T',9,7],['T',14,7],['c',7,8],['c',16,8],['P',20,9],
   ['c',7,10],['c',16,10],['r',9,10,2],['r',13,10,2],['T',9,11],['T',14,11],
   ['D',6,12],['D',17,12],['#',2,12,2],['#',20,12,2],['c',8,14],['c',15,14],
   ['D',2,1],['D',21,1],['R',6,16],['S',17,16],['f',8,16],['f',15,16]
  ],
  allies:[['regulus',6,9],['rampart',6,8],['fenrir',5,10],['tempest',4,11],
   ['cannon',4,9],['scout',5,14],['sniper',4,6]],
  enemies:[['scout',10,3],['line',14,2],['cannon',17,3],['sniper',19,6],['shield',8,9],
   ['line',13,9],['cannon',18,9],['tempest',16,7],['scout',13,13],['shield',12,14],
   ['line',17,14],['line',14,15],['scout',19,11]]
 }
];

function draw({name,size:[w,h],objective:[x,y],marks,allies,enemies}){
 const tiles=Array.from({length:h},()=>Array(w).fill('floor'));
 const heights=tiles.map(row=>row.map(()=>0));
 for(const [symbol,left,top,width=1,height=1,z=0] of marks){
  for(let y=top;y<top+height;y++)for(let x=left;x<left+width;x++){
   tiles[y][x]=legend[symbol];heights[y][x]=z;
  }
 }
 const positions={};
 for(const [team,slots] of [['ally',allies],['enemy',enemies]]){
  slots.forEach(([model,x,y],i)=>positions[team[0]+(i+1)]={x,y,team,...profile(model)});
 }
 return readDesign({version:2,name,objective:{x,y},tiles,heights,positions});
}

function factory(){
 const s=factoryBattle(),{name,tiles,heights,objective}=MAPS.factory;
 const slot=({x,y,team,type,mech})=>({x,y,team,type,...(mech?{mech}:{})});
 const positions=Object.fromEntries(Object.values(s.units).map(u=>[u.id,slot(u)]));
 // Keep the same line slot and save schema. New sorties start on the central road.
 positions.a1.x=3;
 positions.a3={team:'ally',x:4,y:6,...profile('heron')};
 Object.assign(positions.a4,profile('heronCannon'));
 // Retain the first seven squad IDs and order in existing save files.
 positions.a7={team:'ally',x:5,y:5,...profile('fenrir')};
 const reserves=factoryOperation().units;
 for(const {id} of factoryReserves)if(reserves[id])positions[id]=slot(reserves[id]);
 return readDesign({version:2,name,tiles,heights,objective,positions});
}

const designs=new Map([['factory',factory()]]);
// The original web save slot reserves a6 for Regulus and does not count Fenrir.
// Validate the same terrain with flexible slots, without changing MAPS.factory.
MAPS['alpha-factory']=buildMap(designs.get('factory'));
const activeReserves=factoryReserves.filter(({id})=>designs.get('factory').positions[id]);
MAPS['alpha-factory-legacy']={...MAPS['alpha-factory'],unitCount:MAPS['alpha-factory'].unitCount-activeReserves.length};
for(const layout of layouts){
 const design=draw(layout);
 designs.set(layout.id,design);
 MAPS[layout.id]=buildMap(design);
}
designs.set('red-company',readDesign(redCompanyDesign()));

function metadata(id,{name,tiles,heights,objective,positions}){
 const slots=Object.values(positions);
 const allies=slots.filter(p=>p.team==='ally'),enemies=slots.filter(p=>p.team==='enemy');
 const cell=({x,y})=>({x,y});
 return {id,name,width:tiles[0].length,height:tiles.length,objective,tiles,heights,
  allies:allies.map(modelKey),enemies:enemies.length,allyCells:allies.map(cell),enemyCells:enemies.map(cell)};
}
export function missions(){
 return structuredClone(Array.from(designs,([id,d])=>metadata(id,d)));
}

function importDesign(value){
 const d=readDesign(typeof value==='string'?JSON.parse(value.replace(/^\uFEFF/,'')):value);
 checkTeams(d);
 // Keep only map data, never transport arbitrary extra editor properties into saves.
 const positions={};
 for(const [id,p] of Object.entries(d.positions)){
  positions[id]={x:p.x,y:p.y,team:p.team,...profile(modelKey(p))};
 }
 return {version:2,name:d.name.trim(),objective:{x:d.objective.x,y:d.objective.y},tiles:d.tiles,heights:d.heights,positions};
}
export function inspect(value){return metadata('custom',importDesign(value));}
export function activate(raw,restore=false){
 const design=raw.mapId==='custom'?importDesign(raw.design):designs.get(raw.mapId);
 if(!design)throw Error('저장된 전장을 찾을 수 없습니다.');
 if(raw.mapId==='custom')MAPS.custom=buildMap(design);
 if(restore){
  const legacy=raw.mapId==='factory'&&activeReserves.every(({id})=>!raw.units?.[id]);
  const mapId=legacy?'alpha-factory-legacy':raw.mapId==='factory'?'alpha-factory':raw.mapId;
  if(!valid({...raw,mapId})||!Object.hasOwn(raw.units,raw.selected)||Object.values(raw.units).some(u=>!modelKey(u))||
    Object.entries(design.positions).some(([id,p])=>{
     if(legacy&&activeReserves.some(slot=>slot.id===id))return false;
     return raw.units[id]?.team!==p.team;
    }))
   throw Error('저장된 전장과 기체 배치를 확인하세요.');
 }
}

export function deploy(mode='factory',squad,design){
 const d=mode==='custom'?importDesign(design):designs.get(mode);
 if(!d)throw Error('전장을 찾을 수 없습니다.');
 const s=factoryOperation();
 const base=s.units;
 s.scenario=s.mapId=mode;
 s.objective={...d.objective};
 s.units={};
 let index=0;
 const count=Object.values(d.positions).filter(p=>p.team==='ally').length;
 if(squad!=null&&(!Array.isArray(squad)||squad.length!==count))throw Error('아군 배치 슬롯을 모두 채우세요.');
 for(const [id,{x,y,team,...model}] of Object.entries(d.positions)){
  const slot=team==='ally'&&squad?profile(squad[index++]):model;
  if(mode==='factory'&&base[id]&&base[id].x===x&&base[id].y===y&&modelKey(slot)===modelKey(base[id])){
   s.units[id]=base[id];
   continue;
  }
  const type=slot.type,def=CLASSES[type],facing=team==='ally'?'E':'W';
  const name=(team==='enemy'?'적 ':'')+mechOf(slot).name;
  s.units[id]={id,x,y,team,...slot,name,hp:def.hp,shieldHp:def.shieldHp??0,facing,spriteSide:facing,
   charged:type==='cannon',moved:false,acted:false,guarding:false,shield:null,slow:0};
 }
 s.selected=Object.values(s.units).find(u=>u.team==='ally').id;
 s.log=[d.name+' · 작전 개시'];
 if(mode==='custom'){
  s.design=d;
  activate(s);
 }
 return s;
}
