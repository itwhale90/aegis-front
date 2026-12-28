import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {frames,makeFrame,poseFrame} from '../../tools/frame/humanoid-frame.mjs';
import {attachBlender,sockets} from '../../tools/warden/warden-sockets.mjs';

for(const stem of ['warden','warden-v','warden-w','warden-x'])test(stem+' Blender 워든의 부유 좌표와 장착점 23개가 프레임과 일치하고 조준 후 복귀한다',async()=>{
 const binary=await readFile(new URL('../../tmp/initial-mechs/assets/warden/'+stem+'.glb',import.meta.url));
 const gltf=await new GLTFLoader().parseAsync(Uint8Array.from(binary).buffer,'');
 const model=makeFrame(frames.find(p=>p.id==='W'));
 poseFrame(model,1,0);
 gltf.scene.updateMatrixWorld(true);
 const nodes=Object.entries(sockets(model));
 assert.equal(nodes.length,23);
 const rest=nodes.map(([name,n])=>{
  const part=gltf.scene.getObjectByName('Socket_'+name);
  assert.ok(part.children.length>0);
  assert.ok(part.matrixWorld.elements.every((v,i)=>Math.abs(v-n.matrixWorld.elements[i])<.00001),name);
  return [part,part.matrixWorld.clone()];
 });
 attachBlender(model,gltf.scene);
 poseFrame(model,1,1);
 assert.notDeepEqual(model.gun.matrixWorld.elements,rest.find(([p])=>p.name==='Socket_Rifle')[1].elements);
 poseFrame(model,1,0);
 for(const [p,initial] of rest){
  assert.ok(p.matrixWorld.elements.every((v,i)=>Math.abs(v-initial.elements[i])<.00001),p.name);
 }
});

test('X의 양쪽 관자와 볼 장갑은 조준해도 머리 장착점에만 남는다',async()=>{
 const binary=await readFile(new URL('../../tmp/initial-mechs/assets/warden/warden-x.glb',import.meta.url));
 const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(binary).buffer,'');
 const model=makeFrame(frames.find(p=>p.id==='W'));
 attachBlender(model,scene);
 const head=model.head.getObjectByName('Socket_Head');
 for(const aim of [0,1]){
  poseFrame(model,1,aim);
  for(const name of ['Temple','Temple seal','Cheek guard']){
   const parts=[];
   model.root.traverse(n=>{if(n.userData.name?.split('.')[0]===name)parts.push(n)});
   assert.equal(parts.length,2,name);
   assert.ok(parts.every(n=>n.parent===head),name);
   const centers=parts.map(n=>{
    n.geometry.computeBoundingBox();
    const {min,max}=n.geometry.boundingBox;
    return (min.x+max.x)/2;
   });
   assert.ok(centers[0]*centers[1]<0 && Math.abs(centers[0]+centers[1])<.001,name);
  }
 }
});
