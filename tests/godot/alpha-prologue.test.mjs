import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatch,dispatchJSON,start,missions} from '../../godot/alpha/engine.mjs';

const cell=label=>({x:label.charCodeAt(0)-65,y:+label.slice(1)-1});
const at=(list,label)=>list.find(p=>p.x===cell(label).x&&p.y===cell(label).y);
const wire=(raw,command)=>JSON.parse(dispatchJSON(JSON.stringify({raw,command,compact:true})));
const play=(p,command)=>{
 const saved=structuredClone(p.raw);
 const next=dispatch(p.raw,command);
 assert.deepEqual(p.raw,saved);
 assert.deepEqual(wire(next.raw,{op:'restore'}).state,next.state);
 return next;
};
const begin=(mode='ST-P01')=>dispatch(null,{op:'deploy',mode});
function move(p,label){
 const dest=at(p.menu.moves,label);
 assert.ok(dest,'move '+p.state.selected+' → '+label);
 return play(p,{op:'move',steps:dest.steps});
}
function strike(p,label,type='attack'){
 const aim=at(p.menu[type],label);
 assert.ok(aim,type+' '+p.state.selected+' → '+label);
 const next=play(p,{op:'act',cmd:aim.cmd});
 assert.deepEqual(next.frames[0].changes,aim.changes);
 assert.deepEqual(next.frames[0].event,aim.event);
 assert.deepEqual(next.state.shots,aim.shots);
 assert.deepEqual(next.state.stops,aim.stops);
 return next;
}
const charge=(p,target)=>strike(p,target,'charge');
const shield=p=>play(p,{op:'act',cmd:{type:'shield'}});
const wait=p=>play(p,{op:'act',cmd:{type:'wait'}});
function end(p){
 const q=play(p,{op:'end'});
 const volley=q.frames.find(f=>f.event.kind==='volley');
 if(!p.state.pending){
  assert.deepEqual(q.frames[0].event.stops,p.state.stops);
  assert.deepEqual(volley?.event.shots??[],p.state.shots.filter(s=>s.targetId));
 }
 return q;
}
const hp=p=>Object.values(p.state.cars).map(c=>c.hp);
const count=p=>Object.values(p.state.cars).filter(c=>c.arrived).length;

test('ST-P01 · opening, blocking, and a clean extraction despite enemies remaining',()=>{
 let p=begin();
 assert.equal(p.state.tiles.length,10);
 assert.equal(p.state.tiles[0].length,11);
 assert.equal(p.state.units.R.model,'regulus-royal');
 assert.equal(p.state.units.L.model,'rampart');
 assert.deepEqual(p.raw,start('ST-P01'));
 assert.equal(p.state.wave.length,2);
 p=charge(p,'F4');
 assert.deepEqual(p.frames[0].changes.map(c=>c.id),['e1','e2','e3']);
 assert.deepEqual(p.frames[0].event.to,cell('F4'));
 assert.equal(p.state.selected,'L');
 assert.equal(p.state.shots.find(s=>s.id==='e4').targetId,'B');
 p=move(p,'D7');
 const blocked=p.state.shots.find(s=>s.id==='e4');
 assert.equal(blocked.targetId,'L');
 assert.equal(blocked.damage,2);
 assert.equal(blocked.protectedId,'B');
 const guard=p.menu.shield;
 p=play(p,{op:'act',cmd:guard.cmd});
 assert.deepEqual(p.frames[0].event,guard.event);
 assert.deepEqual(p.state.shots,guard.shots);
 assert.deepEqual(p.state.stops,guard.stops);
 assert.ok(!p.state.shots.some(s=>s.damage));
 const compact=wire(p.raw,{op:'end'});
 assert.deepEqual(compact.frames.map(f=>f.event.kind),['convoy','volley','spawn']);
 assert.ok(compact.timeline[compact.frames[1].before].units.L.guarding);
 p=end(p);
 assert.equal(p.state.units.L.hp,6);
 assert.equal(p.state.units.L.guarding,false);
 assert.equal(p.state.wave.length,3);
 assert.equal(p.frames[1].after.turn,1);
 assert.equal(p.frames[1].after.units.e6,undefined);
 assert.equal(p.state.units.e6.hp,1);
 p=end(shield(move(strike(move(p,'G3'),'H3'),'G7')));
 p=end(shield(move(strike(move(p,'C3'),'A3'),'H7')));
 assert.ok(!at(p.menu.moves,'F3'));
 p=end(wait(strike(move(p,'E2'),'F2')));
 assert.equal(p.state.outcome,'win');
 assert.deepEqual(hp(p),[3,3]);
 assert.equal(count(p),2);
 assert.equal(p.state.turn,4);
 assert.deepEqual(p.frames.map(f=>f.event.kind),['convoy']);
 assert.deepEqual(p.frames[0].event.arrivals,['A','B']);
 assert.ok(Object.values(p.state.units).some(u=>u.team==='enemy'&&u.hp>0));
 assert.deepEqual(play(p,{op:'end'}).raw,p.raw);
});

test('ST-P01 · non-charge alternate route, temporary obstruction and split arrival',()=>{
 let p=end(shield(move(strike(move(begin(),'E6'),'F6'),'D7')));
 assert.deepEqual(hp(p),[1,3]);
 p=end(strike(move(strike(move(p,'G5'),'F5'),'E7'),'F7'));
 p=shield(move(wait(move(p,'F4')),'H7'));
 assert.equal(p.state.stops.A.blockedBy,'R');
 p=end(p);
 p=end(strike(move(wait(move(p,'E3')),'H4'),'H3'));
 assert.equal(count(p),1);
 assert.equal(p.state.cars.B.arrived,true);
 p=end(shield(strike(move(p,'E2'),'F2')));
 assert.equal(p.state.outcome,'win');
 assert.deepEqual(hp(p),[1,3]);
 assert.equal(p.state.turn,5);
});

test('ST-P01 · no first-turn input is forced, failure and restart are local to the story',()=>{
 const p=begin(),q=end(p);
 assert.equal(q.state.reason,'피난차 응답 없음');
 assert.equal(q.state.outcome,'lose');
 assert.equal(q.state.cars.B.hp,0);
 assert.equal(q.frames.at(-1).event.shots.filter(s=>s.targetId==='B').length,2);
 assert.equal(q.frames.at(-1).changes.filter(c=>c.id==='B').length,1);
 assert.deepEqual(play(q,{op:'reset',mode:'ST-P01'}).raw,p.raw);
 assert.deepEqual(dispatch(q.raw,{op:'deploy',mode:'factory'}).raw,dispatch(null,{op:'deploy',mode:'factory'}).raw);
 assert.ok(!missions().some(m=>m.id.startsWith('ST-P')));
});

test('ST-P01 · invalid moves, ally spacing, doors, repeated commands, cancel and reselect',()=>{
 const p=begin();
 assert.ok(!at(p.menu.moves,'H9'));
 assert.ok(!at(p.menu.charge,'F2'));
 assert.ok(!at(p.menu.moves,'C7'));
 assert.ok(!at(p.menu.moves,'F7'));
 assert.deepEqual(play(p,{op:'act',cmd:{type:'shield'}}).raw,p.raw);
 assert.deepEqual(play(p,{op:'act',cmd:{type:'charge',...cell('F2')}}).raw,p.raw);
 const q=move(p,'G9');
 assert.ok(!at(q.menu.moves,'K8'));
 const r=move(q,'E9');
 assert.deepEqual(r.frames[0].event.path,['G9','F9','E9'].map(cell));
 assert.deepEqual(play(r,{op:'undo'}).raw,p.raw);
 assert.deepEqual(end(r).raw,end(p).raw);
 const l=play(r,{op:'select',id:'L'});
 assert.deepEqual(l.state.units.R,p.state.units.R);
 assert.equal(l.state.selected,'L');
 assert.equal(l.state.pending,'');
 const cmd=at(p.menu.charge,'F4').cmd;
 const next=play(p,{op:'act',cmd});
 assert.deepEqual(play(next,{op:'act',cmd}).raw,next.raw);
});

test('ST-P02 · short stop allows the transverse sweep, clear roads finish on turn four',()=>{
 let p=begin('ST-P02');
 assert.equal(p.state.tiles.length,9);
 assert.equal(p.state.tiles[0].length,13);
 p=end(charge(p,'D1'));
 assert.equal(p.state.turn,2);
 assert.equal(p.state.outcome,null);
 assert.equal(p.state.wave.length,3);
 p=end(charge(move(p,'F4'),'F8'));
 assert.ok(at(p.menu.moves,'G4'));
 assert.ok(!at(p.menu.moves,'G5'));
 p=end(charge(move(p,'G4'),'K4'));
 p=end(charge(move(p,'J4'),'J9'));
 assert.equal(p.state.outcome,'win');
 assert.equal(p.state.turn,4);
 assert.deepEqual(hp(p),[3,3,3]);
 assert.deepEqual(p.frames[0].event.arrivals,['1','2','3']);
});

test('ST-P02 · long stop leaves room to recover through a thrust and a fifth turn',()=>{
 let p=end(charge(begin('ST-P02'),'D1'));
 p=end(charge(move(p,'F4'),'F9'));
 assert.ok(!at(p.menu.moves,'G4'));
 p=end(strike(move(p,'H6'),'H4'));
 assert.deepEqual(hp(p),[1,3,3]);
 p=end(charge(move(p,'J5'),'J9'));
 assert.deepEqual(hp(p),[1,1,1]);
 assert.equal(count(p),1);
 p=end(wait(p));
 assert.equal(count(p),3);
 assert.equal(p.state.turn,5);
 assert.equal(p.state.outcome,'win');
});

test('ST-P01 · a corrupt save cannot send invalid actors and paths into the renderer',()=>{
 const restore=raw=>wire(raw,{op:'restore'});
 const original=move(begin(),'G9').raw;
 for(const corrupt of [
  s=>{s.units.R.model='missing';},s=>{s.units.L.x=-1;},s=>{s.pending.id='e1';},
  s=>{s.cars.B.index=999;},s=>{s.turn=2;},s=>{s.units.e3.facing='N';}
 ]){
  const bad=structuredClone(original);
  corrupt(bad);
  assert.match(restore(bad).error,/프롤로그/);
 }
 const stale=structuredClone(original);
 stale.cars.A.route=[];
 assert.deepEqual(restore(stale).raw,original);
});
