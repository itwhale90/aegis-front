import test from 'node:test';
import assert from 'node:assert/strict';
import {edges,paintGround,structures} from '../../core/maps/tile-links.mjs';
import {template,readDesign} from '../../core/maps/map-design.mjs';
import {solid} from '../../core/maps/industrial.mjs';

test('도로의 교차로는 같은 높이로 맞닿은 방향만 연결한다',()=>{
 const map=template();
 for(const [x,y] of [[1,1],[0,1],[1,0],[2,1],[1,2]])paintGround(map,x,y,'road');
 const links=()=>edges(map,1,1).map(e=>e.road);
 assert.deepEqual(links(),[true,true,true,true]);
 map.heights[0][1]=1;
 paintGround(map,0,1,'floor');
 assert.deepEqual(links(),[false,true,true,false]);
});
test('고지는 옆 높이를 이어받고 계단과 접한 면에는 턱을 두지 않는다',()=>{
 const map=template();
 paintGround(map,0,0,'high');
 assert.equal(map.heights[0][0],2);
 map.heights[0][0]=3;
 paintGround(map,1,0,'high');
 paintGround(map,0,1,'stairs');
 assert.equal(map.heights[0][1],3);
 assert.deepEqual(edges(map,0,0).map(e=>e.lip),[true,false,false,true]);
 paintGround(map,1,0,'floor');
 assert.equal(edges(map,0,0)[1].drop,3);
});
test('건물은 모두 진입을 막고 새 지형을 저장하고 읽을 수 있다',()=>{
 const map=template();
 for(const kind of structures){
  assert.ok(solid(kind));
  map.tiles[6][4]=kind;
  assert.throws(()=>readDesign(map));
 }
 const original=template();
 assert.deepEqual(readDesign(JSON.parse(JSON.stringify(original))),original);
});
