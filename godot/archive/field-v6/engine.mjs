// One self-contained request per committed command. Only this module touches
// battle rules. GDScript can skip every frame without changing the result.
import {factoryBattle,mapOf,terrain,elevationAt} from '../../../core/maps/stages.mjs';
import {apply,alive,at,trialOptions,executeTrial,undoMove,directionTo} from '../../../core/battle/rules.mjs';
import {weaponRange} from '../../../core/battle/planning.mjs';
import {enemyTurn} from '../../../core/battle/ai.mjs';
import {registerTrial} from '../../../core/battle/roster.mjs';
import {CLASSES} from '../../../core/battle/data.mjs';
registerTrial({id:'09-fenrir',trial:true,type:'line',name:'펜리르',ability:'claw',weapon:{attackKind:'melee',range:1}});
const mech=u=>u.mech?.slice(3)??u.type;
const point=u=>[u.x,u.y];
const ready=u=>u.team==='ally'&&u.hp>0&&!u.acted;
export function start(mode='factory'){
 const s=factoryBattle();
 s.units.a7={...s.units.a3,id:'a7',name:'펜리르',mech:'09-fenrir',x:5,y:5};
 if(mode==='guard'){
  s.units.e4={...s.units.a1,team:'enemy',id:'e4',x:5,y:7,guarding:true,facing:'W'};
 }
 if(mode==='run'){
  Object.assign(s.units.e4,{x:7,y:7});
  Object.assign(s.units.a7,{x:4,y:5});
 }
 s.scenario=mode;
 return s;
}
function view(s){
 const units={};
 for(const u of Object.values(s.units))units[u.id]={...u,model:mech(u),max:CLASSES[u.type].hp};
 const tiles=mapOf(s).tiles.map((r,y)=>r.map((_,x)=>terrain(x,y,s)));
 return {turn:s.turn,units,tiles,heights:tiles.map((r,y)=>r.map((_,x)=>elevationAt(s,x,y))),objective:s.objective,outcome:s.outcome,selected:s.selected,pending:s.pendingMove?.id??'',scenario:s.scenario};
}
function pack({before,state,events}){
 const a=view(before),b=view(state);
 return events.map(event=>{
  const u=a.units[event.id],t=a.units[event.targetId],changes=[];
  for(const [id,v] of Object.entries(a.units)){
   const w=b.units[id];
   if(w.hp!==v.hp||w.shieldHp!==v.shieldHp)changes.push({id,hp:v.hp,after:w.hp,shield:v.shieldHp??0,left:w.shieldHp??0});
  }
  const f={before:a,after:b,event,changes};
  if(!t)return f;
  const w=b.units[t.id];
  const action={regulus:event.bonus?'lance':'thrust',fenrir:'rend',rampart:'bash'}[u.model];
  if(action&&['bash','melee'].includes(event.kind)){
   f.fight={action,attacker:u.model,defender:t.model,guard:!!t.guarding,
    before:t,after:w,cellBefore:point(t),cellAfter:point(w),event,
    ground:b.tiles[w.y][w.x],fatal:w.hp===0};
  }
  return f;
 });
}
function targets(s,u,mode){
 const options=[];
 for(const cell of weaponRange(s,u.id,mode)){
  const {x,y}=cell,t=at(s,x,y);
  let cmd={id:u.id,type:mode,x,y};
  if(mode==='attack'&&t){
   if(t.team===u.team)continue;
   cmd.target=t.id;
  }
  if(mode==='beam')cmd.dir=directionTo(u,cell);
  const r=apply(s,cmd);
  const o={x,y};
  if(r.events.length){
   const f=pack({...r,before:s})[0];
   if(f.changes.some(h=>s.units[h.id].team!==u.team)||f.event.structures?.length){
    o.cmd=cmd;o.changes=f.changes;o.event=f.event;o.action=f.fight?.action??mode;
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
export function dispatch(state,command){
 let s=state,frames=[];
 const id=s.selected,op=command.op;
 const run=r=>{
  frames.push(...(r.frames??[{before:s,...r}]).flatMap(pack));
  s=r.state;
 };
 if(op==='reset')s=start(command.mode);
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
    frames=pack({before:state,state:s,events:[{kind:'jump',id,from:a,to:b,path:[a,b]}]});
   }
  }
 }else if(op==='act')run(apply(s,{...command.cmd,id}));
 const queue=alive(s).filter(ready);
 if(!ready(s.units[s.selected])||op==='end')s={...s,selected:queue[0]?.id??s.selected};
 return {raw:s,state:view(s),frames,menu:menu(s)};
}
export function dispatchJSON(payload){
 const {raw,command}=JSON.parse(payload);
 return JSON.stringify(dispatch(raw,command));
}
// Desktop only. Keep the filesystem dependency out of the browser import graph.
if(typeof process!=='undefined' && process.argv?.[1]?.endsWith('engine.mjs') && process.argv[2]){
 const filesystem='node:fs';
 import(filesystem).then(({readFileSync,writeFileSync})=>{
  writeFileSync(process.argv[3],dispatchJSON(readFileSync(process.argv[2],'utf8')));
 });
}
