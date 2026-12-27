import test from 'node:test';
import assert from 'node:assert/strict';
import {factoryBattle,intactBuildings} from '../../core/maps/stages.mjs';
import {apply,executeTrial,reachable,trialOptions,undoMove,traceBeam} from '../../core/battle/rules.mjs';
import {canFireAt,dockBeamDirection} from '../../core/battle/planning.mjs';
import {valid} from '../../core/battle/storage.mjs';
import {automaticSelection,readyUnits} from '../../core/battle/selection.mjs';
import {projectFlight,trialMotion} from '../../web/src/effects/trial-flight.mjs';
import {boardProjection} from '../../web/src/camera/board-projection.mjs';
import {battleScene} from '../../web/src/render/render.mjs';
import {relayScenery} from '../../web/src/terrain/relay-scenery.mjs';

const at=(x,y)=>p=>p.x===x&&p.y===y;
const scene=(s,ui={})=>battleScene(s,{view:'angled',rotation:0,cellSize:64,dir:'E',...ui},boardProjection(s,'angled'),true).markup;

test('산업단지에서 같은 편을 넘어 이동하고 그 자리에 정지하거나 착지할 수 없다',()=>{
 const s=factoryBattle(),{walk,jump}=trialOptions(s,'a6');
 assert.ok(!walk.some(at(4,6))&&!jump.some(at(4,6)));
 const dest=walk.find(at(5,6)),result=executeTrial(s,'a6',dest.steps);
 assert.deepEqual(result.state.pendingMove.path,[{x:4,y:7},{x:4,y:6},{x:5,y:6}]);
 assert.ok(valid(result.state));
 assert.deepEqual(result.state.units.a1,s.units.a1);
 const motion=trialMotion(s,'a6',result,{dx:0,dy:0});
 assert.equal(motion.legs[0].jump,false);
 const frames=projectFlight(motion,boardProjection(s,'angled'));
 assert.ok(Math.max(...frames.map(p=>p.lift))>=18);
 assert.equal(frames.at(-1).lift,0);
 const back=undoMove(result.state,'a6').state;
 assert.equal(back.units.a6.y,7);
 assert.equal(back.units.a6.acted,false);
 s.units.a1.team='enemy';
 assert.ok(!reachable(s,'a6').some(p=>p.path.some(at(4,6))));
});

test('빈 지면 관통 빔은 앞의 아군 방패가 이동한 뒤에만 뒤의 적을 맞힌다',()=>{
 const s=factoryBattle(),tile={x:3,y:6};
 s.selected='a4';
 assert.equal(canFireAt(s,'a4','beam',tile),false);
 const moved=apply(s,{id:'a1',type:'move',x:4,y:5}).state;
 const n=apply(moved,{id:'a1',type:'wait'}).state;
 n.selected='a4';
 const ui={dockWeapon:'beam',groundAim:true,target:tile,aimLocked:true};
 const dir=dockBeamDirection(n,ui,tile);
 assert.equal(dir,'E');
 assert.ok(canFireAt(n,'a4','beam',tile));
 assert.equal(canFireAt(n,'a4','beam',{x:3,y:5}),false);
 assert.match(scene(n,ui),/HP 4→1/);
 assert.equal(n.units.e1.hp,4);
 const hit=traceBeam(n,'a4',dir).hits.find(h=>h.id==='e1');
 assert.equal(apply(n,{type:'beam',id:'a4',dir}).state.units.e1.hp,4-hit.damage);
});

test('가림 판정은 시점과 이동 후보를 따르며 벽과 지붕은 클릭을 받지 않는다',()=>{
 const s=factoryBattle(),structures=intactBuildings(s);
 const faded=rotation=>relayScenery(boardProjection(s,'angled',rotation),[],[],structures,[{x:1,y:3}]);
 const front=faded(0);
 assert.ok(front.fadedIds.has('plant-2-4'));
 assert.equal(faded(2).fadedIds.has('plant-2-4'),false);
 assert.doesNotMatch(front.art,/data-structure=|pointer-events="all"/);
 assert.equal(relayScenery(boardProjection(s,'angled'),[],[],structures).fadedIds.size,0);
});

test('한 경로의 도약과 화염 피해를 미리 표시하고 확정할 때만 차감한다',()=>{
 const s=factoryBattle(),hover={x:7,y:9};
 const markup=scene(s,{hover});
 assert.match(markup,/data-preview-route/);
 assert.match(markup,/jump-path/);
 assert.match(markup,/data-fire-cost="1"/);
 const plan=trialOptions(s,'a6').jump.find(at(7,9));
 const moved=executeTrial(s,'a6',plan.steps).state;
 assert.equal(moved.units.a6.hp,s.units.a6.hp);
 const end=apply(moved,{id:'a6',type:'wait'}).state;
 assert.equal(end.units.a6.hp,s.units.a6.hp-1);
 assert.equal(end.pendingMove,undefined);
 assert.equal(readyUnits(end).length,5);
 assert.equal(automaticSelection(s,end),'a1');
});

test('방어를 선택하면 피격 전에도 방어막과 상태 표시가 보인다',()=>{
 const s=factoryBattle();s.selected='a1';
 const n=apply(s,{type:'shield',id:'a1'}).state;
 const markup=scene(n);
 assert.match(markup,/class="shield-barrier"/);
 assert.match(markup,/class="guard-badge"/);
 assert.equal(n.units.a1.guarding,true);
 assert.equal(automaticSelection(s,n),'a2');
});
