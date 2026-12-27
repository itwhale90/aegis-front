import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rangeOutline} from '../../web/src/render/range-outline.mjs';
import {boardProjection} from '../../web/src/camera/board-projection.mjs';
import {relayBattle} from '../../core/maps/stages.mjs';

const flat=boardProjection(relayBattle(),'flat');
const edges=d=>d.split('M').slice(1);
test('서로 붙은 칸 사이에는 선을 그리지 않고 공격선만 안쪽으로 옮긴다',()=>{
 const cells=new Set(['0,0','1,0']);
 const path=edges(rangeOutline(cells,flat,10));
 assert.equal(path.length,6);
 assert.ok(path.includes('10,10L80,10'));
 assert.ok(path.includes('80,10L150,10'));
 assert.ok(!path.some(line=>line.includes('80,10L80,70')));
 assert.notEqual(rangeOutline(cells,flat),rangeOutline(cells,flat,10));
});
test('도약 전용 경계는 일반 이동과 겹치는 변을 제외한다',()=>{
 const walk=new Set(['0,0']);
 const d=rangeOutline(new Set(['0,0','1,0']),flat,0,walk);
 assert.equal(edges(d).length,3);
 assert.equal(rangeOutline(walk,flat,0,walk),'');
});
test('회전 시 단차 양끝을 이어 닫힌 범위를 유지한다',()=>{
 for(let i=0;i<8;i++){
  const projection=boardProjection(relayBattle(),'angled',i/2);
  const path=edges(rangeOutline(new Set(['3,0','4,0']),projection,9));
  assert.equal(path.length,8);
  const points=path.flatMap(line=>line.split('L'));
  for(const p of new Set(points))assert.equal(points.filter(q=>q===p).length,2);
 }
});
