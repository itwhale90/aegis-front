import test from 'node:test';
import assert from 'node:assert/strict';
import {start,dispatch,missions} from '../../godot/alpha2/engine.mjs';

const factory=missions().find(m=>m.id==='factory');
const select=()=>dispatch(start(),{op:'select',id:'a3'});

test('RD-02 uses the existing line budget, shot preview, no suppression and standing bonus',()=>{
 const p=select();
 assert.equal(p.state.units.a3.model,'line');
 const move=p.menu.moves.find(o=>o.x===8&&o.y===6);
 assert.ok(move);
 assert.ok(!p.menu.moves.some(o=>o.x>8));
 const q=dispatch(p.raw,{op:'move',steps:move.steps});
 assert.equal(q.frames[0].event.path.length,5);
 assert.deepEqual(dispatch(q.raw,{op:'restore'}).state,q.state);
 const undo=dispatch(q.raw,{op:'undo'});
 assert.deepEqual(undo.state.units.a3,p.state.units.a3);
 for(const [packet,target,damage,moved] of [[q,'e1',2,true],[undo,'e4',3,false],[p,'e4',3,false]]){
  const preview=packet.menu.attack.find(o=>o.cmd?.target===target);
  const result=dispatch(packet.raw,{op:'act',cmd:preview.cmd});
  assert.equal(result.frames[0].before.units.a3.moved,moved);
  assert.deepEqual(result.frames[0].changes,preview.changes);
  assert.equal(result.frames[0].event.damage,damage);
  assert.equal(result.state.units[target].slow,0);
 }
});

test('existing factory saves use standard line and original coordinates, free missions accept roller loadouts',()=>{
 const squad=factory.allies.map(id=>id==='heron'?'line':id==='heronCannon'?'cannon':id);
 const old=dispatch(null,{op:'deploy',mode:'factory',squad}).raw;
 Object.assign(old.units.a3,{x:3,y:5});
 old.units.a1.x=4;
 const loaded=dispatch(old,{op:'restore'});
 assert.equal(loaded.state.units.a3.model,'line');
 assert.equal(loaded.state.units.a4.model,'cannon');
 assert.equal(loaded.state.units.a3.y,5);
 assert.equal(loaded.state.units.a1.x,4);
 for(const m of missions()){
  const packet=dispatch(null,{op:'deploy',mode:m.id,squad:['heron',...m.allies.slice(1)]});
  assert.equal(packet.state.units[packet.state.selected].model,'line');
  assert.deepEqual(dispatch(packet.raw,{op:'restore'}).state,packet.state);
 }
});

test('RD-02 hand cannon shares Spire shot, charged beam and post-move ground targeting rules',()=>{
 assert.equal(factory.allies[3],'heronCannon');
 assert.equal(select().state.units.a4.model,'cannon');
 const run=model=>{
  const squad=factory.allies.slice();
  squad[2]=model;
  const {raw}=dispatch(null,{op:'deploy',mode:'factory',squad});
  raw.units.a3.charged=true;
  const p=dispatch(raw,{op:'select',id:'a3'});
  const move=p.menu.moves.find(o=>o.x===6&&o.y===6);
  const q=dispatch(p.raw,{op:'move',steps:move.steps});
  return [[p,'attack',5,7,1],[p,'beam',8,6,3],[q,'beam',8,6,3]].map(([packet,key,x,y,damage])=>{
   const aim=packet.menu[key].find(o=>o.x===x&&o.y===y);
   const result=dispatch(packet.raw,{op:'act',cmd:aim.cmd});
   assert.equal(result.frames.length,1);
   assert.deepEqual(result.frames[0].changes,aim.changes);
   assert.equal(aim.changes.length,1);
   const hit=aim.changes[0];
   assert.equal(hit.hp-hit.after+hit.shield-hit.left,damage);
   assert.equal(result.state.units.a3.acted,true);
   return result.frames[0].event;
  });
 };
 assert.deepEqual(run('heronCannon'),run('spire'));
});

test('RD-02 shield and rifle can sortie together, guard and resolve a furnace bash',()=>{
 const squad=factory.allies.slice();
 squad[1]='heron';
 squad[2]='heronGuard';
 const packet=dispatch(null,{op:'deploy',mode:'factory',squad});
 const p=dispatch(packet.raw,{op:'select',id:'a3'});
 assert.equal(p.state.units.a3.model,'shield');
 assert.ok(Object.values(p.state.units).some(u=>u.model==='line'));
 const move=p.menu.moves.find(o=>o.x===5&&o.y===6);
 const q=dispatch(p.raw,{op:'move',steps:move.steps});
 const bash=q.menu.attack.find(o=>o.cmd?.target==='e4');
 const result=dispatch(q.raw,{op:'act',cmd:bash.cmd});
 assert.deepEqual(result.frames[0].changes,bash.changes);
 assert.equal(result.frames[0].event.kind,'bash');
 assert.equal(result.state.units.e4.y,8);
 assert.equal(result.state.units.e4.hp,0);
 const damaged=structuredClone(p.raw);
 damaged.units.a3.shieldHp=1;
 const guarded=dispatch(damaged,{op:'act',cmd:{type:'shield'}});
 assert.equal(guarded.state.units.a3.guarding,true);
 assert.equal(guarded.state.units.a3.shieldHp,2);
 assert.deepEqual(dispatch(guarded.raw,{op:'restore'}).state,guarded.state);
});
