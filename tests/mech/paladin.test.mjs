import test from 'node:test';
import assert from 'node:assert/strict';
import {factoryBattle,factoryOperation} from '../../core/maps/stages.mjs';
import {testBattle,template} from '../../core/maps/map-design.mjs';
import {load,save,valid} from '../../core/battle/storage.mjs';
import {attackName} from '../../core/battle/data.mjs';
import {apply,shot,startSide,undoMove,traceBeam,missilePlan} from '../../core/battle/rules.mjs';
import {preview,weaponRange} from '../../core/battle/planning.mjs';
import {enemyForecast,enemyTurn} from '../../core/battle/ai.mjs';
import {threatAt} from '../../core/battle/threat-rules.mjs';
import {roleText} from '../../core/battle/traits.mjs';
import {playStrike} from '../../web/src/mechs/package-field.mjs';

const id='a8',mech='10-paladin';
function restore(s){
 const store={setItem(k,v){this[k]=v},getItem(k){return this[k]}};
 assert.ok(valid(s)&&save(store,s));
 const restored=load(store);
 assert.ok(!restored.warning);
 return restored.state;
}
const move=(s,x,y)=>apply(s,{id,type:'move',x,y}).state;
const attack=s=>apply(s,{id,type:'attack',target:'e4'});
function prepare(){
 const s=factoryOperation();
 s.selected=id;
 return s;
}

test('팔라딘 · 신규 전장과 보관 중인 작전의 명단을 분리하고 병종과 무장을 구분한다',()=>{
 const old=factoryBattle();
 assert.deepEqual(restore(old),old);
 const s=prepare(),u=s.units[id];
 assert.equal(u.mech,mech);
 assert.deepEqual(restore(s),s);
 assert.match(roleText(s,u),/제압 사격.*검방 연계/);
 assert.ok(weaponRange(s,id).every(p=>Math.abs(u.x-p.x)+Math.abs(u.y-p.y)===1));
 assert.equal(shot(s,id,'e4'),null);
 assert.equal(attack(s).state,s);
 assert.ok(!s.units[id].bladeGuard);
});

test('팔라딘 · 이동 재지정과 저장 복원 후 최초 출발점부터 맨해튼 2칸 이상에서만 연격',()=>{
 const s=prepare();
 Object.assign(s.units.a6,{x:1,y:7});
 const trial=restore(move(s,5,6));
 assert.equal(attackName(trial.units[id]),'검방 연격');
 assert.deepEqual(undoMove(trial,id).state.units[id],s.units[id]);
 const near=move(trial,4,7);
 assert.equal(attackName(near.units[id]),'사선 베기');
 const corrupt=structuredClone(near);
 corrupt.units[id].comboReady=true;
 assert.ok(!valid(corrupt));
 for(const [before,expected] of [[near,2],[trial,3]]){
  const snapshot=structuredClone(before);
  const {hit}=preview(before,{dockWeapon:'attack',target:before.units.e4,aimLocked:true});
  assert.deepEqual(before,snapshot);
  assert.equal(hit.damage,expected);
  const {state,events}=attack(before);
  assert.equal(events.length,1);
  assert.equal(events[0].kind,'melee');
  assert.equal(events[0].bonus??0,expected-2);
  assert.equal(state.units.e4.hp,before.units.e4.hp-hit.damage);
  assert.equal(state.units.e4.slow,1);
  assert.equal(state.units[id].bladeGuard,true);
  assert.equal(attack(state).state,state);
 }
});

test('팔라딘 · 건물 파괴에는 연격을 적용하고 대기 및 건물 공격은 1회 보호를 주지 않는다',()=>{
 const s=move(prepare(),5,6);
 assert.ok(!apply(s,{id,type:'wait'}).state.units[id].bladeGuard);
 const near=move(s,3,4);
 const cmd={id,type:'attack',x:2,y:4};
 const plan=preview({...near,selected:id},{dockWeapon:'attack',aimLocked:true,target:cmd});
 const result=apply(near,cmd);
 assert.deepEqual(result.events[0].structures,plan.structures);
 assert.equal(result.state.buildingHp['2,4'],0);
 assert.ok(!result.state.units[id].bladeGuard);
});

test('팔라딘 · 1회 수비는 다음 자기 턴에 만료하며, 0 피해도 소모하고 관통·곡사에는 사용하지 않는다',()=>{
 const s=restore(attack(move(prepare(),5,6)).state);
 const turn=startSide(s,'enemy');
 assert.ok(!startSide(turn,'ally').units[id].bladeGuard);
 assert.equal(traceBeam(turn,'e1','W').hits.find(h=>h.id===id).damage,3);
 Object.assign(turn.units.e3,{type:'tempest',x:6,y:6});
 // Rampart is adjacent, so a clustered salvo deals the full 4 on the center cell.
 assert.equal(missilePlan(turn,'e3',turn.units[id]).hits.find(h=>h.id===id).damage,4);
 Object.assign(turn.units.e1,{x:7,y:6});
 const hit=shot(turn,'e1',id);
 assert.equal(hit.damage,0);
 assert.ok(hit.parried&&turn.units[id].bladeGuard);
 const r=apply(turn,{type:'attack',id:'e1',target:id},true);
 assert.ok(r.events[0].parried);
 assert.equal(r.state.units[id].hp,turn.units[id].hp);
 assert.ok(!r.state.units[id].bladeGuard);
 assert.equal(shot(r.state,'e3',id).damage,2);
 const second=apply(r.state,{type:'attack',id:'e3',target:id},true);
 assert.equal(second.state.units[id].hp,turn.units[id].hp-2);
});

test('팔라딘 · 적 편성 시 에디터 왕복, 위협 예측과 AI 실전 연격의 피해가 같다',()=>{
 const d=template();
 d.positions={a1:{x:8,y:6,type:'line',team:'ally'},e1:{x:5,y:6,type:'line',team:'enemy',mech}};
 const s=testBattle(JSON.parse(JSON.stringify(d)));
 const risk=threatAt(s,'a1',s.units.a1);
 assert.equal(risk.ordinary[0].damage,3);
 const forecast=enemyForecast(s).get('a1');
 const {events,state}=enemyTurn(s);
 assert.equal(events.at(-1).bonus,1);
 assert.equal(forecast.loss,s.units.a1.hp-state.units.a1.hp);
 assert.equal(forecast.loss,3);
 assert.ok(state.units.e1.bladeGuard);
});

test('팔라딘 · 느린 화면에서도 방패·올려베기·내려베기 접점을 순서대로 그리고 최종 피해만 한 번 처리한다',async()=>{
 const prior=globalThis.requestAnimationFrame;
 globalThis.requestAnimationFrame=callback=>callback(performance.now()+3000);
 const poses=[],effects=[];
 try{
  const clip={duration:2,peak:.7,contacts:[.2,.425,.7]};
  await playStrike(clip,t=>poses.push(t),()=>effects.push('hit'),()=>effects.push('swing'),1,i=>effects.push(i));
  assert.deepEqual(poses,[.2,.425,.7,1]);
  assert.deepEqual(effects,[0,1,'swing','hit']);
 }finally{
  if(prior)globalThis.requestAnimationFrame=prior;
  else delete globalThis.requestAnimationFrame;
 }
});
