import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AnimationMixer, Box3, LoopOnce, Vector3 as V} from '../../../assets/three/three.module.min.js';
import {loadGLB,measure} from '../../../scripts/mech/final-plan.mjs';
import {sample,clips} from '../05-motion/motion.mjs';

const file=p=>new URL('../'+p,import.meta.url);
const read=p=>JSON.parse(readFileSync(file(p)));
const mech=read('mech.json'),design=read('02-blueprint/design.json');
const previous=process.argv.find(arg=>/^--r(0[6-9]|1[013-9]|20)$/.test(arg));
const revision=previous?Number(previous.slice(3)):Number(mech.study.modelRevision.slice(1));
if(previous)mech.model='04-model/'+previous.slice(2)+'.glb';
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
if(revision>=11){
 for(const [i,parts] of plates.entries()){
  const boxes=name=>parts.filter(p=>p.name.startsWith(name)).map(o=>new Box3().setFromObject(o,true));
  const [handle]=boxes('Handle').filter(b=>b.max.x-b.min.x>10);
  const grip=at('grip'+sides[i]).getWorldPosition(new V());
  assert(handle.containsPoint(grip),'grip misses handle');
  assert(boxes('AmberLine')[0].max.z<boxes('Face')[0].max.z,'lamp must sit below steel');
  assert.equal(boxes('Hatch').length,4);
  assert.equal(boxes('Jaw').length,2);
  const size=new Box3().setFromObject(at('shield'+sides[i]),true).getSize(new V());
  assert(Math.abs(size.x-design.shield.width)<.001&&Math.abs(size.y-design.shield.height)<.001);
 }
}
// Check each plate component separately. The coupler passes under the chest.
const chest=meshes.filter(o=>o.parent===at('waist')&&/^(Battery|GrilleTrim|Cell|Pectoral|Yoke|Headlight|SideBezel|Tow|Thorax)/.test(o.name));
if(revision>=8){
 const front=part=>new Box3().setFromObject(at(part),true).max.z;
 const profile=['Battery','BeltCap','Gorget'].map(front);
 assert(profile[0]>profile[2]&&profile[2]>profile[1],'chest, belt and apron must have distinct depths');
 console.log('chest / belt / apron',profile.map(n=>n.toFixed(2)).join(' / '),'U');
}
if(revision>=9){
 const eyes=meshes.filter(o=>o.parent===at('neck')&&o.name.startsWith('Visor'))
  .map(o=>new Box3().setFromObject(o,true)).sort((a,b)=>a.min.x-b.min.x);
 assert.equal(eyes.length,2);
 const [l,r]=eyes,gap=r.min.x-l.max.x,width=r.max.x-r.min.x;
 assert(Math.abs(l.max.x+r.min.x)<.001&&Math.abs(l.min.x+r.max.x)<.001);
 assert(gap>=1.9&&gap<2.4&&width>=4&&width<5,'check frontal eye spacing and width');
 console.log('single eye width / center gap',width.toFixed(2),gap.toFixed(2),'U');
}
if(revision>=20){
 // Match left/right shells in neutral space, excluding asymmetric decals and hit effects.
 for(const part of ['shoulder','elbow','wrist','hip','knee','ankle','jetMount','booster']){
  const [l,r]=sides.map(side=>meshes.filter(o=>o.parent===at(part+side)).reduce((box,o)=>box.expandByObject(o,true),new Box3()));
  assert(!l.isEmpty()&&!r.isEmpty(),part+' missing shell');
  const mirrored=l.getCenter(new V());mirrored.x*=-1;
  assert(mirrored.distanceTo(r.getCenter(new V()))<.01&&l.getSize(new V()).distanceTo(r.getSize(new V()))<.01,part+' shell asymmetry');
 }
}
if(revision>=21){
 const wraps=sides.map(side=>{
  const cover=meshes.find(o=>o.parent===at('mantle'+side)&&o.name.startsWith('MantleWrap'));
  assert.equal(cover?.material.name,'steel','missing blue shoulder wrap '+side);
  const box=new Box3().setFromObject(cover,true);
  assert(box.max.y>95&&box.min.y<81&&box.min.z<0&&box.max.z>0);
  return box;
 });
 const [l,r]=wraps;
 assert(l.getSize(new V()).distanceTo(r.getSize(new V()))<.01&&Math.abs(l.min.x+r.max.x)<.01);
}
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
  if(revision>=10&&id==='hover'){
   for(const side of sides){
    const shield=at('shield'+side),grip=at('grip'+side);
    const up=new V(0,1,0).transformDirection(waist.clone().multiply(shield.matrixWorld));
    const cant=(side==='L'?1:-1)*Math.atan2(up.x,up.y)*180/Math.PI;
    assert(cant>11&&cant<16,'unexpected shield cant '+side+' '+cant);
    assert(shield.getWorldPosition(new V()).distanceTo(grip.getWorldPosition(new V()))<.001);
   }
  }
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
   // Tapered shield rails have no material at the lower outside box corners.
   // Test all exported vertices against the same camera radius.
   const v=new V();
   for(const o of meshes){
    const vertices=o.geometry.attributes.position;
    for(let k=0;k<vertices.count;k++){
     v.fromBufferAttribute(vertices,k).applyMatrix4(o.matrixWorld);
     reach=Math.max(reach,v.distanceToSquared(center));
    }
   }
  }
 }
 reach=Math.sqrt(reach);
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
