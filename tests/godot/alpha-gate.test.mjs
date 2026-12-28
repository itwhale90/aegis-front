import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatch,dispatchJSON,start} from '../../godot/alpha2/engine.mjs';

const deploy={op:'deploy',mode:'ST-P00'};
const begin=()=>dispatch(null,deploy);
const xy=l=>({x:l.charCodeAt(0)-65,y:Number(l.slice(1))-1});
const at=(list,l)=>list.find(p=>p.x===xy(l).x&&p.y===xy(l).y);
const wire=(raw,command)=>JSON.parse(dispatchJSON(JSON.stringify({raw,command,compact:true})));
function play(p,cmd){
 const before=structuredClone(p.raw);
 const q=dispatch(p.raw,cmd);
 assert.deepEqual(before,p.raw);
 assert.deepEqual(wire(q.raw,{op:'restore'}).state,q.state);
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
 if(!p.state.pending&&!p.state.outcome){
  const volley=q.frames.find(f=>f.event.kind==='volley');
  assert.deepEqual(volley?.event.shots??[],p.state.shots.filter(s=>s.targetId));
 }
 return q;
}
const select=(p,id)=>play(p,{op:'select',id});
const wave=()=>end(attack(move(attack(move(begin(),'E5'),'E3'),'D3'),'E3'));

test('ST-P00 · rifle, wreck collision and two protected crossings, then immediate clear',()=>{
 let p=begin();
 assert.deepEqual(p.raw,start(deploy.mode));
 assert.equal(p.state.tiles[2][5],'rubble');
 assert.equal(p.state.crossings.length,2);
 assert.deepEqual(p.state.wave.map(x=>x.id),['e2','e3']);
 assert.equal(p.state.shots[0].targetId,'S');
 p=attack(move(p,'E5'),'E3');
 assert.equal(p.state.units.e1.hp,2);
 p=attack(move(p,'D3'),'E3');
 assert.equal(p.frames[0].event.damage,3);
 assert.equal(p.frames[0].event.collision.damage,1);
 assert.equal(p.state.units.e1.hp,0);
 assert.equal(p.state.outcome,null);
 assert.equal(p.state.shots.length,0);
 const compact=wire(p.raw,{op:'end'});
 assert.equal(compact.frames[0].event.kind,'spawn');
 assert.equal(compact.timeline[compact.frames[0].after].units.e2.x,2);
 p=end(p);
 assert.deepEqual(p.state.shots.map(r=>r.targetId),['C','G']);
 p=move(p,'G3');
 assert.deepEqual(p.frames[0].event.path,['E5','F5','F4','G4','G3'].map(xy));
 p=attack(p,'G1');
 p=attack(move(p,'C2'),'C1');
 assert.deepEqual(p.state.shots.map(r=>[r.targetId,r.damage,r.shieldLoss,r.protectedId]),[['K',0,2,'C'],['S',2,0,'G']]);
 p=end(p);
 assert.equal(p.state.units.K.shieldHp,0);
 assert.equal(p.state.units.K.hp,5);
 assert.equal(p.state.units.S.hp,3);
 assert.equal(p.state.turn,3);
 p=attack(p,'G1');
 p=attack(p,'C1');
 assert.equal(p.state.outcome,'win');
 assert.equal(p.state.turn,3);
 assert.deepEqual(p.state.shots,[]);
 assert.deepEqual(end(p).frames,[]);
});

test('ST-P00 · bash first, then hold the east crossing under cover twice',()=>{
 let p=select(begin(),'K');
 assert.ok(!p.menu.shield);
 assert.deepEqual(play(p,{op:'act',cmd:{type:'shield'}}).raw,p.raw);
 p=attack(move(p,'D3'),'E3');
 assert.equal(p.state.units.e1.hp,1);
 p=end(attack(move(p,'E5'),'E3'));
 for(let turn=2;turn<=3;turn++){
  if(turn===2)p=move(p,'G3');
  assert.equal(p.state.shots.find(s=>s.targetId==='S').damage,2);
  p=attack(p,'cover');
  assert.equal(p.state.shots.find(s=>s.targetId==='S').damage,0);
  if(turn===2)p=move(p,'C2');
  p=attack(p,'C1');
  assert.equal(p.state.units.e2.y,0);
  p=end(p);
 }
 assert.equal(p.state.outcome,'win');
 assert.equal(p.state.units.K.hp,5);
 assert.equal(p.state.units.S.hp,5);
 assert.equal(p.state.units.e3.hp,4);
});

test('ST-P00 · no civilian proxy units, no friendly fire, failure and clean retry',()=>{
 let p=wave();
 assert.deepEqual(p.state.cars,{});
 p=attack(move(p,'G3'),'G1');
 p=end(p);
 assert.equal(p.state.outcome,'lose');
 assert.equal(p.frames[0].event.shots[0].targetId,'C');
 assert.deepEqual(p.frames[0].changes.map(c=>c.id),['S']);
 assert.deepEqual(play(p,deploy).state,begin().state);
 let q=end(begin());
 assert.equal(q.state.units.S.hp,3);
 q=end(q);
 assert.equal(q.state.outcome,'lose');
 assert.equal(q.state.units.S.hp,1);
 assert.equal(q.frames[0].event.shots.filter(r=>['C','G'].includes(r.targetId)).length,2);
});

test('ST-P00 · trial budget, occupied tiles, restoring a trial and a free push',()=>{
 let p=begin();
 for(const l of ['C5','G5','E3','F3'])assert.equal(at(p.menu.moves,l),undefined);
 p=move(p,'D4');
 assert.equal(at(p.menu.moves,'D1'),undefined);
 assert.deepEqual(play(p,{op:'undo'}).raw,begin().raw);
 p=select(p,'K');
 assert.equal(p.state.units.S.y,5);
 assert.equal(at(p.menu.moves,'C1'),undefined);
 const saved=structuredClone(p.raw);
 saved.units.K.model='not-a-model';
 assert.ok(wire(saved,{op:'restore'}).error);
 p=move(p,'D3');
 p=attack(p,'E3');
 assert.equal(p.frames[0].event.damage,3);
 let q=wave();
 q=select(q,'K');
 q=attack(move(q,'D1'),'C1');
 assert.deepEqual(q.frames[0].event.pushTo,xy('B1'));
 assert.equal(q.state.units.e2.x,1);
 assert.equal(q.state.shots.find(r=>r.id==='e2').targetId,'');
});
