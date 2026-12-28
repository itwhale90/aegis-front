import {refreshBarrages} from '../../core/battle/rules.mjs';
// The editor, bundled missions and user imports share the same v2 terrain vocabulary.
import {readDesign,checkTeams} from '../../core/maps/map-design.mjs';
import {factoryBase,MAPS} from '../../core/maps/stages.mjs';
import {redCompanyDesign} from '../../core/maps/red-company.mjs';
import {frontier} from './frontier.mjs';
import {buildMap,legend} from '../../core/maps/factory-map.mjs';
import {valid} from '../../core/battle/storage.mjs';
import {CLASSES} from '../../core/battle/data.mjs';
import {mechOf,registerTrial} from '../../core/battle/roster.mjs';
import {roster as packaged} from './roster.mjs';
import {designation,issue} from './service.mjs';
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
  allies:[['sniper',5,3],['scout',4,6],['shield',4,8],['cannon',2,8],['line',4,9],['tempest',3,12]],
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
  allies:[['scout',6,9],['shield',6,8],['line',5,10],['tempest',4,11],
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
 const {name,tiles,heights,objective}=MAPS.factory;
 const positions={};
 // Same six chassis for each side. The gate, elevated rifle lane and rear
 // launchers give both teams a place to use their specialist weapons.
 const allies=[['shield',3,6],['scout',3,3],['line',4,6],['cannon',2,6],['tempest',3,8],['sniper',4,3]];
 const enemies=[['shield',11,6],['cannon',12,5],['scout',6,8],['line',5,7],['sniper',9,2],['tempest',9,8]];
 for(const [team,slots] of [['ally',allies],['enemy',enemies]]){
  slots.forEach(([type,x,y],i)=>positions[team[0]+(i+1)]={x,y,team,type});
 }
 return readDesign({version:2,name,tiles,heights,objective,positions});
}

const designs=new Map([['factory',factory()]]);
MAPS['alpha-factory']=buildMap(designs.get('factory'));
for(const layout of layouts){
 const design=draw(layout);
 designs.set(layout.id,design);
 MAPS[layout.id]=buildMap(design);
}
const reserve=redCompanyDesign();
reserve.name='국경 도로 방어전';
for(const unit of Object.values(reserve.positions))delete unit.mech;
designs.set('red-company',readDesign(reserve));
MAPS['red-company']=buildMap(reserve);
const crossing=draw(frontier);
designs.set(frontier.id,crossing);
MAPS[frontier.id]=buildMap(crossing);

function metadata(id,{name,tiles,heights,objective,positions}){
 const slots=Object.values(positions);
 const allies=slots.filter(p=>p.team==='ally'),enemies=slots.filter(p=>p.team==='enemy');
 const cell=({x,y})=>({x,y});
 return {id,name,width:tiles[0].length,height:tiles.length,objective,tiles,heights,
  allies:allies.map(u=>issue[u.type][0]),enemies:enemies.length,allyCells:allies.map(cell),enemyCells:enemies.map(cell)};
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
  positions[id]={x:p.x,y:p.y,team:p.team,type:profile(modelKey(p)).type};
 }
 return {version:2,name:d.name.trim(),objective:{x:d.objective.x,y:d.objective.y},tiles:d.tiles,heights:d.heights,positions};
}
export function inspect(value){return metadata('custom',importDesign(value));}
export function activate(raw,restore=false){
 const design=raw.mapId==='custom'?importDesign(raw.design):designs.get(raw.mapId);
 if(!design)throw Error('저장된 전장을 찾을 수 없습니다.');
 if(raw.mapId==='custom')MAPS.custom=buildMap(design);
 if(restore){
  const count=Object.keys(raw.units??{}).length;
  const legacy=raw.mapId==='factory'&&[15,16].includes(count);
  const mapId=raw.mapId==='factory'?'alpha-factory':raw.mapId;
  if(legacy)MAPS['alpha-factory-'+count]={...MAPS[mapId],unitCount:count};
  if(!valid({...raw,mapId:legacy?'alpha-factory-'+count:mapId})||!Object.hasOwn(raw.units,raw.selected)||Object.values(raw.units).some(u=>!modelKey(u))||
    Object.entries(design.positions).some(([id,p])=>raw.units[id]?.team!==p.team)||
    legacy&&['a7','e7','e8',...(count===16?['a8']:[])].some(id=>raw.units[id]?.team!==(id[0]==='a'?'ally':'enemy')))
   throw Error('저장된 전장과 기체 배치를 확인하세요.');
  if(!raw.classCombat)for(const u of Object.values(raw.units)){
   if(u.withdraw){delete u.withdraw;u.acted=true;}
   u.slow=0;
  }
  refreshBarrages(raw);
  raw.classCombat=true;
  raw.missileOnly=true;
  for(const u of Object.values(raw.units)){
   delete u.mech;
   delete u.comboReady;
   delete u.bladeGuard;
   u.name=designation(u.type,u.team==='enemy');
  }
  if(raw.mapId==='custom')raw.design=design;
 }
}

export function deploy(mode='factory',squad,design){
 const d=mode==='custom'?importDesign(design):designs.get(mode);
 if(!d)throw Error('전장을 찾을 수 없습니다.');
 const s=factoryBase();
 s.classCombat=true;
 s.missileOnly=true;
 s.scenario=s.mapId=mode;
 s.objective={...d.objective};
 s.units={};
 let index=0;
 const count=Object.values(d.positions).filter(p=>p.team==='ally').length;
 if(mode==="factory"&&Array.isArray(squad)&&[7,8].includes(squad.length))squad=squad.slice(0,count);
 if(squad!=null&&(!Array.isArray(squad)||squad.length!==count))throw Error('아군 배치 슬롯을 모두 채우세요.');
 for(const [id,{x,y,team,...model}] of Object.entries(d.positions)){
  const slot=team==='ally'&&squad?profile(squad[index++]):model;
  const type=slot.type,def=CLASSES[type],facing=team==='ally'?'E':'W';
  const name=designation(type,team==='enemy');
  s.units[id]={id,x,y,team,type,name,hp:def.hp,shieldHp:def.shieldHp??0,facing,spriteSide:facing,
   charged:false,moved:false,acted:false,guarding:false,shield:null,slow:0};
 }
 s.selected=Object.values(s.units).find(u=>u.team==='ally').id;
 s.log=[d.name+' · 작전 개시'];
 if(mode==='custom'){
  s.design=d;
  activate(s);
 }
 return s;
}
