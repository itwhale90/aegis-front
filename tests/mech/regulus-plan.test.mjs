import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {drawing} from '../../mechs/05-regulus/06-production/drawing.mjs';
import {measurements,plan} from '../../mechs/05-regulus/06-production/plan.mjs';
const read=name=>readFileSync(new URL('../../mechs/05-regulus/02-blueprint/'+name,import.meta.url),'utf8').replace(/^\uFEFF/,'');
const data=JSON.parse(read('dimensions.json'));
test('레귤루스 정면과 측면의 회전축과 추진구 높이를 일치시킨다',()=>{
 const {points,raw}=plan(data);
 assert.equal(points.crown.Y,100);
 assert.equal(points.toe.Y,0);
 const svg=drawing(data);
 for(const q of Object.values(points)){
  if(['crest','toe','crown','packTop'].includes(q.id))continue;
  const ys=Array.from(svg.matchAll(new RegExp('data-id="'+q.id+'" cx="[^"]+" cy="([^"]+)"','g')),m=>+m[1]);
  assert.equal(ys.length,q.x?3:2);
  assert.equal(new Set(ys).size,1);
 }
 for(const id of ['booster','nozzle','knee']){
  const q=points[id];
  assert.ok(Math.abs(raw(q.t)-q.y)>5);
 }
});
test('레귤루스 배포 도면과 치수 파일은 기준 좌표에서 재현된다',()=>{
 assert.equal(read('blueprint.svg').replaceAll('\r\n','\n'),drawing(data));
 assert.deepEqual(JSON.parse(read('joints.json')),JSON.parse(JSON.stringify(measurements(data),(_,n)=>typeof n==='number'?+n.toFixed(4):n)));
});
