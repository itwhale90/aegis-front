import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CLASSES} from '../../core/battle/data.mjs';
import {initial,flankDrill} from '../../core/maps/stages.mjs';
import {traceBeam,apply,reachable,shot,outcome} from '../../core/battle/rules.mjs';
import {enemyTurn} from '../../core/battle/ai.mjs';
import {save,load,SAVE_KEY} from '../../core/battle/storage.mjs';
function beamScene(){const s=initial();for(const u of Object.values(s.units))u.hp=0;Object.assign(s.units.a4,{hp:4,x:1,y:4});Object.assign(s.units.e2,{hp:6,x:5,y:4});Object.assign(s.units.e3,{hp:6,x:7,y:4});return s;}
test('방패는 피해를 받으며 빔을 멈추고 뒤를 보호하며 미리보기는 불변이다',()=>{const s=beamScene(),raw=JSON.stringify(s),p=traceBeam(s,'a4','E');assert.deepEqual(p.hits,[{id:'e2',damage:3,blocked:true}]);assert.equal(JSON.stringify(s),raw);const r=apply(s,{id:'a4',type:'beam',dir:'E'});assert.equal(r.state.units.e2.hp,5);assert.equal(r.state.units.e2.shieldHp,0);assert.equal(r.state.units.e3.hp,6);assert.deepEqual(r.events[0].hits,p.hits);});
test('격파되는 빔도 뒤를 보호하며 다음 빔부터 관통된다',()=>{let s=beamScene();Object.assign(s.units.e2,{hp:1,shieldHp:2});s=apply(s,{id:'a4',type:'beam',dir:'E'}).state;assert.equal(s.units.e2.hp,0);assert.equal(s.units.e3.hp,6);s.units.a4.acted=false;s.units.a4.charged=true;s=apply(s,{id:'a4',type:'beam',dir:'E'}).state;assert.equal(s.units.e3.hp,3);});
test('방향과 팀에 관계없이 첫 방패에서 빔이 멈춘다',()=>{const s=beamScene();s.units.e2.facing='N';Object.assign(s.units.a1,{hp:6,x:3,y:4});const r=apply(s,{id:'a4',type:'beam',dir:'E'});assert.equal(r.state.units.a1.hp,5);assert.equal(r.state.units.e2.hp,6);assert.equal(r.state.units.e3.hp,6);});
test('잔해는 빔과 실탄 사선을 차단한다',()=>{const s=initial();s.units.a4.y=3;s.units.e3.x=6;s.units.e3.y=3;assert.equal(traceBeam(s,'a4','E').stop.kind,'wreck');s.units.a3.x=3;s.units.a3.y=3;assert.equal(shot(s,'a3','e3'),null);});
test('이동 후 약한 빔과 공격 중복 방지',()=>{let s=apply(initial(),{id:'a4',type:'move',x:0,y:4}).state;assert.equal(s.units.a4.moved,true);assert.equal(apply(s,{id:'a4',type:'move',x:2,y:2}).state,s);const r=apply(s,{id:'a4',type:'beam',dir:'E'});assert.notEqual(r.state,s);assert.equal(r.events[0].hits.find(h=>h.id==='a1').damage,2);assert.equal(apply(r.state,{id:'a4',type:'beam',dir:'E'}).state,r.state);});
test('도약은 잔해를 넘고 착지 후 공격권을 유지한다',()=>{const s=initial();s.units.a2.x=4;s.units.a2.y=3;assert.ok(reachable(s,'a2',true).some(p=>p.x===6&&p.y===3));assert.ok(!reachable(s,'a2',true).some(p=>p.x===5&&p.y===3));const n=apply(s,{id:'a2',type:'jump',x:6,y:3}).state;assert.equal(n.units.a2.acted,false);assert.equal(n.units.a2.x,6);});
test('전열기는 기본 사격 피해 2를 주고 엄폐에 피해가 1로 줄어든다',()=>{const s=initial();s.units.a3.x=9;s.units.a3.y=4;assert.equal(shot(s,'a3','e3').damage,1);s.units.e3.y=5;assert.equal(apply(s,{id:'a3',type:'attack',target:'e3'}).state.units.e3.hp,4);assert.equal(apply(s,{id:'a3',type:'suppress',target:'e3'}).state,s);});
test('방어한 방패는 예고 빔 피해를 줄이고 자기 턴에 방어가 해제된다',()=>{let s=initial();s=apply(s,{id:'a1',type:'shield',dir:'E'}).state;s=enemyTurn(s).state;assert.equal(s.units.a4.hp,4);assert.equal(s.units.a1.hp,6);assert.equal(s.units.a1.shieldHp,0);assert.equal(s.units.a1.guarding,false);assert.equal(s.turn,2);});
test('저장/복원은 결과와 선택을 유지; 파손·다른 버전은 경고와 함께 보호',()=>{let raw;const mem={getItem:k=>{assert.equal(k,SAVE_KEY);return raw;},setItem:(k,v)=>{assert.equal(k,SAVE_KEY);raw=v;}};let s=initial();s=apply(s,{id:'a1',type:'shield',dir:'E'}).state;s.selected='a4';assert.equal(save(mem,s),true);const n=load(mem).state;assert.deepEqual(n,s);assert.deepEqual(enemyTurn(n),enemyTurn(s));raw='{"version":99}';assert.ok(load(mem).warning);assert.equal(raw,'{"version":99}');raw='broken';assert.ok(load(mem).warning);});
test('중계기 확보·전멸·시간 초과가 종료되며 종료 후 입력은 무효',()=>{let s=initial();s.units.a2.x=10;s.units.a2.y=4;s.units.e1.hp=0;assert.equal(outcome(s),'victory');s.outcome='victory';assert.equal(apply(s,{id:'a1',type:'wait'}).state,s);s=initial();s.turn=11;assert.equal(outcome(s),'defeat');for(const u of Object.values(s.units).filter(u=>u.team==='ally'))u.hp=0;assert.equal(outcome(s),'defeat');});
test('전투 재실행은 같은 입력에서 같은 상태; 애니메이션 비의존',()=>{const a=enemyTurn(initial()),b=enemyTurn(initial());assert.deepEqual(a,b);});
test('돌파 훈련에서 이동·도약·공격과 적 턴을 거쳐 점령 승리가 가능하다',()=>{
 let s=flankDrill();const act=cmd=>{const r=apply(s,cmd);assert.notEqual(r.state,s,JSON.stringify(cmd));s=r.state;};
 act({id:'a3',type:'move',x:8,y:2});act({id:'a3',type:'attack',target:'e1'});
 act({id:'a2',type:'move',x:7,y:3});
 act({id:'a2',type:'jump',x:10,y:3});act({id:'a2',type:'attack',target:'e1'});
 s=enemyTurn(s).state;assert.ok(s.units.a2.hp>0);act({id:'a2',type:'move',x:10,y:4});act({id:'a2',type:'wait'});assert.equal(s.outcome,'victory');
});
test('방패 밀치기는 인접한 생존 기체를 공격자 반대편 빈 칸으로 민다',()=>{
 const s=initial();
 Object.assign(s.units.a1,{x:7,y:4});Object.assign(s.units.e3,{x:7,y:2});
 assert.equal(shot(s,'a1','e3'),null);
 s.units.e3.y=3;
 const hit=shot(s,'a1','e3');
 assert.deepEqual(hit.pushTo,{x:7,y:2});
 assert.equal(s.units.e3.y,3);
 const r=apply(s,{id:'a1',type:'attack',target:'e3'});
 assert.equal(r.events[0].kind,'bash');
 assert.deepEqual(r.events[0].to,{x:7,y:3});
 assert.deepEqual(r.events[0].pushTo,hit.pushTo);
 assert.equal(r.state.units.e3.hp,4);
 assert.deepEqual([r.state.units.e3.x,r.state.units.e3.y],[7,2]);
});
test('방패 밀치기는 잔해·기체·경계나 격파로 이동이 막혀도 피해를 준다',()=>{
 for(const [ax,ay,tx,ty,blocker,defeated,damage] of [
  [3,3,4,3,false,false,3],
  [7,4,7,3,true,false,3],
  [2,1,2,0,false,false,2],
  [7,4,7,3,false,true,2]
 ]){
  const s=initial();
  Object.assign(s.units.a1,{x:ax,y:ay});
  Object.assign(s.units.e3,{x:tx,y:ty,hp:defeated?2:6});
  if(blocker)Object.assign(s.units.e2,{x:7,y:2});
  const r=apply(s,{id:'a1',type:'attack',target:'e3'});
  assert.equal(r.events[0].pushTo,undefined);
  assert.equal(r.state.units.e3.hp,defeated?0:6-damage);
  assert.deepEqual([r.state.units.e3.x,r.state.units.e3.y],[tx,ty]);
 }
});
