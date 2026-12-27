import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatch,dispatchJSON,start} from '../../godot/alpha2/engine.mjs';

const deploy={op:'deploy',mode:'ST-01-01'};
const begin=()=>dispatch(null,deploy);
const cell=l=>({x:l.charCodeAt(0)-65,y:Number(l.slice(1))-1});
const at=(list,l)=>list.find(p=>p.x===cell(l).x&&p.y===cell(l).y);
const wire=(raw,command)=>JSON.parse(dispatchJSON(JSON.stringify({raw,command,compact:true})));
function play(p,command){
 const before=structuredClone(p.raw);
 const q=dispatch(p.raw,command);
 assert.deepEqual(before,p.raw);
 const restored=wire(q.raw,{op:'restore'});
 assert.equal(restored.error,undefined);
 assert.deepEqual(restored.state,q.state);
 assert.deepEqual(restored.menu,q.menu);
 return q;
}
function move(p,l){
 const dest=at(p.menu.moves,l);
 assert.ok(dest,'move '+p.state.selected+' → '+l);
 return play(p,{op:'move',steps:dest.steps});
}
function attack(p,l){
 const aim=l==='cover'?p.menu.shield:at(p.menu.attack,l);
 assert.ok(aim?.cmd,'attack '+p.state.selected+' → '+l);
 const q=play(p,{op:'act',cmd:aim.cmd});
 assert.deepEqual(q.frames[0].changes,aim.changes);
 assert.deepEqual(q.frames[0].event,aim.event);
 assert.deepEqual(q.state.shots,aim.shots);
 return q;
}
function end(p){
 const q=play(p,{op:'end'});
 const volley=q.frames.find(f=>f.event.kind==='volley');
 assert.deepEqual(volley?.event.shots??[],p.state.shots.filter(s=>s.targetId));
 return q;
}
const wait=p=>play(p,{op:'act',cmd:{type:'wait'}});
const select=(p,id)=>play(p,{op:'select',id});
const escape=()=>move(move(begin(),'D5'),'G4');

test('ST-01-01 · two deliberate inputs, no free turn, damage or timed failure',()=>{
 let p=begin();
 assert.deepEqual(p.raw,start(deploy.mode));
 assert.equal(p.state.phase,'clear');
 assert.deepEqual(p.state.shots,[]);
 for(const phase of ['clear','intercept']){
  for(const cmd of [{op:'end'},{op:'undo'},{op:'select',id:'L'},{op:'move',steps:[cell('A1')]},{op:'act',cmd:{type:'wait'}}]){
   assert.deepEqual(play(p,cmd).raw,p.raw);
  }
  assert.equal(p.menu.moves.length,1);
  if(phase==='clear'){
   p=move(p,'D5');
   assert.deepEqual(p.frames[0].event.path,['F5','E5','D5'].map(cell));
   assert.deepEqual(p.state.shots[0].to,p.state.stretcher);
   assert.equal(p.state.phase,'intercept');
  }
 }
 const packet=wire(p.raw,{op:'move',steps:at(p.menu.moves,'G4').steps});
 assert.equal(packet.timeline[packet.frames[0].before].phase,'intercept');
 p=move(p,'G4');
 assert.deepEqual(p.frames.map(f=>f.event.kind),['move','volley']);
 assert.equal(p.frames[1].event.shots[0].damage,0);
 assert.equal(p.state.phase,'escape');
 assert.equal(p.state.turn,1);
 assert.equal(p.state.stats.rescued,true);
 assert.equal(p.state.stats.damage,0);
 assert.equal(p.state.units.S.hp,3);
 assert.equal(p.state.shots[0].damage,2);
 assert.deepEqual(p.menu.attack,[]);
 assert.deepEqual(play(p,{op:'reset',mode:deploy.mode}),begin());
});

test('ST-01-01 · southern route, flank cut, shield at exit, clean recovery',()=>{
 let p=wait(move(escape(),'E4'));
 p=attack(move(p,'H7'),'I7');
 assert.equal(p.frames[0].event.bonus,true);
 assert.equal(p.state.stats.defeated,1);
 p=wait(move(p,'E8'));
 assert.deepEqual(p.menu,{});
 p=end(p);
 p=wait(move(p,'E6'));
 p=wait(move(p,'D8'));
 p=end(attack(move(p,'C8'),'cover'));
 assert.equal(p.state.units.K.shieldHp,2);
 p=move(p,'E8');
 assert.equal(p.state.outcome,null);
 assert.equal(play(p,{op:'undo'}).state.arrived.length,2);
 p=wait(p);
 assert.equal(p.state.turn,3);
 assert.equal(p.state.outcome,'win');
 assert.deepEqual(p.state.arrived,['S','L','K']);
 assert.equal(p.state.stats.clean,true);
 assert.deepEqual(play(p,{op:'end'}).raw,p.raw);
});

test('ST-01-01 · western route and Bruno redirects a shot aimed at 01',()=>{
 let p=wait(move(escape(),'E4'));
 p=attack(move(p,'H7'),'I7');
 p=end(wait(move(p,'D4')));
 p=wait(move(p,'C4'));
 p=wait(move(p,'D7'));
 p=attack(p,'cover');
 const hit=p.state.shots.find(r=>r.protectedId==='S');
 assert.equal(hit.targetId,'K');
 assert.deepEqual(hit.to,cell('D4'));
 assert.deepEqual(hit.aim,cell('C4'));
 p=end(p);
 assert.equal(p.state.stats.blocks,1);
 p=wait(move(p,'A4'));
 p=wait(move(p,'A5'));
 p=end(wait(move(p,'B4')));
 p=wait(move(select(p,'K'),'A6'));
 assert.equal(p.state.outcome,'win');
 assert.equal(p.state.stats.clean,true);
});

test('ST-01-01 · trial budget, voluntary guard, shield use and losing a pilot',()=>{
 let p=escape();
 const trial=move(p,'E4');
 assert.equal(at(trial.menu.moves,'C4'),undefined);
 assert.deepEqual(play(trial,{op:'undo'}).raw,p.raw);
 assert.deepEqual(select(trial,'L').raw,select(p,'L').raw);
 p=attack(p,'cover');
 p=wait(move(p,'H7'));
 p=end(wait(move(p,'C6')));
 assert.equal(p.state.units.S.hp,2);
 assert.equal(p.state.stats.damage,1);
 assert.equal(p.state.stats.clean,false);
 assert.equal(p.state.units.L.hp,2);
 assert.equal(p.state.units.K.shieldHp,0);
 assert.equal(p.state.units.K.hp,5);
 p=end(p);
 assert.equal(p.state.outcome,'lose');
 assert.equal(p.state.stats.damage,3);
 assert.equal(p.state.units.K.hp,3);
});

test('ST-01-01 · defeating the last shooter skips all remaining travel',()=>{
 let p=wait(move(escape(),'E4'));
 p=attack(move(p,'G2'),'G1');
 p=end(wait(move(p,'E8')));
 p=wait(move(p,'E6'));
 p=attack(move(p,'C3'),'C2');
 p=end(wait(move(p,'H8')));
 p=wait(move(select(p,'L'),'H3'));
 p=attack(move(select(p,'K'),'I8'),'I7');
 assert.deepEqual(p.frames[0].event.pushTo,cell('I6'));
 assert.equal(p.state.units.e3.hp,1);
 p=end(p);
 p=attack(move(select(p,'L'),'H6'),'I6');
 assert.equal(p.state.outcome,'win');
 assert.equal(p.state.stats.defeated,3);
 assert.deepEqual(p.state.arrived,[]);
});

test('ST-01-01 · two simultaneous shots spend the same shield only once',()=>{
 let p=wait(move(escape(),'E4'));
 p=end(wait(move(wait(p),'F6')));
 p=wait(move(select(p,'K'),'G7'));
 const hits=p.state.shots.filter(shot=>shot.targetId==='K');
 assert.equal(hits.length,2);
 assert.equal(hits.reduce((sum,hit)=>sum+hit.shieldLoss,0),2);
 p=end(p);
 assert.deepEqual(p.frames[0].changes,[{id:'K',hp:5,after:3,shield:2,left:0}]);
});

test('ST-01-01 · a shield bash into the boundary removes its shooter and forecast',()=>{
 let p=wait(move(escape(),'E4'));
 p=end(wait(move(wait(p),'F4')));
 p=attack(move(select(p,'K'),'G2'),'G1');
 assert.equal(p.frames[0].event.collision.damage,1);
 assert.equal(p.state.units.e1.hp,0);
 assert.equal(p.state.shots.some(shot=>shot.id==='e1'),false);
});

test('ST-01-01 · escape deadline is counted only after rescue',()=>{
 let p=wait(move(escape(),'E4'));
 for(let t=1;t<=p.state.turnLimit;t++){
  assert.equal(p.state.outcome,null);
  assert.equal(p.state.turn,t);
  p=end(p);
 }
 assert.equal(p.state.outcome,'lose');
 assert.equal(p.state.reason,'집결 시간 초과');
});

test('ST-01-01 · saves reject false rescue, invalid model, overlap and impossible pending move',()=>{
 const p=move(escape(),'E4');
 for(const tamper of [
  s=>s.stats.rescued=false,s=>s.stats.damage=1,s=>s.units.K.model='other',s=>s.pending.x=0,
  s=>Object.assign(s.units.L,cell('E4')),s=>s.outcome='win',s=>s.phase='intercept'
 ]){
  const raw=structuredClone(p.raw);
  tamper(raw);
  assert.ok(wire(raw,{op:'restore'}).error);
 }
});
