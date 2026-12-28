import {blocked,forcedStep} from '../maps/industrial.mjs';
import {terrain,elevationAt} from '../maps/stages.mjs';
import {CLASSES,weaponFor} from './data.mjs';
import {hasAbility} from './roster.mjs';
import {attackBonus} from './traits.mjs';
import {at,distance,healthAfterDamage,inside,inShotRange,totalHealth} from './rules.mjs';

const higher=(s,a,b)=>elevationAt(s,a.x,a.y)>elevationAt(s,b.x,b.y);

export function sniperRange(s,u,target){
 const d=distance(u,target);
 return d>=2&&d<=CLASSES.sniper.range+Number(higher(s,u,target));
}

// Resolve once on the declared target. An escort never delegates a second time.
export function escort(s,u,target){
 if(target.team===u.team)return target;
 let best;
 for(const v of Object.values(s.units)){
  if(v.team!==target.team||v.type!=='shield'||v.hp<=0||distance(target,v)!==1)continue;
  if(!best||totalHealth(v)>totalHealth(best)||totalHealth(v)===totalHealth(best)&&v.id<best.id)best=v;
 }
 return best??target;
}

function landing(s,u,aim){
 const x=aim.x*2-u.x,y=aim.y*2-u.y;
 if(!inside(x,y,s)||at(s,x,y)||blocked(terrain(x,y,s)))return {};
 if(Math.abs(elevationAt(s,x,y)-elevationAt(s,aim.x,aim.y))>2)return {};
 return {landing:{x,y},landingDamage:Number(terrain(x,y,s)==='fire')};
}

// Single-target follow-up. Check the actual recipient after escort and knockback.
// A lethal strike, fall or collision never spends a supporting unit's shot.
function followUp(s,u,t,hit){
 const remaining=totalHealth(t)-hit.damage;
 if(remaining<=0)return;
 const location=hit.pushTo??t;
 const candidates=Object.values(s.units).filter(v=>
  v.team===u.team&&v.id!==u.id&&v.type==='line'&&v.hp>0&&
  v.supportTurn!==s.turn&&!weaponFor(v).attackKind&&inShotRange(s,v,location)
 );
 candidates.sort((a,b)=>distance(a,location)-distance(b,location)||(a.id<b.id?-1:1));
 if(!candidates.length)return;
 hit.support=candidates.slice(0,Math.min(remaining,2)).map(({id})=>({id,damage:1}));
 hit.damage+=hit.support.length;
}

export function classShot(s,u,aim){
 const t=escort(s,u,aim);
 const bonus=u.type==='sniper'?Number(higher(s,u,t)):attackBonus(s,u,t);
 let damage=(CLASSES[u.type].shotDamage??CLASSES[u.type].damage)+bonus;
 if(!weaponFor(u).attackKind&&terrain(t.x,t.y,s)==='cover')damage--;
 if(t.guarding)damage=Math.ceil(damage/2);
 const hit={id:t.id,damage:Math.max(1,damage)};
 if(t.bladeGuard&&hasAbility(t,'riposte')){hit.damage--;hit.parried=true;}
 if(bonus)hit.bonus=bonus;
 if(t!==aim)hit.protectedId=aim.id;
 if(u.type==='scout')Object.assign(hit,landing(s,u,aim));
 // A guard intercepting from the flank is not on the bash trajectory.
 if(u.type==='shield'&&t===aim&&totalHealth(t)>hit.damage){
  const x=t.x*2-u.x,y=t.y*2-u.y;
  if(hasAbility(t,'anchor'))hit.anchored=true;
  else if(inside(x,y,s)){
   const {extra,fatal,...result}=forcedStep(s,t,x,y,at(s,x,y));
   Object.assign(hit,result);
   hit.damage=fatal?totalHealth(t):hit.damage+extra;
  }
 }
 followUp(s,u,t,hit);
 return hit;
}

export function applyShotExtras(next,u,hit){
 for(const {id} of hit.support??[])next.units[id].supportTurn=next.turn;
 if(hit.landing)Object.assign(u,hit.landing,{moved:true},healthAfterDamage(u,hit.landingDamage));
}
