import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {pack,unpack} from '../../tools/foundry/glb.mjs';
import {loadLibrary} from '../../tools/foundry/core.mjs';
import {compileModel} from '../../scripts/mech/mech-presentation.mjs';
const library=await loadLibrary();

const load=bytes=>new GLTFLoader().parseAsync(bytes.buffer,'');
const original=id=>Uint8Array.from(readFileSync(new URL('../../mechs/'+id+'/04-model/model.glb',import.meta.url)));

// Hash the triangle stream by joint and material, independent of vertex
// renumbering. This catches index shifts, changed winding, or lost normals.
function streams(parts){
 const map=new Map();
 for(const p of parts){
  const key=p.parent+'/'+JSON.stringify(p.material);
  if(!map.has(key))map.set(key,createHash('sha256'));
  const values=new Float32Array(p.indices.length*6);
  let k=0;
  for(const id of p.indices){
   for(const array of [p.positions,p.normals]){
    for(let i=0;i<3;i++)values[k++]=array[id*3+i];
   }
  }
  map.get(key).update(values);
 }
 return new Map(Array.from(map,([key,h])=>[key,h.digest('hex')]));
}

for(const id of ['37-flint','38-crag','39-swift','40-spire']){
 test(id+' · 부품 분리 후 GLB 재조립 시 표면과 전체 모션을 보존한다',async()=>{
  const file=original(id),source=unpack(file);
  const frame=unpack(pack({...source,parts:[]}));
  const parts=unpack(pack({nodes:source.nodes,parts:source.parts},{merge:false})).parts;
  assert.deepEqual({...frame,parts},source);
  const unit=library.units.find(u=>u.id===id);
  const {bytes,info}=library.build(unit.recipe);
  assert.deepEqual(compileModel(unit,unit.presentation,info),
   compileModel(unit,unit.presentation,JSON.parse(new TextDecoder().decode(file.slice(20,20+new DataView(file.buffer).getUint32(12,true))))));
  const rebuilt=unpack(bytes);
  assert.deepEqual(rebuilt.nodes,source.nodes);
  assert.deepEqual(rebuilt.animations,source.animations);
  assert.deepEqual(streams(rebuilt.parts),streams(source.parts));
  assert.ok(rebuilt.parts.length<parts.length);
  const markers=p=>p.name.startsWith('Jet_')||p.parent.startsWith('ankle');
  const sorted=a=>a.filter(markers).sort((x,y)=>x.name.localeCompare(y.name));
  assert.deepEqual(sorted(rebuilt.parts),sorted(parts));
  // Decode via the actual app loader too, so matching errors in our reader
  // and writer cannot silently pass the animation check.
  const before=await load(file),after=await load(bytes);
  before.scene.updateMatrixWorld(true);
  after.scene.updateMatrixWorld(true);
  const clips=g=>g.animations.map(a=>[a.name,a.duration,a.tracks.map(t=>[t.name,t.times,t.values,t.getInterpolation()])]);
  assert.deepEqual(clips(after),clips(before));
  for(const {name} of source.nodes){
   const matrix=g=>g.scene.getObjectByName(name).matrixWorld.elements;
   assert.deepEqual(matrix(after),matrix(before));
  }
 });
}

test('조립한 부품을 수용할 관절이 없으면 병합을 중단한다',()=>{
 const [part]=unpack(original('37-flint')).parts;
 assert.throws(()=>pack({nodes:[{name:'missing'}],parts:[part]}),/missing parent/);
});

test('같은 색으로 칠한 새 부품은 관절 안에서만 합치며 원본 형상을 바꾸지 않는다',()=>{
 const {parts}=unpack(original('39-swift'));
 const piece=parts.find(p=>p.name==='Paul_Shell');
 const right={...piece,name:'TestR',parent:'pauldronR'};
 const job={nodes:[{name:'pauldronL'},{name:'pauldronR'}],parts:[
  piece,{...piece,name:'TestL'},right,{...right,name:'Mark',tone:'crest'}
 ]};
 const {parts:output,scenes}=unpack(pack(job));
 assert.deepEqual(scenes,[{nodes:[0,1]}]);
 assert.equal(output.length,3);
 assert.equal(output[0].positions.length,piece.positions.length*2);
 assert.deepEqual(output[1],right);
 assert.equal(output[2].material.name,'crest');
 assert.equal(right.material.name,'crimson');
});
