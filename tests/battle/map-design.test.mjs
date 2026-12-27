import test from 'node:test';
import assert from 'node:assert/strict';
import {template,checkDesign,testBattle,readDesign,resizeDesign} from '../../core/maps/map-design.mjs';
import {factoryBattle,relayBattle,terrain,elevationAt,mapOf} from '../../core/maps/stages.mjs';
import {apply,reachable} from '../../core/battle/rules.mjs';
import {openBattle,battleSlot} from '../../core/battle/battle-entry.mjs';
import {save,SAVE_KEY} from '../../core/battle/storage.mjs';

test('편집본을 전장에 복사하고 점령 판정과 재도전을 분리한다',()=>{
 const d=template();d.tiles[0][0]='wreck';d.heights[0][0]=3;
 d.positions.a1.x=5;d.positions.e4.x=6;d.objective={x:6,y:6};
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

test('이전 편집본의 이동한 좌표를 보존하고 진영과 종류를 복원한다',()=>{
 const d=template();d.version=1;d.positions.a1.x=5;
 for(const p of Object.values(d.positions)){delete p.type;delete p.team;}
 const migrated=readDesign(d);
 assert.equal(migrated.positions.a1.type,'shield');
 assert.equal(migrated.positions.a1.x,5);
 assert.equal(migrated.positions.e8.team,'enemy');
 assert.equal(d.version,1);
});
test('비정방형 확장과 축소에서 배치와 지형을 보존하고 빈칸 부족 시 취소한다',()=>{
 const d=template(),large=resizeDesign(d,24,15).design;
 assert.equal(large.tiles[14][23],'floor');assert.equal(large.heights[0][4],1);
 const small=resizeDesign(large,8,7);
 assert.ok(small.moved>0);
 const s=testBattle(small.design);
 assert.equal(mapOf(s).width,8);assert.equal(mapOf(s).height,7);
 assert.equal(Object.keys(s.units).length,13);assert.ok(s.objective.x<8);
 assert.equal(d.objective.x,14);
 assert.throws(()=>resizeDesign(d,41,10));
 large.tiles[0].fill('wreck');
 assert.throws(()=>resizeDesign(large,4,4),/빈칸/);
 assert.equal(large.tiles.length,15);
});
test('첫 아군 없이 편성하고 양 진영의 기체 능력과 방향을 적용한다',()=>{
 const d=template();d.positions={a8:{team:'ally',type:'line',x:0,y:0},e12:{team:'enemy',type:'tempest',x:1,y:0},e13:{team:'enemy',type:'shield',x:2,y:0}};
 const s=testBattle(d);
 assert.equal(s.selected,'a8');assert.equal(s.units.e12.facing,'W');
 assert.equal(s.units.e12.hp,5);assert.equal(s.units.e13.shieldHp,2);
 assert.equal(mapOf(s).unitCount,3);
 delete d.positions.a8;checkDesign(d);assert.throws(()=>testBattle(d),/아군/);
});
