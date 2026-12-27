// Independent request processor shared by the browser worker and PC host.
// No runtime I/O, rendering or persistence logic lives in the battle rules.
import {mapOf,terrain} from '../../core/maps/stages.mjs';
import {buildingAt} from '../../core/maps/industrial.mjs';
import {apply,alive,at,trialOptions,executeTrial,undoMove,directionTo} from '../../core/battle/rules.mjs';
import {weaponRange} from '../../core/battle/planning.mjs';
import {enemyTurn} from '../../core/battle/ai.mjs';
import {prepareOrders} from '../../core/battle/orders.mjs';
import {CLASSES} from '../../core/battle/data.mjs';
import {activate,deploy,inspect,modelKey} from './stages.mjs';
import {roster} from './roster.mjs';
import {isEscort,resolveEscort,startEscort} from './campaign/escort.mjs';
import {sortie,resolveSortie,startSortie} from './campaign/first-sortie.mjs';
export {missions} from './stages.mjs';

function animation(model,event){
 if(!event.targetId||!['bash','melee'].includes(event.kind))return null;
 const actions=roster[model]?.actions;
 return event.bonus&&actions?.bonus?actions.bonus:actions?.default;
}
const point=u=>[u.x,u.y];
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
  Object.assign(s.units.a7,{x:4,y:5});
 }
 s.scenario=mode;
 return prepareOrders(s);
}
function view(s){
 const units={};
 for(const u of Object.values(s.units))units[u.id]={...u,model:modelKey(u),max:CLASSES[u.type].hp};
 const {name,tiles,heights}=mapOf(s);
 const surface=s.buildingHp||s.destroyedTanks?.length?tiles.map((r,y)=>r.map((_,x)=>terrain(x,y,s))):tiles;
 return {title:name,turn:s.turn,units,tiles:surface,heights,objective:s.objective,outcome:s.outcome,selected:s.selected,pending:s.pendingMove?.id??'',scenario:s.scenario};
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
 return events.map(event=>{
  const u=a.units[event.id],t=a.units[event.targetId],changes=changesFor(a,b,event);
  const f={before:a,after:b,event,changes};
  if(!t)return f;
  const w=b.units[t.id];
  const action=animation(u.model,event);
  if(action){
   f.fight={action,attacker:u.model,defender:t.model,guard:!!(t.guarding||event.parried),
    before:t,after:w,cellBefore:point(t),cellAfter:point(w),event,
    ground:b.tiles[w.y][w.x],fatal:w.hp===0};
  }
  return f;
 });
}
function targets(s,u,mode){
 const options=[],beam=new Map();
 for(const cell of weaponRange(s,u.id,mode)){
  const {x,y}=cell,o={x,y},cmd={id:u.id,type:mode,x,y};
  if(mode==='attack'){
   const t=at(s,x,y);
   if(t?.team===u.team)continue;
   if(t)cmd.target=t.id;
   // Empty direct-fire tiles still belong to the range outline.
   else if(!buildingAt(s,x,y)){options.push(o);continue;}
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
    Object.assign(o,{cmd,changes,event,action:animation(modelKey(u),event)||mode});
   }
  }
  options.push(o);
 }
 return options;
}
function menu(s){
 const u=s.units[s.selected];
 if(s.outcome||!u||!ready(u))return {};
 const {walk,jump}=trialOptions(s,u.id);
 const moves=[...walk,...jump].map(({x,y,steps,moveType})=>({x,y,steps,jump:moveType==='jump'}));
 const result={moves,attack:targets(s,u,'attack')};
 if(u.type==='tempest')result.salvo=targets(s,u,'salvo');
 if(u.type==='cannon')result.beam=targets(s,u,'beam');
 return result;
}

function resolve(state,command){
 let s=state,frames=[];
 const {op}=command;
 if(op==='inspect')return {mission:inspect(command.design)};
 const scenario=op==='deploy'||op==='reset'?command.mode:s?.scenario;
 if(scenario===sortie.scenario)return resolveSortie(s,command);
 if(isEscort(scenario))return resolveEscort(s,command);
 if(op==='deploy')s=prepareOrders(deploy(command.mode,command.squad,command.design));
 else if(op==='reset')s=start(command.mode);
 else activate(s,op==='restore');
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
 }else if(op==='act')run(apply(s,{...command.cmd,id}));
 const queue=alive(s).filter(ready);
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
