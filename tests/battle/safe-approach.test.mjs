import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initial} from '../../core/maps/stages.mjs';
import {approachPlan} from '../../core/battle/planning.mjs';
import {threatAt,threatPreview} from '../../web/src/render/threats.mjs';
import {apply,shot,moveOptions,movePath} from '../../core/battle/rules.mjs';
const fixture=kind=>{
 const s=initial();s.selected='a3';s.units={a3:{...s.units.a3,x:6,y:4},e3:{...s.units.e3,x:9,y:4}};
 if(kind==='beam')s.units.e1={...initial().units.e1,x:11,y:4};
 if(kind==='count')s.units.e4={...initial().units.e4,x:6,y:0,type:'line',slow:2};
 return s;
};
test('현재 칸에서 사격 가능해도 고정 빔을 피하는 칸을 우선하고 미리보기·실행은 같다',()=>{
 const s=fixture('beam'),raw=JSON.stringify(s);assert.ok(shot(s,'a3','e3'));
 const p=approachPlan(s,'a3','e3');assert.deepEqual([p.x,p.y],[6,3]);assert.equal(p.beamCount,0);
 assert.equal(threatAt(s,'a3',{x:6,y:4}).beamCount,1);
 assert.deepEqual(threatPreview(s,{hover:{x:9,y:4}}).position,{x:p.x,y:p.y});
 const n=apply(s,{id:'a3',type:'move',x:p.x,y:p.y}).state;
 assert.ok(shot(n,'a3','e3'));assert.equal(n.units.e3.hp,s.units.e3.hp);assert.equal(JSON.stringify(s),raw);
});
test('고정 빔이 같으면 더 멀어도 공격 가능한 적 수가 적은 칸을 택한다',()=>{
 const s=fixture('count'),p=approachPlan(s,'a3','e3');assert.equal(p.possibleCount,1);assert.equal(p.d,3);
 assert.equal(threatAt(s,'a3',{x:6,y:4}).possibleCount,2);
});
test('위험이 같으면 현재 칸을 유지하고 동률 접근은 최단 실제 경로를 택한다',()=>{
 const s=fixture();assert.equal(approachPlan(s,'a3','e3').d,0);
 const n=fixture();n.units.a3.x=3;const p=approachPlan(n,'a3','e3');assert.equal(p.d,2);assert.deepEqual([p.x,p.y],[5,4]);
});
test('모든 합법 사격 후보보다 사전순 위험·거리 점수가 나쁘지 않고 재이동 예산을 지킨다',()=>{
 let s=fixture('count');s=apply(s,{id:'a3',type:'move',x:7,y:4}).state;
 const p=approachPlan(s,'a3','e3'),score=v=>[v.beamCount,v.possibleCount,v.d];
 for(const option of moveOptions(s,'a3')){
  const n=option.x===s.units.a3.x&&option.y===s.units.a3.y?s:apply(s,{id:'a3',type:'move',x:option.x,y:option.y}).state;
  if(!shot(n,'a3','e3'))continue;
  const risk=threatAt(s,'a3',option),path=movePath(s,'a3',option),other=score({...risk,d:path.length-1}),best=score(p);
  const first=best.findIndex((v,i)=>v!==other[i]);assert.ok(first<0||best[first]<other[first]);
 }
 assert.ok(moveOptions(s,'a3').some(v=>v.x===p.x&&v.y===p.y));assert.equal(p.path[0].x,7);
});
test('자동 접근 끄기·이동 소진·빔 유지에서 의도하지 않은 이동이 없다',()=>{
 const s=fixture('beam');s.autoApproach=false;assert.equal(approachPlan(s,'a3','e3').needsMove,false);
 s.autoApproach=true;s.units.a3.moved=true;assert.equal(approachPlan(s,'a3','e3').needsMove,false);
 const c=initial();c.units.a1.y=5;const p=approachPlan(c,'a4','e1');assert.equal(p.needsMove,false);
});
