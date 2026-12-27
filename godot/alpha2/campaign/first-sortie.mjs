import sortie from './first-sortie.json' with {type:'json'};
export {sortie};

const {scenario,title,exits,stretcher,turnLimit}=sortie;
const tiles=sortie.map.map(row=>[...row].map(t=>sortie.legend[t]));
const heights=tiles.map(row=>row.map(()=>0));
const directions={N:[0,-1],E:[1,0],S:[0,1],W:[-1,0]};
const point=({x,y})=>({x,y});
const same=(a,b)=>a.x===b?.x&&a.y===b?.y;
const valid=({x,y})=>Number.isInteger(x)&&Number.isInteger(y)&&tiles[y]?.[x]!=null&&tiles[y][x]!=='depot';
const at=(s,p)=>Object.values(s.units).find(u=>u.hp>0&&same(u,p));
const ready=u=>u?.team==='ally'&&u.hp>0&&!u.acted;
// Godot can round-trip a dictionary in a different order. Never use key
// order for selecting the next pilot or spending a shield in a volley.
const allies=s=>sortie.allies.map(a=>s.units[a.id]);
const enemies=s=>sortie.enemies.map(e=>s.units[e.id]);
const arrived=s=>allies(s).filter(u=>u.hp>0&&exits.some(p=>same(p,u))).map(u=>u.id);
const won=s=>arrived(s).length===sortie.allies.length||enemies(s).every(u=>!u.hp);
const moveOption=p=>({...point(p),jump:false,steps:[{type:'move',...point(p)}]});

export function startSortie(){
 const units={};
 for(const a of sortie.allies){
  units[a.id]={...a,type:a.model,team:'ally',hp:a.max,acted:false,guarding:false};
 }
 for(const e of sortie.enemies){
  units[e.id]={...e,type:'line',model:'flint',team:'enemy',hp:3,max:3,mobility:0,
   shieldHp:0,guard:0,acted:false,guarding:false};
 }
 return {scenario,turn:1,phase:'clear',selected:'S',pending:null,outcome:null,reason:'',cars:{},units,
  stats:{rescued:false,damage:0,defeated:0,blocks:0,clean:true}};
}

function paths(s,origin,limit){
 const queue=[[point(origin)]],seen=new Set([origin.y*tiles[0].length+origin.x]);
 for(const path of queue){
  if(path.length>limit)break;
  const {x,y}=path.at(-1);
  for(const [dx,dy] of Object.values(directions)){
   const p={x:x+dx,y:y+dy},key=p.y*tiles[0].length+p.x;
   if(!valid(p)||seen.has(key)||at(s,p)?.team==='enemy')continue;
   seen.add(key);
   queue.push([...path,p]);
  }
 }
 return queue;
}
function moves(s,u){
 if(s.phase!=='escape')return [moveOption(sortie[s.phase])];
 return paths(s,s.pending??u,u.mobility).map(path=>path.at(-1)).filter(p=>!at(s,p)).map(moveOption);
}
function relocate(s,u,to){
 const origin=s.pending??{id:u.id,...point(u),facing:u.facing};
 const path=paths(s,u,2*u.mobility).find(p=>same(p.at(-1),to));
 const {x,y}=path.at(-2);
 const event={kind:'move',id:u.id,from:point(u),to:point(to),path};
 s.pending=same(origin,to)?null:origin;
 u.facing=s.pending?(x<to.x?'E':x>to.x?'W':y<to.y?'S':'N'):origin.facing;
 Object.assign(u,point(to));
 return event;
}

// Stretcher rescue is an input gate, never a damage roll or a player turn.
function rescue(s,before,emit){
 const u=s.units.S,from=point(u),to=point(sortie[s.phase]);
 const dash=s.phase==='intercept';
 const path=dash?[from,to]:paths(s,from,u.mobility).find(p=>same(p.at(-1),to));
 Object.assign(u,to,{facing:dash?'N':'W'});
 s.phase=dash?'escape':'intercept';
 s.stats.rescued=dash;
 emit(before,{kind:'move',id:'S',from,to,path,rescue:dash});
 if(dash){
  const shot={id:'e1',from:point(s.units.e1),to,aim:to,targetId:'S',damage:0,shieldLoss:0,protectedId:''};
  emit(structuredClone(s),{kind:'volley',rescue:true,shots:[shot]},['S']);
 }
}

function shots(s){
 if(s.outcome||s.phase==='clear')return [];
 if(s.phase==='intercept')return [{id:'e1',from:point(s.units.e1),to:stretcher,aim:stretcher,
  targetId:'stretcher',damage:sortie.power,shieldLoss:0,protectedId:''}];
 const result=[],units=structuredClone(s.units);
 const k=units.K;
 for(const e of enemies(s)){
  if(!e.hp)continue;
  const [dx,dy]=directions[e.facing],from=point(e);
  const shot={id:e.id,from,to:from,aim:from,targetId:'',damage:0,shieldLoss:0,protectedId:''};
  for(let d=1;d<=sortie.range;d++){
   const p={x:e.x+d*dx,y:e.y+d*dy};
   const victim=at(s,p);
   if(!valid(p)||victim?.team==='enemy')break;
   shot.aim=shot.to=p;
   if(!victim)continue;
   const cover=k.guarding&&k.y===p.y&&Math.abs(k.x-p.x)===1;
   const target=cover?k:units[victim.id];
   shot.targetId=target.id;
   shot.to=point(target);
   if(cover)shot.protectedId=victim.id;
   const hit=Math.max(0,sortie.power-(target.guarding?target.guard:0));
   shot.shieldLoss=Math.min(hit,target.shieldHp);
   shot.damage=Math.min(target.hp,hit-shot.shieldLoss);
   target.shieldHp-=shot.shieldLoss;
   target.hp-=shot.damage;
   break;
  }
  if(!same(shot.from,shot.to))result.push(shot);
 }
 return result;
}
function view(s){
 const objective=s.phase==='escape'?exits[0]:sortie[s.phase];
 return {...s,title,tiles,heights,exits,stretcher,turnLimit,objective,goal:sortie.goals[s.phase],
  arrived:arrived(s),shots:shots(s),wave:[],stops:{},pending:s.pending?.id??''};
}
const changes=(s,next,ids=[])=>[...new Set(ids)].map(id=>({id,hp:s.units[id].hp,after:next.units[id].hp,
 shield:s.units[id].shieldHp,left:next.units[id].shieldHp}));

function options(s,u){
 if(u.id==='S')return [];
 const result=[];
 const rush=u.id==='L'&&!!s.pending&&Math.abs(u.x-s.pending.x)+Math.abs(u.y-s.pending.y)>=2;
 for(const [facing,[dx,dy]] of Object.entries(directions)){
  const to={x:u.x+dx,y:u.y+dy};
  if(!valid(to))continue;
  const target=at(s,to);
  if(!target){result.push(to);continue;}
  if(target.team!=='enemy')continue;
  const event={id:u.id,from:point(u),to,facing,cells:[to],targetId:target.id,targets:[target.id],
   kind:u.id==='L'?'melee':'bash',bonus:rush,damage:rush?3:2};
  if(u.id==='K'){
   const dest={x:to.x+dx,y:to.y+dy};
   if(!valid(dest)||at(s,dest)){
    event.damage++;
    event.collision={...dest,damage:1};
   }else if(target.hp>event.damage)event.pushTo=dest;
  }
  result.push({...to,event});
 }
 return result;
}
function commit(s,event){
 const u=s.units[event.id];
 if(event.targetId){
  const e=s.units[event.targetId];
  e.hp=Math.max(0,e.hp-event.damage);
  if(!e.hp)s.stats.defeated++;
  if(event.pushTo)Object.assign(e,event.pushTo);
  u.facing=event.facing;
 }
 s.pending=null;
 u.acted=true;
 u.guarding=event.kind==='shield';
 s.selected=allies(s).find(ready)?.id??u.id;
 if(won(s))s.outcome='win';
}
function menu(s){
 const u=s.units[s.selected];
 if(s.outcome||!ready(u))return {};
 const result={moves:moves(s,u),charge:[],attack:[]};
 if(s.phase!=='escape')return result;
 function aim(event,type,to){
  const next=structuredClone(s);
  commit(next,event);
  return {...to,cmd:{id:u.id,type,...to},action:event.kind,event,
   changes:changes(s,next,event.targets),shots:shots(next),stops:{}};
 }
 result.attack=options(s,u).map(p=>p.event?aim(p.event,'attack',point(p)):p);
 if(u.guard)result.shield=aim({id:u.id,kind:'shield',cells:[]},'shield',point(u));
 return result;
}
function endTurn(s,emit){
 const fire=shots(s).filter(shot=>shot.targetId);
 if(fire.length){
  const before=structuredClone(s);
  for(const shot of fire){
   const target=s.units[shot.targetId];
   target.shieldHp-=shot.shieldLoss;
   target.hp-=shot.damage;
   if(shot.protectedId)s.stats.blocks++;
   if(target.id==='S')s.stats.damage+=shot.damage;
   if(!target.hp){
    s.outcome='lose';
    s.reason=({S:'01',L:'05',K:'03'})[target.id]+' 전투 불능';
   }
  }
  s.stats.clean=s.stats.damage===0;
  emit(before,{kind:'volley',shots:fire},fire.map(shot=>shot.targetId));
 }
 if(s.outcome)return;
 if(s.turn>=turnLimit){
  s.outcome='lose';
  s.reason='집결 시간 초과';
  return;
 }
 s.turn++;
 s.selected='S';
 for(const u of allies(s))u.acted=u.guarding=false;
}

function restore(s){
 const check=ok=>{if(!ok)throw Error('첫 출격의 저장 기록을 확인하세요.');};
 const base=startSortie();
 check(Number.isInteger(s.turn)&&s.turn>=1&&s.turn<=turnLimit&&Object.hasOwn(sortie.goals,s.phase));
 check([null,'win','lose'].includes(s.outcome)&&allies(base).some(a=>s.selected===a.id));
 check(!Object.keys(s.cars).length&&Object.keys(s.units).length===Object.keys(base.units).length);
 for(const [id,expected] of Object.entries(base.units)){
  const u=s.units[id];
  check(u&&['id','team','type','model','max','mobility','guard'].every(k=>u[k]===expected[k]));
  check(valid(u)&&Number.isInteger(u.hp)&&u.hp>=0&&u.hp<=u.max&&[0,expected.shieldHp].includes(u.shieldHp));
  check(typeof u.acted==='boolean'&&typeof u.guarding==='boolean'&&(!u.guarding||u.guard&&u.acted));
  check(Object.hasOwn(directions,u.facing)&&(u.team==='ally'||u.facing===expected.facing&&!u.acted));
  if(u.hp)check(at(s,u)===u);
  if(s.phase!=='escape'){
   const fixed=id==='S'&&s.phase==='intercept'?sortie.clear:expected;
   check(same(u,fixed)&&u.hp===u.max&&u.shieldHp===expected.shieldHp&&!u.acted&&u.facing===expected.facing);
  }
 }
 if(s.phase!=='escape')check(s.turn===1&&s.selected==='S'&&!s.pending&&!s.outcome);
 const {rescued,damage,clean,defeated,blocks}=s.stats;
 check(rescued===(s.phase==='escape')&&damage===s.units.S.max-s.units.S.hp&&clean===(damage===0));
 check(defeated===enemies(s).filter(u=>!u.hp).length&&Number.isInteger(blocks)&&blocks>=0&&blocks<=s.turn*sortie.enemies.length);
 if(s.pending){
  const u=s.units[s.selected],p=s.pending;
  check(!s.outcome&&ready(u)&&p.id===u.id&&valid(p)&&Object.hasOwn(directions,p.facing));
  check(moves({...s,pending:null},u).some(dest=>same(dest,p)));
 }
 check((s.outcome==='win')===(!s.pending&&won(s)));
 const down=allies(s).some(a=>!a.hp);
 check(s.outcome==='lose'?down||s.turn===turnLimit:!down);
 check(s.outcome||ready(s.units[s.selected])||!allies(s).some(ready));
}

export function resolveSortie(raw,command){
 const {op,cmd}=command,launch=op==='deploy'||op==='reset';
 const s=launch?startSortie():structuredClone(raw);
 if(op==='restore')restore(s);
 const frames=[];
 const emit=(before,event,ids)=>{
  frames.push({before:view(before),after:view(structuredClone(s)),event,changes:changes(before,s,ids)});
 };
 if(!launch&&!s.outcome&&op!=='restore'){
  const u=s.units[s.selected];
  if(op==='move'&&ready(u)){
   const dest=moves(s,u).find(p=>same(p,command.steps?.at(-1)));
   if(dest){
    if(s.phase==='escape')emit(raw,relocate(s,u,dest));
    else rescue(s,raw,emit);
   }
  }else if(s.phase==='escape'){
   if(op==='act'&&ready(u)&&cmd&&(!cmd.id||cmd.id===u.id)){
    let event;
    if(cmd.type==='wait')event={kind:'wait',id:u.id};
    if(cmd.type==='shield'&&u.guard)event={kind:'shield',id:u.id,cells:[]};
    if(cmd.type==='attack')event=options(s,u).find(p=>same(p,cmd))?.event;
    if(event){
     commit(s,event);
     emit(raw,event,event.targets);
    }
   }else if(op==='undo'||op==='end'||op==='select'&&ready(s.units[command.id])){
    if(s.pending)emit(raw,relocate(s,u,s.pending));
    if(op==='select')s.selected=command.id;
    if(op==='end')endTurn(s,emit);
   }
  }
 }
 return {raw:s,state:view(s),menu:menu(s),frames};
}
