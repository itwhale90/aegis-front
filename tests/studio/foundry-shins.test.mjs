import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {shinChoices} from '../../tools/foundry/shins.mjs';
import {slotOf} from '../../tools/foundry/slots.mjs';
const lib=await loadStudio(),all=lib.options(null,'shin');
test('종아리 이전 조합 보존',()=>{
 assert.equal(shinChoices(all).length,10);
 for(const {id} of all){
  assert.ok(shinChoices(all,id).some(o=>o.id===id));
  assert.ok(lib.build(lib.equip(lib.general('standard'),'shin',id)).bytes.length);
 }
});
for(const frame of ['light','standard','heavy'])for(const legs of ['hover','roller2']){
 test(frame+' '+legs+' · 종아리와 발목 축',()=>{
  const r=lib.preset(new URLSearchParams({kit:'heron-d',legs,frame,weapon:'rifle'}));
  for(const {id} of shinChoices(all)){
   const {parts,nodes,animations}=unpack(lib.build(lib.equip(r,'shin',id),{merge:false}).bytes);
   assert.ok(animations.some(a=>a.name===(legs==='hover'?'hover':'dash')));
   for(const side of ['L','R']){
    const hub=parts.find(p=>p.name==='Greave_Boss'+side);
    assert.equal(slotOf(hub),'shin');
    assert.equal(hub.parent,'knee'+side);
    const axis=nodes.find(n=>n.name==='ankle'+side).translation;
    for(const i of [1,2]){
     const v=hub.positions.filter((_,j)=>j%3===i);
     assert.ok(Math.abs((Math.min(...v)+Math.max(...v))/2-axis[i])<.001);
    }
    assert.ok(parts.filter(p=>slotOf(p)==='shin').every(p=>p.normals.every(Number.isFinite)));
   }
  }
 });
}
