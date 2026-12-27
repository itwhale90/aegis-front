import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLibrary} from '../../tools/foundry/core.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {compileModel} from '../../scripts/mech/mech-presentation.mjs';
const lib=await loadLibrary();
const [flint,crag,swift,spire]=lib.units;
const recipe=()=>structuredClone(flint.recipe);

test('기본 7부위는 전체 17개 영역을 한 번씩 포함하고 전용 결합부를 유지한다',()=>{
 assert.equal(lib.groups.length,7);
 assert.deepEqual(lib.groups.flatMap(g=>g.members).sort(),lib.slots.map(s=>s.id).sort());
 for(const unit of lib.units)for(const {id} of lib.groups){
  const {choices,members,fixed,current}=lib.groupChoices(unit.recipe,id);
  assert.equal(current,unit.key);
  for(const {id:key} of choices){
   const next=lib.equipGroup(unit.recipe,id,key);
   for(const slot of members)assert.equal(next.parts[slot],key);
   for(const slot of fixed)assert.equal(next.parts[slot],unit.key);
   assert.equal(lib.groupChoices(next,id).current,key);
  }
 }
 const arms=lib.equipGroup(recipe(),'arms',swift.key);
 assert.equal(lib.groupChoices(lib.equip(arms,'handL',flint.key),'arms').current,'');
 assert.throws(()=>lib.equipGroup(recipe(),'arms',crag.key));
 assert.deepEqual(lib.equipGroup(arms,'arms',flint.key),recipe());
});

test('공용 규격 · 기준 4종의 68개 부품과 Alpha 출력의 원본 보존',()=>{
 assert.equal(lib.slots.length,17);
 for(const u of [flint,crag,swift,spire]){
  const expected=unpack(u.bytes),actual=unpack(lib.build(u.recipe,{merge:false}).bytes);
  for(const {id} of lib.slots)assert.ok(u.modules[id].length);
  const sort=d=>d.parts.sort((a,b)=>a.name.localeCompare(b.name));
  sort(expected);sort(actual);
  assert.deepEqual(actual,expected);
 }
});

test('단일 부품 교체 전수 검사 · 금지 조합은 JSON에서도 거부하고 무기와 동작은 함께 전환한다',()=>{
 for(const host of lib.units)for(const {id} of lib.slots){
  for(const choice of lib.options(host.recipe,id)){
   const changed=structuredClone(host.recipe);
   changed.parts[id]=choice.id;
   if(choice.disabled){
    assert.throws(()=>lib.build(changed),Error);
    assert.throws(()=>lib.equip(host.recipe,id,choice.id),Error);
    continue;
   }
   const r=lib.equip(host.recipe,id,choice.id);
   const result=lib.build(r);
   assert.equal(result.host.key,id==='weapon'?choice.id:host.key);
   assert.deepEqual(result.info.animations.map(a=>a.name),result.host.chassis.animations.map(a=>a.name));
   assert.ok(compileModel(result.host,result.host.presentation,result.info));
  }
 }
 const blades=lib.equip(recipe(),'weapon',swift.key);
 assert.equal(blades.parts.handR,swift.key);
 assert.equal(blades.parts.forearmL,swift.key);
 const gun=lib.equip(blades,'weapon',spire.key);
 assert.equal(gun.parts.back,spire.key);
 assert.equal(gun.parts.head,spire.key);
 assert.equal(gun.parts.handL,spire.key);
});

test('무장 불일치, 잘못된 버전, 부품 누락, 임의 색과 문양은 내보내지 않는다',()=>{
 for(const bad of [r=>r.schema++,r=>r.base=spire.id,r=>delete r.parts.head,r=>r.parts.handL=crag.key,
  r=>r.parts.weapon=swift.key,r=>r.parts.head='../x',r=>r.colors.crimson='red',r=>r.mark.id='svg',r=>r.mark.scale=1.2,
  r=>r.mark.side='LR',r=>r.extra=1]){
  const r=recipe();bad(r);assert.throws(()=>lib.build(r),Error);
 }
});

test('문양 · 어깨 좌우, 번호, 도색, 반복 저장 후에도 원본은 보존된다',()=>{
 const baseline=lib.build(recipe()).bytes;
 for(const u of lib.units)for(const {id} of lib.marks){
  const r=structuredClone(u.recipe);
  r.colors=lib.liveries[1].colors;
  r.mark={id,side:'L',scale:1.15,color:'#fffabc'};
  const {bytes}=lib.build(r,{merge:false});
  const marks=unpack(bytes).parts.filter(p=>p.tone==='gold');
  assert.equal(marks.length>0,id!=='none');
  for(const piece of marks){
   assert.equal(piece.parent,'pauldronL');
   assert.ok(piece.positions.every(Number.isFinite));
   assert.equal(piece.material.pbrMetallicRoughness.baseColorFactor[0],1);
  }
 }
 const sample=JSON.parse(readFileSync(new URL('../../tools/foundry/examples/fleet.json',import.meta.url)));
 const a=lib.build(sample);
 assert.notDeepEqual(a.bytes,baseline);
 assert.deepEqual(a.bytes,lib.build(JSON.parse(JSON.stringify(sample))).bytes);
 assert.deepEqual(baseline,lib.build(recipe()).bytes);
 assert.equal(a.host.id,flint.id);
});
