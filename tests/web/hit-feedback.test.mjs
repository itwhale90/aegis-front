import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hitResponse} from '../../web/src/effects/hit-feedback.mjs';
test('명중 연출은 체력 결과를 바꾸지 않고 쉴드 유지·파손·격파를 구분한다',()=>{
 const u={type:'shield',hp:6,shieldHp:2},raw=structuredClone(u);
 assert.equal(hitResponse(u,1,{blocked:true}).type,'blocked');
 assert.equal(hitResponse(u,1).type,'shield');
 assert.equal(hitResponse(u,2,{blocked:true}).type,'shield-break');
 const lethal=hitResponse(u,8,{blocked:true});assert.equal(lethal.type,'defeat');assert.deepEqual(lethal.after,{hp:0,shieldHp:0});assert.deepEqual(u,raw);
});
test('연사 중간 탄은 정지·추가 피해 없이 작게 반응하고 마지막 명중만 정지한다',()=>{
 const u={type:'line',hp:6,shieldHp:0};
 const tap=hitResponse(u,0,{emphasize:false}),last=hitResponse(u,2);
 assert.equal(tap.hold,0);assert.equal(tap.type,'tap');assert.deepEqual(tap.after,{hp:6,shieldHp:0});
 assert.ok(tap.duration<82);assert.ok(last.hold>=30&&last.hold<70);assert.ok(tap.recoil<last.recoil);assert.deepEqual(last.after,{hp:4,shieldHp:0});
});
test('방패는 가볍게 버티고 근접·밀치기는 강하게 반응하며 기존 타격 효과 안에 끝난다',()=>{
 const shield={type:'shield',hp:6,shieldHp:0},scout={type:'scout',hp:5,shieldHp:0};
 assert.ok(hitResponse(shield,1).recoil<hitResponse(scout,1).recoil);
 for(const kind of ['shot','melee','bash','beam']){
  const p=hitResponse(scout,2,{kind});assert.ok(p.hold>0&&p.hold<=70);assert.ok(p.hold<p.duration&&p.duration<=245);
 }
});
