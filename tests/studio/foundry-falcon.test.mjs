import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {loadLibrary} from '../../tools/foundry/core.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {slotOf} from '../../tools/foundry/slots.mjs';
import {compileModel} from '../../scripts/mech/mech-presentation.mjs';

const lib=await loadLibrary();
const key='falcon@V01';
const panels=['head','chest','shoulderL','shoulderR'];
const available=u=>panels.filter(id=>u.id!=='40-spire'||id!=='shoulderL');
const geometry=(parts,id)=>parts.filter(p=>slotOf(p)===id).sort((a,b)=>a.name.localeCompare(b.name));

test('매 외장 · 벨카 4종의 원본 골격, 동작 전체, 카메라 기준점과 무장을 보존한다',()=>{
 assert.deepEqual(lib.units.map(u=>u.id).sort(),['37-flint','38-crag','39-swift','40-spire']);
 for(const u of lib.units){
  const base=structuredClone(u.recipe),original=unpack(u.bytes);
  const control=lib.build(base);
  const profile=structuredClone(compileModel(u,u.presentation,control.info));
  const recipe=lib.applyKit(u.recipe,'falcon');
  const expected=structuredClone(base);
  for(const id of available(u))expected.parts[id]=key;
  assert.deepEqual(recipe,expected);
  const result=lib.build(recipe),model=unpack(result.bytes);
  assert.equal(result.host.key,u.key);
  assert.deepEqual(result.palette,control.palette);
  assert.deepEqual(model.nodes,original.nodes);
  assert.deepEqual(model.animations,original.animations);
  assert.deepEqual(compileModel(result.host,result.host.presentation,result.info),profile);
  const {frames}=JSON.parse(readFileSync(new URL('../../mechs/'+u.id+'/mech.json',import.meta.url)));
  for(const frame of frames)if(frame.focus){
   assert.equal(model.nodes.filter(n=>n.name===frame.focus).length,1,u.key+' · '+frame.id);
  }
  // Merging combines the pack, breastplate and cannon mount under waist.
  // Inspect the individual parts before that optimization as well.
  const {parts}=unpack(lib.build(recipe,{merge:false}).bytes);
  for(const {id} of lib.slots){
   const before=geometry(original.parts,id),after=geometry(parts,id);
   assert.ok(after.length,u.key+' · '+id);
   if(available(u).includes(id)){
    assert.ok(!isDeepStrictEqual(before.map(p=>p.positions),after.map(p=>p.positions)),u.key+' · '+id);
   }else assert.deepEqual(after,before,u.key+' · '+id);
  }
  assert.deepEqual(u.recipe,base);
 }
});

test('매 외장 · 한 부위씩 선택하고 복원할 수 있으며 어깨포 간섭과 잘못된 슬롯은 저장 파일에서도 거부한다',()=>{
 for(const u of lib.units)for(const {id} of lib.slots){
  const option=lib.options(u.recipe,id).find(o=>o.id===key);
  const changed=structuredClone(u.recipe);
  changed.parts[id]=key;
  if(!available(u).includes(id)){
   assert.ok(!option||option.disabled,u.key+' · '+id);
   assert.throws(()=>lib.equip(u.recipe,id,key));
   assert.throws(()=>lib.build(changed));
   continue;
  }
  assert.ok(option&&!option.disabled,u.key+' · '+id);
  const single=lib.equip(u.recipe,id,key);
  assert.deepEqual(single,changed);
  assert.deepEqual(lib.equip(single,id,u.key),u.recipe);
 }
});

test('매 외장 · 지정한 도색과 문양을 양쪽, 한쪽 및 스파이어 혼합 어깨에 그대로 적용한다',()=>{
 for(const u of lib.units)for(const [i,{id}] of lib.marks.entries()){
  const source=structuredClone(u.recipe);
  source.colors={...lib.liveries[1].colors};
  source.mark={id,side:['both','L','R'][i%3],scale:.9,color:'#ff32ab'};
  const expected=structuredClone(source);
  const recipe=lib.applyKit(source,'falcon');
  assert.deepEqual(source,expected);
  assert.deepEqual(recipe.colors,expected.colors);
  assert.deepEqual(recipe.mark,expected.mark);
  const result=lib.build(recipe,{merge:false});
  assert.deepEqual(result.palette,lib.build(source).palette);
  const emblems=unpack(result.bytes).parts.filter(p=>p.tone==='gold');
  const sides=id==='none'?[]:source.mark.side==='both'?['L','R']:[source.mark.side];
  assert.deepEqual(new Set(emblems.map(p=>p.parent)),new Set(sides.map(s=>'pauldron'+s)),u.key+' · '+id);
  for(const p of emblems){
   assert.ok(p.positions.every(Number.isFinite));
   assert.equal(p.material.pbrMetallicRoughness.baseColorFactor[0],1);
  }
 }
});
