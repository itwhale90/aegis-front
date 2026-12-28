import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {productionFolder} from '../../scripts/mech/draft-paths.mjs';
import {readPackages} from '../../scripts/mech/mech-packages.mjs';

const packages=readPackages();
const gallery=JSON.parse(readFileSync(new URL('../../assets/special-mechs/gallery.json',import.meta.url),'utf8'));
test('도감의 상세 페이지와 기체 폴더가 서로 일치한다',()=>{
 const links=gallery.entries.filter(entry=>entry.detailPage);
 assert.deepEqual(links.map(e=>e.id).sort(),packages.map(p=>p.mech.id).sort());
 for(const {mech,files} of packages){
  const entry=links.find(e=>e.id===mech.id);
  assert.equal(entry.detailPage,'mech-viewer.html?id='+mech.id);
  assert.equal(entry.name,mech.name);
  assert.equal(entry.role,mech.role);
  assert.equal(entry.version,mech.version);
  assert.equal(entry.preview,'mechs/'+mech.id+'/'+mech.images.find(i=>i.id==='main').file);
  assert.ok(files.includes(entry.preview));
  const original=mech.images.find(i=>i.id==='original');
  assert.equal(entry.variants.find(v=>v.kind==='concept').file,'mechs/'+mech.id+'/'+original.file);
  assert.ok(files.every(f=>f.startsWith('mechs/'+mech.id+'/')&&!f.includes('/06-production/')));
 }
});

test('다운로드할 기체 GLB에 상세 화면에서 선택하는 모든 동작이 포함된다',async()=>{
 for(const {mech} of packages){
  const base=new URL('../../mechs/'+mech.id+'/',import.meta.url);
  const {clips}=await import(new URL(mech.viewer,base).href);
  const buffer=readFileSync(new URL(mech.model,base));
  assert.equal(buffer.toString('ascii',0,4),'glTF');
  const scene=JSON.parse(buffer.toString('utf8',20,20+buffer.readUInt32LE(12)));
  assert.deepEqual(scene.animations.map(a=>a.name),Object.keys(clips));
 }
});
test('완성 도감의 공통 순서, 투명 PNG와 8방향 뷰어 경로를 확인한다',()=>{
 for(const {mech,files} of packages){
  if(!['05-regulus','09-fenrir'].includes(mech.id))continue;
  const base=new URL('../../mechs/'+mech.id+'/',import.meta.url);
  assert.deepEqual(mech.images.slice(0,6).map(i=>i.id),['main','card','face','original','plan','final']);
  for(const image of mech.images.slice(0,4)){
   const png=readFileSync(new URL(image.file,base));
   assert.equal(png.toString('ascii',1,4),'PNG');
   assert.equal(png[25],6,mech.id+' '+image.id+' RGBA');
   assert.ok(!image.render&&image.transparent!==false);
   if(image.id==='card')assert.ok(png.readUInt32BE(16)<png.readUInt32BE(20));
  }
  assert.ok(files.includes('mechs/'+mech.id+'/'+(mech.fieldViewer??'05-motion/field.mjs')));
 }
});

test('펜리르 GLB의 기본색은 도감의 장갑과 발광부 색상에 맞는다',async()=>{
 const {palette}=await import('../../mechs/09-fenrir/05-motion/palette.mjs');
 const {Color}=await import('../../assets/three/three.module.min.js');
 const model=packages.find(p=>p.mech.id==='09-fenrir').mech.model;
 const bytes=readFileSync(new URL('../../mechs/09-fenrir/'+model,import.meta.url));
 const {materials}=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
 const bands={ivory:3,steel:2,mask:2,joint:2,ion:4,core:4};
 for(const [name,band] of Object.entries(bands)){
  const {baseColorFactor}=materials.find(m=>m.name===name).pbrMetallicRoughness;
  assert.equal(new Color().fromArray(baseColorFactor).getHex(),palette[name][band],name);
 }
});

test('벨카 제작 원본은 TMP에 보관하고 이전 ID와 도감 리소스를 유지한다',()=>{
 for(const id of ['37-flint','38-crag','39-swift','40-spire']){
  const dir=productionFolder(id);
  assert.ok(dir.pathname.endsWith('/tmp/initial-mechs/velka/'+id+'/06-production/'));
  assert.ok(readFileSync(new URL(id.slice(3)+'.blend',dir)).length>0);
  assert.ok(packages.find(p=>p.mech.id===id).files.includes('mechs/'+id+'/04-model/model.glb'));
 }
 assert.throws(()=>productionFolder('../37-flint'));
});
