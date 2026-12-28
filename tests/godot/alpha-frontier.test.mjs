import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatch,start} from '../../godot/alpha2/engine.mjs';
import {enemyRanges} from '../../core/battle/planning.mjs';

test('Frontier separates immediate guns, move-only risk and overlapping sources',()=>{
 const s=start('frontier');
 const {menu}=dispatch(s,{op:'select',id:'a1'});
 const allies=Object.values(s.units).filter(u=>u.team==='ally');
 assert.equal(new Set(allies.map(u=>u.type)).size,6);
 for(const ally of allies)assert.ok(!menu.immediate[ally.x+','+ally.y]);
 assert.deepEqual(menu.threats['7,9'],['e3']);
 assert.deepEqual(menu.threats['9,9'],['e1','e3']);
 assert.ok(!menu.immediate['9,9']);
 assert.ok(Object.values(menu.immediate).some(v=>v.length>1));
 for(const [tile,ids] of Object.entries(menu.immediate)){
  assert.equal(ids.length,new Set(ids).size);
  for(const id of ids){
   assert.ok(menu.threats[tile].includes(id));
   assert.ok(enemyRanges(s,id).immediate.has(tile));
  }
 }
});

test('Frontier opening: elevated shot, fuel detonation and adjacent cover on the bridge',()=>{
 let s=start('frontier');
 function move(id,x,y){
  const p=dispatch(s,{op:'select',id});
  const dest=p.menu.moves.find(m=>m.x===x&&m.y===y);
  const q=dispatch(p.raw,{op:'move',steps:dest.steps});
  s=q.raw;
  return q.menu;
 }
 function act(cmd){const p=dispatch(s,{op:'act',cmd});s=p.raw;return p;}
 const shot=move('a6',5,4).attack.find(o=>o.cmd?.target==='e1');
 assert.equal(shot.event.damage,3);
 assert.deepEqual(act(shot.cmd).frames[0].changes,shot.changes);
 const salvo=move('a5',6,15).salvo.find(o=>o.x===12&&o.y===15);
 assert.equal(salvo.event.tanks.length,1);
 assert.equal(act(salvo.cmd).state.units.e6.hp,1);
 move('a1',9,9);
 act({type:'shield'});
 move('a3',9,10);
 act({type:'wait'});
 assert.equal(s.units.a1.guarding,true);
 const q=dispatch(s,{op:'end'});
 assert.equal(q.state.turn,2);
 assert.ok(q.state.units.a4.charged);
 assert.deepEqual(dispatch(q.raw,{op:'restore'}).state,q.state);
});
