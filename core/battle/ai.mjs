import {commandPost,squadMove} from './squad-ai.mjs';
import {fireCost} from '../maps/industrial.mjs';
import {alive,shot,distance,apply,startSide,outcome,travelPlans,totalHealth,resolveBarrages} from './rules.mjs';
import {intention,prepareOrders,salvoOrder} from './orders.mjs';
import {tactical} from './traits.mjs';
import {tacticalMove,leaveMelee} from './tactical-ai.mjs';
export {intention};
export function enemyTurn(s,{legacy=false}={}){
 const committed=structuredClone(s);delete committed.pendingMove;
 for(const u of alive(committed))if(u.team==='ally'){
  // Expire only the previous turn's suppression, before a new volley lands.
  u.slow=0;
  if(u.travel==='jump'||u.withdraw){u.acted=true;delete u.withdraw;}
 }
 committed.outcome=outcome(committed);
 if(committed.outcome)return {state:committed,events:[],frames:[]};
 let n=committed;const events=[],frames=[];
 function begin(team){
  n=startSide(n,team);
  if(n.classCombat&&!n.outcome){
   const result=resolveBarrages(n,team);
   n=result.state;events.push(...result.events);frames.push(...result.frames);
  }
 }
 begin('enemy');
 const perform=cmd=>{const before=n,r=apply(n,cmd,true);n=r.state;events.push(...r.events);if(r.events.length)frames.push({before,state:n,events:r.events});};
 const roster=alive(n).filter(u=>u.team==='enemy');
 const priority=u=>u.type==='cannon'?0:(n.classCombat?u.type==='tempest':n.fireOrders?.[u.id]?.center)?1:2;
 const post=!legacy&&n.classCombat&&tactical(n)?commandPost(n,roster):null;
 if(!post&&tactical(n))roster.sort((a,b)=>priority(a)-priority(b));
 for(const {id} of roster){
  if(n.outcome)break;let u=n.units[id];if(u.hp<=0)continue;
  if(!n.classCombat&&u.type==='cannon'){perform({id,type:'beam',dir:intention(n,u).dir});continue;}
  let foes=alive(n).filter(v=>v.team==='ally').sort((a,b)=>distance(u,a)-distance(u,b));if(!foes.length)break;
  if(tactical(n)){
   if(!n.classCombat&&n.fireOrders?.[id]?.center){
    const order=salvoOrder(n,u);
    perform(order?{id,type:'salvo',...order.to}:{id,type:'wait'});
    continue;
   }
   const plan=post?squadMove(n,u,foes,post):tacticalMove(n,u,foes);
   for(const step of plan?.steps??[])perform({id,...step});
   if(n.outcome||n.units[id].hp<=0)continue;
   if(plan?.cmd)perform({id,...plan.cmd});
   else if(plan?.target&&shot(n,id,plan.target))perform({id,type:'attack',target:plan.target});
   else perform({id,type:u.type==='shield'?'shield':'wait'});
   if(n.units[id].withdraw&&!n.outcome)perform(leaveMelee(n,n.units[id]));
   continue;
  }
  if(u.type==='shield'){
   const target=foes.filter(t=>shot(n,id,t.id)).sort((a,b)=>totalHealth(a)-totalHealth(b))[0];
   perform(target?{id,type:'attack',target:target.id}:{id,type:'shield'});continue;
  }
  if(!foes.some(t=>shot(n,id,t.id))){const positions=travelPlans(n,id).sort((a,b)=>2*(fireCost(n,a.path)-fireCost(n,b.path))+distance(a,foes[0])-distance(b,foes[0])||a.d-b.d||a.y-b.y||a.x-b.x);if(positions[0])for(const step of positions[0].steps)perform({id,...step});}
  foes=alive(n).filter(v=>v.team==='ally');const target=foes.filter(t=>shot(n,id,t.id)).sort((a,b)=>totalHealth(a)-totalHealth(b))[0];
  perform(target?{id,type:'attack',target:target.id}:{id,type:'wait'});
 }
 for(const u of alive(n).filter(u=>u.team==='enemy'))u.slow=0;
 // Finished operations are persisted as player snapshots. Don't start a
 // fresh round or deliver the losing team's pending fire after a wipeout.
 if(n.classCombat&&n.outcome)return {state:{...n,phase:'player'},events,frames};
 n.turn++;begin('ally');
 n.outcome=outcome(n);delete n.fireOrders;prepareOrders(n);n.log=[`TURN ${n.turn} · 아군 행동`,...n.log].slice(0,30);return {state:n,events,frames};
}

// This is a conditional estimate for the current formation. Run the same AI
// once per snapshot, never for every camera frame or pointer movement.
const predictions=new WeakMap();
export function enemyForecast(s){
 if(predictions.has(s))return predictions.get(s);
 const id=s.pendingMove?.id;
 const before=id?apply(s,{id,type:'wait'}).state:s;
 const result=enemyTurn(before).state;
 const losses=new Map();
 for(const u of alive(s).filter(v=>v.team==='ally')){
  const after=result.units[u.id],loss=totalHealth(u)-totalHealth(after);
  if(loss>0)losses.set(u.id,{loss,defeat:after.hp===0});
 }
 predictions.set(s,losses);
 return losses;
}
