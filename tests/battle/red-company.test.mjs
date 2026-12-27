import test from 'node:test';
import assert from 'node:assert/strict';
import {redCompanyDesign} from '../../core/maps/red-company.mjs';
import {redCompanyBattle,factoryOperation,relayBattle} from '../../core/maps/stages.mjs';
import {readDesign} from '../../core/maps/map-design.mjs';
import {battleSlot,openBattle} from '../../core/battle/battle-entry.mjs';
import {valid,save,SAVE_KEY} from '../../core/battle/storage.mjs';
import {mechOf} from '../../core/battle/roster.mjs';
import {classTraits,roleText} from '../../core/battle/traits.mjs';
import {cardBadge} from '../../web/src/ui/class-icons.mjs';
import {prepareOrders} from '../../core/battle/orders.mjs';
import {enemyForecast,enemyTurn} from '../../core/battle/ai.mjs';
import {preview} from '../../core/battle/planning.mjs';
import {apply,executeTrial,trialOptions,undoMove,startSide,healthAfterDamage} from '../../core/battle/rules.mjs';

const field='red-company';
const storage=()=>({getItem(k){return this[k]??null},setItem(k,v){this[k]=v}});
function forecast(s,id,mode,target){
 const before=structuredClone(s);
 const result=preview({...s,selected:id,mode},{target:s.units[target],dir:'E',aimLocked:true});
 assert.deepEqual(s,before);
 return result;
}
function checkHit(s,id,target,kind,damage){
 const {hit}=forecast(s,id,'attack',target);
 assert.equal(hit.damage,damage);
 const cmd={id,type:'attack',target};
 const {state,events}=apply(s,cmd,s.phase==='enemy');
 assert.equal(events.length,1);
 const {from,to,...event}=events[0],{id:targetId,...detail}=hit;
 assert.deepEqual(event,{kind,id,targetId,...detail});
 const victim=state.units[targetId];
 assert.deepEqual({hp:victim.hp,shieldHp:victim.shieldHp},healthAfterDamage(s.units[targetId],damage));
 assert.equal(apply(state,cmd,s.phase==='enemy').state,state);
 return state;
}

test('적색 중대 · 정식 기체 네 기의 병종, 특성, 아이콘과 배치를 확인한다',()=>{
 const s=redCompanyBattle();
 assert.ok(valid(s));
 const {positions}=readDesign(redCompanyDesign());
 assert.equal(Object.keys(s.units).length,8);
 const models=['37-flint','38-crag','39-swift','40-spire'];
 for(const [i,mech] of models.entries()){
  const id='a'+(i+1),unit=s.units[id],model=mechOf(unit);
  assert.equal(positions[id].mech,mech);
  assert.equal(unit.mech,mech);
  assert.equal(model.ability,['precision','repair','skirmish','chain'][i]);
  assert.ok(roleText(s,unit).includes(classTraits[unit.type].trait));
  assert.ok(roleText(s,unit).includes(model.trait));
  assert.ok(cardBadge(unit).includes(model.name));
 }
});

test('플린트 · 제자리 정밀 사격은 3, 이동 후 2, 두 경우 다 제압한다',()=>{
 const s=redCompanyBattle();
 const moved=apply(s,{id:'a1',type:'move',x:3,y:4}).state;
 for(const [before,damage] of [[s,3],[moved,2]]){
  const after=checkHit(before,'a1','e1','shot',damage);
  assert.equal(after.units.e1.slow,1);
  assert.equal(after.units.a1.acted,true);
 }
});

test('크래그 · 방어 시 쉴드를 복구하고 예고된 적 빔을 막아 스위프트를 보호한다',()=>{
 const s=prepareOrders(redCompanyBattle());
 s.units.a2.shieldHp=0;
 const {shield}=forecast(s,'a2','shield');
 assert.deepEqual(shield.protectedIds,['a3']);
 const defended=apply(s,{id:'a2',type:'shield'}).state;
 assert.equal(defended.units.a2.shieldHp,1);
 const {state,events}=apply(startSide(defended,'enemy'),{id:'e4',type:'beam',dir:'W'},true);
 assert.deepEqual(events[0].hits,shield.paths[0].hits);
 assert.deepEqual(events[0].hits,[{id:'a2',damage:2,blocked:true}]);
 assert.equal(state.units.a2.hp,5);
 assert.equal(state.units.a2.shieldHp,0);
 assert.equal(state.units.a3.hp,s.units.a3.hp);
});

test('크래그 · 뒤의 아군을 노린 직사와 제압을 대신 받고 방패로 적을 밀친다',()=>{
 const s=redCompanyBattle();
 Object.assign(s.units.e1,{x:4,y:6});
 const enemy=checkHit(startSide(s,'enemy'),'e1','a3','shot',3);
 assert.equal(enemy.units.a2.slow,1);
 assert.equal(enemy.units.a3.slow,0);
 assert.equal(enemy.units.a3.hp,s.units.a3.hp);
 const after=checkHit(s,'a2','e1','bash',2);
 assert.deepEqual([after.units.e1.x,after.units.e1.y],[5,6]);
});

test('스위프트 · 이동 5와 도약 3을 취소·복원하고 손상된 적을 베어 1칸 이탈한다',()=>{
 const s=redCompanyBattle(),id='a3';
 const plan=trialOptions(s,id).jump.find(p=>p.x===6&&p.y===3);
 const {state,events}=executeTrial(s,id,plan.steps);
 assert.deepEqual(events.map(e=>e.kind),['move','jump']);
 assert.equal(plan.d,8);
 assert.deepEqual(undoMove(state,id).state.units[id],s.units[id]);
 const slot=storage();
 assert.ok(valid(state)&&save(battleSlot(slot,field),state));
 const restored=openBattle(slot,field).state;
 assert.deepEqual(restored,state);
 assert.equal(forecast(restored,id,'attack','e2').hit.damage,3);
 restored.units.e2.hp--;
 const after=checkHit(restored,id,'e2','melee',4);
 assert.ok(after.units.a3.withdraw);
 const exit=apply(after,{id,type:'withdraw',x:5,y:3}).state;
 assert.equal(exit.units.a3.x,5);
 assert.equal(exit.units.a3.acted,true);
});

test('스파이어 · 충전 관통 3→4, 이동 시 2→2, 보조 소총은 단일 1 피해',()=>{
 const s=redCompanyBattle(),id='a4';
 const moved=apply(s,{id,type:'move',x:2,y:2}).state;
 for(const [before,damage] of [[s,[3,4]],[moved,[2,2]]]){
  const {beam}=forecast(before,id,'beam');
  assert.deepEqual(beam.hits.map(h=>h.damage),damage);
  assert.equal(beam.stop.id,'e3');
  const {state,events}=apply(before,{id,type:'beam',dir:'E'});
  assert.deepEqual(events[0].hits,beam.hits);
  assert.equal(state.units.e2.hp,5-damage[0]);
  assert.equal(state.units.e3.hp,8-damage[1]);
  assert.equal(state.units.e3.shieldHp,0);
  assert.equal(state.units.a4.charged,false);
 }
 s.units.e2.x=3;
 const after=checkHit(s,id,'e2','shot',1);
 assert.equal(after.units.e3.shieldHp,2);
});

test('적색 중대 · 기본 작전과 다른 전투의 저장을 건드리지 않고 손상된 기록을 보호한다',()=>{
 const store=storage();
 save(store,factoryOperation());
 save(battleSlot(store,'elevation'),relayBattle());
 const before=[store[SAVE_KEY],battleSlot(store,'resume').getItem(SAVE_KEY)];
 const s=openBattle(store,field).state;
 assert.equal(s.mapId,field);
 const slot=battleSlot(store,field);
 save(slot,apply(s,{id:'a1',type:'wait'}).state);
 assert.equal(openBattle(store,field).state.units.a1.acted,true);
 assert.equal(openBattle(store).state.mapId,'factory');
 assert.equal(openBattle(store,'resume').state.mapId,'elevation');
 slot.setItem(SAVE_KEY,'invalid');
 const result=openBattle(store,field);
 assert.ok(result.warning);
 assert.equal(result.state.mapId,field);
 assert.equal(slot.getItem(SAVE_KEY),'invalid');
 assert.deepEqual([store[SAVE_KEY],battleSlot(store,'resume').getItem(SAVE_KEY)],before);
});

test('적색 중대 · 합동 공격 후 적 턴 예측과 실제 피해가 일치하고 다음 턴에 점령할 수 있다',()=>{
 let s=prepareOrders(redCompanyBattle());
 s=apply(s,{id:'a1',type:'attack',target:'e1'}).state;
 s=apply(s,{id:'a2',type:'shield'}).state;
 s=apply(s,{id:'a4',type:'beam',dir:'E'}).state;
 const plan=trialOptions(s,'a3').jump.find(p=>p.x===6&&p.y===3);
 s=executeTrial(s,'a3',plan.steps).state;
 s=apply(s,{id:'a3',type:'attack',target:'e2'}).state;
 s=apply(s,{id:'a3',type:'withdraw',x:7,y:3}).state;
 const expected=enemyForecast(s),next=enemyTurn(s).state;
 assert.ok(valid(next));
 for(const {id,hp,shieldHp} of Object.values(s.units).filter(u=>u.team==='ally')){
  const after=next.units[id];
  assert.equal(hp+shieldHp-after.hp-after.shieldHp,expected.get(id)?.loss??0);
 }
 const moved=apply(next,{id:'a3',type:'move',...next.objective}).state;
 assert.equal(moved.outcome,null);
 assert.equal(apply(moved,{id:'a3',type:'wait'}).state.outcome,'victory');
});
