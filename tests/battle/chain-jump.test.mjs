import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initial} from '../../core/maps/stages.mjs';
import {apply,reachable,shot,traceBeam,startSide,travelPlans,executeTravel,executeTrial,trialOptions,undoMove} from '../../core/battle/rules.mjs';
import {threatAt} from '../../web/src/render/threats.mjs';
import {load,SAVE_KEY,valid} from '../../core/battle/storage.mjs';

test('이동 후 도약은 현재 위치의 3칸 범위이며 도약·일반 이동을 더 반복하지 못한다',()=>{
 let s=apply(initial(),{id:'a2',type:'move',x:4,y:6}).state;
 assert.ok(reachable(s,'a2',true).some(p=>p.x===7&&p.y===6));
 const raw=JSON.stringify(s);reachable(s,'a2',true);assert.equal(JSON.stringify(s),raw);
 s=apply(s,{id:'a2',type:'jump',x:7,y:6}).state;assert.equal(s.units.a2.acted,false);
 assert.equal(apply(s,{id:'a2',type:'jump',x:9,y:6}).state,s);assert.equal(apply(s,{id:'a2',type:'move',x:7,y:7}).state,s);
 assert.ok(reachable(startSide(s,'ally'),'a2',true).length>0);
});
test('실전 임시 도약은 저장 후에도 원래 이동 범위로 재지정하거나 취소할 수 있다',()=>{
 const start=initial();
 const result=executeTrial(start,'a2',[{type:'move',x:4,y:6},{type:'jump',x:7,y:6}]);
 assert.equal(result.state.pendingMove.jump,true);assert.equal(result.state.units.a2.acted,false);
 const stored=load({getItem:key=>key===SAVE_KEY?JSON.stringify(result.state):null}).state;
 const option=trialOptions(stored,'a2').walk.find(p=>p.x===3&&p.y===6);
 const revised=executeTrial(stored,'a2',option.steps);
 assert.deepEqual(revised.events.map(e=>e.kind),['jump','move','move']);
 assert.equal(revised.state.units.a2.travel,undefined);
 assert.deepEqual(undoMove(revised.state,'a2').state.units.a2,start.units.a2);
 const done=apply(stored,{id:'a2',type:'wait'}).state;
 assert.equal(done.units.a2.x,7);assert.equal(done.units.a2.acted,true);assert.equal(done.pendingMove,undefined);
});
test('적의 이동+도약+근접 위협은 일반 이동 또는 도약만으로 닿지 않는 칸까지 표시한다',()=>{
 const s=initial();for(const u of Object.values(s.units))u.hp=0;
 Object.assign(s.units.a3,{x:9,y:4,hp:6});Object.assign(s.units.e4,{x:0,y:4,hp:5});
 for(const p of [...reachable(s,'e4'),...reachable(s,'e4',true)]){const n=structuredClone(s);Object.assign(n.units.e4,p);assert.equal(shot(n,'e4','a3'),null);}
 const risk=threatAt(s,'a3',{x:9,y:4}),t=risk.ordinary.find(v=>v.sourceId==='e4');assert.equal(t.steps.length,2);
 const n=executeTravel(startSide(s,'enemy'),'e4',t.steps).state;
 assert.equal(apply(n,{id:'e4',type:'attack',target:'a3'},true).state.units.a3.hp,3);
});
test('방패는 네 방향 빔을 체력으로 막고 옆으로 비키면 보호가 사라진다',()=>{
 for(const [dir,x,y,bx,by,tx,ty] of [['E',1,4,3,4,4,4],['W',4,4,3,4,2,4],['N',3,4,3,3,3,2],['S',3,2,3,3,3,4]]){
  const s=initial();for(const u of Object.values(s.units))u.hp=0;
  Object.assign(s.units.a4,{hp:4,x,y});Object.assign(s.units.e2,{hp:6,x:bx,y:by,facing:dir});Object.assign(s.units.e3,{hp:6,x:tx,y:ty});
  const p=traceBeam(s,'a4',dir);assert.equal(p.stop.id,'e2');assert.equal(p.hits[0].damage,3);
  const n=apply(s,{id:'a4',type:'beam',dir}).state;assert.equal(n.units.e2.hp,5);assert.equal(n.units.e3.hp,6);
 }
 const s=initial();s.units.a1.y=5;assert.ok(traceBeam(s,'e1','W').hits.some(h=>h.id==='a4'));
});
test('형식 2 이동 중 저장을 원본 백업하고 체력·준비·이동 취소를 보존한다',()=>{
 const old=apply(initial(),{id:'a2',type:'move',x:4,y:6}).state;old.version=2;old.units.a2.hp=7;
 for(const u of Object.values(old.units))delete u.guarding;old.units.a1.shield={dir:'W',charge:2};
 const raw=JSON.stringify(old),m=new Map([[SAVE_KEY,raw]]),storage={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)},r=load(storage);
 assert.equal(m.get('aegis-front:backup:rules-v2'),raw);assert.equal(m.get(SAVE_KEY),raw);assert.equal(r.state.version,7);assert.equal(r.state.units.a2.hp,2);assert.equal(r.state.units.a1.guarding,true);assert.equal(valid(r.state),true);
 assert.ok(reachable(r.state,'a2',true).length);assert.deepEqual(r.state.pendingMove.path,old.pendingMove.path);
});
test('복합 이동 계획의 뒤쪽 명령이 불법이면 일부 이동도 확정되지 않는다',()=>{
 const s=initial(),raw=JSON.stringify(s),r=executeTravel(s,'a2',[{type:'move',x:4,y:6},{type:'jump',x:11,y:0}]);
 assert.equal(r.state,s);assert.deepEqual(r.events,[]);assert.equal(JSON.stringify(s),raw);
});
