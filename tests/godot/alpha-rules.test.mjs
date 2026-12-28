import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatch,dispatchJSON,missions,start} from '../../godot/alpha2/engine.mjs';
import {roster} from '../../godot/alpha2/roster.mjs';
import {template,resizeDesign} from '../../core/maps/map-design.mjs';
import {factoryOperation} from '../../core/maps/stages.mjs';
import {enemyTurn} from '../../core/battle/ai.mjs';
import {apply} from '../../core/battle/rules.mjs';
import {issue,designation} from '../../godot/alpha2/service.mjs';

const wire=(raw,command,compact=true)=>JSON.parse(dispatchJSON(JSON.stringify({raw,command,compact})));
const select=(id,mode='factory')=>dispatch(start(mode),{op:'select',id});
function move(p,x,y){
 const o=p.menu.moves.find(o=>o.x===x&&o.y===y);
 assert.ok(o?.steps);
 return dispatch(p.raw,{op:'move',steps:o.steps});
}
function hit(p,x,y,mode='attack'){
 const o=p.menu[mode].find(o=>o.x===x&&o.y===y);
 assert.ok(o?.cmd);
 const before=structuredClone(p.raw);
 const q=dispatch(p.raw,{op:'act',cmd:o.cmd});
 assert.deepEqual(p.raw,before);
 assert.deepEqual(q.frames[0].changes,o.changes);
 assert.deepEqual(q.raw.units,apply(before,o.cmd).state.units);
 return q;
}

test('Factory deploys six roles per nation and migrates old saves by class',()=>{
 const s=start();
 assert.equal(Object.keys(s.units).length,12);
 for(const team of ['ally','enemy']){
  const units=Object.values(s.units).filter(u=>u.team===team);
  assert.deepEqual(new Set(units.map(u=>u.type)),new Set(Object.keys(issue)));
  for(const u of units)assert.equal(u.name,designation(u.type,team==='enemy'));
 }
 const old=factoryOperation();
 old.units.a7={...old.units.a3,id:'a7',x:5,y:5,mech:'09-fenrir'};
 old.scenario='factory';
 for(const raw of [old,structuredClone(old)]){
  if(raw!==old)delete raw.units.a8;
  const restored=wire(raw,{op:'restore'});
  for(const u of Object.values(raw.units)){
   assert.equal(restored.state.units[u.id].model,u.type);
   assert.equal(restored.raw.units[u.id].mech,undefined);
  }
 }
 assert.deepEqual(dispatch(s,{op:'end'}).raw.units,enemyTurn(s).state.units);
 const jump=move(move(select('a2'),3,0),4,0);
 assert.equal(jump.frames.length,1);
 assert.equal(jump.frames[0].event.from.y,0);
 assert.equal(dispatch(jump.raw,{op:'undo'}).state.units.a2.y,3);
 assert.equal(hit(select('a5'),5,7,'salvo').state.units.e4.hp,3);
 assert.ok(hit(select('a4'),2,5,'beam').frames[0].event.structures.length);
});

test('All maps have usable slots. JSON saves restore movement, menu, and turn state',()=>{
 const list=missions();
 assert.deepEqual(list.map(m=>[m.id,m.width,m.height]),[
  ['factory',16,12],['dock',12,12],['ridge',20,16],['siege',24,18],['red-company',12,9],['frontier',24,20]
 ]);
 assert.equal(list[0].allies[0],'heronGuard');
 const siege=list.find(m=>m.id==='siege');
 assert.equal(siege.allies.length+siege.enemies,20);
 assert.deepEqual(list.find(m=>m.id==='red-company').allies,['heron','heronGuard','heronBlades','heronCannon']);
 for(const m of list){
  const p=wire(null,{op:'deploy',mode:m.id,squad:m.allies});
  assert.equal(p.state.title,m.name);
  const allies=Object.values(p.state.units).filter(u=>u.team==='ally');
  assert.deepEqual(allies.map(u=>issue[u.model][0]),m.allies);
  assert.deepEqual(allies.map(({x,y})=>({x,y})),m.allyCells);
  assert.equal(Object.keys(p.state.units).length,m.enemies+m.allies.length);
  const q=wire(p.raw,{op:'move',steps:p.menu.moves[0].steps});
  assert.equal(q.state.pending,p.state.selected);
  const restored=wire(q.raw,{op:'restore'});
  assert.deepEqual(restored.state,q.state);
  assert.deepEqual(restored.menu,q.menu);
  const ended=wire(restored.raw,{op:'end'});
  assert.equal(ended.state.turn,2);
  assert.deepEqual(wire(ended.raw,{op:'restore'}).state,ended.state);
 }
});

test('Squad replacement applies class stats, weapons, model and skill identities',()=>{
 const cmd={op:'deploy',mode:'factory',squad:['sniper','tempest','shield','regulus','fenrir','rampart','cannon','paladin']};
 const p=dispatch(null,cmd),u=p.state.units;
 assert.equal(u.a1.model,'sniper');
 assert.equal(u.a3.shieldHp,2);
 assert.equal(u.a4.model,'scout');
 assert.equal(u.a5.model,'line');
 assert.equal(u.a6.model,'shield');
 assert.ok(dispatch(p.raw,{op:'select',id:'a2'}).menu.salvo);
 assert.deepEqual(dispatch(p.raw,{op:'restore'}).state,p.state);
 for(const squad of [[],cmd.squad.slice(3),cmd.squad.with(1,'ghost')])
  assert.match(dispatch(null,{...cmd,squad}).error,/[가-힣]/);
 const broken=structuredClone(p.raw);
 broken.units.a4.hp=-1;
 assert.match(dispatch(broken,{op:'restore'}).error,/[가-힣]/);
});

test('Red company keeps distinct tactical attacks, shield stance and forced landing across saves',()=>{
 const mode='red-company';
 const shot=hit(select('a1',mode),6,4);
 assert.equal(shot.frames[0].event.bonus,1);
 const guard=wire(shot.raw,{op:'act',cmd:{type:'shield'}});
 assert.equal(guard.state.units.a2.guarding,true);
 const leap=move(guard,5,4);
 assert.deepEqual(leap.frames.map(f=>f.event.kind),['move','jump']);
 const slash=hit(leap,6,4);
 const resumed=wire(slash.raw,{op:'restore'});
 assert.equal(resumed.state.units.a3.acted,true);
 assert.equal(resumed.state.units.a3.x,7);
 assert.equal(resumed.state.units.a2.guarding,true);
 const beam=hit(select('a4',mode),6,2,'beam');
 assert.deepEqual(beam.frames[0].event.hits.map(h=>[h.id,h.damage,h.blocked]),[['e2',2,false]]);
 const squad=missions().find(m=>m.id===mode).allies;
 const shield=dispatch(null,{op:'deploy',mode,squad:squad.with(0,'crag')});
 assert.equal(hit(move(shield,5,4),6,4).state.units.e1.x,7);
 const cannon=dispatch(null,{op:'deploy',mode,squad:squad.with(0,'spire')});
 assert.equal(hit(move(cannon,4,4),6,4).frames[0].event.kind,'shot');
});

test('Web editor JSON can be inspected, deployed, saved and reloaded after another map',()=>{
 const {design}=resizeDesign(template(),12,12);
 design.name='임시 작전';
 const {mission}=wire(null,{op:'inspect',design:'\uFEFF'+JSON.stringify(design)});
 assert.equal(mission.width,12);
 assert.equal(mission.name,design.name);
 const p=wire(null,{op:'deploy',mode:'custom',design,squad:mission.allies});
 assert.deepEqual(p.state.tiles,design.tiles);
 assert.deepEqual(p.state.heights,design.heights);
 wire(null,{op:'deploy',mode:'custom',design:template()});
 assert.deepEqual(wire(p.raw,{op:'restore'}).mission,mission);
 assert.deepEqual(wire(p.raw,{op:'restore'}).state,p.state);
 for(const invalid of ['{','null',{...design,positions:{}},{...design,objective:design.positions.a1}]){
  assert.match(wire(null,{op:'inspect',design:invalid}).error,/[가-힣]/);
  assert.match(wire(null,{op:'deploy',mode:'custom',design:invalid}).error,/[가-힣]/);
 }
});

function compareTransport(raw,command){
 const full=wire(raw,command,false),compact=wire(raw,command);
 assert.ok(JSON.stringify(compact).length<JSON.stringify(full).length);
 const {timeline,...expanded}=compact;
 for(const snap of timeline){
  snap.heights=expanded.state.heights;
  snap.tiles??=expanded.state.tiles;
 }
 for(const frame of expanded.frames){
  frame.before=timeline[frame.before];
  frame.after=timeline[frame.after];
 }
 assert.deepEqual(expanded,full);
 return expanded;
}

test('Compact frame transport preserves full results, including pre-destruction terrain',()=>{
 for(const {id} of missions())compareTransport(start(id),{op:'end'});
 const p=select('a5'),o=p.menu.salvo.find(t=>t.x===2&&t.y===4);
 const q=compareTransport(p.raw,{op:'act',cmd:o.cmd});
 assert.equal(q.frames[0].before.tiles[4][2],'wreck');
 assert.equal(q.frames[0].after.tiles[4][2],'rubble');
 assert.deepEqual(wire(q.raw,{op:'restore'}).state,q.state);
});

test('Sniper height bonus and close assault against snipers',()=>{
 const sniper=hit(select('a1','ridge'),9,3);
 assert.equal(sniper.frames[0].event.bonus,1);
 const design=template();
 design.positions.e4.type='sniper';
 const p=wire(null,{op:'deploy',mode:'custom',design,squad:['regulus','scout','line','cannon','tempest']});
 const duel=hit(move(p,5,6),5,7);
 assert.equal(duel.frames[0].before.units.e4.model,'sniper');
});

test('Capturing a tile requires commitment. A completed operation restores without an action menu',()=>{
 const design=template();
 design.objective={x:5,y:6};
 const p=wire(null,{op:'deploy',mode:'custom',design});
 const q=move(p,5,6);
 assert.equal(q.state.outcome,null);
 const win=wire(q.raw,{op:'act',cmd:{type:'wait'}});
 assert.equal(win.state.outcome,'victory');
 assert.deepEqual(wire(win.raw,{op:'restore'}).menu,{});
 let s=start('dock');
 while(!s.outcome&&s.turn<=11)s=wire(s,{op:'end'}).raw;
 assert.equal(s.outcome,'defeat');
 assert.equal(wire(s,{op:'restore'}).state.outcome,'defeat');
});

test('Missile carriers target empty cells, use identical area previews and never fire a rifle',()=>{
 const p=select('a5');
 assert.deepEqual(p.menu.attack,[]);
 assert.equal(dispatch(p.raw,{op:'act',cmd:{type:'attack',target:'e4'}}).frames.length,0);
 const salvo=hit(p,6,7,'salvo').frames[0].event;
 assert.equal(salvo.cells.length,5);
 assert.deepEqual(salvo.hits.map(h=>h.damage),[1,1]);
 const turn=dispatch(start(),{op:'end'});
 assert.deepEqual(turn.frames.filter(f=>f.event.id==='e6'&&f.event.kind!=='move').map(f=>f.event.kind),['salvo']);
 const far=start();
 delete far.fireOrders;
 assert.ok(!dispatch(far,{op:'end'}).frames.some(f=>f.event.id==='e6'&&f.event.kind==='shot'));
});

test('Retired package pairs migrate to standard weapons and poses across saves',()=>{
 const design=template();
 for(const [attacker,unit] of Object.entries(roster))for(const enemy of Object.values(roster)){
  design.positions={
   a1:{team:'ally',type:'line',x:3,y:6},
   e1:{team:'enemy',type:enemy.type,mech:enemy.id,x:4,y:6}
  };
  const p=wire(null,{op:'deploy',mode:'custom',design,squad:[attacker]});
  assert.equal(p.raw.units.a1.mech,undefined);
  const saved=wire(p.raw,{op:'restore'});
  assert.deepEqual(saved.state,p.state);
  const q=hit(saved,4,6);
  const {fight,event}=q.frames[0];
  assert.equal(fight,undefined);
  assert.equal(event.kind,({shield:'bash',scout:'melee'})[unit.type]??'shot');
  assert.equal(q.state.units[event.id].model,unit.type);
  assert.equal(q.state.units[event.targetId].model,enemy.type);
  assert.deepEqual(wire(q.raw,{op:'restore'}).state,q.state);
 }
});
