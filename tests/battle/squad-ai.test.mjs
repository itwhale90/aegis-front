import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dispatch,start} from '../../godot/alpha2/engine.mjs';
import {enemyTurn,enemyForecast} from '../../core/battle/ai.mjs';
import {alive,distance,totalHealth,startSide} from '../../core/battle/rules.mjs';
import {commandPost,squadMove} from '../../core/battle/squad-ai.mjs';
import {dangerMap} from '../../core/battle/ai-danger.mjs';

test('doctrine survives transport and preview matches committed HP',()=>{
 for(const stance of ['assault','doctrine','defense','flank','battery','survival','lastStand']){
  const {raw}=dispatch(null,{op:'deploy',mode:'frontier',ai:{stance,difficulty:'hard'}});
  const saved=structuredClone(raw);
  const restored=dispatch(raw,{op:'restore'}).raw;
  assert.equal(restored.aiStance,stance);
  assert.equal(restored.aiDifficulty,'hard');
  const forecast=enemyForecast(raw);
  const after=dispatch(restored,{op:'end'}).raw;
  assert.deepEqual(raw,saved);
  for(const v of alive(raw).filter(v=>v.team==='ally')){
   assert.equal(forecast.get(v.id)?.loss??0,totalHealth(v)-totalHealth(after.units[v.id]));
  }
 }
});

test('a destroyed attacker no longer contributes to risk',()=>{
 const s=start('factory'),v=s.units.a3;
 const risk=dangerMap(s,[v]);
 const p={x:v.x+1,y:v.y};
 assert.ok(risk(p)>0);
 assert.equal(risk(p,null,v.id),0);
 risk.remove(v.id);
 assert.equal(risk(p),0);
});

test('frontier holds a guard, jumps to rear and finds a safe missile lane',()=>{
 let s=start('frontier');
 const turns=[];
 for(let i=0;i<3;i++){
  const r=enemyTurn(s);
  turns.push(...r.events);
  s=r.state;
  assert.equal(distance(s.units.e4,s.units.e5),1);
  assert.equal(s.units.e7.hp,5);
 }
 assert.ok(turns.some(e=>e.kind==='focus'&&e.id==='e7'));
 assert.ok(turns.some(e=>e.kind==='jump'&&e.id==='e1'));
 assert.ok(turns.some(e=>e.kind==='melee'&&e.targetId==='a6'));
});

test('wounded gun repositions under pressure',()=>{
 const s=startSide(start('factory'),'enemy');
 const foes=alive(s).filter(v=>v.team==='ally');
 function plan(hp){
  const u=s.units.e2;
  u.hp=hp;
  const post=commandPost(s,alive(s).filter(v=>v.team==='enemy'));
  const p=squadMove(s,u,foes,post).steps.at(-1)??u;
  return Math.min(...foes.map(v=>distance(v,p)));
 }
 assert.ok(plan(1)>plan(4));
});
