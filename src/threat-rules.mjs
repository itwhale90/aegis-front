import {CLASSES,DIRS} from './data.mjs';
import {alive,at,reachable,moveOptions,canControl,apply,shot,startSide} from './rules.mjs';

import {intention} from './ai.mjs';

// Direction is committed by the AI; damage still depends on the projected board.
export function announcedBeams(s){
 let view=startSide(s,'enemy');const plans=[];
 for(const e of alive(view).filter(u=>u.team==='enemy')){
  if(view.outcome)break;if(view.units[e.id].hp<=0)continue;
  const plan=intention(view,view.units[e.id]);if(!plan)continue;
  plans.push({sourceId:e.id,...plan});
  view=apply(view,{id:e.id,type:'beam',dir:plan.dir},true).state;
 }
 return plans;
}

function projectedPosition(s,id,to,type){
 const u=s.units[id];if(!to||!Number.isInteger(to.x)||!Number.isInteger(to.y)||!u||u.hp<=0||u.team!=='ally')return null;
 if(u.x===to.x&&u.y===to.y)return s;
 const result=apply(s,{id,type,x:to.x,y:to.y});return result.state===s?null:result.state;
}
export function threatAt(s,id,to,type='move'){
 const projected=projectedPosition(s,id,to,type);if(!projected)return null;
 const view=startSide(projected,'enemy'),target=view.units[id];
 const beams=announcedBeams(projected).map(plan=>{
  const source=view.units[plan.sourceId],delta=DIRS[plan.dir];
  const dx=target.x-source.x,dy=target.y-source.y,distance=dx*delta[0]+dy*delta[1];
  const inRay=dx*delta[1]===dy*delta[0]&&distance>0&&distance<=CLASSES[source.type].range;
  const hit=plan.hits.find(h=>h.id===id);
  const stopDistance=plan.stop?(plan.stop.x-source.x)*delta[0]+(plan.stop.y-source.y)*delta[1]:Infinity;
  return {...plan,damage:hit?.damage||0,blocked:inRay&&(!!hit?.blocked||stopDistance<distance),relevant:!!hit||inRay&&stopDistance<distance};
 });
 const ordinary=[];
 for(const enemy of alive(view).filter(u=>u.team==='enemy'&&!intention(view,u))){
  const positions=[{x:enemy.x,y:enemy.y,d:0,path:[{x:enemy.x,y:enemy.y}]},...reachable(view,enemy.id),...reachable(view,enemy.id,true).map(p=>({...p,jump:true}))];
  const options=[];
  for(const p of positions){
   const board={...view,units:{...view.units,[enemy.id]:{...enemy,x:p.x,y:p.y}}};
   const hit=shot(board,enemy.id,id);if(hit)options.push({origin:{x:p.x,y:p.y},path:p.path||[{x:enemy.x,y:enemy.y},{x:p.x,y:p.y}],d:p.d??Math.abs(p.x-enemy.x)+Math.abs(p.y-enemy.y),moveType:p.jump?'jump':'move',damage:hit.damage});
  }
  if(!options.length)continue;
  options.sort((a,b)=>b.damage-a.damage||a.d-b.d||a.origin.y-b.origin.y||a.origin.x-b.origin.x);
  ordinary.push({sourceId:enemy.id,...options[0],minDamage:Math.min(...options.map(p=>p.damage)),maxDamage:options[0].damage});
 }
 return {actorId:id,position:{x:target.x,y:target.y},ordinary,beams,
  possibleCount:ordinary.length,beamCount:beams.filter(b=>b.damage>0).length,blockedCount:beams.filter(b=>b.blocked).length};
}

// Only one immutable battle snapshot is retained; UI hover changes do not invalidate it.
let cachedState=null,cachedRevision=null,points=new Map();
export function cachedThreat(s,id,to,type){
 if(cachedState!==s||cachedRevision!==s.revision){cachedState=s;cachedRevision=s.revision;points=new Map();}
 const key=`${id}:${to.x},${to.y}:${type}`;
 if(!points.has(key))points.set(key,threatAt(s,id,to,type));return points.get(key);
}
