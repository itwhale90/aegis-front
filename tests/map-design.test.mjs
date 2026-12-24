import test from 'node:test';
import assert from 'node:assert/strict';
import {template,checkDesign,testBattle} from '../src/map-design.mjs';
import {factoryBattle,relayBattle,terrain,elevationAt,mapOf} from '../src/stages.mjs';
import {apply,reachable} from '../src/rules.mjs';
import {openBattle,battleSlot} from '../src/battle-entry.mjs';
import {save,SAVE_KEY} from '../src/storage.mjs';

test('편집본을 전장에 복사하고 점령 판정과 재도전을 분리한다',()=>{
 const d=template();d.tiles[0][0]='wreck';d.heights[0][0]=3;
 d.positions.a1={x:5,y:6};d.positions.e4={x:6,y:7};d.objective={x:6,y:6};
 const s=testBattle(d);
 assert.equal(elevationAt(s,0,0),3);
 assert.ok(mapOf(s).buildings.some(b=>b.id==='plant-0-0'));
 assert.equal(terrain(0,0,factoryBattle()),'floor');
 assert.equal(s.units.e4.x,6);
 assert.ok(reachable(s,'a1').some(p=>p.x===6&&p.y===6));
 const moved=apply(s,{type:'move',id:'a1',x:6,y:6}).state;
 assert.equal(apply(moved,{id:'a1',type:'wait'}).state.outcome,'victory');
 assert.equal(testBattle(d).units.a1.x,5);
 assert.equal(d.positions.a1.x,5);
});
test('위험 지형 위 배치, 중복 기체, 잘못된 높이와 저장 버전 차단',()=>{
 for(const mutate of [d=>d.tiles[6][4]='tank',d=>d.tiles[6][14]='fire',d=>d.positions.a2=d.positions.a1,d=>d.heights[1][2]=5,d=>d.version=0]){
  const d=template();mutate(d);assert.throws(()=>checkDesign(d));
 }
});
test('이전 전투를 별도 저장하고 산업단지로 진입한다',()=>{
 const storage={getItem(k){return this[k]??null},setItem(k,v){this[k]=v}};
 const old=relayBattle();old.turn=4;save(storage,old);
 const before=storage[SAVE_KEY],s=openBattle(storage).state;
 assert.equal(s.mapId,'factory');assert.equal(battleSlot(storage,true).getItem(SAVE_KEY),before);
 s.turn=3;save(storage,s);
 assert.equal(openBattle(storage,'resume').state.turn,4);
 assert.equal(openBattle(storage).state.turn,3);
});
test('복사 공간 부족 시 기존 전투를 덮어쓰지 않는다',()=>{
 const raw=JSON.stringify(relayBattle());
 const result=openBattle({getItem:()=>raw,setItem(){throw Error('full')}});
 assert.ok(result.warning);assert.equal(result.state.mapId,'elevation');
});
