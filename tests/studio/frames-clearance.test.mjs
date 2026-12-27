import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AnimationMixer,Box3,LoopOnce,Matrix4,Triangle} from '../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {loadFrames,sources} from '../../tools/foundry/frames/core.mjs';
import {loadLibrary} from '../../tools/foundry/core.mjs';
import {loadStudio} from '../../tools/foundry/design.mjs';

// Test the shot cycle in the recoiling weapon's local space. A conservative
// box per rail part keeps the receiver clear of the helmet and left cap.
const {build,kits}=await loadFrames();
const lib=await loadLibrary({compare:false});
const spire=lib.units.find(u=>u.kind==='cannon');
for(const kit of ['',...kits.map(k=>k.id)]){
 for(const frame of Object.keys(sources))test('어깨포와 투구·견갑 간격 · '+frame+' '+kit,
  ()=>clearance(build(frame,'cannon',{kit}).bytes));
 if(kit)test('제작실 어깨포 간격 · '+kit,
  ()=>clearance(lib.build(lib.applyKit(spire.recipe,kit),{merge:false}).bytes));
}
const studio=await loadStudio();
for(const frame of Object.keys(sources))for(const kit of studio.kits){
 test('SD-02 제작실 어깨포와 등 장비 · '+frame+' '+kit.id,()=>{
  const r=studio.preset(new URLSearchParams({frame,kit:kit.id,weapon:'cannon'}));
  return clearance(studio.build(r,{merge:false}).bytes,true);
 });
}
async function clearance(bytes,checkPack=false){
 await new Promise(resolve=>setImmediate(resolve));
 const {scene,animations}=await new GLTFLoader().parseAsync(bytes.buffer,'');
 const mixer=new AnimationMixer(scene);
 const cannon=scene.getObjectByName('cannon');
 const obstacles=['neck','pauldronL',...(checkPack?['boosterL']:[])].flatMap(name=>scene.getObjectByName(name).children.filter(n=>n.isMesh));
 const rails=cannon.children.filter(n=>n.isMesh);
 for(const n of [...rails,...obstacles])n.geometry.computeBoundingBox();
 assert.ok(obstacles.length&&rails.length);
 const inv=new Matrix4(),matrix=new Matrix4(),box=new Box3(),tri=new Triangle();
 for(const clip of animations){
  mixer.stopAllAction();
  const action=mixer.clipAction(clip).setLoop(LoopOnce,1);
  action.clampWhenFinished=true;action.play();
  for(const t of clip.tracks[0].times){
   mixer.setTime(t);
   scene.updateMatrixWorld(true);
   inv.copy(cannon.matrixWorld).invert();
   for(const mesh of obstacles){
    const {boundingBox,attributes,index}=mesh.geometry;
    matrix.multiplyMatrices(inv,mesh.matrixWorld);
    box.copy(boundingBox).applyMatrix4(matrix);
    for(const rail of rails){
     const bounds=rail.geometry.boundingBox;
     if(!bounds.intersectsBox(box))continue;
     for(let i=0;i<index.count;i+=3){
      tri.setFromAttributeAndIndices(attributes.position,index.getX(i),index.getX(i+1),index.getX(i+2));
      tri.a.applyMatrix4(matrix);tri.b.applyMatrix4(matrix);tri.c.applyMatrix4(matrix);
      if(bounds.intersectsTriangle(tri))assert.fail([clip.name,t,mesh.name,rail.name].join(' '));
     }
    }
   }
  }
 }
}
