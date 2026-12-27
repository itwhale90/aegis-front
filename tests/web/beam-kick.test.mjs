import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initial} from '../../core/maps/stages.mjs';
import {beamKickPlan} from '../../web/src/effects/beam-kick.mjs';
test('고출력 반동은 발사 전 준비 상태로 판단해 피해 감소·빈 사선에도 유지한다',()=>{
 const s=initial(),raw=structuredClone(s),event={id:'a4',kind:'beam',dir:'E',hits:[{id:'e2',damage:1,blocked:true}]};
 assert.ok(beamKickPlan(event,s));assert.ok(beamKickPlan({...event,hits:[]},s));assert.deepEqual(s,raw);
 s.units.a4.moved=true;assert.equal(beamKickPlan(event,s),null);s.units.a4.moved=false;s.units.a4.charged=false;assert.equal(beamKickPlan(event,s),null);
 assert.equal(beamKickPlan({...event,kind:'shot'},raw),null);assert.equal(beamKickPlan({...event,dir:'invalid'},raw),null);assert.equal(beamKickPlan({...event,id:'a3'},raw),null);
});
test('네 방향 반동은 확대율과 무관하게 화면상 2.4px 이내이며 80ms 안에 원점으로 끝난다',()=>{
 for(const [dir,[dx,dy]] of Object.entries({E:[1,0],W:[-1,0],N:[0,-1],S:[0,1]}))for(const scale of [.2,.7,1.1]){
  const p=beamKickPlan({id:'a4',kind:'beam',dir},initial(),{scale});assert.equal(p.duration,80);
  assert.equal(p.frames[0].x,0);assert.equal(p.frames[0].y,0);assert.ok(Math.abs(p.frames[1].x*scale-dx*2.4)<1e-9);assert.ok(Math.abs(p.frames[1].y*scale-dy*2.4)<1e-9);
  assert.ok(p.frames.every(f=>Math.hypot(f.x,f.y)*scale<=2.4+1e-9));assert.equal(Math.abs(p.frames.at(-1).x)+Math.abs(p.frames.at(-1).y),0);
 }
});
test('모션 줄이기는 강제 재생 옵션과 무관하게 화면 반동을 생략한다',()=>{
 assert.equal(beamKickPlan({id:'a4',kind:'beam',dir:'E'},initial(),{reducedMotion:true}),null);
});
