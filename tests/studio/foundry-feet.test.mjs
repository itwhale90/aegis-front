import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {slotOf} from '../../tools/foundry/slots.mjs';
import {footChoices} from '../../tools/foundry/feet.mjs';

const lib=await loadStudio(),all=lib.options(null,'feet');
test('발 · 구형 조립안 유지',()=>{
 assert.equal(footChoices(all).length,11);
 for(const {id} of all){
  assert.ok(footChoices(all,id).some(o=>o.id===id));
  assert.ok(lib.build(lib.equip(lib.general('standard'),'feet',id)).bytes.length);
 }
});
for(const frame of ['light','standard','heavy'])test(frame+' · 발끝과 프레임 지상 여유',()=>{
 for(const {id} of footChoices(all)){
  const r=lib.equip(lib.general(frame),'feet',id);
  const built=lib.build(r,{merge:false});
  const {parts}=unpack(built.bytes);
  for(const side of ['L','R']){
   const ankle='ankle'+side;
   const skin=parts.filter(p=>p.parent===ankle&&slotOf(p)==='feet');
   assert.ok(skin.length&&skin.every(p=>p.positions.every(Number.isFinite)&&p.normals.every(Number.isFinite)));
   const clearance=Math.min(...skin.map(p=>Math.min(...p.positions.filter((_,j)=>j%3===1))))+built.joints[ankle][1];
   assert.ok(id.includes('@RD')?clearance>.5:clearance>=-.02,id+' '+clearance);
  }
 }
});
