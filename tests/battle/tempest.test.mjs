import test from 'node:test';
import assert from 'node:assert/strict';
import {relayBattle,wideBattle,elevationInitial,wideInitial} from '../../core/maps/stages.mjs';
import {valid} from '../../core/battle/storage.mjs';
import {apply,missilePlan} from '../../core/battle/rules.mjs';
import {preview,weaponRange} from '../../core/battle/planning.mjs';

test('기존 편성과 템페스트가 포함된 두 작전 모두 저장 가능',()=>{
 for(const factory of [relayBattle,wideBattle,elevationInitial,wideInitial])assert.ok(valid(factory()));
});
test('빈 칸을 조준한 미사일의 미리보기와 실제 피격, 중복 입력 차단',()=>{
 const s=relayBattle();s.selected='a5';
 const target={x:7,y:2},cmd={...target,id:'a5',type:'salvo'};
 const snapshot=structuredClone(s);
 const p=preview(s,{dockWeapon:'salvo',target,aimLocked:true,hover:{x:5,y:4}});
 assert.deepEqual(s,snapshot);
 assert.deepEqual(p.salvo.hits.map(h=>h.damage),[2,2]);
 const result=apply(s,cmd);
 assert.deepEqual(result.events[0].hits,p.salvo.hits);
 assert.equal(result.state.units.e1.hp,2);
 assert.equal(result.state.units.e3.hp,4);
 assert.ok(result.state.units.a5.acted);
 assert.equal(apply(result.state,cmd).state,result.state);
});
test('중심과 인접 피해, 방어, 아군 제외, 빈 범위와 사거리 밖 거부',()=>{
 const s=relayBattle();
 Object.assign(s.units.e1,{x:5,y:3,guarding:true});
 const cmd={id:'a5',type:'salvo',x:5,y:4};
 const result=apply(s,cmd).state;
 assert.equal(missilePlan(s,'a5',cmd).hits.find(h=>h.id==='e4').damage,4);
 assert.equal(result.units.e4.hp,1,'밀집 타격은 중심에만 피해 +1');
 assert.equal(result.units.e1.hp,3);
 assert.equal(result.units.a1.hp,6);
 assert.equal(apply(s,{...cmd,x:0,y:0}).state,s);
 assert.equal(apply(s,{...cmd,x:7,y:5}).state,s);
 const cells=weaponRange(s,'a5','salvo');
 for(let x=0;x<8;x++)for(let y=0;y<6;y++){
  assert.equal(Boolean(missilePlan(s,'a5',{x,y})),cells.some(c=>c.x===x&&c.y===y));
 }
});
test('소총은 단일 피격, 임시 이동 후 일제사격은 이동까지 확정',()=>{
 const s=relayBattle();
 const rifle=apply(s,{id:'a5',type:'attack',target:'e4'});
 assert.equal(rifle.events[0].kind,'shot');
 assert.equal(rifle.state.units.e4.hp,3);
 const moved=apply(s,{id:'a5',type:'move',x:4,y:2}).state;
 assert.equal(moved.pendingMove.id,'a5');
 const result=apply(moved,{id:'a5',type:'salvo',x:7,y:2}).state;
 assert.equal(result.pendingMove,undefined);
 assert.equal(result.units.a5.x,4);
 assert.equal(result.units.a5.acted,true);
});
