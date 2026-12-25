import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readPackages} from '../scripts/mech-packages.mjs';

const packages=readPackages();
const gallery=JSON.parse(readFileSync(new URL('../assets/special-mechs/gallery.json',import.meta.url),'utf8'));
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
  assert.ok(files.every(f=>!f.includes('/06-production/')&&!f.startsWith('tmp/')));
 }
});

test('다운로드할 기체 GLB에 상세 화면에서 선택하는 모든 동작이 포함된다',async()=>{
 for(const {mech} of packages){
  const base=new URL('../mechs/'+mech.id+'/',import.meta.url);
  const {clips}=await import(new URL(mech.viewer,base).href);
  const buffer=readFileSync(new URL(mech.model,base));
  assert.equal(buffer.toString('ascii',0,4),'glTF');
  const scene=JSON.parse(buffer.toString('utf8',20,20+buffer.readUInt32LE(12)));
  assert.deepEqual(scene.animations.map(a=>a.name),Object.keys(clips));
 }
});
