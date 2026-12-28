import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatch,start} from '../../godot/alpha2/engine.mjs';
import {distance} from '../../core/battle/rules.mjs';
import {enemyRanges} from '../../core/battle/planning.mjs';

function confirm(packet,id,plan){
 const {steps,aim,x,y}=plan;
 const move=packet.menu.moves.find(m=>m.x===x&&m.y===y);
 assert.ok(move.targets.includes(id));
 assert.deepEqual(move.steps,steps);
 const moved=dispatch(packet.raw,{op:'move',steps});
 const unit=moved.state.units[packet.state.selected];
 assert.deepEqual({x:unit.x,y:unit.y},{x,y});
 const actual=moved.menu[aim.cmd.type].find(o=>o.x===aim.x&&o.y===aim.y);
 assert.deepEqual(actual,aim);
 const fired=dispatch(moved.raw,{op:'act',cmd:aim.cmd});
 assert.deepEqual(fired.frames[0].event,aim.event);
 assert.deepEqual(fired.frames[0].changes,aim.changes);
}

test('All six factory roles can confirm the proposed route and reproduce its hit forecast',()=>{
 const s=start();
 for(const actor of Object.values(s.units).filter(u=>u.team==='ally')){
  const p=dispatch(s,{op:'select',id:actor.id});
  const before=structuredClone(p.raw);
  const cells=new Set();
  for(const m of p.menu.moves){
   assert.deepEqual(m.path[0],{x:actor.x,y:actor.y});
   assert.deepEqual(m.path.at(-1),{x:m.x,y:m.y});
   assert.ok(distance(actor,m)>0);
   cells.add(m.x+','+m.y);
  }
  assert.equal(cells.size,p.menu.moves.length);
  const [id,options]=Object.entries(p.menu.plans)[0];
  assert.ok(options.length>0);
  confirm(p,id,options[0]);
  assert.deepEqual(p.raw,before);
 }
});

test('Actual enemy ranges supply threat IDs and waiting picks the nearest usable ally',()=>{
 const p=dispatch(start(),{op:'select',id:'a6'});
 for(const u of Object.values(p.raw.units).filter(u=>u.team==='enemy')){
  const ranges=enemyRanges(p.raw,u.id);
  const marked=Object.entries(p.menu.threats).filter(([,ids])=>ids.includes(u.id)).map(([cell])=>cell);
  assert.deepEqual(new Set(marked),new Set(ranges.attack.keys()));
 }
 const q=dispatch(p.raw,{op:'act',cmd:{type:'wait'}});
 const remaining=Object.values(q.state.units).filter(u=>u.team==='ally'&&!u.acted);
 const range=u=>distance(q.state.units.a6,u);
 assert.equal(q.state.selected,remaining.sort((a,b)=>range(a)-range(b))[0].id);
});

test('Gate and escort forecasts retain scripted shots while guided rescue cannot chain attacks',()=>{
 for(const mode of ['ST-P00','ST-P01','ST-P02']){
  const p=dispatch(null,{op:'reset',mode});
  const [id,options]=Object.entries(p.menu.plans)[0];
  confirm(p,id,options[0]);
  assert.ok(p.menu.moves.every(m=>m.path.length>=2));
 }
 let p=dispatch(null,{op:'reset',mode:'ST-01-01'});
 for(let i=0;i<2;i++){
  assert.deepEqual(p.menu.plans,{});
  assert.equal(p.menu.moves.length,1);
  p=dispatch(p.raw,{op:'move',steps:p.menu.moves[0].steps});
 }
 assert.equal(p.state.phase,'escape');
});
