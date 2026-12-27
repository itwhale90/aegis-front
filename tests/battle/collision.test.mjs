import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initial} from '../../core/maps/stages.mjs';
import {shot,apply,healthAfterDamage} from '../../core/battle/rules.mjs';
import {preview} from '../../core/battle/planning.mjs';
import {save,load} from '../../core/battle/storage.mjs';
function scene(){const s=initial();Object.assign(s.units.a1,{x:5,y:2});Object.assign(s.units.e3,{x:6,y:2});return s;}
const command={id:'a1',type:'attack',target:'e3'};
test('잔해 충돌은 기본 2 + 충돌 1이며 미리보기와 실제 HP가 일치한다',()=>{
 const s=scene();Object.assign(s.units.a1,{x:3,y:3});Object.assign(s.units.e3,{x:4,y:3});
 const raw=structuredClone(s),hit=preview({...s,mode:'attack'},{target:{x:4,y:3}}).hit;
 assert.deepEqual(hit.collision,{kind:'wreck',x:5,y:3,damage:1});assert.equal(hit.damage,3);assert.deepEqual(s,raw);
 const r=apply(s,command);assert.equal(r.state.units.e3.hp,3);assert.equal(r.state.units.e3.x,4);assert.deepEqual(r.events[0].collision,hit.collision);
});
for(const [label,id] of [['적','e5'],['아군','a3']])test(`${label} 기체 충돌은 양쪽에 1 피해를 주고 연쇄 밀침은 없다`,()=>{
 const s=scene();Object.assign(s.units[id],{x:7,y:2});const hit=shot(s,'a1','e3'),raw=structuredClone(s);
 assert.equal(hit.damage,3);assert.equal(hit.collision.targetId,id);assert.deepEqual(s,raw);
 const n=apply(s,command).state;assert.equal(n.units.e3.hp,3);assert.equal(n.units[id].hp,s.units[id].hp-1);
 assert.equal(n.units.e3.x,6);assert.equal(n.units[id].x,7);assert.equal(n.units[id].acted,false);assert.equal(n.units.a1.acted,true);
});
test('충돌 1은 방어로 줄지 않고 남은 쉴드를 먼저 소모한다',()=>{
 const s=scene();Object.assign(s.units.e2,{x:7,y:2,guarding:true});s.units.e3.guarding=true;
 const hit=shot(s,'a1','e3');assert.equal(hit.damage,2);const n=apply(s,command).state;
 assert.equal(n.units.e3.hp,4);assert.equal(n.units.e2.hp,6);assert.equal(n.units.e2.shieldHp,1);
});
test('빈칸과 경계에는 충돌 피해가 없고 죽은 기체는 장애물이 아니다',()=>{
 const s=scene();s.units.e5.hp=0;Object.assign(s.units.e5,{x:7,y:2});assert.deepEqual(shot(s,'a1','e3').pushTo,{x:7,y:2});
 Object.assign(s.units.a1,{x:2,y:1});Object.assign(s.units.e3,{x:2,y:0});const hit=shot(s,'a1','e3');assert.equal(hit.damage,2);assert.equal(hit.collision,undefined);assert.equal(hit.pushTo,undefined);
});
test('기본 공격으로 격파하면 밀치지 않아 뒤의 기체에 충돌 피해를 주지 않는다',()=>{
 const s=scene();s.units.e3.hp=2;Object.assign(s.units.e5,{x:7,y:2});const hit=shot(s,'a1','e3');assert.equal(hit.collision,undefined);
 const n=apply(s,command).state;assert.equal(n.units.e3.hp,0);assert.equal(n.units.e5.hp,s.units.e5.hp);
});
test('충돌로 두 기체가 격파될 수 있고 중복 입력·저장 복원으로 피해를 재지급하지 않는다',()=>{
 const s=scene();s.units.e3.hp=3;Object.assign(s.units.e5,{x:7,y:2,hp:1});const n=apply(s,command).state;
 assert.equal(n.units.e3.hp,0);assert.equal(n.units.e5.hp,0);assert.equal(apply(n,command).state,n);
 const values=new Map(),storage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};assert.equal(save(storage,n),true);
 const restored=load(storage).state;assert.deepEqual(restored,n);assert.equal(apply(restored,command).state,restored);
});
test('네 방향 밀침과 적 AI 공격도 같은 충돌 미리보기 판정을 사용한다',()=>{
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const s=scene();Object.assign(s.units.a1,{x:3-dx,y:4-dy});Object.assign(s.units.e3,{x:3,y:4});Object.assign(s.units.e5,{x:3+dx,y:4+dy});
  const hit=shot(s,'a1','e3');assert.equal(hit.damage,3);assert.equal(hit.collision.targetId,'e5');
 }
 const s=scene();s.phase='enemy';Object.assign(s.units.e2,{x:5,y:2});Object.assign(s.units.a3,{x:6,y:2});Object.assign(s.units.a2,{x:7,y:2});s.units.a1.hp=0;s.units.e3.hp=0;
 const hit=shot(s,'e2','a3'),n=apply(s,{id:'e2',type:'attack',target:'a3'},true).state;
 assert.deepEqual({hp:n.units.a3.hp,shieldHp:n.units.a3.shieldHp},healthAfterDamage(s.units.a3,hit.damage));assert.equal(n.units.a2.hp,4);
});
