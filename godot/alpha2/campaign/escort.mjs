import {gate,startGate,resolveGate} from './gate.mjs';

// Prologue maps use the script's grid notation; the wire format is zero-based.
const point=({x,y})=>({x,y});
const cell=label=>({x:label.charCodeAt(0)-65,y:Number(label.slice(1))-1});
const same=(a,b)=>a.x===b.x && a.y===b.y;
const directions={N:[0,-1],E:[1,0],S:[0,1],W:[-1,0]};
const facing=(a,b)=>a.x<b.x?'E':a.x>b.x?'W':a.y<b.y?'S':'N';
const onBoard=(map,{x,y})=>map.tiles[y]?.[x]!=null && map.tiles[y][x]!=='depot';
const active=s=>Object.values(s.units).filter(u=>u.hp>0);
const rolling=s=>Object.values(s.cars).filter(c=>!c.arrived);
const at=(list,p)=>list.find(v=>same(v,p));
const ready=u=>u?.team==='ally' && u.hp>0 && !u.acted;
const stats={
 R:{team:'ally',model:'regulus-royal',type:'scout',max:8,mobility:5},
 L:{team:'ally',model:'rampart',type:'shield',max:6,mobility:3},
 enemy:{team:'enemy',model:'flint',type:'line',max:1,mobility:0}
};

function mission(title,terrain,heroes,routes,waves){
 const tiles=terrain.map(row=>[...row].map(t=>({'.':'plain','#':'depot','=':'road'})[t]));
 let id=0;
 const reinforcements=waves.map(row=>row.split(' ').map(label=>({
  id:'e'+(++id),...cell(label.slice(0,-1)),facing:label.at(-1)
 })));
 const cars={};
 for(const [key,labels] of Object.entries(routes)){
  const route=labels.split(' ').map(cell);
  cars[key]={id:key,...route[0],route,index:0,facing:facing(...route),hp:3,max:3,arrived:false,exit:route.at(-1)};
 }
 return {title,tiles,heights:tiles.map(row=>row.map(()=>0)),cars,heroes,reinforcements};
}
const stages={
 [gate.scenario]:gate,
 'ST-P01':mission('수도 방어전',[
  '##...=...##',
  '#..#.=.#..#',
  '.....=.....',
  '.##..=.....',
  '=========#.',
  '===========',
  '.....=.....',
  '.#...=....#',
  '.....=.....',
  '##...=...##'
 ],{R:'F9',L:'C7'},{A:'B5 C5 D5 E5 F5 F4 F3 F2 F1',B:'B6 C6 D6 E6 F6 G6 H6 I6 J6'},
 ['F7W F6W F5W D9N H3W','I8N J4W','A3E F2W H9N']),
 'ST-P02':mission('마지막 방어선',[
  '##...#.....##',
  '.......#.....',
  '.#.........#.',
  '.............',
  '=============',
  '.............',
  '.#.........#.',
  '.............',
  '##.....#...##'
 ],{R:'D6'},{1:'C5 D5 E5 F5 G5 H5 I5 J5 K5',2:'B5 C5 D5 E5 F5 G5 H5 I5 J5 K5',3:'A5 B5 C5 D5 E5 F5 G5 H5 I5 J5 K5'},
 ['D4S D3S D2S','F6N F7N','H4S I4S J4S','J6N J7N J8N'])
};
export const isEscort=id=>Object.hasOwn(stages,id);
const future=s=>stages[s.scenario].reinforcements.slice(s.turn).flat();
function spawn(s,wave){
 for(const u of wave){
  const profile=stats[u.id]??stats.enemy;
  s.units[u.id]={...u,...profile,hp:profile.max,acted:false,guarding:false,shieldHp:0};
 }
}
export function startEscort(scenario){
 if(scenario===gate.scenario)return startGate();
 const map=stages[scenario];
 const s={scenario,turn:1,selected:'R',pending:null,outcome:null,reason:'',units:{},cars:structuredClone(map.cars)};
 spawn(s,Object.entries(map.heroes).map(([id,c])=>({id,...cell(c),facing:'N'})));
 spawn(s,map.reinforcements[0]);
 return s;
}

// Do not send invalid coordinates or unknown model keys from a damaged save
// to Godot. Rebuild immutable route data from the mission, not the save.
function restoreEscort(s){
 const map=stages[s.scenario],initial=startEscort(s.scenario);
 const requireValid=ok=>{if(!ok)throw Error('프롤로그 저장 기록을 확인하세요.');};
 requireValid(Number.isSafeInteger(s.turn)&&s.turn>=1&&[null,'lose','win'].includes(s.outcome));
 requireValid(Object.hasOwn(map.heroes,s.selected));
 spawn(initial,map.reinforcements.slice(1,s.turn).flat());
 const occupied=[];
 for(const [key,group] of Object.entries({cars:s.cars,units:s.units})){
  const expected=initial[key];
  requireValid(Object.keys(expected).length===Object.keys(group).length);
  for(const [id,base] of Object.entries(expected)){
   const u=group[id];
   requireValid(u?.id===id&&Number.isInteger(u.hp)&&u.hp>=0&&u.hp<=base.max&&u.max===base.max);
   requireValid(Number.isInteger(u.x)&&Number.isInteger(u.y)&&onBoard(map,u)&&Object.hasOwn(directions,u.facing));
   if(key==='cars'){
    requireValid(Number.isInteger(u.index)&&base.route[u.index]&&same(u,base.route[u.index]));
    requireValid(u.arrived===same(u,base.exit));
    u.route=base.route;
    u.exit=base.exit;
   }else{
    requireValid(u.team===base.team&&u.model===base.model&&u.type===base.type&&u.mobility===base.mobility);
    requireValid(typeof u.acted==='boolean'&&typeof u.guarding==='boolean');
    requireValid(u.team==='ally'||(same(u,base)&&u.facing===base.facing));
   }
   if(u.hp>0&&!u.arrived){
    requireValid(!at(occupied,u)&&!at(future(s),u));
    occupied.push(u);
   }
  }
 }
 if(s.pending){
  const u=s.units[s.selected];
  requireValid(ready(u)&&s.pending.id===u.id&&onBoard(map,s.pending)&&!at(occupied,s.pending));
  requireValid(Object.hasOwn(directions,s.pending.facing)&&paths(s,u,u.mobility).some(path=>same(path.at(-1),s.pending)));
 }
 requireValid((s.outcome==='win')===!rolling(s).length);
 requireValid((s.outcome==='lose')===[...rolling(s),...Object.values(s.units).filter(u=>u.team==='ally')].some(u=>u.hp===0));
}

// A trial may be retargeted repeatedly. Reachability always starts at the
// committed position; visual paths start at the currently displayed position.
function paths(s,origin,limit){
 const map=stages[s.scenario],blocked=active(s).filter(u=>u.team==='enemy');
 if(map===gate)blocked.push(...gate.crossings,gate.rubble);
 const queue=[[point(origin)]],visited=new Set();
 const key=p=>p.y*map.tiles[0].length+p.x;
 visited.add(key(origin));
 for(const path of queue){
  if(path.length>limit)break;
  const {x,y}=path.at(-1);
  for(const [dx,dy] of map.steps??Object.values(directions)){
   const p={x:x+dx,y:y+dy};
   if(!onBoard(map,p)||visited.has(key(p))||at(blocked,p))continue;
   visited.add(key(p));
   queue.push([...path,p]);
  }
 }
 return queue;
}
function moves(s,u){
 const occupied=[...active(s),...rolling(s),...future(s)];
 return paths(s,s.pending??u,u.mobility).map(path=>path.at(-1))
  .filter(p=>!at(occupied,p)).map(p=>({...p,jump:false,steps:[{type:'move',...p}]}));
}
function relocate(s,u,to,undo=false){
 const path=paths(s,u,u.mobility*2).find(p=>same(p.at(-1),to));
 if(!path||path.length<2)return;
 const origin=s.pending??{...point(u),id:u.id,facing:u.facing};
 const back=undo||same(origin,to);
 s.pending=back?null:origin;
 const event={id:u.id,kind:'move',from:point(u),to:point(to),path};
 u.facing=back?origin.facing:facing(path.at(-2),to);
 Object.assign(u,point(to));
 return event;
}

// All eligible stopping tiles are generated from the same ray as the hits.
// Doors can be crossed but not occupied before their reinforcement arrives.
function attacks(s,u){
 const map=stages[s.scenario],reserved=future(s),occupied=[...active(s),...rolling(s)];
 const out=[];
 for(const [dir,[dx,dy]] of Object.entries(directions)){
  const targets=[],cells=[];
  for(let d=1;d<=(u.id==='R'?6:1);d++){
   const to={x:u.x+d*dx,y:u.y+d*dy};
   if(!onBoard(map,to))break;
   const t=at(occupied,to);
   if(t && t.team!=='enemy')break;
   cells.push(to);
   const base={id:u.id,from:point(u),to,facing:dir,damage:1};
   if(t){
    if(!targets.length && d<=2){
     out.push({...base,kind:u.id==='R'?'melee':'bash',targetId:t.id,targets:[t.id],cells:[to]});
    }
    targets.push(t.id);
   }else if(targets.length && !at(reserved,to)){
    out.push({...base,kind:'charge',targets:[...targets],cells:[...cells]});
   }
  }
 }
 return out;
}
function commit(s,event){
 const u=s.units[event.id];
 if(event.kind==='charge')Object.assign(u,event.to);
 if(event.facing)u.facing=event.facing;
 for(const id of event.targets??[])s.units[id].hp=0;
 u.acted=true;
 u.guarding=event.kind==='shield';
 s.pending=null;
 s.selected=active(s).find(ready)?.id??u.id;
}

// Move the front vehicle first for each individual step. A vehicle crossing
// its exit immediately vacates that cell for the ones following it.
function advance(s){
 const units=active(s),cars=rolling(s);
 const clear=!future(s).length&&!units.some(u=>u.team==='enemy')&&
  cars.every(c=>c.route.slice(c.index+1).every(p=>!at(units,p)));
 const paths={},arrivals=[],stops={};
 for(const c of cars)paths[c.id]=[point(c)];
 const steps=clear?Math.max(0,...cars.map(c=>c.route.length-1-c.index)):2;
 for(let step=0;step<steps;step++){
  for(const c of cars){
   if(c.arrived)continue;
   const dest=c.route[c.index+1];
   const blocker=at(units,dest)??at(rolling(s),dest);
   if(!blocker){
    c.facing=facing(c,dest);
    Object.assign(c,dest);
    c.index++;
    paths[c.id].push(dest);
    if(same(dest,c.exit)){
     c.arrived=true;
     arrivals.push(c.id);
    }
   }
   stops[c.id]={...point(c),arrived:c.arrived,blockedBy:blocker?.id??''};
  }
 }
 if(!rolling(s).length)s.outcome='win';
 return {kind:'convoy',paths,arrivals,stops};
}

// Freeze the line of fire before applying any damage. A blocked shot is
// credited as protection only if a vehicle really was behind the knight.
function rays(s){
 if(s.outcome)return [];
 const map=stages[s.scenario],units=active(s),occupied=[...units,...rolling(s)],shots=[];
 for(const e of units.filter(u=>u.team==='enemy')){
  const [dx,dy]=directions[e.facing],from=point(e);
  const shot={id:e.id,from,to:from,targetId:'',damage:0,protectedId:''};
  for(let d=1;d<=5;d++){
   const p={x:e.x+d*dx,y:e.y+d*dy};
   if(!onBoard(map,p))break;
   const target=at(occupied,p);
   if(shot.targetId){
    if(!target)continue;
    if(s.cars[target.id])shot.protectedId=target.id;
    break;
   }
   if(target?.team==='enemy')break;
   shot.to=p;
   if(!target)continue;
   shot.targetId=target.id;
   shot.damage=target.guarding?0:2;
   if(s.cars[target.id])break;
  }
  if(shot.to!==from)shots.push(shot);
 }
 return shots;
}
function forecast(s){
 if(s.outcome)return {stops:{},shots:[]};
 const next={...s,cars:structuredClone(s.cars)};
 const {stops}=advance(next);
 return {stops,shots:rays(next)};
}
function view(s){
 const {title,tiles,heights,reinforcements}=stages[s.scenario];
 return {...s,title,tiles,heights,pending:s.pending?.id??'',objective:s.cars.A?.exit??s.cars[1].exit,
  wave:s.outcome?[]:reinforcements[s.turn]??[],...forecast(s)};
}
const change=(u,v)=>({id:u.id,hp:u.hp,after:v.hp,shield:0,left:0});
function menu(s){
 const u=s.units[s.selected];
 if(s.outcome||!ready(u))return {};
 const result={moves:moves(s,u),attack:[],charge:[]};
 if(u.id==='L'){
  const event=guard(u),next=structuredClone(s);
  commit(next,event);
  result.shield={...point(u),cmd:{id:u.id,type:'shield'},event,changes:[],action:'shield',...forecast(next)};
 }
 for(const event of attacks(s,u)){
  const type=event.kind==='charge'?'charge':'attack';
  const next=structuredClone(s);
  commit(next,event);
  result[type].push({...event.to,cmd:{id:u.id,type,...event.to},event,
   changes:event.targets.map(id=>change(s.units[id],next.units[id])),
   action:type==='charge'?'charge':u.id==='R'?'thrust':'bash',...forecast(next)});
 }
 return result;
}
function guard(u){return {id:u.id,kind:'shield',cells:[]};}

export function resolveEscort(raw,command){
 const {op,cmd}=command,launch=op==='deploy'||op==='reset';
 if((launch?command.mode:raw?.scenario)===gate.scenario)return resolveGate(raw,command,{moves,relocate});
 const s=launch?startEscort(command.mode):structuredClone(raw);
 if(op==='restore')restoreEscort(s);
 const frames=[];
 const emit=(before,event,ids=[])=>{
  const changes=ids.map(id=>change(before.units[id]??before.cars[id],s.units[id]??s.cars[id]));
  frames.push({before:view(before),after:view(structuredClone(s)),event,changes});
 };
 if(!launch&&!s.outcome&&op!=='restore'){
  const u=s.units[s.selected];
  if(op==='move'&&ready(u)){
   const dest=moves(s,u).find(p=>same(p,command.steps.at(-1)));
   if(dest)emit(raw,relocate(s,u,dest));
  }else if(op==='act'&&ready(u)&&(!cmd.id||cmd.id===u.id)){
   let event;
   if(cmd.type==='wait')event={id:u.id,kind:'wait'};
   else if(cmd.type==='shield'&&u.id==='L')event=guard(u);
   else if(['attack','charge'].includes(cmd.type)){
    event=attacks(s,u).find(e=>(e.kind==='charge')===(cmd.type==='charge')&&same(e.to,cmd));
   }
   if(event){
    commit(s,event);
    emit(raw,event,event.targets);
   }
  }else if(op==='undo'||op==='end'||op==='select'&&ready(s.units[command.id])){
   if(s.pending)emit(raw,relocate(s,u,s.pending,true));
   if(op==='select')s.selected=command.id;
   if(op==='end'){
    let before=structuredClone(s);
    const convoy=advance(s);
    emit(before,convoy);
    const shots=rays(s).filter(shot=>shot.targetId);
    if(shots.length){
     before=structuredClone(s);
     for(const shot of shots){
      const victim=s.units[shot.targetId]??s.cars[shot.targetId];
      victim.hp=Math.max(0,victim.hp-shot.damage);
      if(!victim.hp){
       s.outcome='lose';
       s.reason=s.cars[victim.id]?'피난차 응답 없음':'호위 전력 상실';
      }
     }
     emit(before,{kind:'volley',shots},[...new Set(shots.map(shot=>shot.targetId))]);
    }
    if(!s.outcome){
     before=structuredClone(s);
     const wave=stages[s.scenario].reinforcements[s.turn]??[];
     s.turn++;
     s.selected='R';
     for(const ally of active(s).filter(u=>u.team==='ally'))ally.guarding=ally.acted=false;
     spawn(s,wave);
     if(wave.length)emit(before,{kind:'spawn',wave});
    }
   }
  }
 }
 return {raw:s,state:view(s),frames,menu:menu(s)};
}
