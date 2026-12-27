import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {lineup} from '../../tools/foundry/examples/lineup.mjs';
import {patterns,patternRecipe} from '../../tools/foundry/examples/patterns.mjs';

const lib=await loadStudio();
const recipe=id=>JSON.parse(readFileSync(new URL('../../tools/foundry/examples/'+id+'.json',import.meta.url)));

test('배색 시안 · 8개 패턴과 잘못된 번호 거부',()=>{
 assert.deepEqual(patterns.map(p=>p.id),['01','02','03','04','05','06','07','08']);
 assert.equal(new Set(patterns.map(p=>p.name)).size,8);
 const source=recipe('zephyr');
 for(const id of ['00','09','unknown','__proto__'])assert.throws(()=>patternRecipe(id,source));
});

// Keep pieces separate. Baked meshes may legitimately merge differently
// when adjacent plates share a colour, even with identical geometry.
function inspect(r){
 const {bytes,joints}=lib.build(r,{merge:false});
 const {parts,nodes,animations}=unpack(bytes);
 const surfaces=parts.map(({name,parent,positions,normals,indices})=>({name,parent,positions,normals,indices}));
 const colors=parts.map(p=>p.material.pbrMetallicRoughness?.baseColorFactor??[1,1,1,1]);
 return {structure:{joints,nodes,animations,surfaces},colors:JSON.stringify(colors)};
}

for(const {id,name} of lineup)test('배색 시안 · '+name+' · 원본 보존, 동일 형상·관절·동작, 서로 다른 8개 GLB 배색',()=>{
 const source=recipe(id),snapshot=structuredClone(source),original=inspect(source);
 const seen=new Map();
 for(const pattern of patterns){
  const r=patternRecipe(pattern.id,source);
  assert.deepEqual(source,snapshot,pattern.name);
  assert.deepEqual(r.parts,snapshot.parts,pattern.name);
  assert.equal(r.frame,snapshot.frame,pattern.name);
  const {structure,colors}=inspect(r);
  assert.deepEqual(structure,original.structure,pattern.name);
  if(pattern.id==='01'){
   assert.deepEqual(r,snapshot);
   assert.equal(colors,original.colors);
  }
  assert.ok(!seen.has(colors),pattern.name+' 도색 중복 · '+seen.get(colors));
  seen.set(colors,pattern.name);
 }
});
