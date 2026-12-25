import {fireCost} from '../maps/industrial.mjs';
import {alive,shot,distance,apply,traceBeam,startSide,outcome,travelPlans,totalHealth} from './rules.mjs';
export function intention(s,u){
 if(u.type!=='cannon')return null;
 // 포격기는 서쪽 고정 사선: 예고한 공격은 표적 이동에 따라 바꾸지 않는다.
 return {dir:'W',...traceBeam(s,u.id,'W')};
}
export function enemyTurn(s){
 const committed=structuredClone(s);delete committed.pendingMove;
 for(const u of alive(committed))if(u.team==='ally'&&u.travel==='jump')u.acted=true;
 committed.outcome=outcome(committed);
 if(committed.outcome)return {state:committed,events:[],frames:[]};
 let n=startSide(committed,'enemy');const events=[],frames=[];
 const perform=cmd=>{const before=n,r=apply(n,cmd,true);n=r.state;events.push(...r.events);if(r.events.length)frames.push({before,state:n,events:r.events});};
 for(const id of alive(n).filter(u=>u.team==='enemy').map(u=>u.id)){
  if(n.outcome)break;let u=n.units[id];if(u.type==='cannon'){perform({id,type:'beam',dir:intention(n,u).dir});continue;}
  let foes=alive(n).filter(v=>v.team==='ally').sort((a,b)=>distance(u,a)-distance(u,b));if(!foes.length)break;
  if(u.type==='shield'){
   const target=foes.filter(t=>shot(n,id,t.id)).sort((a,b)=>totalHealth(a)-totalHealth(b))[0];
   perform(target?{id,type:'attack',target:target.id}:{id,type:'shield'});continue;
  }
  if(!foes.some(t=>shot(n,id,t.id))){const positions=travelPlans(n,id).sort((a,b)=>2*(fireCost(n,a.path)-fireCost(n,b.path))+distance(a,foes[0])-distance(b,foes[0])||a.d-b.d||a.y-b.y||a.x-b.x);if(positions[0])for(const step of positions[0].steps)perform({id,...step});}
  foes=alive(n).filter(v=>v.team==='ally');const target=foes.filter(t=>shot(n,id,t.id)).sort((a,b)=>totalHealth(a)-totalHealth(b))[0];
  perform(target?{id,type:'attack',target:target.id}:{id,type:'wait'});
 }
 for(const u of alive(n).filter(u=>u.team==='enemy'))u.slow=0;
 n.turn++;n=startSide(n,'ally');for(const u of alive(n).filter(u=>u.team==='ally'))u.slow=0;
 // 이전 저장에서 이어진 감속은 해당 진영 턴이 끝나면 해제한다.
 n.outcome=outcome(n);n.log=[`TURN ${n.turn} · 아군 행동`,...n.log].slice(0,30);return {state:n,events,frames};
}
