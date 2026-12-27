import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatch,dispatchJSON,missions,start} from '../../godot/alpha/engine.mjs';
import {roster} from '../../godot/alpha/roster.mjs';
import {template,resizeDesign} from '../../core/maps/map-design.mjs';
import {factoryBattle} from '../../core/maps/stages.mjs';
import {enemyTurn} from '../../core/battle/ai.mjs';
import {apply} from '../../core/battle/rules.mjs';
import {hasAbility} from '../../core/battle/roster.mjs';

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

test('Alpha preserves V6 factory deployment, movement, close combat and preview results',()=>{
 const s=start();
 assert.equal(Object.keys(s.units).length,16);
 assert.equal(s.units.a8.mech,'10-paladin');
 const old=structuredClone(s);
 delete old.units.a8;
 assert.deepEqual(wire(old,{op:'restore'}).raw.units,old.units);
 for(const [id,u] of Object.entries(factoryBattle().units))assert.deepEqual(u,s.units[id]);
 assert.deepEqual(dispatch(s,{op:'end'}).raw.units,enemyTurn(s).state.units);
 assert.equal(hit(select('a6'),5,7).frames[0].fight.action,'thrust');
 assert.equal(hit(move(select('a6','run'),6,7),7,7).frames[0].fight.action,'lance');
 assert.equal(hit(move(select('a1'),5,6),5,7).frames[0].fight.ground,'furnace');
 assert.equal(hit(move(select('a7','guard'),5,6),5,7).frames[0].fight.guard,true);
 assert.equal(hit(move(select('a7'),5,6),5,7).frames[0].fight.action,'rend');
 const jump=move(move(select('a2'),3,0),4,0);
 assert.equal(jump.frames.length,1);
 assert.equal(jump.frames[0].event.from.y,0);
 assert.equal(dispatch(jump.raw,{op:'undo'}).state.units.a2.y,3);
 assert.equal(hit(select('a5'),5,7,'salvo').state.units.e4.hp,2);
 assert.ok(hit(select('a4'),2,5,'beam').frames[0].event.structures.length);
});

test('All maps have usable slots. JSON saves restore movement, menu, and turn state',()=>{
 const list=missions();
 assert.deepEqual(list.map(m=>[m.id,m.width,m.height]),[
  ['factory',16,12],['dock',12,12],['ridge',20,16],['siege',24,18],['red-company',12,9]
 ]);
 assert.equal(list[0].allies[0],'regulus');
 const siege=list.find(m=>m.id==='siege');
 assert.equal(siege.allies.length+siege.enemies,20);
 assert.deepEqual(list.find(m=>m.id==='red-company').allies,['flint','crag','swift','spire']);
 for(const m of list){
  const p=wire(null,{op:'deploy',mode:m.id,squad:m.allies});
  assert.equal(p.state.title,m.name);
  const allies=Object.values(p.state.units).filter(u=>u.team==='ally');
  assert.deepEqual(allies.map(u=>u.model),m.allies);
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
 assert.equal(u.a6.model,'sniper');
 assert.equal(u.a2.shieldHp,2);
 assert.equal(u.a3.mech,'05-regulus');
 assert.equal(u.a4.mech,'09-fenrir');
 assert.equal(u.a5.mech,'18-rampart');
 assert.equal(u.a7.charged,true);
 assert.ok(dispatch(p.raw,{op:'select',id:'a7'}).menu.beam);
 assert.ok(dispatch(p.raw,{op:'select',id:'a1'}).menu.salvo);
 assert.deepEqual(dispatch(p.raw,{op:'restore'}).state,p.state);
 for(const squad of [[],cmd.squad.slice(1),cmd.squad.with(1,'ghost')])
  assert.match(dispatch(null,{...cmd,squad}).error,/[가-힣]/);
 const broken=structuredClone(p.raw);
 broken.units.a4.hp=-1;
 assert.match(dispatch(broken,{op:'restore'}).error,/[가-힣]/);
});

test('Red company keeps distinct tactical attacks, shield stance and skirmish movement across saves',()=>{
 const mode='red-company';
 const shot=hit(select('a1',mode),6,4);
 assert.equal(shot.frames[0].event.bonus,1);
 const guard=wire(shot.raw,{op:'act',cmd:{type:'shield'}});
 assert.equal(guard.state.units.a2.guarding,true);
 const leap=move(guard,5,4);
 assert.deepEqual(leap.frames.map(f=>f.event.kind),['move','jump']);
 const slash=hit(leap,6,4);
 const resumed=wire(slash.raw,{op:'restore'});
 assert.equal(resumed.state.units.a3.withdraw,true);
 assert.equal(resumed.state.units.a2.guarding,true);
 const beam=hit(select('a4',mode),6,2,'beam');
 assert.deepEqual(beam.frames[0].event.hits.map(h=>[h.id,h.damage,h.blocked]),[['e2',3,false],['e3',4,true]]);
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
 const p=select('a5'),o=p.menu.salvo.find(t=>t.x===4&&t.y===8);
 const q=compareTransport(p.raw,{op:'act',cmd:o.cmd});
 assert.equal(q.frames[0].before.tiles[8][4],'wreck');
 assert.equal(q.frames[0].after.tiles[8][4],'rubble');
 assert.deepEqual(wire(q.raw,{op:'restore'}).state,q.state);
});

test('Sniper height and distance stack. Snipers can also defend in a close-up',()=>{
 const sniper=hit(select('a1','ridge'),9,3);
 assert.equal(sniper.frames[0].event.bonus,2);
 const design=template();
 design.positions.e4.type='sniper';
 const p=wire(null,{op:'deploy',mode:'custom',design,squad:['regulus','scout','line','cannon','tempest']});
 const duel=hit(move(p,5,6),5,7);
 assert.equal(duel.frames[0].fight.defender,'sniper');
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

test('Fenrir uses the study trait on a stationary hit and loses it after moving',()=>{
 const squad=missions()[0].allies.with(0,'fenrir');
 const p=wire(null,{op:'deploy',mode:'factory',squad});
 const claw=hit(p,5,7).frames[0];
 assert.equal(claw.fight.action,'rend');
 assert.equal(claw.event.bonus,1);
 assert.equal(claw.event.damage,3);
 assert.equal(hit(move(select('a7'),5,6),5,7).frames[0].event.damage,2);
});

test('Sword preview and combat agree on travel, parry, undo and restore',()=>{
 const base=select('a8');
 const moved=move(base,5,6);
 assert.equal(moved.menu.attack.find(a=>a.cmd?.target==='e4').action,'flurry');
 const undo=wire(moved.raw,{op:'undo'});
 assert.ok(!undo.raw.units.a8.comboReady);
 const attack=hit(wire(moved.raw,{op:'restore'}),5,7);
 assert.equal(attack.frames[0].fight.action,'flurry');
 assert.equal(attack.frames[0].event.damage,3);
 assert.equal(attack.raw.units.a8.bladeGuard,true);
 assert.equal(wire(attack.raw,{op:'restore'}).raw.units.a8.bladeGuard,true);
 const design=template();
 design.positions={a1:{team:'ally',type:'line',x:3,y:6},e1:{team:'enemy',type:'line',mech:'10-paladin',x:4,y:6}};
 const p=wire(null,{op:'deploy',mode:'custom',design,squad:['paladin']});
 p.raw.units.e1.bladeGuard=true;
 const result=hit(wire(p.raw,{op:'restore'}),4,6);
 assert.equal(result.frames[0].fight.action,'sword');
 assert.equal(result.frames[0].fight.guard,true);
 assert.equal(result.frames[0].event.damage,1);
 assert.ok(!result.raw.units.e1.bladeGuard);
 design.tiles[6][4]='cover';
 const ranged=wire(null,{op:'deploy',mode:'custom',design,squad:['line']});
 ranged.raw.units.e1.bladeGuard=true;
 ranged.raw.units.a1.moved=true;
 const blocked=hit(wire(ranged.raw,{op:'restore'}),4,6);
 assert.equal(blocked.frames[0].event.damage,0);
 assert.equal(blocked.frames[0].changes[0].hp,blocked.frames[0].changes[0].after);
 assert.ok(!blocked.raw.units.e1.bladeGuard);
});

// An adjacent pair on a clear road, with an open cell for a shield push.
// The editor imports the defender and the formation menu assigns the attacker.
test('Alpha package duels retain model identities, preview actions and actual results across saves',t=>{
 const design=template();
 const models=Object.entries(roster);
 assert.ok(models.length>=3);
 let verified=0;
 for(const [attacker,unit] of models)for(const [defender,enemy] of models){
  design.positions={
   a1:{team:'ally',type:'line',x:3,y:6},
   e1:{team:'enemy',type:enemy.type,mech:enemy.id,x:4,y:6}
  };
  const p=wire(null,{op:'deploy',mode:'custom',design,squad:[attacker]});
  assert.equal(p.raw.units.a1.mech,unit.id);
  const saved=wire(p.raw,{op:'restore'});
  assert.deepEqual(saved.state,p.state);
  const aim=saved.menu.attack.find(o=>o.cmd?.target==='e1');
  assert.ok(aim,attacker+' → '+defender);
  const q=hit(saved,4,6);
  const {fight,event}=q.frames[0];
  if(unit.actions.default){
   assert.equal(fight.attacker,attacker);
   assert.equal(fight.defender,defender);
   assert.equal(fight.action,aim.action);
   assert.equal(fight.action,event.bonus&&unit.actions.bonus?unit.actions.bonus:unit.actions.default);
  }else{
   assert.equal(fight,undefined);
   assert.equal(aim.action,'attack');
   assert.equal(event.kind,({shield:'bash',scout:'melee'})[unit.type]??'shot');
   assert.equal(q.state.units[event.id].model,attacker);
   assert.equal(q.state.units[event.targetId].model,defender);
  }
  assert.deepEqual(wire(q.raw,{op:'restore'}).state,q.state);
  verified++;
 }
 t.diagnostic(models.map(([key])=>key).join(', ')+': '+verified+' duels');
});

test('A charge uses its own package action in the preview and the replay',()=>{
 const design=template();
 design.positions={
  a1:{team:'ally',type:'line',x:2,y:6},
  e1:{team:'enemy',type:'line',x:4,y:6}
 };
 for(const [key,unit] of Object.entries(roster)){
  if(!hasAbility({mech:unit.id},'charge'))continue;
  const p=wire(null,{op:'deploy',mode:'custom',design,squad:[key]});
  const approach=move(p,3,6);
  const aim=approach.menu.attack.find(o=>o.cmd?.target==='e1');
  assert.equal(aim.event.bonus,1);
  assert.equal(aim.action,unit.actions.bonus);
  assert.equal(hit(approach,4,6).frames[0].fight.action,aim.action);
 }
});
