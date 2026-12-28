import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {chestChoices} from '../../tools/foundry/chests.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
const lib=await loadStudio();
const all=lib.options(null,'chest'),visible=chestChoices(all);
test('흉갑 · 공용 및 방패형 분리, 구형 파일 유지',()=>{
 assert.deepEqual(visible.filter(o=>o.id.includes('Imperial')).map(o=>o.id),['heron-d@ImperialA','heron-d@ImperialF']);
 for(const {id} of all)assert.ok(chestChoices(all,id).some(o=>o.id===id));
});
for(const {id:f} of lib.units)test(f+' · 흉갑 교체 후 좌우 쇄골과 허리, 관절 위치',()=>{
 const original=lib.general(f,'none');
 const read=r=>unpack(lib.build(r,{merge:false}).bytes);
 const anchors=read(original).nodes;
 for(const {id} of visible){
  const {parts,nodes}=read(lib.equip(original,'chest',id));
  assert.deepEqual(nodes,anchors,id);
  const find=name=>parts.find(p=>p.name===name);
  const left=find('ClavicleSeat_L'),right=find('ClavicleSeat_R');
  assert.ok(left&&right&&find('FlexRib_1'),id);
  const extent=(p,i)=>Math.max(...p.positions.filter((_,n)=>n%3===i).map(Math.abs));
  assert.equal(extent(left,0),extent(right,0));
  assert.ok(extent(find('FlexRib_1'),0)<extent(find('ObliqueGuard_L'),0));
  assert.ok(extent(left,1)>nodes.find(n=>n.name==='neck').translation[1]);
 }
});
