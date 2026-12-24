import {readFile} from 'node:fs/promises';
import {GLTFLoader} from '../assets/three/GLTFLoader.js';
import {frames,makeFrame} from '../src/humanoid-frame.mjs';
import {attachBlender} from '../src/warden-sockets.mjs';
import {ref,fields,preset,fitPose,measure} from '../src/warden-fit-data.mjs';
const rig=makeFrame(frames.find(f=>f.id==='W'));
const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(await readFile(new URL('../assets/warden/warden-x.glb',import.meta.url))).buffer,'');
attachBlender(rig,scene);
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fitted,restore} from '../src/warden-fit-data.mjs';
function evaluate(v){
 fitPose(rig,v);
 const {bounds,points}=measure(rig,v.pitch);
 const b=bounds.body,h=b.max.y-b.min.y,c=b.getCenter(rig.root.position.clone());
 const targetH=ref.bottom-ref.top;
 const distances=Object.entries(ref.points).map(([key,[,x,y]])=>Math.hypot(
  (points[key].x-c.x)/h+v.dx/100-(x-ref.cx)/targetH,
  (c.y-points[key].y)/h+v.dy/100-(y-ref.top)/targetH+.5
 ));
 assert.equal(distances.length,16);
 assert.ok(distances.every(Number.isFinite));
 const ratio=(bounds.head.max.x-bounds.head.min.x)/(bounds.chest.max.x-bounds.chest.min.x);
 return {ratio,mean:distances.reduce((a,b)=>a+b)/distances.length};
}
test('워든 원화 맞춤 비율과 기준점 거리 및 X 복귀',()=>{
 const x=evaluate(preset()),fit=evaluate(fitted);
 assert.ok(fit.mean<.05 && fit.mean<x.mean);
 assert.ok(x.ratio>.88 && fit.ratio<.72);
 for(const i of [2,3])evaluate(Object.fromEntries(fields.map(f=>[f[0],f[i]])));
 assert.deepEqual(evaluate(preset()),x);
});
test('비율 저장은 모든 체형과 시점을 복원하고 부분 데이터 및 다른 버전은 거절한다',()=>{
 const save=(values,version=1)=>JSON.stringify({version,values});
 assert.deepEqual(restore(save(fitted)),fitted);
 for(const data of [save({}),save(fitted,2),save({...fitted,span:500}),'bad'])assert.throws(()=>restore(data));
});
