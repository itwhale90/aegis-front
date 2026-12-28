import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {thighChoices} from '../../tools/foundry/thighs.mjs';
import {slotOf} from '../../tools/foundry/slots.mjs';
const lib=await loadStudio(),all=lib.options(null,'thigh');
test('허벅지 이전 조합 보존',()=>{
 assert.equal(thighChoices(all).length,9);
 for(const {id} of all){
  assert.ok(thighChoices(all,id).some(o=>o.id===id));
  assert.ok(lib.build(lib.equip(lib.general('standard'),'thigh',id)).bytes.length);
 }
});
for(const frame of ['light','standard','heavy'])for(const legs of ['hover','roller2']){
 test(frame+' '+legs+' · 허벅지와 무릎 축',()=>{
  const r=lib.preset(new URLSearchParams({kit:'heron-d',legs,frame,weapon:'rifle'}));
  for(const {id} of thighChoices(all)){
   const {parts,nodes,animations}=unpack(lib.build(lib.equip(r,'thigh',id),{merge:false}).bytes);
   assert.ok(animations.some(a=>a.name===(legs==='hover'?'hover':'dash')));
   for(const side of ['L','R']){
    const hub=parts.find(p=>p.name==='Cuisse_Hub'+side);
    assert.equal(slotOf(hub),'thigh');
    assert.equal(hub.parent,'hip'+side);
    const axis=nodes.find(n=>n.name==='knee'+side).translation;
    for(const i of [1,2]){
     const v=hub.positions.filter((_,j)=>j%3===i);
     assert.ok(Math.abs((Math.min(...v)+Math.max(...v))/2-axis[i])<.001);
    }
    if(id==='heron-d@D06')assert.equal(parts.some(p=>p.name==='Cuisse_Visor'+side),legs==='hover');
   }
  }
 });
}
