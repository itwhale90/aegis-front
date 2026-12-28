import {fireCost} from '../maps/industrial.mjs';
import {intention,salvoOrder} from './orders.mjs';
import {guard,tactical,prepareCombo} from './traits.mjs';
import {DIRS,weaponFor} from './data.mjs';
import {terrain,mapOf,key} from '../maps/stages.mjs';
import {recipient,buildingShot,missilePlan,missileTarget,alive,directionTo,at,shot,inShotRange,inside,traceBeam,moveOptions,moveBase,travelPlans,executeTrial,trialOptions,startSide} from './rules.mjs';
import {cachedThreat,announcedBeams} from './threat-rules.mjs';

export function suggestAttack(s,id,targetId){
 const u=s.units[id],target=s.units[targetId];
 if(!u||u.acted||!target||target.team===u.team||target.hp<=0)return null;
 const base=moveBase(s,id),options=moveOptions(s,id);
 if(!options.length)options.push({x:u.x,y:u.y,d:0,path:[{x:u.x,y:u.y}]});
 for(const p of options.sort((a,b)=>a.d-b.d||a.y-b.y||a.x-b.x)){
  const actor=prepareCombo({...base.units[id],x:p.x,y:p.y,moved:p.d>0},base.units[id]);
  const projected={...base,units:{...base.units,[id]:actor}};
  const hit=shot(projected,id,targetId);if(hit)return {...p,hit};
 }return null;
}
export const aimDirection=directionTo;
export function directionFor(s,ui){
 const u=s.units[s.selected];
 const mode=ui.weaponHover||s.mode;
 if(u&&ui.weaponHover==='beam'&&ui.target)return aimDirection(u,ui.target)||ui.dir;
 return u&&!ui.aimLocked&&ui.hover&&['beam','shield'].includes(mode)?aimDirection(u,ui.hover)||ui.dir:ui.dir;
}
// Only announced beam attacks are forecast, in the same order as the enemy AI.
export function shieldForecast(s,id,dir){
 const proposed=structuredClone(s),baseline=structuredClone(s);
 guard(proposed,proposed.units[id]);baseline.units[id].hp=0;
 const protectedIds=new Set(),paths=[];let blocks=0;
 const beforePlans=announcedBeams(baseline);
 for(const after of announcedBeams(proposed)){
  const before=beforePlans.find(p=>p.sourceId===after.sourceId)||{hits:[]};
  if(after.stop?.id===id){
   blocks++;for(const h of before.hits)if(h.id!==id&&s.units[h.id].team==='ally'&&!h.blocked)protectedIds.add(h.id);
  }
  paths.push({id:after.sourceId,...after});
 }
 return {blocks,protectedIds:[...protectedIds],paths};
}
export function dockBeamDirection(s,ui,cell){
 if(!cell||ui.dockWeapon!=='beam'||ui.menu||ui.busy||s.mode!=='move')return null;
 const u=s.units[s.selected];
 if(!u||u.acted||u.type!=='cannon')return null;
 const dir=aimDirection(u,cell);
 return dir&&traceBeam(s,u.id,dir).cells.some(p=>p.x===cell.x&&p.y===cell.y)?dir:null;
}
export function preview(s,ui){
 const u=s.units[s.selected];if(!u||u.hp<=0)return {dir:ui.dir};
 const aim=ui.target;
 const target=aim&&at(s,aim.x,aim.y);
 const dockDir=dockBeamDirection(s,ui,aim);
 const mode=dockDir?'beam':ui.weaponHover||(ui.dockWeapon==='beam'?null:ui.dockWeapon)||s.mode,dir=dockDir||directionFor(s,ui);
 const salvo=ui.aimLocked&&((mode==='salvo'&&target?.team!==u.team)||(s.classCombat&&mode==='focus'))?missilePlan(s,u.id,aim,mode==='focus'):null;
 const hit=mode==='attack'&&target?shot(s,u.id,target.id):null;
 const beam=mode==='beam'?traceBeam(s,u.id,dir):null;
 const hoveringEnemy=ui.hover&&at(s,ui.hover.x,ui.hover.y)?.team==='enemy';
 const showLine=!ui.busy&&!u.acted&&(dockDir||ui.weaponHover||mode==='beam'&&ui.hover&&!hoveringEnemy);
 const attackLine=showLine?(hit?{kind:'shot',to:s.units[hit.id]}:beam?.cells.length?{kind:'beam',to:beam.cells.at(-1)}:null):null;
 const blocker=beam?.stop?.id;
 const beamProtected=mapOf(s).heights&&blocker?traceBeam({
  ...s,units:{...s.units,[blocker]:{...s.units[blocker],hp:0}}
 },u.id,dir).hits.filter(hit=>!beam.hits.some(actual=>actual.id===hit.id)).map(hit=>hit.id):[];
 const structures=!ui.aimLocked?[]:salvo?.structures??beam?.structures??(mode==='attack'?[buildingShot(s,u.id,aim)].filter(Boolean):[]);
 return {structures,mode,dir,target,hit,salvo,attackLine,beam,beamProtected,
  shield:mode==='shield'?shieldForecast(s,u.id,dir):null};
}
export function beamDirectionTo(s,id,targetId){
 const u=s.units[id],t=s.units[targetId];
 if(!u||u.type!=='cannon'||u.acted||!t||t.hp<=0||(u.x!==t.x&&u.y!==t.y))return null;
 const dir=aimDirection(u,t);return dir&&traceBeam(s,id,dir).hits.some(h=>h.id===targetId)?dir:null;
}
export function canFireAt(s,id,mode,cell){
 const unit=s.units[id];
 if(!unit||!cell||unit.acted||unit.hp<=0)return false;
 const target=at(s,cell.x,cell.y);
 if(mode==='attack')return target?!!shot(s,id,target.id):!!buildingShot(s,id,cell);
 if(mode==='salvo'||s.classCombat&&mode==='focus'){
  const plan=missilePlan(s,id,cell,mode==='focus');
  if(mode==='focus')return !!plan&&!s.barrages?.some(b=>b.id===id);
  return !!(plan?.structures?.length||plan?.hits.some(h=>s.units[h.id].team!==unit.team));
 }
 if(mode!=='beam'||unit.type!=='cannon')return false;
 const dir=aimDirection(unit,cell);
 if(!dir)return false;
 const {cells,hits,structures}=traceBeam(s,id,dir);
 return cells.some(p=>p.x===cell.x&&p.y===cell.y)&&(!!structures?.length||hits.some(h=>h.damage>0&&s.units[h.id].team!==unit.team));
}
export function approachPlan(s,id,targetId,mode='attack'){
 const u=s.units[id],t=s.units[targetId];
 if(!u||u.withdraw||u.hp<=0||u.acted||!t||t.hp<=0||u.team===t.team)return null;
 const current={x:u.x,y:u.y,d:0,path:[{x:u.x,y:u.y}],needsMove:false};
 if(s.autoApproach===false)return shot(s,id,targetId)||(mode!=='direct'&&beamDirectionTo(s,id,targetId))?current:null;
 const key=`${s.revision}:${id}:${targetId}:${mode}`;
 if(approachCache.state===s&&approachCache.plans.has(key))return approachCache.plans.get(key);
 if(approachCache.state!==s){approachCache.state=s;approachCache.plans=new Map();}
 const trial=s.pendingMove?.id===id&&s.pendingMove.jump?trialOptions(s,id):null;
 const options=trial?[{...current,steps:[]},...trial.walk,...trial.jump]:travelPlans(s,id),candidates=[];
 for(const p of options){
  const needsMove=p.x!==u.x||p.y!==u.y;
  const projected=needsMove?executeTrial(s,id,p.steps).state:s;
  if(needsMove&&projected===s)continue;
  const dir=mode==='direct'?null:beamDirectionTo(projected,id,targetId);
  const hit=shot(projected,id,targetId)||(dir&&traceBeam(projected,id,dir).hits.find(h=>h.id===targetId));if(!hit)continue;
  const risk=cachedThreat(s,id,p,p.steps);if(!risk)continue;
  candidates.push({...p,burn:fireCost(s,projected.pendingMove?.path??[]),hit,needsMove,beamCount:risk.beamCount,possibleCount:risk.possibleCount});
 }
 candidates.sort((a,b)=>a.beamCount-b.beamCount||a.burn-b.burn||a.possibleCount-b.possibleCount||a.d-b.d||a.y-b.y||a.x-b.x);
 const plan=candidates[0]||null;approachCache.plans.set(key,plan);return plan;
}
const approachCache={state:null,plans:new Map()};
export function weaponRange(s,id,mode='attack',from=null,dir=null){
 const unit=s.units[id];if(!unit||unit.withdraw||unit.hp<=0)return [];
 const u=from?{...unit,x:from.x,y:from.y}:unit;
 if(mode==='beam'){
  if(u.type!=='cannon')return [];
  const view={...s,units:{...s.units,[id]:u}},cells=new Map();
  for(const d of dir?[dir]:Object.keys(DIRS))for(const p of traceBeam(view,id,d).cells)cells.set(`${p.x},${p.y}`,p);
  return [...cells.values()];
 }
 if((mode==='salvo'||s.classCombat&&mode==='focus')&&u.type==='tempest'){
  const cells=[],map=mapOf(s);
  for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
   if(missileTarget(s,u,{x,y},mode==='focus'))cells.push({x,y});
  }
  return cells;
 }
 if(!['attack','move'].includes(mode))return [];
 const cells=[],{width:W,height:H,tiles}=mapOf(s),spec=weaponFor(u);
 // The highest cost case is a scout checking a one-tile weapon after each
 // possible jump. Bound the search, then let inShotRange handle sightlines.
 const limit=(spec.shotRange??spec.range)+(s.classCombat&&u.type==='sniper'?1:0);
 const blocked=tiles?['tank','furnace']:['wreck'];
 for(let y=Math.max(0,u.y-limit);y<=Math.min(H-1,u.y+limit);y++){
  const dx=limit-Math.abs(y-u.y);
  for(let x=Math.max(0,u.x-dx);x<=Math.min(W-1,u.x+dx);x++){
   if((x!==u.x||y!==u.y)&&!blocked.includes(terrain(x,y,s))&&inShotRange(s,u,{x,y}))cells.push({x,y});
  }
 }
 return cells;
}

// Enemy overlays show live danger, not the delayed 3×3 forecast. Expand
// each legal impact centre just once, even when many routes can reach it.
function artilleryThreat(board,unit,positions){
 const centres=new Map(),shots=new Set();
 for(const p of positions){
  const actor={...unit,x:p.x,y:p.y,moved:!!p.steps.length};
  const view={...board,units:{...board.units,[unit.id]:actor}};
  if(unit.type==='cannon'){
   for(const dir of Object.keys(DIRS)){
    const {cells,stop}=traceBeam(view,unit.id,dir);
    for(const {x,y} of cells){
     if(stop&&stop.kind!=='shield'&&stop.x===x&&stop.y===y)continue;
     shots.add(key(x,y));
    }
   }
   for(const {x,y} of weaponRange(view,unit.id,'attack'))shots.add(key(x,y));
  }else for(const cell of weaponRange(view,unit.id,'salvo')){
   centres.set(key(cell.x,cell.y),cell);
  }
 }
 const offsets=[[0,0],...Object.values(DIRS)];
 for(const centre of centres.values())for(const [dx,dy] of offsets){
  const x=centre.x+dx,y=centre.y+dy;
  if(!inside(x,y,board))continue;
  shots.add(key(x,y));
  if(terrain(x,y,board)==='tank')for(const [tx,ty] of Object.values(DIRS)){
   if(inside(x+tx,y+ty,board))shots.add(key(x+tx,y+ty));
  }
 }
 return shots;
}

let enemyRangeCache={state:null,revision:null};
export function enemyRanges(s,id){
 if(enemyRangeCache.state!==s||enemyRangeCache.revision!==s.revision||enemyRangeCache.selected!==s.selected){
  const enemyBoard=startSide(s,'enemy');
  // A movement preview vacates the selected unit's square. Keep all other
  // blockers, including any shield between the destination and a fixed beam.
  const actor=enemyBoard.units[s.selected];
  if(actor?.team==='ally'&&!s.units[s.selected].acted)delete enemyBoard.units[s.selected];
  enemyRangeCache={state:s,revision:s.revision,selected:s.selected,board:enemyBoard,plans:new Map(),enemies:alive(enemyBoard).filter(unit=>unit.team==='enemy')};
 }
 const {board,plans,enemies}=enemyRangeCache;
 const move=new Set(),attack=new Map(),immediate=new Set();
 for(const unit of enemies){
  if(id&&unit.id!==id)continue;
  if(!plans.has(unit.id)){
   const beam=intention(board,unit),salvo=salvoOrder(board,unit);
   const positions=beam||salvo||unit.type==='shield'&&!tactical(board)?[unit]:travelPlans(board,unit.id);
   const movement=new Set(positions.filter(p=>p.x!==unit.x||p.y!==unit.y).map(p=>key(p.x,p.y)));
   const shots=board.classCombat&&['cannon','tempest'].includes(unit.type)?artilleryThreat(board,unit,positions):new Set((salvo?salvo.cells:beam?beam.cells.filter(p=>!beam.stop||beam.stop.kind==='shield'||p.x!==beam.stop.x||p.y!==beam.stop.y):
    positions.flatMap(from=>{
     const source={...unit,x:from.x,y:from.y};
     return weaponRange(board,unit.id,'attack',from).filter(cell=>{
      // This overlay describes a hypothetical ally on the tile.
      const aim={x:cell.x,y:cell.y,team:'ally'};
      return recipient(board,source,aim)===aim;
     });
    })).map(p=>key(p.x,p.y)));
   // Same vacated tile and guard state as the movement envelope. One ID
   // per gunner regardless of how many firing positions cover a tile.
   const direct=new Set();
   if(board.classCombat){
    if(['cannon','tempest'].includes(unit.type)){
     for(const cell of artilleryThreat(board,unit,[{...unit,steps:[]}]))direct.add(cell);
    }else for(const cell of weaponRange(board,unit.id,'attack')){
     const aim={x:cell.x,y:cell.y,team:'ally'};
     if(recipient(board,unit,aim)===aim)direct.add(key(cell.x,cell.y));
    }
   }
   plans.set(unit.id,{movement,shots,direct});
  }
  const {movement,shots,direct}=plans.get(unit.id);
  for(const cell of direct)if(shots.has(cell))immediate.add(cell);
  for(const cell of movement)move.add(cell);
  for(const cell of shots)attack.set(cell,(attack.get(cell)??0)+1);
 }
 return {move,attack,...(board.classCombat?{immediate}:{})};
}
export function rangePreview(s,ui,from=null){
 const selected=s.units[s.selected];
 const inspection=!ui.menu&&!ui.weaponHover&&s.mode==='move'&&ui.hover?at(s,ui.hover.x,ui.hover.y):null;
 const u=inspection||selected,mode=ui.weaponHover||(['attack','beam'].includes(s.mode)?s.mode:'attack');
 if(!u||ui.busy||u.hp<=0||s.outcome||!inspection&&u.acted||!ui.weaponHover&&['shield','jump','wait'].includes(s.mode))return {owner:null,mode,cells:[]};
 const source=inspection?null:from;
 return {owner:u.id,mode,cells:weaponRange(s,u.id,mode,source,mode==='beam'&&ui.aimLocked&&!ui.weaponHover?directionFor(s,ui):null)};
}
export function cancelLevel(s,ui){
 if(ui.inspect)return 'inspect';
 if(ui.target||ui.aimLocked)return 'target';
 if(s.mode!=='move')return 'mode';
 if(s.pendingMove?.id===s.selected)return 'move';
 return s.selected?'selection':null;
}
export const cancelLabel=(s,ui)=>({inspect:'정보 닫기',target:'대상 취소',mode:'행동 취소',move:'이동 취소',selection:'선택 해제'})[cancelLevel(s,ui)]||'취소';
