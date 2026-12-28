import {escort,sniperRange,classShot,applyShotExtras} from './shot-special.mjs';
import {buildingAt,solid,blocked,fireCost,walkRange,forcedStep,fuelBlast} from '../maps/industrial.mjs';
import {hasAbility} from './roster.mjs';
import {attackBonus,guard,hasTraits,prepareCombo} from './traits.mjs';
import {MAX_TURN,DIRS,CLASSES,weaponFor} from './data.mjs';
import {BUILDING_HP,terrain,key,mapOf,elevationAt} from '../maps/stages.mjs';
export const alive=s=>Object.values(s.units).filter(u=>u.hp>0);
export const at=(s,x,y)=>alive(s).find(u=>u.x===x&&u.y===y);
export const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export const inside=(x,y,s)=>x>=0&&y>=0&&x<mapOf(s).width&&y<mapOf(s).height;
function canStep(s,from,x,y){
 const rise=elevationAt(s,x,y)-elevationAt(s,from.x,from.y);
 return rise>=-2&&rise<=1;
}
export function reachable(s,id,jump=false){
 const u=s.units[id];if(!u||u.hp<=0||jump&&(u.type!=='scout'||u.travel==='jump'||u.acted))return [];
 if(u.withdraw&&jump)return [];
 const limit=u.withdraw?1:Math.max(1,(jump?3:CLASSES[u.type].move)-(u.slow||0));
 const {width:W,height:H}=mapOf(s);
 if(jump){
  // Preserve row-major tie breaks without scanning the whole map for every walk.
  const cells=[];
  for(let y=Math.max(0,u.y-limit);y<=Math.min(H-1,u.y+limit);y++){
   const span=limit-Math.abs(y-u.y);
   for(let x=Math.max(0,u.x-span);x<=Math.min(W-1,u.x+span);x++)if(x!==u.x||y!==u.y)cells.push({x,y});
  }
  return cells.filter(p=>!blocked(terrain(p.x,p.y,s))&&(!mapOf(s).tiles||lineClear(s,u,p,true))&&!(terrain(p.x,p.y,s)==='fire'&&totalHealth(u)<=1+(s.pendingMove?.id===id?fireCost(s,s.pendingMove.path):0))&&!at(s,p.x,p.y)&&elevationAt(s,p.x,p.y)-elevationAt(s,u.x,u.y)<=2);
 }
 // A friendly cell is a legal intermediate node, never a destination.
 const friends=new Set(),foes=new Set();
 for(const v of alive(s))(v.team===u.team?friends:foes).add(key(v.x,v.y));
 if(mapOf(s).tiles)return walkRange(s,u,limit,foes).filter(p=>!friends.has(key(p.x,p.y)));
 const seen=new Set([key(u.x,u.y)]),queue=[{x:u.x,y:u.y,d:0,path:[{x:u.x,y:u.y}]}],out=[];
 for(let i=0;i<queue.length;i++){const p=queue[i];if(p.d>=limit)continue;for(const [dx,dy] of Object.values(DIRS)){const x=p.x+dx,y=p.y+dy,k=key(x,y);if(!inside(x,y,s)||seen.has(k)||terrain(x,y,s)==='wreck'||foes.has(k)||!canStep(s,p,x,y))continue;seen.add(k);const n={x,y,d:p.d+1,path:[...p.path,{x,y}]};queue.push(n);if(!friends.has(k))out.push(n);}}
 return out;
}
export function blocksBeam(u){
 return u.type==='shield'&&u.hp>0;
}
export function healthAfterDamage(unit,damage){
 const shieldHp=unit.shieldHp??0;
 return {shieldHp:Math.max(0,shieldHp-damage),hp:Math.max(0,unit.hp-Math.max(0,damage-shieldHp))};
}
export const totalHealth=unit=>unit.hp+(unit.shieldHp??0);
export const healthLabel=unit=>`HP ${unit.hp}/${CLASSES[unit.type].hp}${CLASSES[unit.type].shieldHp?` · 쉴드 ${unit.shieldHp}/${CLASSES[unit.type].shieldHp}`:''}`;
export const beamDamage=u=>u.moved||!u.charged?CLASSES[u.type].weakDamage:CLASSES[u.type].damage;
export function directionTo(from,to){
 const dx=to.x-from.x,dy=to.y-from.y;
 if(!dx&&!dy)return null;
 return Math.abs(dx)>=Math.abs(dy)?dx>0?'E':'W':dy>0?'S':'N';
}
export function spriteSide(unit,dx=0){
 if(dx)return dx<0?'W':'E';
 if(unit.spriteSide==='W'||unit.spriteSide==='E')return unit.spriteSide;
 if(unit.facing==='W'||unit.facing==='E')return unit.facing;
 return unit.team==='enemy'?'W':'E';
}
export function restingSpriteSide(unit,units){
 if(unit.moved||unit.acted)return spriteSide(unit);
 let nearest;
 for(const candidate of units){
  if(candidate.team===unit.team||candidate.hp<=0)continue;
  if(!nearest||distance(unit,candidate)<distance(unit,nearest))nearest=candidate;
 }
 return spriteSide(unit,nearest?nearest.x-unit.x:0);
}
export function pathSpriteSides(unit,units,path){
 let side=restingSpriteSide(unit,units);
 return path.slice(1).map((step,i)=>{
  const dx=step.x-path[i].x;
  if(dx)side=dx<0?'W':'E';
  return side;
 });
}
export function faceToward(u,p){u.facing=directionTo(u,p)||u.facing;if(u.shield)u.shield.dir=u.facing;}
function structureHit(s,{x,y},damage){
 if(!buildingAt(s,x,y))return null;
 const hp=s.buildingHp?.[key(x,y)]??BUILDING_HP;
 return {x,y,hp,damage,after:Math.max(0,hp-damage)};
}
export function buildingShot(s,id,cell){
 const u=s.units[id];
 if(!u||u.withdraw||!cell||!buildingAt(s,cell.x,cell.y)||!inShotRange(s,u,cell))return null;
 const spec=CLASSES[u.type];
 const bonus=s.classCombat&&u.type==='sniper'?Number(elevationAt(s,u.x,u.y)>elevationAt(s,cell.x,cell.y)):hasAbility(u,'riposte')?attackBonus(s,u,cell):0;
 return structureHit(s,cell,(spec.shotDamage??spec.damage)+bonus);
}
export const beamRange=(s,u)=>s.classCombat&&!u.charged?7:CLASSES[u.type].range;
export function traceBeam(s,id,dir,{heightAt=(x,y)=>elevationAt(s,x,y)}={}){
 const u=s.units[id],d=DIRS[dir];if(!u||!d)return {cells:[],hits:[],stop:null};
 const originHeight=heightAt?.(u.x,u.y)??0;
 const cells=[],hits=[],structures=[];let stop=null,enemies=0;
 for(let n=1;n<=beamRange(s,u);n++){const x=u.x+d[0]*n,y=u.y+d[1]*n;if(!inside(x,y,s))break;const p={x,y};cells.push(p);
  // Heights are integer half-tile levels, measured from the firing tile.
  if(heightAt&&heightAt(x,y)-originHeight>=2){stop={...p,kind:'elevation'};break;}
  if(solid(terrain(x,y,s))){
   const plate=s.classCombat&&u.charged&&structureHit(s,p,3);
   if(plate&&!plate.after){structures.push(plate);continue;}
   stop={...p,kind:'wreck'};break;}
  const target=at(s,x,y);if(!target)continue;
  const hostile=target.team!==u.team;
  if(hostile)enemies++;
  const chain=hasAbility(u,'chain')&&hostile&&enemies>=2&&hasTraits(s)&&u.charged&&!u.moved;
  const damage=s.classCombat?(u.charged?3:2):beamDamage(u)+Number(chain);
  const blocked=blocksBeam(target);
  hits.push({id:target.id,damage:target.guarding?Math.ceil(damage/2):damage,blocked});
  if(blocked){stop={...p,kind:'shield',id:target.id};break;}
 }
 const structure=stop?.kind==='wreck'&&structureHit(s,stop,s.classCombat&&u.charged?3:beamDamage(u));
 if(structure)structures.push(structure);
 return {cells,hits,stop,...(structures.length?{structures}:{})};
}
function lineClear(s,a,b,jump=false){
 const steps=Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
 for(let i=1;i<steps;i++){const x=Math.round(a.x+(b.x-a.x)*i/steps),y=Math.round(a.y+(b.y-a.y)*i/steps);const t=terrain(x,y,s);if(solid(t)&&(!jump||t!=='tank'))return false;}return true;
}
export function inShotRange(s,u,target){
 // Standard missile carriers reposition for a new fire order instead of firing an old backup rifle.
 if(s.missileOnly&&u.type==='tempest')return false;
 if(s.classCombat&&u.type==='sniper')return sniperRange(s,u,target)&&lineClear(s,u,target);
 const spec=weaponFor(u);
 return distance(u,target)<=(spec.shotRange??spec.range)&&lineClear(s,u,target);
}
// First check the requested line against terrain. Only direct fire can be
// transferred, once per attack, to the first defender on the target's side.
export function recipient(s,u,target){
 if(s.classCombat)return escort(s,u,target);
 if(!hasTraits(s)||weaponFor(u).attackKind||(u.x!==target.x&&u.y!==target.y))return target;
 const dx=Math.sign(target.x-u.x),dy=Math.sign(target.y-u.y);
 const length=distance(u,target);
 for(let i=1;i<length;i++){
  const v=at(s,u.x+i*dx,u.y+i*dy);
  if(v?.team===target.team&&blocksBeam(v))return v;
 }
 return target;
}
export function shot(s,id,targetId){
 const u=s.units[id],aim=s.units[targetId];
 if(!u||u.withdraw||!aim||aim.hp<=0||u.team===aim.team||!inShotRange(s,u,aim))return null;
 if(s.classCombat)return classShot(s,u,aim);
 const t=recipient(s,u,aim);
 const bonus=attackBonus(s,u,t);
 let damage=(CLASSES[u.type].shotDamage??CLASSES[u.type].damage)+bonus;if(!weaponFor(u).attackKind&&terrain(t.x,t.y,s)==='cover')damage-=1;if(t.guarding)damage=Math.ceil(damage/2);
 damage=Math.max(1,damage);
 const parried=hasTraits(s)&&t.bladeGuard&&hasAbility(t,'riposte');
 if(parried)damage--;
 const hit={id:t.id,damage};
 if(parried)hit.parried=true;
 if(bonus)hit.bonus=bonus;
 if(t!==aim)hit.protectedId=aim.id;
 if(hasTraits(s)&&u.type==='line')hit.slow=1;
 if(u.type==='shield'&&healthAfterDamage(t,damage).hp>0){
  if(hasTraits(s)&&hasAbility(t,'anchor'))return {...hit,anchored:true};
  const x=t.x+(t.x-u.x),y=t.y+(t.y-u.y);
  if(!inside(x,y,s))return hit;
  const {extra,fatal,...result}=forcedStep(s,t,x,y,at(s,x,y));
  Object.assign(hit,result);
  hit.damage=fatal?totalHealth(t):hit.damage+extra;
 }
 return hit;
}
export function missileTarget(s,u,center,focus=false){
 if(s.classCombat&&center&&u&&(distance(u,center)<(focus?3:2)))return null;
 const spec=CLASSES.tempest;
 if(!center||u?.type!=='tempest'||u.hp<=0||!Number.isInteger(center.x)||!Number.isInteger(center.y)||
    !inside(center.x,center.y,s)||distance(u,center)>(focus?8:spec.salvoRange)||!distance(u,center))return null;
 return focus||at(s,center.x,center.y)?.team!==u.team;
}
export function missilePlan(s,id,center,focus=false,impact=false){
 const u=s.units[id],spec=CLASSES.tempest;
 if(!impact&&!missileTarget(s,u,center,focus))return null;
 const {x,y}=center;
 const cells=[[0,0],...Object.values(DIRS),...(focus?[[1,1],[1,-1],[-1,1],[-1,-1]]:[])].map(([dx,dy])=>({x:x+dx,y:y+dy})).filter(p=>inside(p.x,p.y,s));
 const hits=[];
 const splash=s.classCombat&&!focus?1:spec.splashDamage, direct=focus?4:spec.centerDamage;
 const clustered=!s.classCombat&&hasAbility(u,'cluster')&&hasTraits(s)&&alive(s).filter(v=>v.team!==u.team&&distance(v,center)<=1).length>=2;
 for(const p of cells){
  const t=at(s,p.x,p.y);
  if(!t||t.team===u.team)continue;
  const damage=distance(t,center)?splash:direct+Number(clustered);
  hits.push({id:t.id,damage:t.guarding?Math.ceil(damage/2):damage});
 }
 const structures=cells.map(p=>structureHit(s,p,distance(p,center)?splash:direct)).filter(Boolean);
 return {cells,hits,to:{x,y},...(structures.length?{structures}:{}),...fuelBlast(s,cells,hits)};
}
export function canControl(s,u){return !s.outcome&&s.phase==='player'&&u?.team==='ally'&&u.hp>0;}
export function outcome(s){
 if(!alive(s).some(u=>u.team==='ally'))return 'defeat';
 if(alive(s).some(u=>u.team==='ally'&&u.x===s.objective.x&&u.y===s.objective.y&&s.pendingMove?.id!==u.id&&(u.travel!=='jump'||u.acted)))return 'victory';
 if(!alive(s).some(u=>u.team==='enemy'))return 'victory';
 if(s.turn>MAX_TURN)return 'defeat';return null;
}
export function apply(s,cmd,enemy=false,{heightAt,provisionalJump=false}={}){
 const next=structuredClone(s),u=next.units[cmd.id];
 if(s.outcome||!u||u.hp<=0||(!enemy&&!canControl(s,u))||(enemy&&(s.phase!=='enemy'||u.team!=='enemy')))return {state:s,events:[]};
 const events=[];let message='';
 if(u.withdraw&&!['withdraw','wait'].includes(cmd.type))return {state:s,events:[]};
 if(cmd.type==='move'||cmd.type==='jump'){
  const jump=cmd.type==='jump';
  const option=(jump?reachable(next,u.id,true):moveOptions(next,u.id)).find(p=>p.x===cmd.x&&p.y===cmd.y);
  if(u.acted||(jump&&u.type!=='scout')||!option||(u.x===cmd.x&&u.y===cmd.y))return {state:s,events:[]};
  const origin=next.pendingMove?.id===u.id?next.pendingMove.origin:{x:u.x,y:u.y,shield:structuredClone(u.shield),facing:u.facing,spriteSide:spriteSide(u),charged:u.charged,guarding:!!u.guarding};
  const path=jump?[{x:u.x,y:u.y},{x:cmd.x,y:cmd.y}]:movePath(s,u.id,cmd);
  if(path.length<2)return {state:s,events:[]};
  events.push({kind:jump?'jump':'move',id:u.id,from:{x:u.x,y:u.y},to:{x:cmd.x,y:cmd.y},path});
  u.spriteSide=pathSpriteSides(u,Object.values(s.units),path).at(-1);
  const last=path.at(-1),previous=path.at(-2);faceToward(u,{x:u.x+last.x-previous.x,y:u.y+last.y-previous.y});u.x=cmd.x;u.y=cmd.y;u.moved=!(u.x===origin.x&&u.y===origin.y);u.guarding=false;if(!s.classCombat&&u.type==='cannon')u.charged=false;
  prepareCombo(u,origin);
  if(jump){
   u.moved=true;u.travel='jump';
   if(provisionalJump&&!enemy){
    const walk=next.pendingMove?.path??[path[0]];
    next.pendingMove={id:u.id,origin,path:[...walk,path[1]],jump:true};
   }else delete next.pendingMove;
  }
  else if(u.moved)next.pendingMove={id:u.id,origin,path:option.path};
  else {Object.assign(u,origin);delete next.pendingMove;}
  if((enemy&&mapOf(s).tiles)||(jump&&!provisionalJump)){
   const route=jump&&!enemy&&s.pendingMove?.id===u.id?[...s.pendingMove.path,path[1]]:jump?path:option.path;
   const burn=fireCost(s,route);
   if(burn)Object.assign(u,healthAfterDamage(u,burn));
   delete next.pendingMove;
  }
  message=`${u.name} ${jump?'도약':'이동 위치 변경'}`;
 }else{
  if(u.acted)return {state:s,events:[]};
  const burn=next.pendingMove?.id===u.id?fireCost(next,next.pendingMove.path):0;
  if(burn)Object.assign(u,healthAfterDamage(u,burn));
  if(cmd.type==='withdraw'){
   const step=u.withdraw&&reachable(s,u.id).find(p=>p.x===cmd.x&&p.y===cmd.y);
   if(!step)return {state:s,events:[]};
   const from={x:u.x,y:u.y},to={x:step.x,y:step.y};
   events.push({kind:'move',id:u.id,from,to,path:[from,to]});
   Object.assign(u,to,{moved:true},healthAfterDamage(u,fireCost(s,step.path)));
   message=u.name+' 이탈';
  }else if(cmd.type==='shield'){
   if(u.type!=='shield')return {state:s,events:[]};guard(next,u);message=`${u.name} 방어 · 받는 피해 절반`;events.push({kind:'shield',id:u.id,to:{x:u.x,y:u.y}});
  }else if(next.classCombat&&cmd.type==='focus'){
   const plan=missilePlan(next,u.id,cmd,true);
   if(!plan||next.barrages?.some(b=>b.id===u.id))return {state:s,events:[]};
   faceToward(u,cmd);
   (next.barrages??=[]).push({id:u.id,team:u.team,x:cmd.x,y:cmd.y,cells:plan.cells});
   events.push({kind:'focus',id:u.id,from:{x:u.x,y:u.y},to:plan.to,cells:plan.cells,...(plan.structures?{structures:plan.structures}:{})});
   message=u.name+' 집중 포격 준비';
  }else if(cmd.type==='salvo'){
   const plan=missilePlan(next,u.id,cmd);
   if(!plan||!enemy&&!plan.structures?.length&&!plan.hits.some(h=>next.units[h.id].team!==u.team))return {state:s,events:[]};
   faceToward(u,cmd);u.spriteSide=spriteSide(u,cmd.x-u.x);
   events.push({kind:'salvo',id:u.id,from:{x:u.x,y:u.y},...plan});
   for(const tank of plan.tanks??[])next.destroyedTanks.push(key(tank.x,tank.y));
   for(const h of plan.hits)Object.assign(next.units[h.id],healthAfterDamage(next.units[h.id],h.damage));
   message=u.name+' 미사일 일제사격 · '+plan.hits.map(h=>next.units[h.id].name+' −'+h.damage).join(' / ');
  }else if(cmd.type==='beam'){
   if(u.type!=='cannon'||!DIRS[cmd.dir])return {state:s,events:[]};u.spriteSide=DIRS[cmd.dir][0]?spriteSide(u,DIRS[cmd.dir][0]):restingSpriteSide(u,Object.values(s.units));u.facing=cmd.dir;
   const result=traceBeam(next,u.id,cmd.dir,{heightAt});events.push({kind:'beam',id:u.id,from:{x:u.x,y:u.y},dir:cmd.dir,...result});
   for(const h of result.hits){const t=next.units[h.id];Object.assign(t,healthAfterDamage(t,h.damage));}
   u.charged=false;message=`${u.name} 빔 발사 · ${result.hits.map(h=>`${next.units[h.id].name} ${h.blocked?'차단':`−${h.damage}`}`).join(' / ')||'피격 없음'}`;
  }else if(cmd.type==='attack'&&cmd.target==null){
   const hit=buildingShot(next,u.id,cmd);
   if(!hit)return {state:s,events:[]};
   const to={x:hit.x,y:hit.y};
   faceToward(u,to);u.spriteSide=spriteSide(u,to.x-u.x);
   events.push({kind:weaponFor(u).attackKind??'shot',id:u.id,from:{x:u.x,y:u.y},to,damage:hit.damage,structures:[hit],...(u.comboReady?{bonus:1}:{})});
   message=u.name+' 건물 공격';
  }else if(cmd.type==='attack'){
   const hit=shot(next,u.id,cmd.target);if(!hit)return {state:s,events:[]};
   const t=next.units[hit.id],to={x:t.x,y:t.y};
   u.spriteSide=t.x!==u.x?spriteSide(u,t.x-u.x):restingSpriteSide(u,Object.values(s.units));faceToward(u,t);
   Object.assign(t,healthAfterDamage(t,hit.damage));
   if(hit.parried)delete t.bladeGuard;
   if(hasTraits(next)&&hasAbility(u,'riposte'))u.bladeGuard=true;
   if(hit.slow&&t.hp>0)t.slow=Math.max(t.slow||0,hit.slow);
   if(hit.pushTo)Object.assign(t,hit.pushTo);
   const collisionTarget=next.units[hit.collision?.targetId];
   if(collisionTarget)Object.assign(collisionTarget,healthAfterDamage(collisionTarget,hit.collision.damage));
   const {id:targetId,...result}=hit;
   events.push({kind:weaponFor(u).attackKind??'shot',id:u.id,targetId,from:{x:u.x,y:u.y},to,...result});
   if(next.classCombat)applyShotExtras(next,u,hit);
   message=`${u.name} → ${t.name} −${hit.damage}${hit.pushTo?' · 1칸 밀침':''}${hit.collision?' · 충돌 포함':''}${collisionTarget?` / ${collisionTarget.name} −${hit.collision.damage}`:''}`;
   if(hit.anchored)message+=' · 밀치기 무효';
   if(hit.parried)message+=' · 검방 연계 −1';
   if(u.bladeGuard)message+=' · 검방 연계 준비';
   if(hit.protectedId)message+=' · '+next.units[hit.protectedId].name+' 보호';
   if(hit.slow&&t.hp>0)message+=' · 이동력 −1';
  }else if(cmd.type==='wait'){message=`${u.name} 대기`;}else return {state:s,events:[]};
  for(const hit of cmd.type==='focus'?[]:events.at(-1)?.structures??[]){
   (next.buildingHp??={})[key(hit.x,hit.y)]=hit.after;
   message=message.replace(/( · 피격 없음| · )$/,'')+(hit.after?' · 건물 '+hit.hp+'→'+hit.after:' · 건물 파괴');
  }
  if(burn)message+=' · 화재 −'+burn;
  delete u.withdraw;
  delete u.comboReady;
  if(s.classCombat&&u.type==='cannon'){
   u.fired=cmd.type!=='wait';
   u.charged=!u.fired;
  }
  u.acted=true;delete next.pendingMove;
  if(!s.classCombat&&cmd.type==='attack'&&cmd.target!=null&&u.type==='scout'&&hasAbility(u,'skirmish')&&hasTraits(next)){
   u.withdraw=true;u.acted=false;
   if(!reachable(next,u.id).length||outcome(next)){delete u.withdraw;u.acted=true;}
  }
 }
 refreshBarrages(next);
 next.revision++;next.log=[message,...next.log].slice(0,30);next.outcome=outcome(next);return {state:next,events};
}
export function startSide(s,team){
 const n=structuredClone(s);n.phase=team==='ally'?'player':'enemy';
 delete n.pendingMove;
 if(n.classCombat)for(const v of alive(n))if(v.team!==team&&v.type==='cannon')v.charged=!v.fired;
 for(const u of alive(n).filter(u=>u.team===team)){if(u.type==='cannon'){if(!n.classCombat)u.charged=!u.moved;delete u.fired;}u.moved=false;u.acted=false;delete u.withdraw;delete u.travel;delete u.comboReady;delete u.bladeGuard;u.guarding=false;u.shield=null;}
 n.revision++;return n;
}

// Repositioning always uses the first departure square, never the last preview.
export function moveBase(s,id){
 const u=s.units[id];if(!u)return s;
 if(s.pendingMove?.id!==id)return s;
 const n=structuredClone(s);Object.assign(n.units[id],n.pendingMove.origin,{moved:false});delete n.units[id].comboReady;return n;
}
export function moveOptions(s,id){
 const u=s.units[id];if(!u||u.withdraw||u.acted||u.hp<=0||u.travel==='jump'||(u.moved&&s.pendingMove?.id!==id))return [];
 const base=moveBase(s,id),origin=base.units[id];
 return [{x:origin.x,y:origin.y,d:0,path:[{x:origin.x,y:origin.y}]},...reachable(base,id)];
}
export function undoMove(s,id){
 if(s.outcome||s.phase!=='player'||s.pendingMove?.id!==id)return {state:s,events:[]};
 const n=structuredClone(s),p=n.pendingMove,u=n.units[id],from={x:u.x,y:u.y};
 Object.assign(u,p.origin,{moved:false});delete u.travel;delete u.comboReady;delete n.pendingMove;n.revision++;
 n.log=[`${u.name} 이동 취소`,...n.log].slice(0,30);
 if(p.jump){
  const reverse=p.path.toReversed(),landing=reverse[1];
  const jump={kind:'jump',id,from,to:landing,path:reverse.slice(0,2)};
  const walk={kind:'move',id,from:landing,to:{x:u.x,y:u.y},path:reverse.slice(1)};
  if(walk.path.length<2)return {state:n,events:[jump]};
  const midway={...s,units:{...s.units,[id]:{...s.units[id],...landing}}};
  return {state:n,events:[jump,walk],frames:[{before:s,state:midway,events:[jump]},{before:midway,state:n,events:[walk]}]};
 }
 return {state:n,events:[{kind:'move',id,from,to:{x:u.x,y:u.y},path:p.path.toReversed()}]};
}

function repositionRoutes(s,u,options,to){
 const allowed=options&&new Set(options.flatMap(p=>p.path.map(v=>key(v.x,v.y))));
 const walkable=(x,y)=>allowed?allowed.has(key(x,y)):inside(x,y,s)&&!blocked(terrain(x,y,s))&&at(s,x,y)?.team!=='enemy';
 const queue=[{x:u.x,y:u.y,path:[{x:u.x,y:u.y}]}];
 const routes=new Map([[key(u.x,u.y),queue[0].path]]);
 for(let i=0;i<queue.length;i++){
  const p=queue[i];if(to&&p.x===to.x&&p.y===to.y)break;
  for(const [dx,dy] of Object.values(DIRS)){
   const x=p.x+dx,y=p.y+dy,k=key(x,y);if(routes.has(k)||!walkable(x,y)||!canStep(s,p,x,y))continue;
   const path=[...p.path,{x,y}];
   routes.set(k,path);queue.push({x,y,path});
  }
 }
 return target=>routes.get(key(target.x,target.y))??(!options||mapOf(s).heights?[]:[{x:u.x,y:u.y},target]);
}
export function repositionPath(s,u,to,{visual=false}={}){
 return repositionRoutes(s,u,visual?null:moveOptions(s,u.id),to)(to);
}

// Build the origin budget and the current-position route tree once per query.
// A route may be empty on a one-way drop even if the origin can reach the tile.
function walkPlans(s,id){
 const options=moveOptions(s,id);
 const pathTo=s.pendingMove?.id===id?repositionRoutes(s,s.units[id],options):p=>p.path;
 return options.map(p=>({...p,route:p.path,path:pathTo(p)}));
}
export function movePath(s,id,to){
 const options=moveOptions(s,id),option=options.find(p=>p.x===to.x&&p.y===to.y);
 if(!option)return [];
 return s.pendingMove?.id===id?repositionRoutes(s,s.units[id],options,to)(to):option.path;
}

// Legal move + optional jump plans, deduplicated by destination and shortest travel.
export function travelPlans(s,id,{jumpOnly=false}={}){
 return planTravel(s,id,jumpOnly,walkPlans(s,id));
}
function planTravel(s,id,jumpOnly,walks){
 const u=s.units[id];if(!u||u.hp<=0||u.acted)return [];
 const plans=new Map();
 const add=p=>{const k=key(p.x,p.y),old=plans.get(k);if(!old||p.d<old.d||p.d===old.d&&p.steps.length<old.steps.length)plans.set(k,p);};
 const starts=[{x:u.x,y:u.y,d:0,path:[{x:u.x,y:u.y}]}];
 for(const p of walks)if(p.x!==u.x||p.y!==u.y)starts.push(p);
 for(const p of starts){
  if(!p.path.length)continue;
  const steps=p.path.length>1?[{type:'move',x:p.x,y:p.y}]:[];
  const d=mapOf(s).tiles?p.d:p.path.length-1;if(!jumpOnly){const {route,...walk}=p;add({...walk,d,steps,moveType:'move'});}
  if(u.type!=='scout')continue;
  // Geometry only needs relocated occupancy; executeTravel validates real commands.
  const board=steps.length?{...s,pendingMove:{id,path:p.route??p.path},units:{...s.units,[id]:{...u,x:p.x,y:p.y}}}:s;
  for(const landing of reachable(board,id,true))add({...landing,d:d+distance(p,landing),path:[...p.path,landing],steps:[...steps,{type:'jump',x:landing.x,y:landing.y}],moveType:'jump',jumpFrom:{x:p.x,y:p.y}});
 }
 return [...plans.values()];
}
export function executeTravel(s,id,steps,options){
 let state=s;const events=[],frames=[];
 for(const step of steps){const before=state,r=apply(state,{id,...step},s.units[id]?.team==='enemy',options);if(r.state===state)return {state:s,events:[],frames:[]};state=r.state;events.push(...r.events);frames.push({before,state,events:r.events});}
 return {state,events,frames};
}

function rewindTrial(s,id){
 return s.pendingMove?.id===id&&s.pendingMove.jump?undoMove(s,id):{state:s,events:[]};
}

let travelCache={state:null};
export function trialOptions(s,id){
 if(travelCache.state===s&&travelCache.id===id)return travelCache.options;
 if(s.units[id]?.withdraw)return {walk:reachable(s,id).map(p=>({...p,moveType:'move',steps:[{type:'withdraw',x:p.x,y:p.y}]})),jump:[]};
 const base=rewindTrial(s,id).state,u=base.units[id];
 const walks=walkPlans(base,id);
 const walk=walks.map(({path,route,...p})=>{
  const rewind=base===s&&s.pendingMove?.id===id&&!path.length;
  return {...p,path:path.length?path:route,moveType:'move',steps:path.length>1||rewind?[{type:'move',x:p.x,y:p.y,...(rewind?{rewind:true}:{})}]:[]};
 }).filter(p=>p.steps.length||base!==s&&p.x===u.x&&p.y===u.y);
 const jump=u?.type==='scout'?planTravel(base,id,true,walks):[];
 const options={walk,jump};travelCache={state:s,id,options};return options;
}

export function executeTrial(s,id,steps){
 const rewind=steps[0]?.rewind?undoMove(s,id):rewindTrial(s,id);
 const origin=rewind.state.units[id];
 const path=steps[0]?.rewind&&steps[0].x===origin.x&&steps[0].y===origin.y?steps.slice(1):steps;
 const result=executeTravel(rewind.state,id,path,{provisionalJump:true});
 if(path.length&&!result.events.length)return {state:s,events:[]};
 if(!rewind.events.length)return result;
 return {state:result.state,events:[...rewind.events,...result.events],frames:[
  ...(rewind.frames??[{before:s,state:rewind.state,events:rewind.events}]),...result.frames
 ]};
}

export function replayTrial(s,id){
 const pending=s.pendingMove;
 if(pending?.id!==id)return [];
 const steps=[];
 const walk=pending.jump?pending.path.at(-2):pending.path.at(-1);
 if(walk.x!==pending.origin.x||walk.y!==pending.origin.y)steps.push({type:'move',x:walk.x,y:walk.y});
 if(pending.jump){const landing=pending.path.at(-1);steps.push({type:'jump',x:landing.x,y:landing.y});}
 return executeTravel(undoMove(s,id).state,id,steps,{provisionalJump:true}).frames;
}

// The target is fixed. Occupants and secondary tank blasts can still change.
export function refreshBarrages(s){
 if(!s.barrages)return;
 s.barrages=s.barrages.filter(b=>s.units[b.id]?.hp>0).map(b=>{
  const {id,x,y}=b;
  if(s.units[id].type!=='tempest'||!Number.isInteger(x)||!Number.isInteger(y)||!inside(x,y,s))throw Error('포격 좌표 오류');
  return {id,x,y,team:s.units[id].team,cells:missilePlan(s,id,b,true,true).cells};
 });
}

export function resolveBarrages(s,team){
 const frames=[],events=[];
 let state=s;
 for(const order of s.barrages??[]){
  if(order.team!==team||state.outcome)continue;
  const before=state;
  state=structuredClone(before);
  state.barrages=state.barrages.filter(b=>b.id!==order.id);
  const u=state.units[order.id];
  if(!u?.hp)continue;
  const plan=missilePlan(state,u.id,order,true,true);
  const event={kind:'salvo',focus:true,id:u.id,from:{x:u.x,y:u.y},...plan};
  for(const tank of plan.tanks??[])state.destroyedTanks.push(key(tank.x,tank.y));
  for(const h of plan.hits)Object.assign(state.units[h.id],healthAfterDamage(state.units[h.id],h.damage));
  for(const h of plan.structures??[])(state.buildingHp??={})[key(h.x,h.y)]=h.after;
  refreshBarrages(state);
  state.revision++;
  state.outcome=outcome(state);
  events.push(event);
  frames.push({before,state,events:[event]});
 }
 return {state,frames,events};
}
