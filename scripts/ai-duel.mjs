// node scripts/ai-duel.mjs [timing repetitions]
// Paired CPU measurements use identical pre-turn boards from BOTH policies.
import assert from 'node:assert/strict';
import {start} from '../godot/alpha2/engine.mjs';
import {enemyTurn} from '../core/battle/ai.mjs';
import {commandPost,squadMove} from '../core/battle/squad-ai.mjs';
import {tacticalMove} from '../core/battle/tactical-ai.mjs';
import {alive,apply,startSide,distance,executeTrial,travelPlans,totalHealth} from '../core/battle/rules.mjs';
import {MAX_TURN} from '../core/battle/data.mjs';

const maps=['factory','dock','ridge','siege','frontier'];
const repeats=Number(process.argv[2]??3);
assert(Number.isInteger(repeats)&&repeats>=0);
const snapshots=new Map();
const team=(s,side)=>alive(s).filter(u=>u.team===side);
const strength=(s,side)=>team(s,side).reduce((sum,u)=>sum+totalHealth(u),0);

// The same greedy allied controller plays against both opponents. The race
// variant sends its scout to the objective instead of hunting targets.
function player(s,mode){
 if(mode==='pass')return s;
 for(const {id} of team(s,'ally')){
  const u=s.units[id];
  if(s.outcome)break;
  if(!u.hp||u.acted)continue;
  const foes=team(s,'enemy').sort((a,b)=>distance(u,a)-distance(u,b));
  const plan=mode==='race'&&u.type==='scout'
   ?travelPlans(s,id).sort((a,b)=>distance(a,s.objective)-distance(b,s.objective)||a.d-b.d)[0]
   :tacticalMove(s,u,foes);
  const moved=executeTrial(s,id,plan.steps);
  assert.equal(moved.frames.length,plan.steps.length);
  s=moved.state;
  if(s.outcome||!s.units[id].hp)continue;
  const cmd=plan.cmd??(plan.target?{type:'attack',target:plan.target}:{type:u.type==='shield'?'shield':'wait'});
  const result=apply(s,{id,...cmd});
  assert.ok(result.state.units[id].acted,JSON.stringify({id,cmd}));
  s=result.state;
 }
 return s;
}

function play(map,mode,legacy){
 let s=start(map),guarded=0,guns=0,turns=0;
 const initial=s,limit=mode==='pass'?3:MAX_TURN;
 for(let i=0;i<limit&&!s.outcome;i++){
  s=player(s,mode);
  if(s.outcome)break;
  if(repeats&&i<3)snapshots.set(JSON.stringify(s),s);
  s=enemyTurn(s,{legacy}).state;
  turns++;
  const enemies=team(s,'enemy');
  for(const u of enemies)if(['cannon','sniper','tempest'].includes(u.type)){
   guns++;
   if(enemies.some(v=>v.type==='shield'&&distance(u,v)===1))guarded++;
  }
 }
 return {
  map,mode,ai:legacy?'old':'new',turns,player:s.outcome??'-',
  dealt:strength(initial,'ally')-strength(s,'ally'),
  taken:strength(initial,'enemy')-strength(s,'enemy'),
  kills:team(initial,'ally').length-team(s,'ally').length,
  losses:team(initial,'enemy').length-team(s,'enemy').length,
  guarded,guns
 };
}

const rows=[];
for(const map of maps)for(const mode of ['pass','duel','race']){
 for(const legacy of [true,false])rows.push(play(map,mode,legacy));
}
console.table(rows);
const totals=[];
for(const mode of ['pass','duel','race'])for(const ai of ['old','new']){
 const group=rows.filter(r=>r.mode===mode&&r.ai===ai);
 const total={mode,ai,enemyWins:group.filter(r=>r.player==='defeat').length};
 for(const key of ['dealt','taken','kills','losses','guarded','guns'])total[key]=group.reduce((sum,r)=>sum+r[key],0);
 totals.push(total);
}
console.table(totals);
if(repeats){
 const times={old:[],new:[]};
 // Full games above warm both paths. Alternate order to reduce timing bias.
 for(let i=0;i<repeats;i++)for(const snapshot of snapshots.values()){
  for(const legacy of i%2?[true,false]:[false,true]){
   const s=structuredClone(snapshot);
   const t=performance.now();
   enemyTurn(s,{legacy});
   times[legacy?'old':'new'].push(performance.now()-t);
  }
 }
 for(const [ai,list] of Object.entries(times)){
  list.sort((a,b)=>a-b);
  const ms=q=>list[Math.ceil(q*list.length)-1].toFixed(2);
  console.log(ai,'enemyTurn CPU wall ms',list.length,'median',ms(.5),'p95',ms(.95),'max',ms(1));
 }
}

 // Compare single decisions before any other enemy moves. Keep both planners
 // on the same legacy boards and give each a fresh, uncommitted squad plan.
function sensitivity(){
 let count=0,old=0,current=0;
 for(const map of maps){
  let state=start(map);
  for(let turn=0;turn<2&&!state.outcome;turn++){
   const s=startSide(state,'enemy');
   for(const unit of team(s,'enemy')){
    if(totalHealth(unit)<=1)continue;
    const foes=team(s,'ally').sort((a,b)=>distance(unit,a)-distance(unit,b));
    function decision(board,legacy){
     const u=board.units[unit.id];
     const plan=legacy?tacticalMove(board,u,foes):squadMove(board,u,foes,commandPost(board,team(board,'enemy')));
     return JSON.stringify([plan.steps,plan.target,plan.cmd]);
    }
    const damaged=structuredClone(s);
    Object.assign(damaged.units[unit.id],{hp:1,shieldHp:0});
    count++;
    old+=decision(s,true)!==decision(damaged,true);
    current+=decision(s,false)!==decision(damaged,false);
   }
   state=enemyTurn(state,{legacy:true}).state;
  }
 }
 console.log('Decisions changed at 1 HP',{count,old,current});
}
sensitivity();
