import test from 'node:test';
import assert from 'node:assert/strict';
import {factoryBattle} from '../src/maps/stages.mjs';
import {testBattle,template} from '../src/maps/map-design.mjs';
import {prepareOrders,intention} from '../src/battle/orders.mjs';
import {enemyForecast,enemyTurn} from '../src/battle/ai.mjs';
import {shot,traceBeam,missilePlan,reachable,apply,trialOptions,executeTrial,undoMove,totalHealth} from '../src/battle/rules.mjs';
import {preview,enemyRanges} from '../src/battle/planning.mjs';
import {load,save,valid} from '../src/battle/storage.mjs';
import {announcedBeams} from '../src/battle/threat-rules.mjs';

function arena(specs){
 const d=template();
 d.tiles=d.tiles.map(r=>r.map(()=>'floor'));
 d.heights=d.heights.map(r=>r.map(()=>0));
 d.positions=Object.fromEntries(specs.map(([id,type,x,y])=>[id,{type,x,y,team:id[0]==='a'?'ally':'enemy'}]));
 return testBattle(d);
}
const attack=(s,id,target)=>apply(s,{type:'attack',id,target});
const move=(s,id,x,y)=>apply(s,{type:'move',id,x,y}).state;
function restore(s){
 let raw;
 const storage={getItem:()=>raw,setItem:(_,value)=>{raw=value;}};
 assert.ok(save(storage,s));return load(storage).state;
}

test('Regulus counts only the uninterrupted final run in the thrust direction',()=>{
 const s=prepareOrders(factoryBattle());
 const plan=trialOptions(s,'a6').jump.find(p=>p.x===10&&p.y===6);
 const n=executeTrial(s,'a6',plan.steps).state;
 const hit=preview(n,{dockWeapon:'attack',aimLocked:true,target:{x:11,y:6}}).hit;
 assert.equal(hit.damage,5);
 assert.equal(attack(restore(n),'a6','e1').events[0].damage,hit.damage);
 assert.equal(shot(undoMove(n,'a6').state,'a6','e4').damage,3);
 const a=arena([['a1','scout',1,3],['e1','line',4,3],['e2','line',3,4]]);
 a.units.a1.mech='05-regulus';
 const b=move(a,'a1',3,3);
 assert.equal(shot(b,'a1','e1').damage,4);
 assert.equal(shot(b,'a1','e2').damage,3);
 assert.equal(attack(b,'a1','e1').state.units.a1.acted,true);
});

test('Strider may withdraw once after contact, even across a reload, but cannot strike twice',()=>{
 const s=prepareOrders(factoryBattle());
 const plan=trialOptions(s,'a2').jump.find(p=>p.x===8&&p.y===3);
 const n=executeTrial(s,'a2',plan.steps).state;
 assert.equal(shot(n,'a2','e7').damage,3);
 n.units.e7.hp--;
 assert.equal(shot(n,'a2','e7').damage,4);
 const hit=restore(attack(n,'a2','e7').state);
 assert.equal(hit.units.e7.hp,0);
 assert.ok(hit.units.a2.withdraw);
 assert.equal(attack(hit,'a2','e5').state,hit);
 assert.equal(apply(hit,{id:'a2',type:'jump',x:9,y:3}).state,hit);
 assert.equal(apply(hit,{id:'a2',type:'withdraw',x:10,y:3}).state,hit);
 const cmd={id:'a2',type:'withdraw',x:9,y:3};
 const done=apply(hit,cmd).state;
 assert.ok(valid(done)&&done.units.a2.acted);
 assert.equal(done.units.a2.x,9);
 assert.equal(apply(done,cmd).state,done);
 assert.equal(apply(hit,{id:'a2',type:'wait'}).state.units.a2.x,8);
});

test('Stationary suppression lasts exactly one opposing movement phase',()=>{
 const s=arena([['a1','line',1,1],['e1','line',3,1]]);
 assert.equal(shot(move(s,'a1',2,1),'a1','e1').damage,2);
 const hit=attack(s,'a1','e1').state;
 assert.equal(hit.units.e1.hp,3);
 assert.equal(hit.units.e1.slow,1);
 const next=enemyTurn(hit).state;
 assert.equal(next.units.e1.slow,0);
 assert.equal(next.units.a1.slow,1);
 assert.equal(Math.max(...reachable(next,'a1').map(v=>v.d)),3);
 next.units.e1.x=14;
 assert.equal(enemyTurn(next).state.units.a1.slow,0);
});

test('Reinforced guard and a charged beam use the same hit order in preview and execution',()=>{
 const s=arena([['a1','cannon',1,1],['e1','line',3,1],['e2','shield',4,1],['e3','line',6,1]]);
 assert.deepEqual(traceBeam(s,'a1','E').hits.map(v=>v.damage),[3,4]);
 s.units.e2.shieldHp=0;
 const guard=apply({...s,phase:'enemy'},{id:'e2',type:'shield'},true).state;
 guard.phase='player';
 assert.equal(guard.units.e2.shieldHp,1);
 const plan=traceBeam(guard,'a1','E');
 assert.equal(plan.stop.id,'e2');
 const r=apply(guard,{id:'a1',type:'beam',dir:'E'});
 assert.deepEqual(r.events[0].hits,plan.hits);
 assert.deepEqual([r.state.units.e2.hp,r.state.units.e3.hp],[5,6]);
 assert.deepEqual(traceBeam(move(s,'a1',2,1),'a1','E').hits.map(v=>v.damage),[2,2]);
});

test('Enemy cannon commits to a vertical lane, not to the unit on it',()=>{
 const s=prepareOrders(arena([['a1','line',3,3],['a2','line',3,4],['e1','cannon',3,1]]));
 assert.equal(intention(s,s.units.e1).dir,'S');
 const n=apply(move(s,'a1',4,3),{id:'a1',type:'wait'}).state;
 const plan=announcedBeams(n)[0];
 assert.equal(plan.dir,'S');
 assert.ok(enemyRanges(n,'e1').attack.has('3,4'));
 const r=enemyTurn(n);
 assert.equal(r.events[0].dir,plan.dir);
 assert.deepEqual(r.events[0].hits,plan.hits);
 assert.equal(r.state.units.a1.hp,6);
});

test('Tempest prioritizes clusters, keeps its center after both targets evade and never retargets',()=>{
 const s=prepareOrders(arena([['a1','line',3,3],['a2','line',4,3],['e1','tempest',3,1]]));
 const center=s.fireOrders.e1.center;
 const plan=missilePlan(s,'e1',center);
 assert.deepEqual(plan.hits.map(h=>h.damage),[4,2]);
 assert.deepEqual(enemyTurn(s).events[0].hits,plan.hits);
 const n=structuredClone(s);
 n.units.a1.y=n.units.a2.y=5;
 const event=enemyTurn(n).events[0];
 assert.equal(event.kind,'salvo');
 assert.deepEqual(event.to,center);
 assert.deepEqual(event.hits,[]);
});

test('Aegis takes the exposed side of its gun and guards when there is no melee target',()=>{
 const s=arena([['a1','line',1,3],['e1','shield',6,5],['e2','cannon',7,3]]);
 s.units.e1.shieldHp=0;
 const next=enemyTurn(prepareOrders(s)).state;
 const shield=next.units.e1;
 assert.deepEqual([shield.x,shield.y],[6,3]);
 assert.ok(shield.guarding);
 assert.equal(shield.shieldHp,1);
});

test('Threat overlay is pure and agrees with ending the turn from the displayed formation',()=>{
 const s=prepareOrders(factoryBattle()),snapshot=structuredClone(s);
 const loss=enemyForecast(s);
 assert.deepEqual(s,snapshot);
 assert.ok(loss.get('a6').defeat);
 const next=enemyTurn(s);
 assert.ok(next.events.some(e=>e.id==='e7'&&e.targetId==='a4'));
 for(const unit of Object.values(s.units).filter(v=>v.team==='ally')){
  assert.equal(loss.get(unit.id)?.loss??0,totalHealth(unit)-totalHealth(next.state.units[unit.id]));
 }
 assert.deepEqual(restore(next.state).fireOrders,next.state.fireOrders);
});
