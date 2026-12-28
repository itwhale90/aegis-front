import {terrain,elevationAt,key} from '../maps/stages.mjs';
import {fireCost} from '../maps/industrial.mjs';
import {alive,distance,shot,travelPlans,reachable,totalHealth,traceBeam,missilePlan} from './rules.mjs';
import {DIRS} from './data.mjs';
import {prepareCombo} from './traits.mjs';

// Impact is delayed, so a threatened unit may trade a worse angle for safety.
// The score is deliberately smaller than a guaranteed kill.
function barrageRisk(s,u,p){
 return s.classCombat&&s.barrages?.some(b=>b.team!==u.team&&b.cells.some(c=>c.x===p.x&&c.y===p.y))?7:0;
}

// Only centres within one tile of an opponent can catch it in either blast.
// Keep delayed fire for clusters or targets beyond immediate range.
function impactCandidates(s,u,foes){
 const cells=new Map();
 for(const foe of foes)for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
  const x=foe.x+dx,y=foe.y+dy;
  cells.set(key(x,y),{x,y});
 }
 const queued=(s.barrages??[]).filter(b=>b.team===u.team);
 return [...cells.values()].filter(p=>!queued.some(b=>b.x===p.x&&b.y===p.y));
}

function artilleryMove(s,u,foes){
 const beam=u.type==='cannon';
 const centres=beam?[]:impactCandidates(s,u,foes);
 let best=null;
 for(const p of travelPlans(s,u.id)){
  const burn=fireCost(s,p.path);
  if(burn>=totalHealth(u))continue;
  const actor={...u,x:p.x,y:p.y,moved:!!p.steps.length};
  const board={...s,units:{...s.units,[u.id]:actor}};
  const nearest=Math.min(...foes.map(v=>distance(p,v)));
  const penalty=p.d*.35+burn*12+barrageRisk(s,u,p);
  const consider=(value,cmd)=>{
   value-=penalty;
   if(!best||value>best.value)best={value,steps:p.steps,cmd};
  };
  // Find a firing lane or approach until the battery can reach a target.
  const align=beam?Math.min(...foes.map(v=>Math.min(Math.abs(v.x-p.x),Math.abs(v.y-p.y)))):0;
  consider(-2*Math.abs(nearest-5)-align);
  function score(plan,cmd,delayed=false){
   if(!plan?.hits.length)return;
   let damage=0,kills=0;
   for(const hit of plan.hits){
    const victim=board.units[hit.id];
    if(victim.team===actor.team)return;
    damage+=Math.min(totalHealth(victim),hit.damage);
    if(totalHealth(victim)<=hit.damage)kills++;
   }
   consider(20+(damage*4+kills*8)*(delayed ? .54 : 1),cmd);
  }
  if(beam){
   for(const dir of Object.keys(DIRS))score(traceBeam(board,u.id,dir),{type:'beam',dir});
   for(const foe of foes){
    const hit=shot(board,u.id,foe.id);
    if(hit)score({hits:[hit]},{type:'attack',target:foe.id});
   }
  }else for(const centre of centres){
   score(missilePlan(board,u.id,centre),{type:'salvo',...centre});
   score(missilePlan(board,u.id,centre,true),{type:'focus',...centre},true);
  }
 }
 return best;
}

// Score legal movement endpoints, then let apply() validate each real step.
// Short paths, cover and a clean landing win ties, never a random roll.
export function tacticalMove(s,u,foes){
 if(s.classCombat&&['cannon','tempest'].includes(u.type))return artilleryMove(s,u,foes);
 const scout=u.type==='scout',shield=u.type==='shield';
 const guns=shield?alive(s).filter(v=>v.team===u.team&&(v.type==='cannon'||s.classCombat&&['tempest','sniper'].includes(v.type))):[];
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
   if(hit&&(!hit.protectedId||s.classCombat)){
    const victim=board.units[hit.id];
    const lethal=hit.damage>=totalHealth(victim);
    score=24+hit.damage*3+(lethal?12:0)+(rear&&!hit.protectedId?19:0)-totalHealth(victim)*.3;
    if(s.classCombat){
     if(hit.protectedId)score-=4;
     if(hit.landingDamage)score-=burn+hit.landingDamage>=totalHealth(u)?100:15;
     if(u.type==='sniper'&&elevationAt(s,p.x,p.y)>elevationAt(s,foe.x,foe.y))score+=5;
    }
    if(scout&&lethal&&!p.steps.length)score+=20;
    if(shield&&hit.collision?.targetId&&s.units[hit.collision.targetId].team===u.team)score-=10;
    if(!scout&&!shield)score+=range;
   }
   score-=barrageRisk(s,u,hit?.landing??p);
   if(score>value){value=score;target=hit?foe.id:null;}
  }
  // Stand between a threatened gun and the closest approach.
  for(const gun of guns){
   const nearest=foes.reduce((a,b)=>distance(a,gun)<=distance(b,gun)?a:b);
   const intercept=distance(p,gun)===1&&distance(p,nearest)<distance(gun,nearest);
   value=Math.max(value,(intercept?22:-distance(p,gun)*2)-barrageRisk(s,u,p));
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
