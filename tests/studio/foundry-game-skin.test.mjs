import assert from 'node:assert/strict';
import {test} from 'node:test';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {gameSkin} from '../../tools/foundry/game-skin.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {issueRoles,assembleIssue,nations} from '../../tools/foundry/issue.mjs';

const lib=await loadStudio();
function read(bytes){
 const len=new DataView(bytes.buffer).getUint32(12,true);
 const g=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+len)));
 function values(id){
  const a=g.accessors[id],view=g.bufferViews[a.bufferView];
  const T=({5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType];
  return new T(bytes.buffer,28+len+view.byteOffset,view.byteLength/T.BYTES_PER_ELEMENT);
 }
 return {g,values};
}

for(const nation of nations)for(const role of issueRoles)test('스킨 · '+nation+' '+role.id,()=>{
 const bytes=lib.build(assembleIssue(lib,nation+'/'+role.id)).bytes;
 const src=unpack(bytes);
 const {g,values}=read(gameSkin(bytes));
 assert.equal(g.meshes.length,1);
 assert.deepEqual(g.skins[0].joints.map(i=>g.nodes[i]),src.nodes);
 assert.deepEqual(g.animations.map(a=>a.name),src.animations.map(a=>a.name));
 for(const [i,a] of g.animations.entries()){
  const original=src.animations[i];
  assert.deepEqual(a.channels,original.channels);
  for(const [j,s] of a.samplers.entries()){
   const old=original.samplers[j],ts=values(s.input),out=values(s.output);
   assert.equal(ts.at(-1),old.input.at(-1));
   const w=out.length/ts.length;
   let p=0;
   for(let k=0;k<old.input.length;k++){
    if(old.input[k]===ts[p+1])p++;
    for(let c=0;c<w;c++){
     if(out[p*w+c]!==old.output[k*w+c]||(ts[p]!==old.input[k]&&out[p*w+c]!==out[(p+1)*w+c]))assert.fail(a.name+' changed key '+k);
    }
   }
  }
 }
 let triangles=0;
 for(const p of g.meshes[0].primitives){
  const a=p.attributes,b=values(a.JOINTS_0),w=values(a.WEIGHTS_0);
  for(let k=0;k<b.length;k+=4)if(b[k]>=src.nodes.length||w[k]!==255||w[k+1]+w[k+2]+w[k+3])assert.fail('non-rigid vertex');
  triangles+=values(p.indices).length/3;
 }
 const total=src.parts.reduce((n,p)=>n+p.indices.length/3,0);
 const first=read(gameSkin(bytes,{first:true}));
 assert.equal(first.g.meshes[0].primitives.reduce((n,p)=>n+first.values(p.indices).length/3,0),total);
 assert.ok(triangles>total*.65&&triangles<total);
 assert.deepEqual(g.animations,first.g.animations);
});
test('제작실 · 모든 공용 무장과 체형 내보내기',()=>{
 for(const frame of ['light','standard','heavy'])for(const {id} of lib.options(null,'weapon')){
  const r=lib.equip(lib.general(frame),'weapon',id);
  const {g}=read(gameSkin(lib.build(r).bytes));
  assert.equal(g.skins.length,1);
 }
});
