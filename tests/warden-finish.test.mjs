import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from '../assets/three/GLTFLoader.js';
import {frames,makeFrame,poseFrame} from '../src/humanoid-frame.mjs';
import {attachBlender,sockets} from '../src/warden-sockets.mjs';

for(const stem of ['warden','warden-v','warden-w'])test(stem+' Blender 워든의 부유 좌표와 장착점 23개가 프레임과 일치하고 조준 후 복귀한다',async()=>{
 const binary=await readFile(new URL('../assets/warden/'+stem+'.glb',import.meta.url));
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
