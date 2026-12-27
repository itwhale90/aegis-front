import test from 'node:test';
import assert from 'node:assert/strict';
import {factoryBattle} from '../../core/maps/stages.mjs';
import {boardProjection} from '../../web/src/camera/board-projection.mjs';
import {trialOptions,executeTrial} from '../../core/battle/rules.mjs';
import {enemyRanges} from '../../core/battle/planning.mjs';
import {threatAt} from '../../core/battle/threat-rules.mjs';
import {battleScene} from '../../web/src/render/render.mjs';
import {projectFlight,trialMotion} from '../../web/src/effects/trial-flight.mjs';
import {beamDelay,defaults,impactMetrics} from '../../web/src/effects/combat-impact.mjs';

test('산업단지의 여섯 기체가 갈 수 있는 모든 칸에서 전체 위협과 이동 후 판정이 일치한다',()=>{
 const s=factoryBattle();
 for(const {id} of Object.values(s.units).filter(u=>u.team==='ally')){
  s.selected=id;
  const {attack}=enemyRanges(s);
  const seen=new Set(),{walk,jump}=trialOptions(s,id);
  for(const p of [...walk,...jump]){
   const cell=p.x+','+p.y;
   if(seen.has(cell))continue;
   seen.add(cell);
   const risk=threatAt(s,id,p,p.steps);
   assert.equal(attack.get(cell)??0,risk.possibleCount+risk.beamCount,id+' '+cell);
  }
  assert.ok(seen.size);
 }
});

test('적 공격권은 전체 외곽선 하나로 표시하고 겹침 횟수는 별도로 보존한다',()=>{
 const s=factoryBattle(),ui={allEnemyRanges:true,view:'angled',rotation:0,cellSize:36,dir:'E'};
 const {markup}=battleScene(s,ui,boardProjection(s,'angled'),true);
 assert.equal(markup.match(/class="enemy-attack-range"/g)?.length,1);
 assert.doesNotMatch(markup,/enemy-move-range|data-attackers/);
 assert.ok(Math.max(...enemyRanges(s).attack.values())>1);
 assert.ok(enemyRanges(s).attack.has('1,8'));
});

test('비행 중 재지정은 화면 위치에서 시작하고 회전해도 목적지에 착지한다',()=>{
 const s=factoryBattle(),id=s.selected;
 function move(state,x,y){
  const p=trialOptions(state,id).walk.find(v=>v.x===x&&v.y===y);
  return executeTrial(state,id,p.steps);
 }
 const a=move(s,6,6).state,b=move(a,5,6),view=boardProjection(a,'angled');
 const start=view.point(a.units[id]),visible=view.point({x:4,y:6});
 const m=trialMotion(a,id,b,{dx:visible.x-start.x,dy:visible.y-start.y},view);
 const [first]=projectFlight(m,view);
 assert.equal(first.x,visible.x);
 assert.equal(first.y,visible.y);
 for(let i=0;i<8;i++){
  const v=boardProjection(a,'angled',i/2),end=projectFlight(m,v).at(-1);
  const goal=v.point(b.state.units[id]);
  assert.ok(Math.hypot(end.x-goal.x,end.y-goal.y)<.001);
 }
 assert.equal(b.state.units[id].acted,false);
 assert.equal(b.state.pendingMove.origin.x,4);
});

test('축소 시 피해 숫자는 화면 기준 최소 14px, 관통 피격은 거리당 24ms',()=>{
 for(const zoom of [.3,.6,1,1.4]){
  const m=impactMetrics(zoom);
  assert.ok(m.font*zoom>=13.99&&m.font*zoom<=19.01);
  assert.ok(m.size>=1&&m.size<=2.45);
 }
 assert.equal(impactMetrics(.3,{...defaults,recoil:0}).recoil,0);
 assert.equal(beamDelay({x:2,y:7},{x:5,y:7}),48);
 assert.equal(beamDelay({x:2,y:7},{x:2,y:6}),0);
});
