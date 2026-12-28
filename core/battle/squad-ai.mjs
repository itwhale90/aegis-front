import {terrain,elevationAt,mapOf,key} from '../maps/stages.mjs';
import {blocked,fireCost} from '../maps/industrial.mjs';
import {alive,distance,travelPlans,shot,traceBeam,missilePlan,missileTarget,totalHealth,inShotRange} from './rules.mjs';
import {CLASSES,DIRS,MAX_TURN} from './data.mjs';
import {dangerMap} from './ai-danger.mjs';

const gun=u=>['cannon','tempest','sniper'].includes(u.type);
const reach=u=>CLASSES[u.type].move+(u.type==='scout'?3:0);
const dirs=Object.values(DIRS);
const nearest=(p,list)=>list.reduce((a,b)=>!a||distance(p,b)<distance(p,a)?b:a,null);
const profiles={
 assault:[1.45,.65,.65], doctrine:[1,1,1], defense:[.65,1.3,1.1],
 flank:[1.2,.8,1], battery:[.8,1.35,1.2], survival:[.65,1,1.6], lastStand:[1,.9,.35]
};
export function configureAI(s,options={}){
 const {stance,difficulty}=options??{};
 if(Object.hasOwn(profiles,stance))s.aiStance=stance;
 if(['easy','normal','hard'].includes(difficulty))s.aiDifficulty=difficulty;
 return s;
}

// Reverse weighted flood. Costs belong to the destination of a forward step.
// A turn shares fields, never paths or legal actions, which depend on occupancy.
function approach(s,goals,risk){
 const {width:w,height:h}=mapOf(s),cost=new Float32Array(w*h).fill(Infinity);
 const buckets=[[]];
 for(const g of goals){cost[g.y*w+g.x]=0;buckets[0].push(g);}
 for(let d=0;d<buckets.length;d++)for(const p of buckets[d]??[]){
  if(cost[p.y*w+p.x]!==d)continue;
  const t=terrain(p.x,p.y,s),z=elevationAt(s,p.x,p.y);
  const next=d+(t==='fire'?6:t==='rubble'?2:1)+(risk?Math.min(3,Math.floor(risk(p))):0);
  for(const [dx,dy] of dirs){
   const x=p.x+dx,y=p.y+dy,i=y*w+x;
   if(x<0||x>=w||y<0||y>=h||cost[i]<=next)continue;
   const rise=z-elevationAt(s,x,y);
   if(rise>1||rise< -2||blocked(terrain(x,y,s)))continue;
   cost[i]=next;(buckets[next]??=[]).push({x,y});
  }
 }
 return p=>Math.min(40,cost[p.y*w+p.x]);
}

export function commandPost(s,roster){
 const foes=alive(s).filter(v=>v.team==='ally');
 if(!foes.length||!roster.length)return;
 const danger=dangerMap(s,foes);
 const front=approach(s,foes);
 const rear=foes.filter(gun);
 const runner=roster.find(u=>u.type==='scout');
 const flank=rear.length&&runner?approach(s,rear,p=>danger(p,runner)):front;
 const [pace,cohesion,caution]=profiles[s.aiStance]??profiles.doctrine;
 const skill=s.aiDifficulty==='easy' ? .65:s.aiDifficulty==='hard'?1.25:1;
 const squads=roster.filter(v=>v.type==='shield');
 const leaders=squads.length?squads:roster.filter(v=>v.type==='line');
 const group=new Map(roster.map(u=>[u.id,u.type==='scout'?'wing':nearest(u,leaders)?.id??'main']));
 const focus=new Map();
 // Artillery clears lanes first, infantry sets up support, guards close last.
 const order={cannon:0,tempest:1,sniper:2,line:3,scout:4,shield:5};
 roster.sort((a,b)=>order[a.type]-order[b.type]);
 return {tracked:new Map(foes.map(v=>[v.id,v])),danger,front,flank,pace,cohesion,caution,skill,group,focus};
}

// Blast geometry is independent of the shooter's position except for fuel splash.
function battery(s,u,foes,threats){
 const centres=new Map();
 for(const f of foes)for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
  const x=f.x+dx,y=f.y+dy;centres.set(key(x,y),{x,y});
 }
 if(threats.length)centres.set(key(s.objective.x,s.objective.y),s.objective);
 const options=[];
 for(const c of centres.values())for(const delayed of [false,true]){
  if(distance(c,u)>(delayed?8:6)+CLASSES.tempest.move)continue;
  if(delayed&&s.barrages?.some(b=>b.team===u.team&&distance(b,c)<2))continue;
  const zone=delayed&&threats.length&&distance(c,s.objective)<=1;
  if(!zone&&!foes.some(f=>delayed?Math.max(Math.abs(c.x-f.x),Math.abs(c.y-f.y))<=1:distance(c,f)<=1))continue;
  options.push({c,delayed,zone});
 }
 return options;
}

export function squadMove(s,u,foes,post){
 // Shared danger layers expire on kills. A bash can move a surviving threat.
 for(const [id,old] of post.tracked){
  const now=s.units[id];
  if(!now.hp){post.danger.remove(id);post.tracked.delete(id);}
  else if(distance(old,now)){
   post.danger=dangerMap(s,foes);
   post.tracked=new Map(foes.map(v=>[v.id,v]));
   break;
  }
 }
 const {danger,front,flank,pace,cohesion,caution,skill,group,focus}=post;
 const friends=alive(s).filter(v=>v.team===u.team&&v.id!==u.id);
 const threats=foes.filter(f=>distance(f,s.objective)<=reach(f));
 const squad=group.get(u.id),mark=focus.get(squad);
 const scout=u.type==='scout',guard=u.type==='shield',beam=u.type==='cannon',sniper=u.type==='sniper';
 const salvo=u.type==='tempest'?battery(s,u,foes,threats):null;
 const defenders=friends.filter(v=>v.type==='shield'&&totalHealth(v)>1);
 const protectedBy=v=>defenders.some(d=>distance(d,v)===1);
 const wards=guard?friends.filter(v=>!protectedBy(v)&&(gun(v)||totalHealth(v)<=2)):[];
 const orders=s.barrages??[],pending=v=>orders.some(b=>b.id===v.id);
 const rear=foes.filter(gun);
 const wing=scout&&rear.length&&s.aiStance!=='defense';
 const route=wing?flank:front;
 const retreat=totalHealth(u)<=2;
 const hold=threats.length&&!friends.some(v=>!distance(v,s.objective));
 const coverFire=foes.some(f=>f.type==='tempest');
 let best;
 for(const p of travelPlans(s,u.id)){
  const burn=fireCost(s,p.path),hp=totalHealth(u)-burn;
  if(hp<=0)continue;
  const actor={...u,x:p.x,y:p.y,moved:!!p.steps.length,travel:p.moveType==='jump'?'jump':undefined};
  const board={...s,units:{...s.units,[u.id]:actor}};
  const close=nearest(p,foes),range=distance(p,close);
  const cover=terrain(p.x,p.y,s)==='cover'&&range<=reach(close)+CLASSES[close.type].range;
  let position=-burn*33-p.d*.32+(cover?5:0);
  if(gun(u)){
   const ideal=sniper?6:5;
   position-=Math.abs(range-ideal)*1.6+Math.max(0,3-range)*5;
   if(protectedBy(p))position+=6*cohesion;
   if(sniper)position+=Math.min(2,Math.max(0,elevationAt(s,p.x,p.y)))*4;
   if(beam&&!u.charged)position+=foes.filter(f=>p.x===f.x||p.y===f.y).length*2;
  }else if(u.type==='line'){
   position+=Math.min(2,foes.filter(f=>inShotRange(board,actor,f)).length)*2*cohesion;
   if(friends.some(v=>group.get(v.id)===squad&&distance(v,p)<=3))position+=3*cohesion;
  }
  if(guard){
   if(wards.length){
    const ward=nearest(p,wards);
    position-=Math.min(7,distance(p,ward))*2.6;
    if(pending(ward))position-=distance(p,ward);
   }
   let escort=0;
   for(const v of wards)if(distance(p,v)===1){
    const priority=(pending(v)?14:0)+(totalHealth(v)<=2?7:0)+(gun(v)?10:0);
    escort=Math.max(escort,priority+Math.min(16,danger(v,v)*4)+(distance(p,nearest(v,foes))<distance(v,nearest(v,foes))?4:0));
   }
   position+=escort*cohesion;
  }
  if(coverFire)position-=Math.max(0,friends.filter(v=>distance(v,p)===1).length-1)*3;
  const consider=(gain,cmd,victim,kill=false,end=p,loss=0)=>{
   if(loss>=hp)return;
   const goal=hold&&!distance(end,s.objective);
   const incoming=danger(end,u,kill?victim?.id:undefined);
   const risk=incoming*(protectedBy(end) ? .65 : 1);
   const vital=goal||s.turn>=MAX_TURN;
   const penalty=(risk*(retreat?5:2.3)+(risk>=hp-loss?(retreat?26:21):0))*caution*skill*(vital ? .35 : 1);
   const barrage=orders.some(b=>b.team!==u.team&&b.id!==(kill?victim?.id:null)&&b.cells.some(c=>!distance(c,end)));
   let value=position+gain-penalty-loss*15-(barrage?25:0);
   // Deny a capture by destroying the runner before sacrificing a gun to block it.
   if(goal)value+=gun(u)?30:50;
   if(victim&&threats.includes(victim)&&!kill&&distance(victim,s.objective)<=3)value+=17;
   // Reserve the sentry tile even before the runner can cover the final gap.
   if(!threats.length&&guard&&distance(nearest(s.objective,foes),s.objective)<=10&&
      !friends.some(v=>distance(v,s.objective)<=1))value-=Math.min(10,distance(end,s.objective))*2;
   if(wing&&!cmd)value-=Math.min(12,distance(p,nearest(p,rear)))*(s.aiStance==='flank'?2:1.2);
   if(victim&&threats.includes(victim))value+=kill?52:10;
   if(victim&&victim.id===mark)value+=7*skill;
   if(!cmd){
    value+=Math.max(-8,Math.min(8,route(u)-route(p)))*2*pace;
    if(range>6)value-=Math.min(12,range-6)*2;
    if(salvo&&range>8)value-=3*(range-8);
    if(retreat)value+=Math.min(range,6)*1.5;
    if(beam&&!u.charged)value+=11;
    if(s.aiStance==='defense')value-=distance(p,s.objective)*3;
    if(guard)value+=5;
    if(hold)value+=Math.max(-6,distance(u,s.objective)-distance(p,s.objective))*3;
   }
   if(!best||value>best.value)best={value,steps:p.steps,cmd,mark:victim?.id};
  };
  consider(0);
  function area(plan,cmd,delayed=false,zone=false){
   if(!plan||(!plan.hits.length&&!zone))return;
   let gain=0,main=null,kill=false;
   for(const hit of plan.hits){
    const v=s.units[hit.id];
    if(v.team===u.team)return;
    const dead=hit.damage>=totalHealth(v);
    gain+=Math.min(hit.damage,totalHealth(v))*5+(dead?24:0)+(pending(v)?7:0);
    if(!main||dead&&!kill){main=v;kill=dead;}
   }
   if(delayed&&s.turn>=MAX_TURN)return;
   consider(delayed?8+gain*.43+(zone?13:0)+plan.hits.length*2:15+gain+(salvo?3*plan.hits.length:0),cmd,main,kill&&!delayed);
  }
  if(salvo){
   for(const opt of salvo){
    const {c,delayed,zone}=opt;
    if(!missileTarget(board,actor,c,delayed))continue;
    const plan=opt.plan??missilePlan(board,u.id,c,delayed);
    if(!plan.tanks)opt.plan=plan;
    area(plan,{type:delayed?'focus':'salvo',x:c.x,y:c.y},delayed,zone);
   }
   continue;
  }
  if(beam)for(const dir of Object.keys(DIRS))area(traceBeam(board,u.id,dir),{type:'beam',dir});
  for(const f of foes){
   const hit=shot(board,u.id,f.id);
   if(!hit)continue;
   const v=s.units[hit.id],kill=hit.damage>=totalHealth(v);
   let gain=(beam?4:16)+Math.min(hit.damage,totalHealth(v))*5+(kill?29:0);
   if(pending(v)||v.type==='cannon'&&v.charged)gain+=9;
   if(scout&&gun(v))gain+=10;
   if(sniper)gain+=Math.min(7,distance(p,f))+(hit.bonus?4:0);
   if(hit.pushTo&&foes.some(a=>a!==v&&distance(a,v)===1&&(a.type==='shield'||v.type==='shield')&&distance(a,hit.pushTo)>1))gain+=6;
   if(hit.collision?.targetId&&s.units[hit.collision.targetId].team===u.team)gain-=20;
   consider(gain,{type:'attack',target:f.id},v,kill,hit.landing??p,hit.landingDamage);
  }
 }
 if(best?.mark)focus.set(squad,best.mark);
 return best;
}
