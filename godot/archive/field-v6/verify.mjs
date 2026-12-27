import assert from 'node:assert/strict';
import {dispatch,start} from './engine.mjs';
import {factoryBattle} from '../../../core/maps/stages.mjs';
import {enemyTurn} from '../../../core/battle/ai.mjs';
import {apply} from '../../../core/battle/rules.mjs';

function begin(id,mode='factory'){return dispatch(start(mode),{op:'select',id});}
function go(p,x,y){
 const option=p.menu.moves.find(o=>o.x===x&&o.y===y);
 assert.ok(option,'unreachable '+x+','+y);
 return dispatch(p.raw,{op:'move',steps:option.steps});
}
function hit(p,x,y,mode='attack'){
 const o=p.menu[mode].find(t=>t.x===x&&t.y===y);
 assert.ok(o?.cmd);
 const previous=structuredClone(p.raw);
 const result=dispatch(p.raw,{op:'act',cmd:o.cmd});
 assert.deepEqual(p.raw,previous);
 assert.deepEqual(result.frames[0].changes,o.changes);
 assert.deepEqual(result.raw.units,apply(previous,o.cmd).state.units);
 return result;
}

const level=factoryBattle(),s=start();
assert.equal(Object.keys(s.units).length,15);
for(const [id,u] of Object.entries(level.units))assert.deepEqual(u,s.units[id]);
assert.deepEqual(dispatch(s,{op:'end'}).raw.units,enemyTurn(s).state.units);
const strike=hit(begin('a6'),5,7);
assert.equal(strike.frames[0].fight.action,'thrust');
assert.equal(strike.state.units.e4.hp,2);
const charge=hit(go(begin('a6','run'),6,7),7,7);
assert.equal(charge.frames[0].fight.action,'lance');
assert.equal(charge.state.units.e4.hp,1);
const lava=hit(go(begin('a1'),5,6),5,7);
assert.equal(lava.state.units.e4.hp,0);
assert.equal(lava.frames[0].fight.ground,'furnace');
const impact=hit(go(begin('a1'),6,7),5,7);
assert.equal(impact.state.units.e4.hp,2);
assert.equal(impact.state.units.a6.hp,4);
const block=hit(go(begin('a7','guard'),5,6),5,7);
assert.equal(block.state.units.e4.shieldHp,1);
assert.equal(block.frames[0].fight.guard,true);
const aerial=hit(go(begin('a7'),5,6),5,7);
assert.equal(aerial.state.units.e4.hp,3);
assert.equal(aerial.frames.length,1);
const jump=go(begin('a2'),3,0);
const change=go(jump,4,0);
assert.equal(change.frames.length,1);
assert.equal(change.frames[0].event.from.y,0);
assert.equal(dispatch(change.raw,{op:'undo'}).state.units.a2.y,3);
assert.equal(hit(begin('a5'),5,7,'salvo').state.units.e4.hp,2);
for (const [x,y] of [[1,0],[0,1],[-1,0],[0,-1]]){
 const test=start();
 test.units=Object.fromEntries(['a1','e4'].map(id=>[id,test.units[id]]));
 Object.assign(test.units.a1,{x:12,y:6});
 Object.assign(test.units.e4,{x:12+x,y:6+y});
 test.selected='a1';
 const f=hit(dispatch(test,{}),12+x,6+y).frames[0].fight;
 assert.deepEqual(f.cellAfter,[12+x*2,6+y*2]);
}
console.log('V6 RULES PASS');
