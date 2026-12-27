import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,Box3} from '../assets/three/three.module.min.js';
import {GLTFLoader} from '../assets/three/GLTFLoader.js';
const file=name=>readFileSync(new URL('../art/regulus/'+name,import.meta.url));
const {points}=JSON.parse(file('05-joints.json'));
const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(file('regulus-r1.glb')).buffer,'');
const node=k=>scene.getObjectByName(k);
const pos=k=>node(k).getWorldPosition(new Vector3());
test('레귤루스 R1 · 중립 장착점과 전고가 설계 좌표와 일치한다',()=>{
 for(const {id,X,Y,Z} of points)for(const s of X?['L','R']:['']){
  const wanted=new Vector3(s==='L'?-X:X,Y,Z);
  assert.ok(pos(id+s).distanceTo(wanted)<.0001,id+s);
 }
 const bounds=new Box3().setFromObject(scene,true);
 assert.ok(Math.abs(bounds.max.y-120.8824)<.25);
 assert.ok(Math.abs(bounds.min.y)<.25);
});
test('레귤루스 R1 · 양팔이 바깥으로 벌어지고 무릎 굽힘은 추진기를 이동시키지 않는다',()=>{
 for(const s of ['L','R']){
  const a=node('shoulder'+s),k=node('knee'+s),hand=pos('grip'+s),toe=pos('toe'+s),jet=pos('nozzle'+s);
  a.rotation.z=(s==='L'?-1:1)*Math.PI/6;k.rotation.x=Math.PI/6;
  assert.ok(Math.abs(pos('grip'+s).x)>Math.abs(hand.x)+8);
  assert.ok(pos('toe'+s).z<toe.z-8);
  assert.ok(jet.equals(pos('nozzle'+s)));
  a.rotation.z=k.rotation.x=0;
  assert.ok(toe.distanceTo(pos('toe'+s))<1e-6);
  assert.ok(hand.distanceTo(pos('grip'+s))<1e-6);
 }
});
