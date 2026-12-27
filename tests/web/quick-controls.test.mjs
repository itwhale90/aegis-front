import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initial} from '../../core/maps/stages.mjs';
import {apply,shot,traceBeam} from '../../core/battle/rules.mjs';
import {nextReady,automaticSelection,needsFocus} from '../../core/battle/selection.mjs';
import {canFireAt,preview,weaponRange,rangePreview,beamDirectionTo} from '../../core/battle/planning.mjs';
import {enemyTurn} from '../../core/battle/ai.mjs';

test('대기 뒤 고정 부대 순서로 다음 기체를 선택하고 전멸·행동 완료 기체는 건너뛴다',()=>{
 const s=initial();s.units.a2.hp=0;s.units.a3.acted=true;
 const n=apply(s,{id:'a1',type:'wait'}).state;
 assert.equal(automaticSelection(s,n),'a4');assert.equal(nextReady(n,'a4'),'a4');
 n.units.a4.acted=true;assert.equal(nextReady(n,'a1'),null);
});
test('임시 이동만으로 다음 기체로 넘어가지 않고 공격 뒤에는 넘어가고 도약 뒤에는 유지한다',()=>{
 let s=initial();assert.equal(automaticSelection(s,apply(s,{id:'a1',type:'move',x:3,y:4}).state),null);
 s.selected='a2';assert.equal(automaticSelection(s,apply(s,{id:'a2',type:'jump',x:4,y:6}).state),null);
 s.selected='a3';s.units.a3.x=4;s.units.a3.y=2;
 assert.equal(automaticSelection(s,apply(s,{id:'a3',type:'attack',target:'e2'}).state),'a4');
});
test('새 아군 턴에는 첫 행동 가능 기체를 고르고 전투 종료 시에는 선택을 넘기지 않는다',()=>{
 const s=initial();s.units.a1.hp=0;s.selected='a4';s.units.a4.acted=true;
 const n=enemyTurn(s).state;assert.equal(automaticSelection(s,n),'a2');n.outcome='victory';assert.equal(automaticSelection(s,n),null);
});
test('무장 호버는 체력·이동·저장 선택을 바꾸지 않고 기본 사격 예상 피해를 보여준다',()=>{
 const s=initial();s.selected='a3';s.mode='attack';s.units.a3.x=4;s.units.a3.y=2;
 const raw=JSON.stringify(s),ui={dir:'E',target:{x:8,y:2},aimLocked:false};
 const basic=preview(s,{...ui,weaponHover:'attack'});
 assert.equal(basic.hit.damage,2);
 assert.equal(JSON.stringify(s),raw);assert.deepEqual(basic.hit,shot(s,'a3','e2'));
});
test('붉은 실탄 사거리는 실제 사격과 같은 잔해·거리 판정을 사용한다',()=>{
 const s=initial();s.units.a3.x=4;s.units.a3.y=2;
 const range=weaponRange(s,'a3','attack');
 assert.ok(range.some(p=>p.x===8&&p.y===2));assert.ok(shot(s,'a3','e2'));
 assert.ok(!range.some(p=>p.x===6&&p.y===3));
 s.units.e2.x=6;s.units.e2.y=3;assert.equal(shot(s,'a3','e2'),null);
});
test('포격기 보조 사격과 빔 사거리의 차이를 표시하고 빔은 방패 뒤를 범위에서 제외한다',()=>{
 const s=initial();s.units.a1.y=5;
 assert.ok(!weaponRange(s,'a4','attack').some(p=>p.x===10&&p.y===4));
 assert.ok(weaponRange(s,'a4','beam').some(p=>p.x===10&&p.y===4));
 s.units.a1.y=4;const cells=weaponRange(s,'a4','beam',null,'E');
 assert.ok(cells.some(p=>p.x===2&&p.y===4));assert.ok(!cells.some(p=>p.x===3&&p.y===4));
});
test('맵의 다른 기체 호버는 해당 사거리를 보여주되 아군 선택은 유지한다',()=>{
 const s=initial(),raw=JSON.stringify(s);
 const range=rangePreview(s,{hover:{x:10,y:2},weaponHover:null,busy:false,menu:null});
 assert.equal(range.owner,'e5');assert.ok(range.cells.length);assert.equal(s.selected,'a1');assert.equal(JSON.stringify(s),raw);
});
test('빔 대상 방향은 직선과 실제 경로를 확인하고 아군 피격 경고는 실제 명중 목록과 일치한다',()=>{
 const s=initial();s.units.a1.y=5;assert.equal(beamDirectionTo(s,'a4','e1'),'E');assert.equal(beamDirectionTo(s,'a4','e2'),null);
 const p=preview({...s,selected:'a4',mode:'attack'},{dir:'N',target:{x:10,y:4},weaponHover:'beam',aimLocked:false});
 assert.equal(p.dir,'E');assert.deepEqual(p.beam.hits,traceBeam(s,'a4','E').hits);assert.ok(p.beam.hits.some(h=>h.id==='e1'));
 s.units.a4.moved=true;assert.equal(beamDirectionTo(s,'a4','e1'),'E');
});
test('화면 가장자리에 완전히 보이는 기체는 이동시키지 않고 일부가 화면 밖인 경우만 초점을 이동한다',()=>{
 const viewport={width:546,height:836};
 assert.equal(needsFocus({x:0,y:0,width:546,height:836},viewport),false);
 assert.equal(needsFocus({x:500,y:800,width:46,height:36},viewport),false);
 assert.equal(needsFocus({x:500,y:801,width:46,height:36},viewport),true);
});

test('적 호버만으로는 빔이 표시되지 않고 클릭한 칸의 조준이 유지된다',()=>{
 const s=initial();s.selected='a4';s.mode='move';
 const ui={dockWeapon:'beam',hover:{x:2,y:4},dir:'N'};
 s.units.a1.team='enemy';
 assert.equal(preview(s,ui).beam,null);
 const p=preview(s,{...ui,target:ui.hover,aimLocked:true,hover:{x:1,y:3}});
 assert.deepEqual(p.beam,traceBeam(s,'a4','E'));
 assert.equal(p.beam.stop.id,'a1');
 assert.deepEqual(p.attackLine.to,p.beam.cells.at(-1));
});

test('지면 조준은 차단 뒤의 적과 아군만 맞는 경우 발사 불가',()=>{
 const s=initial(),cell={x:2,y:4};
 assert.equal(canFireAt(s,'a4','beam',cell),false);
 s.units.a1.type='line';
 assert.equal(canFireAt(s,'a4','beam',cell),true);
 s.units.e1.hp=0;
 assert.equal(canFireAt(s,'a4','beam',cell),false);
});
test('기본 사격은 적 호버 시 피해를 표시하지 않고 조준한 대상만 예측한다',()=>{
 const s=initial();s.selected='a3';
 const target={x:3,y:3};Object.assign(s.units.e3,target);
 const ui={dockWeapon:'attack',hover:target};
 assert.equal(preview(s,ui).hit,null);
 const p=preview(s,{...ui,target,aimLocked:true,hover:{x:0,y:0}});
 assert.deepEqual(p.hit,shot(s,'a3','e3'));
 assert.equal(canFireAt(s,'a3','attack',target),true);
});
