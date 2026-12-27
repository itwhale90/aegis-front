// The citizens are crossing on foot. Their protected cells never become
// occupiable, even during the first turn while the crowd is still off-board.
const directions={E:[1,0],N:[0,-1],S:[0,1],W:[-1,0]};
const point=({x,y})=>({x,y});
const same=(a,b)=>a.x===b.x&&a.y===b.y;
const crossing=p=>gate.crossings.find(c=>same(c,p));
const active=s=>Object.values(s.units).filter(u=>u.hp>0);
const at=(s,p)=>active(s).find(u=>same(u,p));
const ready=u=>u?.team==='ally'&&!u.acted&&u.hp>0;
const inside=p=>gate.tiles[p.y]?.[p.x]!=null;
const valid=p=>Number.isInteger(p.x)&&Number.isInteger(p.y)&&inside(p)&&!same(p,gate.rubble)&&!crossing(p);
const reinforcements=[[{id:'e1',x:4,y:2,facing:'S'}],[{id:'e2',x:2,y:0,facing:'S'},{id:'e3',x:6,y:0,facing:'S'}]];
const rubble={x:5,y:2};
const tiles=Array.from({length:6},()=>Array(9).fill('plain'));
tiles[rubble.y][rubble.x]='rubble';
export const gate={
 scenario:'ST-P00',title:'수도 수비대의 항전',tiles,rubble,heights:tiles.map(row=>row.map(()=>0)),
 crossings:[{id:'C',x:2,y:4},{id:'G',x:6,y:4}],reinforcements,steps:Object.values(directions)
};
function unit(data,model='flint',mobility=0,shieldHp=0){
 const max=mobility?5:4;
 return {...data,team:mobility?'ally':'enemy',model,type:model==='shield'?'shield':'line',
  hp:max,max,mobility,shieldHp,acted:false,guarding:false};
}
export function startGate(){
 return {scenario:gate.scenario,turn:1,selected:'S',pending:null,outcome:null,reason:'',cars:{},units:{
  S:unit({id:'S',x:4,y:5,facing:'N'},'line',4),K:unit({id:'K',x:1,y:2,facing:'E'},'shield',3,2),
  e1:unit(reinforcements[0][0])
 }};
}
function spawn(s){for(const row of reinforcements[1])s.units[row.id]=unit(row);}

// A push changes both the target's tile and its subsequent southbound fire.
// Damage to the wreck-facing enemy includes the impact even on a lethal blow.
function options(s,u){
 const result=[];
 for(const [facing,[dx,dy]] of Object.entries(directions)){
  for(let d=1;d<=(u.id==='K'?1:2);d++){
   const to={x:u.x+dx*d,y:u.y+dy*d};
   if(!inside(to)||same(to,rubble))break;
   const target=at(s,to);
   if(!target){result.push(to);continue;}
   if(target.team==='enemy'){
    const e={id:u.id,kind:u.id==='K'?'bash':'shot',from:point(u),to,facing,cells:[to],
     damage:2,targetId:target.id,targets:[target.id]};
    if(u.id==='K'){
     const dest={x:to.x+dx,y:to.y+dy};
     if(same(dest,rubble)){
      e.damage++;
      e.collision={...dest,damage:1};
     }else if(target.hp>e.damage&&valid(dest)&&!at(s,dest)&&!reinforcements[s.turn]?.some(p=>same(p,dest))){
      e.pushTo=dest;
     }
    }
    result.push({...to,event:e});
   }
   break;
  }
 }
 return result;
}

// Forecast and execution share these immutable shot plans. A citizen is
// never represented by an invisible vehicle or a damageable extra unit.
function shots(s){
 if(s.outcome)return [];
 const result=[];
 for(const e of active(s).filter(u=>u.team==='enemy')){
  const shot={id:e.id,from:point(e),to:point(e),targetId:'',damage:0,shieldLoss:0,protectedId:''};
  for(let d=1;d<=5;d++){
   const p={x:e.x,y:e.y+d};
   if(!inside(p)||same(p,rubble))break;
   const target=at(s,p);
   if(target?.team==='enemy')break;
   const pedestrian=s.turn>1&&crossing(p);
   if(shot.targetId){
    if(pedestrian)shot.protectedId=pedestrian.id;
    if(pedestrian||target)break;
    continue;
   }
   shot.to=p;
   if(pedestrian){
    shot.targetId=pedestrian.id;
    shot.damage=2;
    break;
   }
   if(target){
    shot.targetId=target.id;
    const hit=target.guarding?0:2;
    shot.shieldLoss=Math.min(hit,target.shieldHp);
    shot.damage=hit-shot.shieldLoss;
   }
  }
  if(!same(shot.from,shot.to))result.push(shot);
 }
 return result;
}
function view(s){
 const {title,tiles,heights,crossings}=gate;
 return {...s,title,tiles,heights,crossings,objective:crossings[0],pending:s.pending?.id??'',
  wave:s.outcome?[]:reinforcements[s.turn]??[],shots:shots(s),stops:{}};
}
const changes=(s,next,ids=[])=>ids.map(id=>({id,hp:s.units[id].hp,after:next.units[id].hp,
 shield:s.units[id].shieldHp,left:next.units[id].shieldHp}));
function commit(s,e){
 const u=s.units[e.id];
 if(e.targetId){
  const enemy=s.units[e.targetId];
  enemy.hp=Math.max(0,enemy.hp-e.damage);
  if(e.pushTo)Object.assign(enemy,e.pushTo);
  u.facing=e.facing;
 }
 s.pending=null;
 u.acted=true;
 u.guarding=e.kind==='shield';
 s.selected=active(s).find(ready)?.id??u.id;
 if(s.turn>=2&&!active(s).some(v=>v.team==='enemy'))s.outcome='win';
}
function menu(s,moves){
 const u=s.units[s.selected];
 if(s.outcome||!ready(u))return {};
 function aim(event,type,to){
  const next=structuredClone(s);
  commit(next,event);
  return {...to,cmd:{id:u.id,type,...to},action:event.kind,event,
   changes:changes(s,next,event.targets),shots:shots(next),stops:{}};
 }
 const result={moves:moves(s,u),charge:[],attack:options(s,u).map(p=>p.event?aim(p.event,'attack',point(p)):p)};
 if(u.id==='S')result.shield=aim({id:u.id,kind:'shield',cells:[]},'shield',point(u));
 return result;
}
function endTurn(s,emit){
 const fire=shots(s).filter(r=>r.targetId);
 if(fire.length){
  const before=structuredClone(s);
  for(const hit of fire){
   const target=s.units[hit.targetId];
   if(!target){
    s.outcome='lose';
    s.reason='횡단 중인 시민이 피격되었습니다';
    continue;
   }
   target.shieldHp-=hit.shieldLoss;
   target.hp=Math.max(0,target.hp-hit.damage);
   if(!target.hp){
    s.outcome='lose';
    s.reason='수비대 전투 불능';
   }
  }
  emit(before,{kind:'volley',shots:fire},fire.map(r=>r.targetId).filter(id=>s.units[id]));
 }
 if(s.outcome)return;
 if(s.turn===3){s.outcome='win';return;}
 const before=structuredClone(s);
 s.turn++;
 s.selected='S';
 for(const id of ['S','K'])s.units[id].guarding=s.units[id].acted=false;
 if(s.turn===2){
  spawn(s);
  emit(before,{kind:'spawn',wave:reinforcements[1]});
 }
}

function restore(s,moves){
 const check=ok=>{if(!ok)throw Error('남문 수비대의 저장 기록을 확인하세요.');};
 const base=startGate();
 check([1,2,3].includes(s.turn)&&['S','K'].includes(s.selected)&&[null,'win','lose'].includes(s.outcome));
 check(Object.keys(s.cars).length===0);
 if(s.turn>1)spawn(base);
 check(Object.keys(s.units).length===Object.keys(base.units).length);
 for(const [id,expected] of Object.entries(base.units)){
  const u=s.units[id];
  check(u&&['id','team','type','model','max','mobility'].every(k=>u[k]===expected[k]));
  check(valid(u)&&Number.isInteger(u.hp)&&u.hp>=0&&u.hp<=u.max&&[0,expected.shieldHp].includes(u.shieldHp));
  check(typeof u.acted==='boolean'&&typeof u.guarding==='boolean'&&(!u.guarding||id==='S'&&u.acted));
  check(Object.hasOwn(directions,u.facing)&&(u.team==='ally'||u.facing==='S'));
  if(u.hp>0)check(at(s,u)===u&&!reinforcements[s.turn]?.some(p=>same(p,u)));
  if(u.team==='ally'&&s.outcome!=='lose')check(u.hp>0);
 }
 if(s.pending){
  const u=s.units[s.selected];
  check(ready(u)&&s.pending.id===s.selected&&valid(s.pending)&&Object.hasOwn(directions,s.pending.facing));
  check(moves({...s,pending:null},u).some(p=>same(p,s.pending)));
 }
 if(s.outcome==='win')check(s.turn===3||s.turn===2&&!active(s).some(u=>u.team==='enemy'));
}

export function resolveGate(raw,command,{moves,relocate}){
 const {op,cmd}=command,launch=op==='deploy'||op==='reset';
 const s=launch?startGate():structuredClone(raw);
 if(op==='restore')restore(s,moves);
 const frames=[];
 const emit=(before,event,ids)=>{
  frames.push({before:view(before),after:view(structuredClone(s)),event,changes:changes(before,s,ids)});
 };
 if(!launch&&!s.outcome&&op!=='restore'){
  const u=s.units[s.selected];
  if(op==='move'&&ready(u)){
   const dest=moves(s,u).find(p=>same(p,command.steps.at(-1)));
   if(dest)emit(raw,relocate(s,u,dest));
  }else if(op==='act'&&ready(u)&&cmd&&(!cmd.id||cmd.id===u.id)){
   let event;
   if(cmd.type==='wait')event={kind:'wait',id:u.id};
   if(cmd.type==='shield'&&u.id==='S')event={kind:'shield',id:u.id,cells:[]};
   if(cmd.type==='attack')event=options(s,u).find(p=>same(p,cmd))?.event;
   if(event){
    commit(s,event);
    emit(raw,event,event.targets);
   }
  }else if(op==='undo'||op==='end'||op==='select'&&ready(s.units[command.id])){
   if(s.pending)emit(raw,relocate(s,u,s.pending,true));
   if(op==='select')s.selected=command.id;
   if(op==='end')endTurn(s,emit);
  }
 }
 return {raw:s,state:view(s),menu:menu(s,moves),frames};
}
