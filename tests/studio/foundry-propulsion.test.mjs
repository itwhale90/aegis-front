import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {propulsionChoices} from '../../tools/foundry/propulsion.mjs';
import {Quaternion,Vector3} from '../../assets/three/three.module.min.js';
const lib=await loadStudio();
for(const slot of ['back','jets']){
 const all=lib.options(null,slot),list=propulsionChoices(slot,all);
 test(slot+' · 이전 부품 복원',()=>{
  assert.equal(list.length,slot==='back'?11:8);
  for(const {id} of all)assert.ok(propulsionChoices(slot,all,id).some(o=>o.id===id));
 });
 for(const frame of ['light','standard','heavy'])test(slot+' '+frame+' · 체형 및 분사 방향',()=>{
  for(const legs of ['hover','roller2'])for(const {id} of list){
   const recipe=lib.preset(new URLSearchParams({kit:'heron-d',frame,legs,weapon:'rifle'}));
   const {nodes,animations,parts}=unpack(lib.build(lib.equip(recipe,slot,id),{merge:false}).bytes);
   assert.ok(parts.every(p=>p.positions.every(Number.isFinite)&&p.normals.every(Number.isFinite)));
   if(legs!=='roller2'||slot!=='jets')continue;
   const clip=animations.find(c=>c.name==='dash');
   const tracks=Object.fromEntries(clip.channels.map(({target:t,sampler})=>[nodes[t.node].name+'/'+t.path,clip.samplers[sampler].output]));
   const i=Math.floor(clip.samplers[0].input.length*.38);
   for(const side of ['L','R']){
    const q=new Quaternion();
    const calf=id==='heron-d@D06';
    for(const bone of calf?['hip','knee','vector']:['hip','jetMount','nozzle'])
     q.multiply(new Quaternion().fromArray(tracks[bone+side+'/rotation'],i*4));
    const dir=new Vector3(0,-1,0).applyQuaternion(q);
    assert.ok(dir.z<-.9&&dir.y>-.35,id+' '+dir.toArray());
    const scale=tracks[(calf?'vernier':'nozzle')+side+'/scale'];
    assert.ok(scale[3*i+1]>1&&scale.at(-2)<.01);
   }
  }
 });
}
