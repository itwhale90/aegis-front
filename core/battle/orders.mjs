import {DIRS} from './data.mjs';
import {alive,traceBeam,missilePlan,startSide,totalHealth} from './rules.mjs';
import {tactical} from './traits.mjs';

// Fix a heading or a ground tile once, before player control. Never persist
// the hit list: a moved shield, a casualty or a demolished wall changes it.
export function prepareOrders(s){
 if(s.classCombat){s.fireOrders={};return s;}
 if(!tactical(s)||s.outcome||s.fireOrders)return s;
 const view=startSide(s,'enemy');
 const orders={};
 const allies=alive(view).filter(v=>v.team==='ally');
 const score=plan=>plan.hits.reduce((sum,h)=>{
  const target=view.units[h.id];
  return sum+Math.min(totalHealth(target),h.damage)*(target.team==='ally'?1:-2);
 },0);
 for(const u of alive(view).filter(v=>v.team==='enemy')){
  if(u.type==='cannon'){
   let best=-Infinity;
   for(const dir of ['W','N','S','E']){
    const value=score(traceBeam(view,u.id,dir));
    if(value>best){best=value;orders[u.id]={dir};}
   }
  }
  if(u.type==='tempest'){
   let best=0;
   for(const a of allies)for(const [dx,dy] of [[0,0],...Object.values(DIRS)]){
    const center={x:a.x+dx,y:a.y+dy};
    const plan=missilePlan(view,u.id,center);
    if(!plan)continue;
    const value=score(plan);
    if(value>best){best=value;orders[u.id]={center};}
   }
  }
 }
 s.fireOrders=orders;
 return s;
}

export function intention(s,u){
 if(s.classCombat||u.type!=='cannon')return null;
 const dir=s.fireOrders?.[u.id]?.dir??'W';
 return {dir,...traceBeam(s,u.id,dir)};
}
export function salvoOrder(s,u){
 const center=s.fireOrders?.[u.id]?.center;
 return !s.classCombat&&u.type==='tempest'&&center?missilePlan(s,u.id,center):null;
}
