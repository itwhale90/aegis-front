import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initial,flankDrill} from '../../core/maps/stages.mjs';
import {apply,shot,reachable,traceBeam,startSide,undoMove,beamDamage,moveOptions,executeTravel} from '../../core/battle/rules.mjs';
import {approachPlan,shieldForecast} from '../../core/battle/planning.mjs';
import {threatAt,threatPreview} from '../../web/src/render/threats.mjs';
import {enemyTurn} from '../../core/battle/ai.mjs';
import {load,save,valid,SAVE_KEY,BACKUP_KEY} from '../../core/battle/storage.mjs';

test('기동기는 인접 근접 전용이고 엄폐를 무시하되 방어 중인 방패에는 피해가 감소한다',()=>{
 const s=initial();Object.assign(s.units.a2,{x:6,y:2});Object.assign(s.units.e2,{x:7,y:2,guarding:true});
 assert.equal(shot(s,'a2','e2').damage,2);s.units.e2.guarding=false;assert.equal(shot(s,'a2','e2').damage,3);
 s.units.a2.x=5;assert.equal(shot(s,'a2','e2'),null);
});
test('일반 이동 후 도약과 근접 공격이 가능하며 도약은 한 번만 쓴다',()=>{
 let s=flankDrill();const moved=apply(s,{id:'a2',type:'move',x:8,y:3}).state;
 assert.equal(apply(moved,{id:'a2',type:'attack',target:'e4'}).state.units.e4.hp,2);
 assert.notEqual(apply(moved,{id:'a2',type:'jump',x:9,y:4}).state,moved);
 assert.ok(apply(undoMove(moved,'a2').state,{id:'a2',type:'jump',x:9,y:4}).events.length);
 s=apply(s,{id:'a2',type:'jump',x:9,y:4}).state;
 assert.equal(s.units.a2.acted,false);assert.deepEqual(moveOptions(s,'a2'),[]);assert.deepEqual(reachable(s,'a2',true),[]);
 assert.equal(apply(s,{id:'a2',type:'move',x:10,y:3}).state,s);
 const hit=apply(s,{id:'a2',type:'attack',target:'e1'});assert.equal(hit.state.units.e1.hp,1);assert.equal(hit.events[0].kind,'melee');
 assert.equal(apply(hit.state,{id:'a2',type:'attack',target:'e1'}).state,hit.state);
});
test('기존 저장의 감속은 도약도 줄여 침투를 막고 아군 턴에 이동권이 복구된다',()=>{
 let s=initial();s.units.a2.slow=2;assert.ok(reachable(s,'a2',true).every(p=>Math.abs(p.x-2)+Math.abs(p.y-6)<=1));
 assert.equal(apply(s,{id:'a2',type:'jump',x:4,y:6}).state,s);
 s=enemyTurn(s).state;assert.equal(s.units.a2.slow,0);
});
test('방패는 기본 빔 피해를 받고 방향과 무관하게 차단하며 방어는 피해를 줄인다',()=>{
 let s=initial();s.phase='enemy';let r=apply(s,{id:'e1',type:'beam',dir:'W'},true);assert.equal(r.state.units.a1.hp,5);assert.equal(r.state.units.a4.hp,4);
 s=initial();s.units.a1.facing='N';assert.equal(traceBeam(s,'e1','W').stop.id,'a1');
 const guarded=apply(s,{id:'a1',type:'shield'}).state;assert.equal(guarded.units.a1.guarding,true);assert.equal(traceBeam(guarded,'e1','W').hits.find(h=>h.id==='a1').damage,2);
 const moved=apply(s,{id:'a1',type:'move',x:3,y:4}).state;assert.equal(traceBeam(moved,'e1','W').stop.id,'a1');assert.deepEqual(undoMove(moved,'a1').state.units.a1,s.units.a1);
});test('포격기는 이동 빔 2, 제자리 한 턴 이후 3이며 이동 취소로 준비를 복원한다',()=>{
 let s=initial();assert.equal(beamDamage(s.units.a4),3);
 const moved=apply(s,{id:'a4',type:'move',x:0,y:4}).state;assert.equal(beamDamage(moved.units.a4),2);
 assert.equal(beamDamage(undoMove(moved,'a4').state.units.a4),3);
 const p=traceBeam(moved,'a4','E'),fired=apply(moved,{id:'a4',type:'beam',dir:'E'});
 assert.deepEqual(fired.events[0].hits,p.hits);assert.equal(fired.state.units.a1.hp,6);
 s=startSide(fired.state,'ally');assert.equal(beamDamage(s.units.a4),2);
 s=apply(s,{id:'a4',type:'wait'}).state;s=startSide(s,'ally');assert.equal(beamDamage(s.units.a4),3);
});
test('근접 도약 자동 접근은 사전 위험·곡선 경로에 쓸 위치와 실제 이동을 공유한다',()=>{
 const s=flankDrill(),raw=JSON.stringify(s),p=approachPlan(s,'a2','e1');assert.equal(p.moveType,'jump');
 assert.ok(p.steps.some(v=>v.type==='jump'));assert.equal(threatPreview(s,{hover:{x:10,y:4}}).approach.moveType,'jump');
 const n=executeTravel(s,'a2',p.steps).state;assert.ok(shot(n,'a2','e1'));assert.equal(JSON.stringify(s),raw);
 const risk=threatAt(s,'a2',p,p.steps);assert.equal(risk.beamCount,p.beamCount);
});
test('돌파 훈련에서 정면은 막히고 지원 사격 → 도약 → 근접으로 포격기를 격파한다',()=>{
 let s=flankDrill();assert.equal(traceBeam(s,'a4','E').stop.id,'a1');
 s=apply(s,{id:'a3',type:'move',x:7,y:3}).state;s=apply(s,{id:'a3',type:'attack',target:'e1'}).state;assert.equal(s.units.e1.hp,2);
 s=apply(s,{id:'a2',type:'jump',x:9,y:4}).state;s=apply(s,{id:'a2',type:'attack',target:'e1'}).state;
 assert.equal(s.units.e1.hp,0);assert.equal(s.units.e2.hp,6);assert.equal(s.units.a2.acted,true);
 s=enemyTurn(s).state;assert.ok(s.units.a2.hp>0);assert.equal(s.units.e1.hp,0);
});
test('구버전 저장은 원본 백업·체력 비율·행동·위치를 유지하고 두 번째 로딩은 불변이다',()=>{
 const old=initial();old.version=1;old.units.a2.hp=11;old.units.a4.hp=12;old.units.e1.hp=24;
 for(const u of Object.values(old.units)){delete u.facing;delete u.charged;}old.units.a2.acted=true;
 const raw=JSON.stringify(old),map=new Map([[SAVE_KEY,raw]]),storage={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)};
 const r=load(storage);assert.ok(r.note);assert.equal(r.warning,undefined);assert.equal(map.get(BACKUP_KEY),raw);assert.equal(map.get(SAVE_KEY),raw);
 assert.equal(r.state.version,7);assert.equal(r.state.units.a2.hp,3);assert.equal(r.state.units.a4.hp,2);assert.equal(r.state.units.e1.hp,4);
 assert.equal(r.state.units.a2.acted,true);assert.equal(valid(r.state),true);save(storage,r.state);assert.deepEqual(load(storage).state,r.state);
 const failed=load({getItem:k=>k===SAVE_KEY?raw:null,setItem:()=>{throw Error('full');}});assert.ok(failed.warning);assert.equal(failed.state.version,7);
});
test('도약 후 새로고침은 공격권과 이동 사용을 보존하고 점령은 행동·턴 종료로 확정한다',()=>{
 let s=initial();s.units.e1.hp=0;Object.assign(s.units.a2,{x:9,y:4});s=apply(s,{id:'a2',type:'jump',x:10,y:4}).state;
 assert.equal(s.outcome,null);assert.equal(valid(s),true);
 const restored=load({getItem:()=>JSON.stringify(s)}).state;assert.equal(restored.units.a2.acted,false);assert.deepEqual(moveOptions(restored,'a2'),[]);
 assert.equal(apply(restored,{id:'a2',type:'wait'}).state.outcome,'victory');assert.equal(enemyTurn(restored).state.outcome,'victory');
});
test('적 기동기는 일반 이동이 막혀도 도약 후 인접 공격할 수 있어 위험 표시에 포함된다',()=>{
 const s=initial();for(const u of Object.values(s.units))u.hp=0;
 Object.assign(s.units.a3,{hp:6,x:6,y:4});Object.assign(s.units.e4,{hp:5,x:4,y:4});
 Object.assign(s.units.e2,{hp:6,x:5,y:4});Object.assign(s.units.e3,{hp:6,x:4,y:3});Object.assign(s.units.e5,{hp:6,x:4,y:5});
 // 같은 진영은 통과할 수 있으므로 상대 진영이 퇴로를 막은 상황으로 만든다.
 for(const id of ['e2','e3','e5'])s.units[id].team='ally';
 for(const p of reachable(s,'e4')){const n=structuredClone(s);Object.assign(n.units.e4,p);assert.equal(shot(n,'e4','a3'),null);}
 const risk=threatAt(s,'a3',{x:6,y:4}),threat=risk.ordinary.find(t=>t.sourceId==='e4');assert.equal(threat.moveType,'jump');
 let n=startSide(s,'enemy');n=apply(n,{id:'e4',type:'jump',...threat.origin},true).state;
 assert.equal(apply(n,{id:'e4',type:'attack',target:'a3'},true).state.units.a3.hp,3);
});
test('구버전 임시 이동의 방향·준비 상태를 변환해 취소 후 원래 준비를 복원한다',()=>{
 const old=apply(initial(),{id:'a4',type:'move',x:0,y:4}).state;old.version=1;
 for(const u of Object.values(old.units)){delete u.facing;delete u.charged;}delete old.pendingMove.origin.facing;delete old.pendingMove.origin.charged;
 const memory=new Map([[SAVE_KEY,JSON.stringify(old)]]),storage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)};
 const r=load(storage);assert.equal(valid(r.state),true);assert.equal(r.state.units.a4.facing,'W');assert.equal(beamDamage(undoMove(r.state,'a4').state.units.a4),3);
});
