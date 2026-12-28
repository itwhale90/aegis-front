import {configureAI} from '../../core/battle/squad-ai.mjs';
// Independent request processor shared by the browser worker and PC host.
// No runtime I/O, rendering or persistence logic lives in the battle rules.
import {mapOf,terrain,key,elevationAt} from '../../core/maps/stages.mjs';
import {buildingAt} from '../../core/maps/industrial.mjs';
import {apply,alive,at,trialOptions,executeTrial,undoMove,directionTo,distance,inShotRange,missileTarget,missilePlan,healthAfterDamage} from '../../core/battle/rules.mjs';
import {weaponRange,enemyRanges} from '../../core/battle/planning.mjs';
import {enemyTurn} from '../../core/battle/ai.mjs';
import {prepareOrders} from '../../core/battle/orders.mjs';
import {CLASSES} from '../../core/battle/data.mjs';
import {activate,deploy,inspect} from './stages.mjs';
import {isEscort,resolveEscort,startEscort} from './campaign/escort.mjs';
import {sortie,resolveSortie,startSortie} from './campaign/first-sortie.mjs';
export {missions} from './stages.mjs';

const ready=u=>u?.team==='ally'&&u.hp>0&&!u.acted;
export function start(mode='factory'){
 if(mode===sortie.scenario)return startSortie();
 if(isEscort(mode))return startEscort(mode);
 const s=deploy(['guard','run'].includes(mode)?'factory':mode);
 if(mode==='guard'){
  s.units.e4={...s.units.a1,team:'enemy',id:'e4',x:5,y:7,guarding:true,facing:'W'};
 }
 if(mode==='run'){
  Object.assign(s.units.e4,{x:7,y:7});
  Object.assign(s.units.a3,{x:4,y:5});
 }
 s.scenario=mode;
 return prepareOrders(s);
}
function view(s){
 const units={};
 for(const u of Object.values(s.units))units[u.id]={...u,model:u.type,max:CLASSES[u.type].hp};
 const {name,tiles,heights}=mapOf(s);
 const surface=s.buildingHp||s.destroyedTanks?.length?tiles.map((r,y)=>r.map((_,x)=>terrain(x,y,s))):tiles;
 return {barrages:s.barrages??[],title:name,turn:s.turn,units,tiles:surface,heights,objective:s.objective,outcome:s.outcome,selected:s.selected,pending:s.pendingMove?.id??'',scenario:s.scenario};
}
function changesFor(a,b,event){
 const changes=[];
 for(const [id,v] of Object.entries(a.units)){
  const w=b.units[id];
  if(w.hp!==v.hp||w.shieldHp!==v.shieldHp||event.parried&&id===event.targetId)changes.push({id,hp:v.hp,after:w.hp,shield:v.shieldHp??0,left:w.shieldHp??0});
 }
 return changes;
}
function pack({before,state,events},snapshot){
 if(!events.length)return [];
 const a=snapshot(before),b=snapshot(state);
 return events.map(event=>({before:a,after:b,event,changes:changesFor(a,b,event)}));
}
function targets(s,u,mode,cells=weaponRange(s,u.id,mode)){
 const options=[],beam=new Map();
 for(const cell of cells){
  const {x,y}=cell,o={x,y},cmd={id:u.id,type:mode,x,y};
  if(mode==='attack'){
   const t=at(s,x,y);
   if(t?.team===u.team)continue;
   if(t)cmd.target=t.id;
   // Empty direct-fire tiles still belong to the range outline.
   else if(!buildingAt(s,x,y)){options.push(o);continue;}
  }
  if(mode==='focus'){
   const plan=missilePlan(s,u.id,cell,true);
   if(!plan)continue;
   const forecast=plan.hits.map(({id,damage})=>{
    const v=s.units[id],w=healthAfterDamage(v,damage);
    return {id,hp:v.hp,after:w.hp,shield:v.shieldHp??0,left:w.shieldHp};
   });
   options.push({...o,cmd,forecast,changes:[],action:mode,event:{kind:'focus',id:u.id,cells:plan.cells,to:plan.to,from:point(u),...(plan.structures?{structures:plan.structures}:{})}});
   continue;
  }
  if(mode==='beam')cmd.dir=directionTo(u,cell);
  let r=cmd.dir&&beam.get(cmd.dir);
  if(!r){
   r=apply(s,cmd);
   if(cmd.dir)beam.set(cmd.dir,r);
  }
  if(r.events.length){
   const event=r.events[0],changes=changesFor(s,r.state,event);
   if(changes.some(h=>s.units[h.id].team!==u.team)||event.structures?.length){
    Object.assign(o,{cmd,changes,event,action:mode});
   }
  }
  options.push(o);
 }
 return options;
}
const point=({x,y})=>({x,y});
// A destination can have several valid missile centres or charge exits.
// Keep one exact, executable forecast per tile and victim, never a guessed hit.
function rankMoves(result,s,forecast){
 const plans={},threats=result.threats;
 for(const move of result.moves){
  move.targets=[];
  const preview=forecast(move);
  if(!preview)continue;
  const {aims,height=0,cover=false}=preview;
  const best=new Map();
  for(const aim of aims){
   if(!aim.cmd)continue;
   const friends=aim.changes.filter(h=>s.units[h.id]?.team==='ally');
   const harm=friends.reduce((sum,h)=>sum+h.hp-h.after+h.shield-h.left,0);
   for(const h of aim.changes){
    if(s.units[h.id]?.team!=='enemy')continue;
    const damage=h.hp-h.after+h.shield-h.left;
    const exit=aim.cmd.type==='charge'?aim:aim.event?.landing??move;
    const risk=threats[key(exit.x,exit.y)]?.length??0;
    const score=[harm,risk,-damage,-Number(cover),-height,move.path.length,move.y,move.x];
    if(!best.has(h.id)||compare(score,best.get(h.id).score)<0)best.set(h.id,{score,aim});
   }
  }
  for(const [id,{score,aim}] of best){
   move.targets.push(id);
   (plans[id]??=[]).push({...point(move),steps:move.steps,aim,score});
  }
 }
 for(const rows of Object.values(plans)){
  rows.sort((a,b)=>compare(a.score,b.score));
  for(const row of rows)delete row.score;
 }
 result.plans=plans;
 return result;
}
function compare(a,b){
 for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];
 return 0;
}
function storyMenu(packet,resolveStage){
 const {raw,state,menu}=packet;
 if(!menu.moves)return packet;
 const threats=menu.threats={};
 for(const {id,from,to,aim=to} of state.shots){
  const dx=aim.x-from.x,dy=aim.y-from.y,n=Math.max(Math.abs(dx),Math.abs(dy));
  for(let i=1;i<=n;i++){
   const tile=key(from.x+Math.round(dx*i/n),from.y+Math.round(dy*i/n));
   (threats[tile]??=[]).push(id);
  }
 }
 // Use the scenario's own resolver. In particular the guided rescue cannot
 // become a combined attack or bypass an escort's blocked landing cell.
 rankMoves(menu,state,move=>{
  const next=resolveStage(raw,{op:'move',steps:move.steps});
  move.path=next.frames[0]?.event.path??[];
  const id=state.selected;
  if(next.state.selected!==id||raw.phase==='clear'||raw.phase==='intercept')return;
  const ids=next.state.shots.filter(shot=>shot.targetId===id).map(shot=>shot.id);
  const tile=key(move.x,move.y);
  if(ids.length)threats[tile]=ids;
  else delete threats[tile];
  return {aims:[...(next.menu.attack??[]),...(next.menu.charge??[])]};
 });
 return packet;
}
function menu(s){
 const u=s.units[s.selected];
 if(s.outcome||!u||!ready(u))return {};
 const {walk,jump}=trialOptions(s,u.id);
 // Match the single selectable route per tile in the field. A short walk
 // must not show a second jump outline or a round trip to the actor's feet.
 const used=new Set([key(u.x,u.y),...walk.map(p=>key(p.x,p.y))]);
 const moves=[...walk,...jump.filter(p=>!used.has(key(p.x,p.y)))].map(({x,y,steps,moveType,path})=>({x,y,steps,jump:moveType==='jump',
  path:s.pendingMove?.jump?[point(u),{x,y}]:path.map(point)}));
 const result={moves,attack:u.type==='tempest'?[]:targets(s,u,'attack'),threats:{}};
 if(u.type==='tempest'){result.salvo=targets(s,u,'salvo');result.focus=targets(s,u,'focus');}
 if(u.type==='cannon')result.beam=targets(s,u,'beam');
 const foes=alive(s).filter(v=>v.team==='enemy');
 result.immediate={};
 for(const foe of foes){
  const ranges=enemyRanges(s,foe.id);
  for(const tile of ranges.immediate??[])(result.immediate[tile]??=[]).push(foe.id);
  for(const tile of ranges.attack.keys())(result.threats[tile]??=[]).push(foe.id);
 }
 const centres=new Map();
 if(result.salvo)for(const v of foes){
  for(const [dx,dy] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){
   const x=v.x+dx,y=v.y+dy;
   centres.set(key(x,y),{x,y});
  }
 }
 return rankMoves(result,s,move=>{
  if(u.withdraw)return;
  // Reject unreachable pairs before pathfinding or cloning. Only attack
  // candidates need the full trial state (combos, jump, fire and interception).
  const actor={...u,...point(move)};
  const direct=result.salvo?[]:foes.filter(v=>inShotRange(s,actor,v));
  const beam=result.beam&&foes.some(v=>v.x===move.x||v.y===move.y);
  const salvo=result.salvo&&[...centres.values()].filter(v=>distance(actor,v)<=CLASSES.tempest.salvoRange);
  if(!direct.length&&!beam&&!salvo?.length)return;
  const next=executeTrial(s,u.id,move.steps).state;
  const source=next.units[u.id];
  if(!ready(source)||source.x!==move.x||source.y!==move.y||next.outcome)return;
  const aims=targets(next,source,'attack',direct);
  if(beam)aims.push(...targets(next,source,'beam'));
  if(salvo)aims.push(...targets(next,source,'salvo',salvo.filter(v=>missileTarget(next,source,v))));
  return {aims,height:elevationAt(s,move.x,move.y),cover:terrain(move.x,move.y,s)==='cover'};
 });
}

function resolve(state,command){
 let s=state,frames=[];
 const {op}=command;
 if(op==='inspect')return {mission:inspect(command.design)};
 const scenario=op==='deploy'||op==='reset'?command.mode:s?.scenario;
 if(op==='restore'&&(scenario===sortie.scenario||isEscort(scenario))){
  s=structuredClone(state);
  for(const u of Object.values(s.units)){
   if(u.model==='flint'&&u.team==='enemy')u.model='line';
   if(u.model==='regulus-royal'&&u.id==='R')u.model='scout';
   if(u.model==='rampart'&&u.id==='L')u.model='shield';
  }
 }
 if(scenario===sortie.scenario)return storyMenu(resolveSortie(s,command),resolveSortie);
 if(isEscort(scenario))return storyMenu(resolveEscort(s,command),resolveEscort);
 if(op==='deploy')s=prepareOrders(deploy(command.mode,command.squad,command.design));
 else if(op==='reset')s=start(command.mode);
 else {
  if(op==='restore')s=structuredClone(state);
  activate(s,op==='restore');
 }
 if(op==='deploy'||op==='reset')configureAI(s,command.ai);
 const id=s.selected;
 // Only the transport keeps custom map cells. Attack previews call structuredClone
 // dozens of times per selection, so do not copy an entire map into each preview.
 const design=s.design;
 if(design){s={...s};delete s.design;}
 // Reuse identical before/after snapshots across consecutive events.
 const snapshots=new Map();
 const snapshot=raw=>{
  if(!snapshots.has(raw))snapshots.set(raw,view(raw));
  return snapshots.get(raw);
 };
 const run=r=>{
  frames.push(...(r.frames??[{before:s,...r}]).flatMap(frame=>pack(frame,snapshot)));
  s=r.state;
 };
 if(op==='undo'||op==='select'||op==='end'){
  if(s.pendingMove)run(undoMove(s,s.pendingMove.id));
  if(op==='select'&&ready(s.units[command.id]))s={...s,selected:command.id};
  if(op==='end')run(enemyTurn(s));
 }else if(op==='move'){
  const u=s.units[id],steps=command.steps;
  if(!u.withdraw&&steps.length===1&&steps[0].type==='move'&&!s.pendingMove?.jump)run(apply(s,{id,...steps[0]}));
  else {
   run(executeTrial(s,id,steps));
   // A reselected jump changes only the trial destination. Rewinding the
   // logical budget must not replay a round trip through the original tile.
   if(state.pendingMove?.jump && frames.length){
    const from=state.units[id],to=s.units[id];
    const a={x:from.x,y:from.y},b={x:to.x,y:to.y};
    frames=pack({before:state,state:s,events:[{kind:'jump',id,from:a,to:b,path:[a,b]}]},snapshot);
   }
  }
 }else if(op==='act'&&!(s.units[id]?.type==='tempest'&&command.cmd?.type==='attack'))run(apply(s,{...command.cmd,id}));
 const queue=alive(s).filter(ready);
 if(op==='act'&&s.units[id])queue.sort((a,b)=>distance(s.units[id],a)-distance(s.units[id],b));
 if(!ready(s.units[s.selected])||op==='end')s={...s,selected:queue[0]?.id??s.selected};
 return {...(op==='restore'&&design?{mission:inspect(design)}:{}),raw:design?{...s,design}:s,state:snapshot(s),frames,menu:menu(s)};
}
export function dispatch(state,command){
 try{return resolve(state,command);}
 catch(error){
  if(['inspect','deploy','restore'].includes(command?.op))return {error:/[가-힣]/.test(error.message)?error.message:'전장 데이터와 편성을 확인하세요.'};
  throw error;
 }
}

// Height never changes. Share the final board unless a frame precedes destruction.
function compactFrames(packet){
 const {frames,state}=packet;
 if(!frames?.length)return packet;
 const timeline=[],seen=new Map();
 const surface=JSON.stringify(state.tiles);
 function index(snapshot){
  if(seen.has(snapshot))return seen.get(snapshot);
  const {tiles,heights,...snap}=snapshot;
  if(tiles!==state.tiles&&JSON.stringify(tiles)!==surface)snap.tiles=tiles;
  const idx=timeline.push(snap)-1;
  seen.set(snapshot,idx);
  return idx;
 }
 for(const frame of frames){
  frame.before=index(frame.before);
  frame.after=index(frame.after);
 }
 return {...packet,timeline};
}
export function dispatchJSON(payload){
 const {raw,command,compact}=JSON.parse(payload);
 const packet=dispatch(raw,command);
 return JSON.stringify(compact?compactFrames(packet):packet);
}
