import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AnimationMixer, Box3, LoopOnce, Vector3 as V} from '../../../assets/three/three.module.min.js';
import {loadGLB,measure} from '../../../scripts/final-plan.mjs';
import {sample,clips} from '../05-motion/motion.mjs';

const file=p=>new URL('../'+p,import.meta.url);
const read=p=>JSON.parse(readFileSync(file(p)));
const mech=read('mech.json'),design=read('02-blueprint/design.json');
const revision=process.argv.includes('--r06')?6:7;
if(revision===6)mech.model='04-model/r06.glb';
const {scene}=await loadGLB(file(mech.model)), baked=await loadGLB(file(mech.model));
const at=n=>scene.getObjectByName(n);
const info=measure(scene,mech);
assert.deepEqual(info.joints,design.anchors);
assert.equal(info.sockets.gripGap,0);
assert.deepEqual(Object.keys(clips).sort(),baked.animations.map(a=>a.name).sort());
const surfaces=new Set(),meshes=[];
scene.traverse(o=>{
 if(!o.isMesh)return;
 surfaces.add([o.parent.name,o.name.replace(/^\w+?_(Layer)?/,'').replace(/\d+$/,''),o.material.name].join(':'));
 o.geometry.computeBoundingBox();
 if(!o.name.startsWith('Jet_'))meshes.push(o);
});
assert(surfaces.size+3<=256,'ink pass overflow');
const bounds=new Box3();
for(const o of meshes)bounds.expandByObject(o,true);
assert.equal(bounds.max.y,124);
assert(Math.abs(bounds.min.y)<.001);
const sides=['L','R'];
for(const side of sides){
 const shield=at('shield'+side);
 assert.equal(shield.parent,at('grip'+side));
 assert(shield.position.length()<.001);
}
const plates=sides.map(side=>meshes.filter(o=>o.parent===at('shield'+side)));
// Check each plate component separately. The coupler passes under the chest.
const chest=meshes.filter(o=>o.parent===at('waist')&&/^(Battery|GrilleTrim|Cell|Pectoral|Yoke|Headlight|SideBezel|Tow|Thorax)/.test(o.name));
const nodes=[];
scene.traverse(o=>{if(!o.isMesh&&o.name&&o!==scene)nodes.push([o,baked.scene.getObjectByName(o.name)])});
let worst=0,count=0;
for(const clip of baked.animations){
 const id=clip.name, n=Math.round(clips[id].duration*60);
 const mixer=new AnimationMixer(baked.scene);
 const action=mixer.clipAction(clip).setLoop(LoopOnce,1);
 action.clampWhenFinished=true;
 action.play();
 let gap=Infinity,reach=0, clearance=Infinity;
 for(let i=0;i<=n;i++){
  count++;
  const pose=sample(scene,id,i/n,revision);
  scene.updateMatrixWorld(true);
  mixer.setTime(clip.duration*i/n);
  baked.scene.updateMatrixWorld(true);
  for(const [o,b] of nodes){
   const err=Math.max(...o.matrixWorld.elements.map((v,j)=>Math.abs(v-b.matrixWorld.elements[j])));
   assert(err<.002,id+' frame '+i+' '+o.name+' discrepancy '+err);
   worst=Math.max(worst,err);
  }
  const waist=at('waist').matrixWorld.clone().invert();
  if(id==='guard'||id==='block'){
   const local=o=>o.geometry.boundingBox.clone().applyMatrix4(waist.clone().multiply(o.matrixWorld));
   const armor=chest.map(local);
   for(const piece of plates.flat()){
    const shield=local(piece);
    for(const part of armor){
     if(part.max.x<shield.min.x||part.min.x>shield.max.x||part.max.y<shield.min.y||part.min.y>shield.max.y)continue;
     clearance=Math.min(clearance,shield.min.z-part.max.z);
    }
   }
  }
  const boxes=plates.map(list=>{
   const box=new Box3();
   for(const o of list)box.union(o.geometry.boundingBox.clone().applyMatrix4(waist.clone().multiply(o.matrixWorld)));
   return box;
  });
  gap=Math.min(gap,boxes[1].min.x-boxes[0].max.x);
  for(const side of sides){
   for(const [parent,child] of [['shoulder','elbow'],['elbow','wrist'],['hip','knee'],['knee','ankle']]){
    const len=k=>new V(...design.anchors[k+side]), pos=k=>at(k+side).getWorldPosition(new V());
    assert(Math.abs(len(parent).distanceTo(len(child))-pos(parent).distanceTo(pos(child)))<.001);
   }
  }
  {
   const center=new V(0,61-32*pose.down,0);
   for(const o of meshes){
    const box=o.geometry.boundingBox;
    for(let mask=0;mask<8;mask++){
     const v=new V(...['x','y','z'].map((k,bit)=>(mask&(1<<bit)?box.min:box.max)[k]));
     reach=Math.max(reach,v.applyMatrix4(o.matrixWorld).distanceTo(center));
    }
   }
  }
 }
 const halfSpan=id==='down'?112.5:['hit','attack'].includes(id)?97:88;
 if(['guard','block'].includes(id)&&revision>=7){
  assert(Number.isFinite(clearance)&&clearance>0,id+' shield crosses chest envelope');
  console.log('shield to chest >=',clearance.toFixed(3),'U');
 }
 assert(reach<halfSpan-2,id+' exceeds turntable clearance');
 assert(gap>=design.shield.guardGap-.001,id+' shield overlap');
 if(['guard','block'].includes(id))assert(Math.abs(gap-design.shield.guardGap)<.001);
 console.log(id,n+1,'frames, min shield gap',gap.toFixed(3),'U, body radius <=',reach.toFixed(1));
 mixer.stopAllAction();
}
sample(scene,'rest',0);
assert.deepEqual(measure(scene,mech).joints,design.anchors);
console.log('PASS',Object.keys(info.joints).length,'anchors,',surfaces.size,'ink groups,',count,'samples, worst matrix error',worst);
