import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {Vector3} from '../../assets/three/three.module.min.js';
import {models,frame,pose} from '../../tools/frame/mech-standard.mjs';
import {sockets,attachBlender} from '../../tools/warden/warden-sockets.mjs';
import {restore} from '../../tools/warden/warden-fit-data.mjs';

for(const [id,{values}] of Object.entries(models))test(id+' · Blender pivots and balanced front survive edits',async()=>{
 const bytes=await readFile(new URL('../../tmp/initial-mechs/assets/mechs/'+id+'-standard.glb',import.meta.url));
 const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
 const m=frame(),nodes=sockets(m);
 assert.equal(Object.keys(nodes).length,23);
 scene.updateMatrixWorld(true);
 pose(m,values);
 for(const [key,node] of Object.entries(nodes)){
  const src=scene.getObjectByName('Socket_'+key);
  assert.ok(src.children.length);
  assert.ok(src.matrixWorld.elements.every((n,i)=>Math.abs(n-node.matrixWorld.elements[i])<1e-5),key);
 }
 attachBlender(m,scene);
 const point=node=>node.getWorldPosition(new Vector3());
 const check=()=>{
  assert.ok(Math.abs(point(m.head).x)<1e-6);
  for(const key of ['Boot','Shoulder','Knee']){
   assert.ok(Math.abs(point(nodes[key+'L']).x+point(nodes[key+'R']).x)<.05,key);
  }
  assert.ok(point(nodes.Rifle).distanceTo(point(nodes.HandR))<1e-6);
 };
 pose(m,values);check();
 const weapon=m.root.getObjectByName(id==='warden'?'Bore':'BladeEdge');
 const start=weapon.matrixWorld.clone();
 for(let yaw=0;yaw<360;yaw+=45){
  pose(m,{...values,barrel:125,arm:116,swing1:19,leg:102},yaw);
  assert.ok(point(nodes.Rifle).distanceTo(point(nodes.HandR))<1e-6);
  assert.ok(weapon.matrixWorld.elements.every(Number.isFinite));
 }
 pose(m,restore(JSON.stringify({version:2,values})));check();
 assert.ok(start.equals(weapon.matrixWorld));
});
