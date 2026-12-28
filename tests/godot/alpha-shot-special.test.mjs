import test from 'node:test';
import assert from 'node:assert/strict';
import {start} from '../../godot/alpha2/engine.mjs';
import {apply,shot,inShotRange} from '../../core/battle/rules.mjs';
import {CLASSES} from '../../core/battle/data.mjs';

function board(rows,map='dock'){
 const s=start(map);
 s.classCombat=true;
 s.units=Object.fromEntries(rows.map(([id,type,x,y,extras])=>[id,{
  id,name:id,type,x,y,hp:CLASSES[type].hp,shieldHp:CLASSES[type].shieldHp??0,
  team:id.startsWith('a')?'ally':'enemy',...extras
 }]));
 return s;
}

function resolve(s,id='a1',target='e1'){
 const before=structuredClone(s),hit=shot(s,id,target);
 assert.deepEqual(s,before);
 assert.ok(hit);
 const {state,events}=apply(s,{id,type:'attack',target},s.phase==='enemy');
 assert.equal(events.length,1);
 const {id:targetId,...data}=hit;
 assert.equal(events[0].targetId,targetId);
 for(const [key,value] of Object.entries(data))assert.deepEqual(events[0][key],value);
 assert.deepEqual(s,before);
 return {hit,state};
}

test('class combat supports are capped, usable after acting and spent once per round',()=>{
 const s=board([['a1','sniper',1,5],['a2','line',4,5,{acted:true}],['a3','line',5,6],
  ['a4','line',2,5],['e1','line',5,5],['e2','line',6,5]]);
 const {hit,state}=resolve(s);
 assert.equal(hit.damage,4);
 assert.deepEqual(hit.support.map(v=>v.id),['a2','a3']);
 assert.equal(state.units.e1.hp,2);
 assert.equal(state.units.a3.acted,undefined);
 assert.equal(shot(state,'a4','e2').support,undefined);
 state.turn++;
 assert.equal(shot(state,'a4','e2').support.length,2);
});

test('support respects occlusion and never spends a shot on a defeated unit',()=>{
 const s=board([['a1','sniper',1,5],['a2','line',5,3],['e1','line',5,5]]);
 assert.equal(shot(s,'a1','e1').support,undefined); // Tank at 5,4.
 s.units.a2.y=6;
 s.units.e1.hp=1;
 assert.equal(resolve(s).state.units.a2.supportTurn,undefined);
});

test('strongest orthogonal escort intercepts only once, even against melee',()=>{
 const s=board([['a1','scout',4,5],['e1','line',5,5],['e2','shield',5,6,{hp:4}],
  ['e3','shield',6,5],['e4','shield',6,6]]);
 const {hit,state}=resolve(s);
 assert.equal(hit.protectedId,'e1');
 assert.equal(hit.id,'e3');
 assert.equal(state.units.e1.hp,6);
 assert.equal(state.units.e3.shieldHp,0);
 assert.equal(state.units.e3.hp,5);
 assert.equal(hit.landing,undefined);
 assert.equal(state.units.a1.x,4);
 delete s.units.e2;
 delete s.units.e3;
 assert.equal(shot(s,'a1','e1').id,'e1');
});

test('forced pass through lands in fire even on a kill, with no extra withdrawal',()=>{
 const s=board([['a1','scout',6,8],['e1','line',7,8,{hp:1}],['e2','line',9,8]]);
 const {hit,state}=resolve(s);
 assert.deepEqual(hit.landing,{x:8,y:8});
 assert.equal(hit.landingDamage,1);
 assert.equal(state.units.a1.hp,4);
 assert.equal(state.units.a1.x,8);
 assert.equal(state.units.a1.acted,true);
 assert.equal(state.units.a1.withdraw,undefined);
});

test('enemy scout cannot land on a tank or outside the board',()=>{
 for(const [a,b] of [[3,4],[1,0]]){
  const s=board([['e1','scout',a,4],['a1','line',b,4]]);
  s.phase='enemy';
  assert.equal(resolve(s,'e1','a1').hit.landing,undefined);
 }
});

test('sniper fires at 2–7, reaching 8 and gaining one damage only from higher ground',()=>{
 const s=board([['a1','sniper',5,3],['e1','line',13,3]],'ridge');
 const u=s.units.a1;
 assert.equal(inShotRange(s,u,{x:6,y:3}),false);
 assert.equal(inShotRange(s,u,{x:7,y:3}),true);
 assert.equal(shot(s,'a1','e1'),null);
 s.units.e1.x=12;
 assert.equal(resolve(s).hit.damage,3);
 u.x=4;
 assert.equal(resolve(s).hit.damage,3);
 u.x=3;
 assert.equal(shot(s,'a1','e1'),null);
});
