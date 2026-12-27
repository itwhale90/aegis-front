import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initial} from '../../core/maps/stages.mjs';
import {apply,shot,reachable,startSide,travelPlans,executeTravel} from '../../core/battle/rules.mjs';
import {approachPlan} from '../../core/battle/planning.mjs';
import {threatAt,threatPreview,announcedBeams} from '../../web/src/render/threats.mjs';
import {enemyTurn} from '../../core/battle/ai.mjs';

test('이동 위험은 실제 이동 후 적의 합법 이동·사격과 일치하며 조회는 불변이다',()=>{
 const s=initial(),raw=JSON.stringify(s),to={x:4,y:4},risk=threatAt(s,'a1',to);
 const projected=startSide(apply(s,{id:'a1',type:'move',...to}).state,'enemy');
 for(const e of Object.values(projected.units).filter(u=>u.team==='enemy'&&u.type!=='cannon')){
  const positions=travelPlans(projected,e.id);
  const possible=positions.some(p=>shot({...projected,units:{...projected.units,[e.id]:{...e,x:p.x,y:p.y}}},e.id,'a1'));
  assert.equal(risk.ordinary.some(t=>t.sourceId===e.id),possible);
 }
 for(const threat of risk.ordinary){
  let board=projected;
  if(threat.d)board=executeTravel(board,threat.sourceId,threat.steps).state;
  assert.equal(shot(board,threat.sourceId,'a1').damage,threat.damage);
 }
 assert.equal(JSON.stringify(s),raw);assert.equal(new Set(risk.ordinary.map(t=>t.sourceId)).size,risk.ordinary.length);
});
test('정지 사거리 밖 적도 이동 후 사격 가능하면 표시하고 감속·사망을 반영한다',()=>{
 const s=initial();s.units={a3:{...s.units.a3,x:0,y:4},e3:{...s.units.e3,x:7,y:4}};s.selected='a3';
 assert.equal(shot(s,'e3','a3'),null);assert.equal(threatAt(s,'a3',{x:0,y:4}).possibleCount,1);
 s.units.e3.slow=2;assert.equal(threatAt(s,'a3',{x:0,y:4}).possibleCount,0);
 s.units.e3.hp=0;assert.equal(threatAt(s,'a3',{x:0,y:4}).possibleCount,0);
});
test('고정 빔과 일반 가능 위협은 중복되지 않고 이동한 방패는 피해를 받으면서 뒤를 보호한다',()=>{
 const s=initial();
 const current=threatAt(s,'a4',{x:1,y:4});assert.equal(current.beamCount,0);assert.equal(current.blockedCount,1);
 const moving=threatAt(s,'a1',{x:3,y:4});assert.equal(moving.beamCount,1);assert.equal(moving.blockedCount,1);assert.ok(!moving.ordinary.some(t=>t.sourceId==='e1'));
 assert.equal(announcedBeams(s)[0].dir,'W');assert.equal(threatAt(s,'a1',{x:5,y:3}),null);
});
test('자동 접근 호버와 실제 클릭은 같은 도착 칸을 사용하며 비활성일 때 접근하지 않는다',()=>{
 const s=initial();s.selected='a3';const raw=JSON.stringify(s),plan=approachPlan(s,'a3','e2');
 const risk=threatPreview(s,{hover:{x:8,y:2},busy:false});
 assert.deepEqual(risk.position,{x:plan.x,y:plan.y});assert.equal(risk.kind,'approach');
 assert.equal(JSON.stringify(s),raw);s.autoApproach=false;
 assert.equal(approachPlan(s,'a3','e2'),null);assert.equal(threatPreview(s,{hover:{x:8,y:2}}),null);
});
test('이동 재지정·도약 위험은 최초 이동 예산과 착지 가능 여부를 지킨다',()=>{
 let s=initial();s=apply(s,{id:'a1',type:'move',x:3,y:4}).state;
 assert.ok(threatAt(s,'a1',{x:4,y:4}));assert.equal(threatAt(s,'a1',{x:7,y:4}),null);
 s=initial();s.selected='a2';s.mode='jump';assert.equal(threatPreview(s,{hover:{x:4,y:6}}).kind,'jump');
 assert.equal(threatPreview(s,{hover:{x:8,y:6}}),null);assert.equal(threatPreview(s,{hover:{x:4,y:6},busy:true}),null);
});
test('연속 빔은 방패 체력을 순서대로 소모하고 파괴되는 빔도 뒤를 보호한다',()=>{
 const s=initial();Object.assign(s.units.a1,{hp:1,shieldHp:2});s.units.e1.x=9;s.units.extra={...s.units.e1,id:'extra',x:10};
 const raw=JSON.stringify(s),plans=announcedBeams(s),actual=enemyTurn(s).frames.find(f=>f.events.some(e=>e.kind==='beam'));
 assert.deepEqual(plans[0].hits,actual.events.find(e=>e.kind==='beam').hits);
 assert.equal(plans[0].hits.find(h=>h.id==='a1').blocked,true);assert.equal(plans[1].hits.find(h=>h.id==='a4').damage,3);assert.equal(JSON.stringify(s),raw);
});