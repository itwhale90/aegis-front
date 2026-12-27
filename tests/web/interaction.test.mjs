import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initial} from '../../core/maps/stages.mjs';
import {apply,moveOptions,movePath,undoMove,shot,outcome,inShotRange} from '../../core/battle/rules.mjs';
import {suggestAttack,shieldForecast,cancelLevel,preview} from '../../core/battle/planning.mjs';
import {enemyTurn} from '../../core/battle/ai.mjs';
import {save,load} from '../../core/battle/storage.mjs';

test('목적지 반복 변경은 최초 출발점 범위를 사용하며 이동을 무한 연장하지 못한다',()=>{
 let s=initial();const hp=Object.values(s.units).map(u=>u.hp);
 for(const [x,y] of [[4,6],[6,6],[7,6],[1,6]]){
  const r=apply(s,{id:'a2',type:'move',x,y});assert.notEqual(r.state,s);s=r.state;
  assert.deepEqual(s.pendingMove.origin,{x:2,y:6,shield:null,facing:'E',spriteSide:'E',charged:false,guarding:false});
 }
 s=apply(s,{id:'a2',type:'move',x:7,y:6}).state;
 assert.equal(apply(s,{id:'a2',type:'move',x:9,y:6}).state,s);
 assert.deepEqual(Object.values(s.units).map(u=>u.hp),hp);assert.equal(s.units.a2.acted,false);
});
test('출발점 클릭과 이동 취소는 원위치·이동권·방패를 복원한다',()=>{
 let s=initial();s.units.a1.guarding=true;
 s=apply(s,{id:'a1',type:'move',x:3,y:4}).state;
 assert.equal(s.units.a1.guarding,false);
 const n=undoMove(s,'a1').state;assert.equal(n.units.a1.x,2);assert.equal(n.units.a1.moved,false);assert.equal(n.units.a1.guarding,true);
 s=apply(s,{id:'a1',type:'move',x:2,y:4}).state;assert.equal(s.pendingMove,undefined);assert.equal(s.units.a1.moved,false);
});
test('선택·조회는 이동 취소를 보존하고 다른 전투 행동은 이동을 확정한다',()=>{
 let s=apply(initial(),{id:'a2',type:'move',x:4,y:6}).state;
 s.selected='a3';shot(s,'a3','e2');assert.equal(s.pendingMove.id,'a2');
 s=apply(s,{id:'a3',type:'move',x:4,y:2}).state;assert.equal(undoMove(s,'a2').state,s);assert.deepEqual(moveOptions(s,'a2'),[]);
 s=apply(s,{id:'a3',type:'attack',target:'e2'}).state;assert.equal(s.pendingMove,undefined);assert.deepEqual(moveOptions(s,'a3'),[]);
});
test('적 직접 클릭 제안은 장애물 포함 최소 이동 거리이며 계산만으로 상태가 변하지 않는다',()=>{
 const s=initial(),raw=JSON.stringify(s),p=suggestAttack(s,'a3','e2');
 assert.ok(p);assert.equal(p.d,4);assert.equal(p.path.length,5);assert.equal(JSON.stringify(s),raw);
 for(const v of moveOptions(s,'a3').filter(v=>v.d<p.d)){
  const n=structuredClone(s);Object.assign(n.units.a3,{x:v.x,y:v.y});assert.equal(shot(n,'a3','e2'),null);
 }
 assert.equal(suggestAttack(s,'a4','e1'),null);
});
test('접근은 이동만 적용하고 공격 확정 전까지 적 HP와 행동권을 유지한다',()=>{
 let s=initial();const p=suggestAttack(s,'a3','e2');s=apply(s,{id:'a3',type:'move',x:p.x,y:p.y}).state;
 assert.equal(s.units.e2.hp,6);assert.equal(s.units.e2.shieldHp,2);assert.equal(s.units.a3.acted,false);assert.ok(shot(s,'a3','e2'));
 const expected=shot(s,'a3','e2');s=apply(s,{id:'a3',type:'attack',target:'e2'}).state;
 assert.equal(s.units.e2.hp,6);assert.equal(s.units.e2.shieldHp,2-expected.damage);assert.equal(s.pendingMove,undefined);
});
test('단계별 취소는 정보·대상·행동·이동·선택 순서다',()=>{
 const s=apply(initial(),{id:'a1',type:'move',x:3,y:4}).state;
 const ui={inspect:'e1',target:{x:10,y:4},aimLocked:false};s.mode='attack';
 assert.equal(cancelLevel(s,ui),'inspect');ui.inspect=null;assert.equal(cancelLevel(s,ui),'target');
 ui.target=null;assert.equal(cancelLevel(s,ui),'mode');s.mode='move';assert.equal(cancelLevel(s,ui),'move');
 delete s.pendingMove;assert.equal(cancelLevel(s,ui),'selection');s.selected=null;assert.equal(cancelLevel(s,ui),null);
});
test('방패 방어 예측은 방향과 무관하며 실제 피해 차단과 일치한다',()=>{
 const s=initial(),raw=JSON.stringify(s),east=shieldForecast(s,'a1','E'),north=shieldForecast(s,'a1','N');
 assert.equal(east.blocks,1);assert.deepEqual(east.protectedIds,['a4']);assert.deepEqual(east,north);assert.equal(JSON.stringify(s),raw);
 const actual=enemyTurn(apply(s,{id:'a1',type:'shield'}).state);assert.equal(actual.state.units.a4.hp,4);assert.equal(actual.state.units.a1.hp,6);
});test('임시 이동·공격 대상·방향 잠금은 재열기 후 복원되고 이동 취소가 가능하다',()=>{
 let raw;const memory={getItem:()=>raw,setItem:(k,v)=>raw=v};
 const s=apply(initial(),{id:'a3',type:'move',x:4,y:2}).state;s.mode='attack';
 save(memory,s,{target:{x:8,y:2},dir:'E',aimLocked:true});const n=load(memory).state;
 assert.equal(n.mode,'attack');assert.deepEqual(n.pendingMove,s.pendingMove);assert.equal(n.draft.aimLocked,true);
 assert.equal(undoMove(n,'a3').state.units.a3.x,1);
});
test('이동 중 중계기에 닿아도 조기 승리하지 않고 대기·턴 종료 확정으로 점령한다',()=>{
 let s=initial();s.units.e1.hp=0;s.units.a2.x=9;s.units.a2.y=4;
 s=apply(s,{id:'a2',type:'move',x:10,y:4}).state;assert.equal(outcome(s),null);
 assert.equal(apply(s,{id:'a2',type:'wait'}).state.outcome,'victory');assert.equal(enemyTurn(s).state.outcome,'victory');
});
test('도약은 전용 이벤트이며 도약 후 이동 재지정·취소는 불가능하다',()=>{
 let s=initial();let r=apply(s,{id:'a2',type:'jump',x:4,y:6});assert.equal(r.events[0].kind,'jump');
 s=r.state;assert.equal(s.units.a2.acted,false);assert.equal(s.pendingMove,undefined);assert.equal(undoMove(s,'a2').state,s);
});
test('빔 방향 미리보기와 발사는 같은 명중·차단 계산을 사용한다',()=>{
 const s=initial();s.selected='a4';s.mode='beam';const p=preview(s,{dir:'E',aimLocked:true});
 const r=apply(s,{id:'a4',type:'beam',dir:'E'});assert.deepEqual(p.beam.hits,r.events[0].hits);
});
test('도착 후 사거리 미리보기는 실탄 사격과 동일한 사거리·사선 판정이다',()=>{
 const s=initial();s.units.a3.x=4;s.units.a3.y=2;
 assert.equal(inShotRange(s,s.units.a3,s.units.e2),true);assert.ok(shot(s,'a3','e2'));
 s.units.a3.y=3;assert.equal(inShotRange(s,s.units.a3,s.units.e2),false);assert.equal(shot(s,'a3','e2'),null);
});
test('이동 재지정 연출은 출발점으로 불필요하게 돌아가지 않고 연속된 최단 경로를 따른다',()=>{
 let s=apply(initial(),{id:'a2',type:'move',x:4,y:6}).state;
 const r=apply(s,{id:'a2',type:'move',x:6,y:6});assert.deepEqual(r.events[0].path,[{x:4,y:6},{x:5,y:6},{x:6,y:6}]);
 assert.deepEqual(r.state.pendingMove.path[0],{x:2,y:6});
});
test('현재 저장은 그대로 읽으며 손상된 임시 이동은 덮어쓰지 않고 경고한다',()=>{
 let raw=JSON.stringify(initial());const storage={getItem:()=>raw};assert.equal(load(storage).warning,undefined);
 const s=apply(initial(),{id:'a2',type:'move',x:4,y:6}).state;s.pendingMove.path=null;raw=JSON.stringify(s);assert.ok(load(storage).warning);
});
test('재이동 경로 미리보기와 실제 연출은 현재 위치에서 시작하는 같은 경로이며 조회는 상태를 바꾸지 않는다',()=>{
 const s=apply(initial(),{id:'a2',type:'move',x:4,y:6}).state,raw=JSON.stringify(s);
 const path=movePath(s,'a2',{x:6,y:6});
 assert.deepEqual(path[0],{x:4,y:6});assert.deepEqual(path,apply(s,{id:'a2',type:'move',x:6,y:6}).events[0].path);
 assert.equal(JSON.stringify(s),raw);assert.deepEqual(movePath(s,'a2',{x:9,y:6}),[]);
});
