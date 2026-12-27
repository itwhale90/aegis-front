import test from 'node:test';
import assert from 'node:assert/strict';
import {factoryBattle} from '../../core/maps/stages.mjs';
import {trialOptions,executeTrial} from '../../core/battle/rules.mjs';
import {trialMotion,projectFlight} from '../../web/src/effects/trial-flight.mjs';
import {boardProjection} from '../../web/src/camera/board-projection.mjs';

function go(s,x,y){
 const {walk,jump}=trialOptions(s,'a2');
 const plan=[...walk,...jump].find(p=>p.x===x&&p.y===y);
 const result=executeTrial(s,'a2',plan.steps);
 return {motion:trialMotion(s,'a2',result,{dx:0,dy:0}),s:result.state};
}
test('스트라이더는 경유 칸까지 이동한 다음 별도 도약으로 착지한다',()=>{
 const {motion,s}=go(factoryBattle(),8,5);
 assert.deepEqual(motion.legs.map(l=>l.jump),[false,true]);
 const [walk,jump]=motion.legs;
 assert.equal(jump.ms,680);
 assert.deepEqual(jump.path[0],{x:5,y:5});
 for(const view of ['flat','angled']){
  const projection=boardProjection(s,view,.633333);
  const frames=projectFlight(motion,projection);
  assert.ok(frames.filter(p=>p.offset<=walk.ms/motion.duration).every(p=>p.lift===0));
  assert.ok(Math.max(...frames.map(p=>p.lift))>=80);
  const end=frames.at(-1);
  assert.equal(end.offset,1);
  assert.ok(Math.abs(end.lift)<1e-6);
  assert.equal(end.x,projection.point({x:8,y:5}).x);
 }
});
test('착지 변경은 이전 착지점에서 시작하고 출발점으로 되감지 않는다',()=>{
 const {s}=go(factoryBattle(),8,5);
 const next=go(s,7,6);
 assert.equal(next.motion.legs.length,1);
 assert.deepEqual(next.motion.legs[0].path,[{x:8,y:5},{x:7,y:6}]);
 const far=go(s,7,0);
 assert.ok(far.motion.legs.at(-1).jump);
 assert.ok(far.motion.legs.every(l=>l.jump||l.path.every((p,i,a)=>!i||Math.abs(p.x-a[i-1].x)+Math.abs(p.y-a[i-1].y)===1)));
 assert.equal(next.s.units.a2.acted,false);
});
