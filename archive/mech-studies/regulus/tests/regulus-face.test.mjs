import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../assets/three/three.module.min.js';
import {loadModel,exposure} from '../scripts/regulus-visibility.mjs';
const models=await Promise.all(['r1','r2','r3','r4','r5','r6'].map(loadModel));
const at=(m,n)=>m.getObjectByName(n).getWorldPosition(new Vector3());
test('레귤루스 얼굴 비교 · 목만 후퇴하고 어깨·골반·손·다리 기준점은 동일하다',()=>{
 for(const m of models.slice(1)){
  for(const name of ['waist','shoulderL','shoulderR','gripR','hipL','kneeR','toeL','boosterL']){
   assert.ok(at(m,name).distanceTo(at(models[0],name))<.0001,name);
  }
  assert.ok(Math.abs(at(models[0],'neck').z-at(m,'neck').z-2.2)<.0001);
 }
});
test('레귤루스 R4 · 양쪽 사선과 측면에서 렌즈가 보이고 단순 축소보다 투영 면적이 넓다',()=>{
 for(const angle of [0,35,-35,90,-90]){
  const r4=exposure(models[3],angle,.2);
  assert.ok(r4.visible>0&&r4.visible/r4.total>.94);
  assert.ok(r4.visible>exposure(models[1],angle,.2).visible);
  if(Math.abs(angle)===90)assert.ok(r4.visible>exposure(models[2],angle,.2).visible);
 }
});

test('레귤루스 R5·R6 · 몸체는 R4 그대로이고 겉장갑을 빼면 투구가 일치한다',()=>{
 const parts=(m,head)=>{
  const entries=[];
  m.traverse(o=>{
   if(!o.isMesh||(o.parent.name==='neck')!==head||o.name.startsWith('Armor_Layer'))return;
   entries.push([o.name,o.matrixWorld.elements,o.geometry.attributes.position.array]);
  });
  return entries.sort(([a],[b])=>a.localeCompare(b));
 };
 for(const m of models.slice(4))assert.deepEqual(parts(m,false),parts(models[3],false));
 assert.deepEqual(parts(models[4],true),parts(models[5],true));
 const outer=models[5].getObjectByName('neck').children.filter(o=>o.name.startsWith('Armor_Layer'));
 assert.ok(outer.length>=12);
});
test('레귤루스 R5·R6 · 양쪽 사선과 측면에서 렌즈 노출과 보이는 면적을 모두 유지한다',()=>{
 for(const angle of [0,35,-35,60,-60,90,-90]){
  const baseline=exposure(models[3],angle,.2);
  for(const m of models.slice(4)){
   const {total,visible}=exposure(m,angle,.2);
   assert.ok(visible/total>(Math.abs(angle)===60 ? .89 : .97),String(angle));
   assert.ok(visible>baseline.visible*.9,String(angle));
  }
 }
});

test('레귤루스 R8 · 앞뿔의 깊이와 띠 위치를 분리하고 R6 관절과 바이저 노출을 유지한다',async()=>{
 const r8=await loadModel('r8'),r6=models[5];
 r6.traverse(o=>{
  if(!o.isMesh&&o.name&&o!==r6)assert.ok(at(r8,o.name).distanceTo(at(r6,o.name))<.0001,o.name);
 });
 const bounds=name=>{
  const ob=r8.getObjectByName('Armor_'+name);
  assert.equal(ob.parent.name,'neck');
  ob.geometry.computeBoundingBox();
  return ob.geometry.boundingBox.clone().applyMatrix4(ob.matrixWorld);
 };
 const fore=bounds('SpireFore'),band=bounds('SpireBand'),rear=bounds('Spire');
 assert.ok(fore.max.y<rear.max.y&&fore.max.y>110);
 assert.ok(fore.getCenter(new Vector3()).z>rear.getCenter(new Vector3()).z+3);
 assert.ok(band.max.y>fore.min.y&&band.max.y<fore.max.y-10&&band.max.z>fore.max.z);
 for(const angle of [0,35,-35,60,-60,90,-90]){
  const before=exposure(r6,angle,.2),after=exposure(r8,angle,.2);
  assert.ok(after.visible>=before.visible*.99,String(angle));
 }
});
