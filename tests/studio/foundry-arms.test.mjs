import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {armChoices} from '../../tools/foundry/arms.mjs';

const lib=await loadStudio();
test('팔 목록 · 공용 상완만 통합하고 개별 전완과 구형 키 유지',()=>{
 for(const s of ['upperL','upperR','forearmL','forearmR','arms']){
  const all=s==='arms'?lib.groupChoices(lib.general('standard'),s).choices:lib.options(null,s);
  assert.equal(armChoices(all,'',s).length,s.startsWith('upper')?8:10);
  for(const item of all)assert.ok(armChoices(all,item.id,s).some(o=>o.id===item.id));
 }
});
for(const {id} of lib.units)test(id+' · 팔 교체 전후 양손 파지와 관절, 회전축 유지',()=>{
 const r=lib.general(id,'rifle');
 const read=recipe=>unpack(lib.build(recipe,{merge:false}).bytes);
 const original=read(r);
 for(const {id:key} of armChoices(lib.options(r,'forearmL'),'','forearmL')){
  const recipe=['upperL','upperR','forearmL','forearmR'].reduce((a,s)=>lib.equip(a,s,key),r);
  const {nodes,parts,animations}=read(recipe);
  assert.deepEqual(nodes,original.nodes);
  assert.deepEqual(animations,original.animations);
  for(const side of ['L','R']){
   for(const [label,parent] of [['Piston','shoulder'],['Pivot','elbow'],['Cuff','elbow'],['Rotor','wrist']]){
    const p=parts.find(p=>p.name==='Link_'+label+side);
    assert.equal(p.parent,parent+side);
    assert.ok(p.positions.every(Number.isFinite)&&p.normals.every(Number.isFinite));
   }
   const hands=p=>p.parent==='grip'+side;
   assert.deepEqual(parts.filter(hands),original.parts.filter(hands));
  }
 }
});
