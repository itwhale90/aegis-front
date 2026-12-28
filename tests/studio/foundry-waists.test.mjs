import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {slotOf} from '../../tools/foundry/slots.mjs';
import {waistChoices} from '../../tools/foundry/waists.mjs';

const lib=await loadStudio(),all=lib.options(null,'waist'),active=waistChoices(all);
test('허리 목록 · 원형 키를 포함한 이전 설계 복원',()=>{
 assert.equal(active.length,10);
 for(const {id} of all){
  assert.ok(waistChoices(all,id).some(o=>o.id===id));
  assert.ok(lib.build(lib.equip(lib.general('standard'),'waist',id)).bytes.length);
 }
});
for(const {id:frame} of lib.units)test(frame+' · 골반과 복부, 대퇴 장갑의 부모 및 동작 보존',()=>{
 const read=r=>unpack(lib.build(r,{merge:false}).bytes);
 const r=lib.preset(new URLSearchParams({kit:'heron-d',frame,legs:'roller2',weapon:'rifle'}));
 const original=read(r);
 for(const {id} of active){
  const fitted=read(lib.equip(r,'waist',id));
  assert.deepEqual(fitted.nodes,original.nodes);
  assert.deepEqual(fitted.animations,original.animations);
  const find=name=>fitted.parts.find(p=>p.name==='Belt_'+name);
  assert.equal(find('Flex0').parent,'waist');
  for(const side of ['L','R']){
   const rigid=/^(regulus|rampart)@/.test(id);
   const panel=find((rigid?'TailRib':'Rear')+side);
   assert.equal(panel.parent,rigid?'Hull':'hip'+side);
   assert.equal(slotOf(panel),'waist');
   assert.ok(panel.positions.every(Number.isFinite));
   if(id==='heron-d@D06')assert.equal(find('ApronLip'+side).parent,'hip'+side);
  }
 }
});
