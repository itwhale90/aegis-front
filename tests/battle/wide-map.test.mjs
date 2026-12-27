import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DIRS} from '../../core/battle/data.mjs';
import {initial,wideInitial,mapOf,terrain} from '../../core/maps/stages.mjs';
import {apply,inside,reachable,shot,traceBeam} from '../../core/battle/rules.mjs';
import {weaponRange} from '../../core/battle/planning.mjs';
import {valid,load,save,SAVE_KEY} from '../../core/battle/storage.mjs';
import {placeCursorMenu} from '../../web/src/ui/menu-layout.mjs';
import {needsFocus} from '../../core/battle/selection.mjs';

test('광역 전장은 20×15이며 기존 12×9 전장과 지형·목표가 분리된다',()=>{
 const s=wideInitial(),old=initial();assert.equal(mapOf(s).width*mapOf(s).height,300);assert.equal(mapOf(old).width*mapOf(old).height,108);
 assert.deepEqual(s.objective,{x:18,y:7});assert.equal(valid(s),true);assert.equal(terrain(5,3,old),'wreck');assert.equal(terrain(5,3,s),'floor');
 assert.equal(inside(19,14,s),true);assert.equal(inside(20,14,s),false);assert.equal(inside(19,14,old),false);
});
test('중앙 통로·위/아래 우회로의 모든 빈칸은 연결되며 유닛은 잔해에 배치되지 않는다',()=>{
 const s=wideInitial(),m=mapOf(s),seen=new Set(['3,7']),queue=[{x:3,y:7}];
 for(let i=0;i<queue.length;i++)for(const [dx,dy] of Object.values(DIRS)){const x=queue[i].x+dx,y=queue[i].y+dy,k=`${x},${y}`;if(x<0||x>=m.width||y<0||y>=m.height||seen.has(k)||terrain(x,y,s)==='wreck')continue;seen.add(k);queue.push({x,y});}
 assert.equal(seen.size,m.width*m.height-m.terrain.wreck.length);assert.ok(seen.has('18,7'));assert.ok(seen.has('8,2'));assert.ok(seen.has('8,10'));assert.ok(seen.has('13,11'));
 for(const u of Object.values(s.units))assert.notEqual(terrain(u.x,u.y,s),'wreck');
});
test('확장 영역의 이동·사거리·실제 공격과 빔 경계가 같은 맵 크기를 사용한다',()=>{
 const s=wideInitial();Object.assign(s.units.a3,{x:18,y:14});Object.assign(s.units.e5,{x:19,y:14});Object.assign(s.units.a4,{x:17,y:13});
 assert.ok(reachable(s,'a3').some(p=>p.x===19&&p.y===13));assert.ok(weaponRange(s,'a3','attack').some(p=>p.x===19&&p.y===14));
 const hit=shot(s,'a3','e5');assert.equal(apply(s,{id:'a3',type:'attack',target:'e5'}).state.units.e5.hp,6-hit.damage);
 assert.deepEqual(traceBeam(s,'a4','E').cells,[{x:18,y:13},{x:19,y:13}]);
 assert.notEqual(apply(s,{id:'a3',type:'move',x:19,y:13}).state,s);assert.equal(apply(s,{id:'a3',type:'move',x:20,y:14}).state,s);
});
test('형식3 전투를 백업하고 기존 맵·전투 상태·메뉴·카메라를 보존해 형식7로 변환한다',()=>{
 const old=apply(initial(),{id:'a3',type:'move',x:4,y:2}).state;old.version=3;delete old.mapId;old.units.a1.guarding=true;
 old.draft={menu:{kind:'enemy',cell:{x:8,y:2},stage:'choices'},camera:{cellSize:48,left:20,top:60}};
 const raw=JSON.stringify(old),m=new Map([[SAVE_KEY,raw]]),storage={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)},r=load(storage);
 assert.equal(m.get('aegis-front:backup:rules-v3'),raw);assert.equal(m.get(SAVE_KEY),raw);assert.equal(r.state.mapId,'legacy');assert.equal(r.state.version,7);assert.equal(r.state.units.a1.guarding,true);assert.deepEqual(r.state.draft,old.draft);assert.deepEqual(r.state.pendingMove,old.pendingMove);
 save(storage,r.state);assert.deepEqual(load(storage).state,r.state);const wide=wideInitial();save(storage,wide);assert.deepEqual(load(storage).state,wide);
});
test('알 수 없는 맵과 맵에 맞지 않는 목표 저장은 원본을 덮어쓰지 않는다',()=>{
 const s=wideInitial();s.mapId='unknown';const raw=JSON.stringify(s);assert.ok(load({getItem:()=>raw}).warning);s.mapId='wide';s.objective={x:10,y:4};assert.equal(valid(s),false);
});
test('커서 메뉴는 오른쪽 12px을 우선하며 오른쪽 끝에서는 왼쪽으로 뒤집는다',()=>{
 assert.deepEqual(placeCursorMenu({viewport:{width:1440,height:900},width:194,height:150,anchor:{x:400,y:300}}),{x:412,y:300,width:194,height:150});
 const left=placeCursorMenu({viewport:{width:546,height:836},width:194,height:150,anchor:{x:500,y:400}});assert.equal(left.x,294);assert.equal(left.y,400);
 for(const anchor of [{x:0,y:0},{x:546,y:836},{x:1200,y:-30}]){const r=placeCursorMenu({viewport:{width:546,height:836},width:194,height:150,anchor});assert.ok(r.x>=8&&r.y>=8&&r.x+r.width<=538&&r.y+r.height<=828);}
});
test('페이지 안에 있어도 전장 스크롤 영역에 가려진 선택 기체만 초점 이동이 필요하다',()=>{
 const viewport={x:20,y:160,width:900,height:500};assert.equal(needsFocus({x:30,y:170,width:40,height:40},viewport),false);assert.equal(needsFocus({x:30,y:650,width:40,height:40},viewport),true);
});

for(const [version,oldHp,newHp] of [[4,13,3],[5,7,6],[6,6,6]])test(`형식${version} 광역전은 원본을 백업하고 체력 및 이동 상태를 보존한다`,()=>{
 const old=apply(wideInitial(),{id:'a3',type:'move',x:3,y:6}).state;
 old.version=version;old.selected='a3';old.mode='suppress';old.units.a1.hp=version===6?7:6;delete old.units.a1.shieldHp;old.units.a3.hp=oldHp;old.units.e1.hp=0;
 const raw=JSON.stringify(old),m=new Map([[SAVE_KEY,raw]]);
 const storage={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)},r=load(storage);
 assert.equal(m.get(`aegis-front:backup:rules-v${version}`),raw);
 assert.equal(m.get(SAVE_KEY),raw);assert.equal(r.state.version,7);
 assert.equal(r.state.mapId,'wide');assert.equal(r.state.mode,'attack');
 if(version===6){assert.equal(r.state.units.a1.hp,6);assert.equal(r.state.units.a1.shieldHp,1);}
 assert.equal(r.state.units.a3.hp,newHp);assert.equal(r.state.units.e1.hp,0);
 assert.deepEqual(r.state.pendingMove,old.pendingMove);
 save(storage,r.state);assert.deepEqual(load(storage).state,r.state);
});
