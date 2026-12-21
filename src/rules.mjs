import {W,H,MAX_TURN,DIRS,CLASSES,terrain,key} from './data.mjs';
export const alive=s=>Object.values(s.units).filter(u=>u.hp>0);
export const at=(s,x,y)=>alive(s).find(u=>u.x===x&&u.y===y);
export const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export const inside=(x,y)=>x>=0&&y>=0&&x<W&&y<H;
export function reachable(s,id,jump=false){
 const u=s.units[id];if(!u||u.hp<=0)return [];
 const limit=jump?3:Math.max(1,CLASSES[u.type].move-(u.slow||0));
 if(jump)return Array.from({length:W*H},(_,i)=>({x:i%W,y:Math.floor(i/W)})).filter(p=>distance(u,p)<=limit&&distance(u,p)>0&&terrain(p.x,p.y)!=='wreck'&&!at(s,p.x,p.y));
 const seen=new Set([key(u.x,u.y)]),queue=[{x:u.x,y:u.y,d:0}],out=[];
 for(let i=0;i<queue.length;i++){const p=queue[i];if(p.d>=limit)continue;for(const [dx,dy] of Object.values(DIRS)){const x=p.x+dx,y=p.y+dy,k=key(x,y);if(!inside(x,y)||seen.has(k)||terrain(x,y)==='wreck'||at(s,x,y))continue;seen.add(k);const n={x,y,d:p.d+1};queue.push(n);out.push(n);}}
 return out;
}
export function frontBlocks(u,source){
 if(!u.shield||u.shield.charge<=0)return false;
 const [dx,dy]=DIRS[u.shield.dir],vx=source.x-u.x,vy=source.y-u.y;
 return vx*dx+vy*dy>0&&Math.abs(dx?vx:vy)>=Math.abs(dx?vy:vx);
}
export function traceBeam(s,id,dir){
 const u=s.units[id],d=DIRS[dir];if(!u||!d)return {cells:[],hits:[],stop:null};
 const cells=[],hits=[];let stop=null;
 for(let n=1;n<=CLASSES[u.type].range;n++){const x=u.x+d[0]*n,y=u.y+d[1]*n;if(!inside(x,y))break;const p={x,y};cells.push(p);
  if(terrain(x,y)==='wreck'){stop={...p,kind:'wreck'};break;}
  const target=at(s,x,y);if(!target)continue;
  if(frontBlocks(target,u)){hits.push({id:target.id,damage:0,blocked:true});stop={...p,kind:'shield',id:target.id};break;}
  hits.push({id:target.id,damage:CLASSES[u.type].damage,blocked:false});
 }return {cells,hits,stop};
}
function lineClear(s,a,b){
 const steps=Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
 for(let i=1;i<steps;i++){const x=Math.round(a.x+(b.x-a.x)*i/steps),y=Math.round(a.y+(b.y-a.y)*i/steps);if(terrain(x,y)==='wreck')return false;}return true;
}
export function shot(s,id,targetId,suppress=false){
 const u=s.units[id],t=s.units[targetId];if(!u||!t||t.hp<=0||u.team===t.team||distance(u,t)>(CLASSES[u.type].shotRange??CLASSES[u.type].range)||!lineClear(s,u,t))return null;
 let damage=suppress?5:(CLASSES[u.type].shotDamage??CLASSES[u.type].damage);if(terrain(t.x,t.y)==='cover')damage-=2;if(frontBlocks(t,u))damage=Math.ceil(damage/2);
 return {id:t.id,damage:Math.max(1,damage),slow:suppress?2:0};
}
export function canControl(s,u){return !s.outcome&&s.phase==='player'&&u?.team==='ally'&&u.hp>0;}
export function outcome(s){
 if(!alive(s).some(u=>u.team==='ally'))return 'defeat';
 if(alive(s).some(u=>u.team==='ally'&&u.x===s.objective.x&&u.y===s.objective.y))return 'victory';
 if(!alive(s).some(u=>u.team==='enemy'))return 'victory';
 if(s.turn>MAX_TURN)return 'defeat';return null;
}
export function apply(s,cmd,enemy=false){
 const next=structuredClone(s),u=next.units[cmd.id];
 if(s.outcome||!u||u.hp<=0||(!enemy&&!canControl(s,u))||(enemy&&(s.phase!=='enemy'||u.team!=='enemy')))return {state:s,events:[]};
 const events=[];let message='';
 if(cmd.type==='move'||cmd.type==='jump'){
  const jump=cmd.type==='jump';if(u.acted||(!jump&&u.moved)||(jump&&u.type!=='scout')||!reachable(next,u.id,jump).some(p=>p.x===cmd.x&&p.y===cmd.y))return {state:s,events:[]};
  events.push({kind:'move',from:{x:u.x,y:u.y},to:{x:cmd.x,y:cmd.y}});u.x=cmd.x;u.y=cmd.y;u.moved=true;u.shield=null;if(jump)u.acted=true;message=`${u.name} ${jump?'도약':'이동'}`;
 }else{
  if(u.acted)return {state:s,events:[]};
  if(cmd.type==='shield'){
   if(u.type!=='shield'||!DIRS[cmd.dir])return {state:s,events:[]};u.shield={dir:cmd.dir,charge:2};message=`${u.name} 방패 전개 · ${cmd.dir}`;events.push({kind:'shield',to:{x:u.x,y:u.y}});
  }else if(cmd.type==='beam'){
   if(u.type!=='cannon'||u.moved||!DIRS[cmd.dir])return {state:s,events:[]};
   const result=traceBeam(next,u.id,cmd.dir);events.push({kind:'beam',from:{x:u.x,y:u.y},...result});
   for(const h of result.hits){const t=next.units[h.id];if(h.blocked){t.shield.charge--;if(t.shield.charge===0)t.shield=null;}else t.hp=Math.max(0,t.hp-h.damage);}
   message=`${u.name} 빔 발사 · ${result.hits.map(h=>`${next.units[h.id].name} ${h.blocked?'차단':`−${h.damage}`}`).join(' / ')||'피격 없음'}`;
  }else if(cmd.type==='attack'||cmd.type==='suppress'){
   if(cmd.type==='suppress'&&u.type!=='line')return {state:s,events:[]};const hit=shot(next,u.id,cmd.target,cmd.type==='suppress');if(!hit)return {state:s,events:[]};const t=next.units[hit.id];t.hp=Math.max(0,t.hp-hit.damage);t.slow=Math.max(t.slow,hit.slow);events.push({kind:'shot',from:{x:u.x,y:u.y},to:{x:t.x,y:t.y},damage:hit.damage});message=`${u.name} → ${t.name} −${hit.damage}${hit.slow?' · 이동 −2':''}`;
  }else if(cmd.type==='wait'){message=`${u.name} 대기`;}else return {state:s,events:[]};
  u.acted=true;
 }
 next.revision++;next.log=[message,...next.log].slice(0,30);next.outcome=outcome(next);return {state:next,events};
}
export function startSide(s,team){
 const n=structuredClone(s);n.phase=team==='ally'?'player':'enemy';
 for(const u of alive(n).filter(u=>u.team===team)){u.moved=false;u.acted=false;u.shield=null;}
 n.revision++;return n;
}
