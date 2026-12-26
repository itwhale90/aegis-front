import {terrain} from '../maps/stages.mjs';
import {fireCost} from '../maps/industrial.mjs';
import {alive,distance,shot,travelPlans,reachable,totalHealth} from './rules.mjs';
import {prepareCombo} from './traits.mjs';

// Score legal movement endpoints, then let apply() validate each real step.
// Short paths, cover and a clean landing win ties, never a random roll.
export function tacticalMove(s,u,foes){
 const scout=u.type==='scout',shield=u.type==='shield';
 const guns=shield?alive(s).filter(v=>v.team===u.team&&v.type==='cannon'):[];
 let best=null;
 for(const p of travelPlans(s,u.id)){
  const actor=prepareCombo({...u,x:p.x,y:p.y,moved:!!p.steps.length,travel:p.moveType==='jump'?'jump':undefined},u);
  const board={...s,units:{...s.units,[u.id]:actor}};
  const burn=fireCost(s,p.path);
  if(burn>=totalHealth(u))continue;
  const cover=terrain(p.x,p.y,s)==='cover';
  const position=(cover&&!scout&&!shield?5:0)-burn*15-p.d*.45;
  let value=-Infinity,target=null;
  for(const foe of foes){
   const range=distance(p,foe);
   const rear=scout&&['cannon','tempest','sniper'].includes(foe.type);
   const hit=shot(board,u.id,foe.id);
   let score=-range*2+(rear?7:0);
   if(hit&&!hit.protectedId){
    const lethal=hit.damage>=totalHealth(foe);
    score=24+hit.damage*3+(lethal?12:0)+(rear?19:0)-totalHealth(foe)*.3;
    if(scout&&lethal&&!p.steps.length)score+=20;
    if(shield&&hit.collision?.targetId&&s.units[hit.collision.targetId].team===u.team)score-=10;
    if(!scout&&!shield)score+=range;
   }
   if(score>value){value=score;target=hit?foe.id:null;}
  }
  // Stand between a threatened gun and the closest approach.
  for(const gun of guns){
   const nearest=foes.reduce((a,b)=>distance(a,gun)<=distance(b,gun)?a:b);
   const intercept=distance(p,gun)===1&&distance(p,nearest)<distance(gun,nearest);
   value=Math.max(value,intercept?22:-distance(p,gun)*2);
  }
  value+=position;
  if(!best||value>best.value)best={value,steps:p.steps,target};
 }
 return best;
}

export function leaveMelee(s,u){
 const foes=alive(s).filter(v=>v.team!==u.team);
 const safety=p=>Math.min(...foes.map(v=>distance(p,v)))+Number(terrain(p.x,p.y,s)==='cover');
 let safest=u;
 for(const p of reachable(s,u.id)){
  if(!p.burn&&safety(p)>safety(safest))safest=p;
 }
 return safest===u?{id:u.id,type:'wait'}:{id:u.id,type:'withdraw',x:safest.x,y:safest.y};
}
