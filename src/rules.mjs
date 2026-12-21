import {MAX_TURN,DIRS,CLASSES,terrain,key,mapOf} from './data.mjs';
export const alive=s=>Object.values(s.units).filter(u=>u.hp>0);
export const at=(s,x,y)=>alive(s).find(u=>u.x===x&&u.y===y);
export const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export const inside=(x,y,s)=>x>=0&&y>=0&&x<mapOf(s).width&&y<mapOf(s).height;
export function reachable(s,id,jump=false){
 const u=s.units[id];if(!u||u.hp<=0||jump&&(u.type!=='scout'||u.travel==='jump'||u.acted))return [];
 const limit=Math.max(1,(jump?3:CLASSES[u.type].move)-(u.slow||0));
 const {width:W,height:H}=mapOf(s);
 if(jump)return Array.from({length:W*H},(_,i)=>({x:i%W,y:Math.floor(i/W)})).filter(p=>distance(u,p)<=limit&&distance(u,p)>0&&terrain(p.x,p.y,s)!=='wreck'&&!at(s,p.x,p.y));
 const seen=new Set([key(u.x,u.y)]),queue=[{x:u.x,y:u.y,d:0,path:[{x:u.x,y:u.y}]}],out=[];
 for(let i=0;i<queue.length;i++){const p=queue[i];if(p.d>=limit)continue;for(const [dx,dy] of Object.values(DIRS)){const x=p.x+dx,y=p.y+dy,k=key(x,y);if(!inside(x,y,s)||seen.has(k)||terrain(x,y,s)==='wreck'||at(s,x,y))continue;seen.add(k);const n={x,y,d:p.d+1,path:[...p.path,{x,y}]};queue.push(n);out.push(n);}}
 return out;
}
export function blocksBeam(u){
 return u.type==='shield'&&u.hp>0;
}
export const beamDamage=u=>u.moved||!u.charged?CLASSES[u.type].weakDamage:CLASSES[u.type].damage;
export function faceToward(u,p){const dx=p.x-u.x,dy=p.y-u.y;if(dx||dy)u.facing=Math.abs(dx)>=Math.abs(dy)?dx>0?'E':'W':dy>0?'S':'N';if(u.shield)u.shield.dir=u.facing;}
export function traceBeam(s,id,dir){
 const u=s.units[id],d=DIRS[dir];if(!u||!d)return {cells:[],hits:[],stop:null};
 const cells=[],hits=[];let stop=null;
 for(let n=1;n<=CLASSES[u.type].range;n++){const x=u.x+d[0]*n,y=u.y+d[1]*n;if(!inside(x,y,s))break;const p={x,y};cells.push(p);
  if(terrain(x,y,s)==='wreck'){stop={...p,kind:'wreck'};break;}
  const target=at(s,x,y);if(!target)continue;
  if(blocksBeam(target)){hits.push({id:target.id,damage:target.guarding?Math.ceil(beamDamage(u)/2):beamDamage(u),blocked:true});stop={...p,kind:'shield',id:target.id};break;}
  hits.push({id:target.id,damage:beamDamage(u),blocked:false});
 }return {cells,hits,stop};
}
function lineClear(s,a,b){
 const steps=Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
 for(let i=1;i<steps;i++){const x=Math.round(a.x+(b.x-a.x)*i/steps),y=Math.round(a.y+(b.y-a.y)*i/steps);if(terrain(x,y,s)==='wreck')return false;}return true;
}
export function inShotRange(s,u,target){
 return distance(u,target)<=(CLASSES[u.type].shotRange??CLASSES[u.type].range)&&lineClear(s,u,target);
}
export function shot(s,id,targetId,suppress=false){
 const u=s.units[id],t=s.units[targetId];if(!u||!t||t.hp<=0||u.team===t.team||!inShotRange(s,u,t))return null;
 let damage=suppress?5:(CLASSES[u.type].shotDamage??CLASSES[u.type].damage);if(u.type!=='scout'&&terrain(t.x,t.y,s)==='cover')damage-=2;if(t.guarding)damage=Math.ceil(damage/2);
 return {id:t.id,damage:Math.max(1,damage),slow:suppress?2:0};
}
export function canControl(s,u){return !s.outcome&&s.phase==='player'&&u?.team==='ally'&&u.hp>0;}
export function outcome(s){
 if(!alive(s).some(u=>u.team==='ally'))return 'defeat';
 if(alive(s).some(u=>u.team==='ally'&&u.x===s.objective.x&&u.y===s.objective.y&&s.pendingMove?.id!==u.id&&(u.travel!=='jump'||u.acted)))return 'victory';
 if(!alive(s).some(u=>u.team==='enemy'))return 'victory';
 if(s.turn>MAX_TURN)return 'defeat';return null;
}
export function apply(s,cmd,enemy=false){
 const next=structuredClone(s),u=next.units[cmd.id];
 if(s.outcome||!u||u.hp<=0||(!enemy&&!canControl(s,u))||(enemy&&(s.phase!=='enemy'||u.team!=='enemy')))return {state:s,events:[]};
 const events=[];let message='';
 if(cmd.type==='move'||cmd.type==='jump'){
  const jump=cmd.type==='jump';
  const option=(jump?reachable(next,u.id,true):moveOptions(next,u.id)).find(p=>p.x===cmd.x&&p.y===cmd.y);
  if(u.acted||(jump&&u.type!=='scout')||!option||(u.x===cmd.x&&u.y===cmd.y))return {state:s,events:[]};
  const origin=next.pendingMove?.id===u.id?next.pendingMove.origin:{x:u.x,y:u.y,shield:structuredClone(u.shield),facing:u.facing,charged:u.charged,guarding:!!u.guarding};
  const path=jump?[{x:u.x,y:u.y},{x:cmd.x,y:cmd.y}]:movePath(s,u.id,cmd);
  events.push({kind:jump?'jump':'move',id:u.id,from:{x:u.x,y:u.y},to:{x:cmd.x,y:cmd.y},path});
  const last=path.at(-1),previous=path.at(-2);faceToward(u,{x:u.x+last.x-previous.x,y:u.y+last.y-previous.y});u.x=cmd.x;u.y=cmd.y;u.moved=!(u.x===origin.x&&u.y===origin.y);u.guarding=false;if(u.type==='cannon')u.charged=false;
  if(jump){u.moved=true;u.travel='jump';delete next.pendingMove;}
  else if(u.moved)next.pendingMove={id:u.id,origin,path:option.path};
  else {Object.assign(u,origin);delete next.pendingMove;}
  message=`${u.name} ${jump?'도약':'이동 위치 변경'}`;
 }else{
  if(u.acted)return {state:s,events:[]};
  if(cmd.type==='shield'){
   if(u.type!=='shield')return {state:s,events:[]};u.guarding=true;message=`${u.name} 방어 · 받는 피해 절반`;events.push({kind:'shield',id:u.id,to:{x:u.x,y:u.y}});
  }else if(cmd.type==='beam'){
   if(u.type!=='cannon'||!DIRS[cmd.dir])return {state:s,events:[]};u.facing=cmd.dir;
   const result=traceBeam(next,u.id,cmd.dir);events.push({kind:'beam',id:u.id,from:{x:u.x,y:u.y},...result});
   for(const h of result.hits){const t=next.units[h.id];t.hp=Math.max(0,t.hp-h.damage);}
   u.charged=false;message=`${u.name} 빔 발사 · ${result.hits.map(h=>`${next.units[h.id].name} ${h.blocked?'차단':`−${h.damage}`}`).join(' / ')||'피격 없음'}`;
  }else if(cmd.type==='attack'||cmd.type==='suppress'){
   if(cmd.type==='suppress'&&u.type!=='line')return {state:s,events:[]};const hit=shot(next,u.id,cmd.target,cmd.type==='suppress');if(!hit)return {state:s,events:[]};const t=next.units[hit.id];faceToward(u,t);t.hp=Math.max(0,t.hp-hit.damage);t.slow=Math.max(t.slow,hit.slow);events.push({kind:u.type==='scout'?'melee':'shot',id:u.id,suppress:cmd.type==='suppress',from:{x:u.x,y:u.y},to:{x:t.x,y:t.y},damage:hit.damage});message=`${u.name} → ${t.name} −${hit.damage}${hit.slow?' · 이동 −2':''}`;
  }else if(cmd.type==='wait'){message=`${u.name} 대기`;}else return {state:s,events:[]};
  u.acted=true;delete next.pendingMove;
 }
 next.revision++;next.log=[message,...next.log].slice(0,30);next.outcome=outcome(next);return {state:next,events};
}
export function startSide(s,team){
 const n=structuredClone(s);n.phase=team==='ally'?'player':'enemy';
 delete n.pendingMove;
 for(const u of alive(n).filter(u=>u.team===team)){if(u.type==='cannon')u.charged=!u.moved;u.moved=false;u.acted=false;delete u.travel;u.guarding=false;u.shield=null;}
 n.revision++;return n;
}

// Repositioning always uses the first departure square, never the last preview.
export function moveBase(s,id){
 const u=s.units[id];if(!u)return s;
 if(s.pendingMove?.id!==id)return s;
 const n=structuredClone(s);Object.assign(n.units[id],n.pendingMove.origin,{moved:false});return n;
}
export function moveOptions(s,id){
 const u=s.units[id];if(!u||u.acted||u.hp<=0||(u.moved&&s.pendingMove?.id!==id))return [];
 const base=moveBase(s,id),origin=base.units[id];
 return [{x:origin.x,y:origin.y,d:0,path:[{x:origin.x,y:origin.y}]},...reachable(base,id)];
}
export function undoMove(s,id){
 if(s.outcome||s.phase!=='player'||s.pendingMove?.id!==id)return {state:s,events:[]};
 const n=structuredClone(s),p=n.pendingMove,u=n.units[id],from={x:u.x,y:u.y};
 Object.assign(u,p.origin,{moved:false});delete n.pendingMove;n.revision++;
 n.log=[`${u.name} 이동 취소`,...n.log].slice(0,30);
 return {state:n,events:[{kind:'move',id,from,to:{x:u.x,y:u.y},path:p.path.toReversed()}]};
}

function repositionPath(s,u,to){
 const allowed=new Set(moveOptions(s,u.id).map(p=>key(p.x,p.y))),seen=new Set([key(u.x,u.y)]);
 const queue=[{x:u.x,y:u.y,path:[{x:u.x,y:u.y}]}];
 for(let i=0;i<queue.length;i++){
  const p=queue[i];if(p.x===to.x&&p.y===to.y)return p.path;
  for(const [dx,dy] of Object.values(DIRS)){
   const x=p.x+dx,y=p.y+dy,k=key(x,y);if(seen.has(k)||!allowed.has(k))continue;
   seen.add(k);queue.push({x,y,path:[...p.path,{x,y}]});
  }
 }
 return [{x:u.x,y:u.y},to];
}
export function movePath(s,id,to){
 const option=moveOptions(s,id).find(p=>p.x===to.x&&p.y===to.y);
 if(!option)return [];
 return s.pendingMove?.id===id?repositionPath(s,s.units[id],to):option.path;
}

// Legal move + optional jump plans, deduplicated by destination and shortest travel.
export function travelPlans(s,id){
 const u=s.units[id];if(!u||u.hp<=0||u.acted)return [];
 const plans=new Map();
 const add=p=>{const k=key(p.x,p.y),old=plans.get(k);if(!old||p.d<old.d||p.d===old.d&&p.steps.length<old.steps.length)plans.set(k,p);};
 const starts=[{x:u.x,y:u.y,d:0,path:[{x:u.x,y:u.y}]}];
 for(const p of moveOptions(s,id))if(p.x!==u.x||p.y!==u.y)starts.push({...p,path:movePath(s,id,p)});
 for(const p of starts){
  const steps=p.path.length>1?[{type:'move',x:p.x,y:p.y}]:[];
  const d=p.path.length-1;add({...p,d,steps,moveType:'move'});
  if(u.type!=='scout')continue;
  // Geometry only needs relocated occupancy; executeTravel validates real commands.
  const board=steps.length?{...s,units:{...s.units,[id]:{...u,x:p.x,y:p.y}}}:s;
  for(const landing of reachable(board,id,true))add({...landing,d:d+distance(p,landing),path:[...p.path,landing],steps:[...steps,{type:'jump',x:landing.x,y:landing.y}],moveType:'jump',jumpFrom:{x:p.x,y:p.y}});
 }
 return [...plans.values()];
}
export function executeTravel(s,id,steps){
 let state=s;const events=[],frames=[];
 for(const step of steps){const before=state,r=apply(state,{id,...step},s.units[id]?.team==='enemy');if(r.state===state)return {state:s,events:[],frames:[]};state=r.state;events.push(...r.events);frames.push({before,state,events:r.events});}
 return {state,events,frames};
}
