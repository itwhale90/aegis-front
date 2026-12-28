import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {shoulderChoices} from '../../tools/foundry/shoulders.mjs';
import {editMark} from '../../tools/foundry/paint.mjs';
const lib=await loadStudio();
test('견갑 · 구형 설계와 신규 선택지',()=>{
 for(const id of ['shoulderL','shoulderR','shoulders']){
  const list=id==='shoulders'?lib.groupChoices(lib.general('standard'),id).choices:lib.options(null,id);
  const active=shoulderChoices(list);
  assert.equal(active.length,16);
  for(const {id:key} of list)assert.ok(shoulderChoices(list,key).some(c=>c.id===key));
 }
});
for(const {id} of lib.units)test(id+' · 제국군 국장판, 직접 도색 좌우 밀착',()=>{
 for(const imperial of ['A','B','F']){
  const r=lib.changeFrame(lib.preset(new URLSearchParams({imperial})),id);
  for(const mode of ['plate','surface']){
   editMark(r.mark,'both',{mode});
   const {parts}=unpack(lib.build(r,{merge:false}).bytes);
   for(const side of ['L','R']){
    const mark=parts.find(p=>p.name==='Insignia_'+side);
    const shell=parts.find(p=>p.name===(mode==='plate'?'Badge_Enamel':'VK_Flank')+side);
    const [x,y,z]=mark.normals;
    assert.ok(x*(side==='L'?-1:1)>.8);
    const projected=p=>p.positions.filter((_,i)=>i%3===0).map((a,i)=>a*x+p.positions[3*i+1]*y+p.positions[3*i+2]*z);
    const gap=Math.min(...projected(mark))-Math.max(...projected(shell));
    assert.ok(gap>0&&gap<.1,imperial+side+mode+gap);
   }
  }
 }
});
