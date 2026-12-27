// Run after mech:build. No arguments = current A and C; a03 a05 = selected
// snapshots; all = A01 through A10 and C. An explicitly missing file fails.
// Read only. Distances use the same U as the neutral blueprint, not screen pixels.
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {AnimationMixer, Box3, LoopOnce, Ray, Triangle, Vector3 as V} from '../../../../assets/three/three.module.min.js';
import {loadGLB, measure} from '../../../../scripts/mech/final-plan.mjs';
import {measureHead} from '../../../../scripts/mech/head-projection.mjs';
import {parents} from '../../../../web/src/mechs/humanoid.mjs';
import {reference as ref} from '../../42-heron-a/02-blueprint/reference.mjs';

const fmt=n=>Number(n.toFixed(5));
const forward=new V(0,0,1);
const profiles=JSON.parse(readFileSync(new URL('../../../parts/frames/profiles.json',import.meta.url)));
const standard=profiles.standard;
const keys=Object.keys(parents);
const world=o=>o.getWorldPosition(new V());
const maxGap=(a,b)=>Math.max(...a.map((v,i)=>v.distanceTo(b[i])));

function meshBounds(root,filter=()=>true,local=null){
 const bounds=new Box3(),v=new V();
 const inv=local?.matrixWorld.clone().invert();
 root.traverse(o=>{
  if(!o.isMesh||!filter(o.name))return;
  const attr=o.geometry.attributes.position;
  for(let i=0;i<attr.count;i++){
   v.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld);
   if(inv)v.applyMatrix4(inv);
   bounds.expandByPoint(v);
  }
 });
 assert.ok(!bounds.isEmpty(),'Missing geometry: '+root.name+' '+filter);
 return bounds;
}

// A tilted rifle may cross the *extension* of a chest plane while sitting
// below the plate. Test the finite triangle surfaces of the two rigid sets.
function surface(mesh){
 const {index,attributes:{position}}=mesh.geometry;
 const points=Array.from({length:position.count},()=>new V());
 const at=i=>points[index?index.getX(i):i];
 const faces=[];
 for(let i=0;i<(index?.count??points.length);i+=3){
  const vertices=[at(i),at(i+1),at(i+2)];
  faces.push({vertices,triangle:new Triangle(...vertices),box:new Box3()});
 }
 const box=new Box3();
 return {name:mesh.name,box,faces,update(inv){
  const matrix=inv.clone().multiply(mesh.matrixWorld);
  points.forEach((p,i)=>p.fromBufferAttribute(position,i).applyMatrix4(matrix));
  box.setFromPoints(points);
  for(const f of faces)f.box.setFromPoints(f.vertices);
 }};
}

function boxGapSq(a,b){
 const dx=Math.max(0,a.min.x-b.max.x,b.min.x-a.max.x);
 const dy=Math.max(0,a.min.y-b.max.y,b.min.y-a.max.y);
 const dz=Math.max(0,a.min.z-b.max.z,b.min.z-a.max.z);
 return dx*dx+dy*dy+dz*dz;
}

// Closest points are a vertex and face or an edge pair, unless an edge
// crosses a face. A closest point beyond a segment end is covered by the
// vertex tests. Test in both directions for triangle intersections.
const ray=new Ray(),point=new V();
function faceGapSq(a,b,best,edges){
 for(let i=0;i<3;i++){
  const v=a.vertices[i],end=a.vertices[(i+1)%3];
  best=Math.min(best,v.distanceToSquared(b.triangle.closestPointToPoint(v,point)));
  ray.origin.copy(v);
  const lengthSq=ray.direction.subVectors(end,v).lengthSq();
  if(!lengthSq)continue;
  ray.direction.normalize();
  if(ray.intersectTriangle(...b.vertices,false,point)&&point.distanceToSquared(v)<=lengthSq)return 0;
  if(edges)for(let j=0;j<3;j++){
   const d=ray.distanceSqToSegment(b.vertices[j],b.vertices[(j+1)%3],point);
   if(d<best&&point.distanceToSquared(v)<=lengthSq)best=Math.max(0,d);
  }
 }
 return best;
}

function carryClearance(waist,mount){
 const torso=waist.children.filter(o=>o.isMesh).map(surface);
 const gun=[];
 mount.traverse(o=>{if(o.isMesh)gun.push(surface(o))});
 const local=mount.matrixWorld.clone().invert();
 for(const mesh of gun)mesh.update(local);
 let best=Infinity,pair;
 return {measure(t){
  if(!best)return;
  const inv=mount.matrixWorld.clone().invert();
  for(const plate of torso){
   plate.update(inv);
   for(const part of gun){
    if(boxGapSq(plate.box,part.box)>=best)continue;
    for(const a of plate.faces){
     if(boxGapSq(a.box,part.box)>=best)continue;
     for(const b of part.faces){
      if(boxGapSq(a.box,b.box)>=best)continue;
      const d=faceGapSq(b,a,faceGapSq(a,b,best,true),false);
      if(d<best){
       best=d;pair=[plate.name,part.name,fmt(t)];
       if(!best)return;
      }
     }
    }
   }
  }
 },report(){
  console.log('carry torso / rifle minimum surface gap (U)',fmt(Math.sqrt(best)),pair);
  assert.ok(Number.isFinite(best)&&best>1e-10,'Torso touches the carried rifle');
 }};
}

const degrees=x=>x*180/Math.PI;
function carryAngles(node,mount,{yaw,pitch}){
 const elbows=['L','R'].map(side=>{
  const elbow=world(node('elbow'+side));
  return degrees(world(node('shoulder'+side)).sub(elbow).angleTo(world(node('wrist'+side)).sub(elbow)));
 });
 // Same orthographic axes as measureHead. Positive = muzzle higher than stock.
 const axis=mount.getWorldDirection(new V()).applyAxisAngle(new V(0,1,0),yaw*Math.PI/180)
  .applyAxisAngle(new V(1,0,0),pitch*Math.PI/180);
 return [...elbows,degrees(Math.atan2(axis.y,Math.abs(axis.x)))];
}

async function check(target){
 assert.match(target,/^(a(?:0[1-9]|10)?|c)$/);
 const variant=target[0];
 const dir=new URL('../../42-heron-'+variant+'/',import.meta.url);
 const mech=JSON.parse(readFileSync(new URL('mech.json',dir)));
 const revision=mech.study?.modelRevision?.toLowerCase()??'a10';
 const version=target==='a'?revision:target;
 const archived=new URL('04-model/'+version+'.glb',dir);
 const model=target==='a'||version==='c'||version==='a10'||(version===revision&&!existsSync(archived))
  ?new URL(mech.model,dir):archived;
 if(target==='a10')assert.equal(revision,'a10','model.glb is not A10 yet');
 const {scene,animations}=await loadGLB(model);
 const motion=variant==='a'&&version>='a03'?'05-motion/motion.mjs':'../../parts/kits/heron/motion.mjs';
 const mod=await import(new URL(motion,dir).href);
 const {clips}=mod;
 const sample=mod.sampleRevision?(root,id,t)=>mod.sampleRevision(root,id,t,version):mod.sample;
 console.log('\n'+version.toUpperCase(),model.pathname.split('/').pop(),motion);
 assert.equal(animations.length,8,'Expected eight baked clips');
 const node=k=>scene.getObjectByName(k);
 const calf=variant==='a'&&version>='a07';
 if(variant==='a'&&!calf)mech.rig.exhaust=['nozzleL','nozzleR'];
 if(calf)for(const side of ['L','R']){
  assert.equal(node('vernier'+side).parent.parent,node('knee'+side));
 }
 const {joints}=measure(scene,mech);
 const neutralError=Math.max(...keys.map(k=>new V(...joints[k]).distanceTo(new V(...standard[k]))));
 const mirrored=keys.filter(k=>k.endsWith('L')).map(k=>{
  const pos=new V(...joints[k]);pos.x*=-1;
  return pos.distanceTo(new V(...joints[k.slice(0,-1)+'R']));
 });
 console.log(mech.id,'neutral',keys.length,'SD-02 max error',fmt(neutralError),'mirror error',fmt(Math.max(...mirrored)));
 assert.ok(neutralError<.001&&Math.max(...mirrored)<.001);
 const head=meshBounds(node('neck'),n=>!/antenna|horn|aerial/i.test(n));
 const shoulders=meshBounds(node('pauldronL')).union(meshBounds(node('pauldronR')));
 const chin=meshBounds(node('neck'),n=>/Chin/i.test(n));
 const breast=meshBounds(node('waist'),n=>/Chest|Breastbone|Pectoral/i.test(n));
 const ratio=100*head.getSize(new V()).x/shoulders.getSize(new V()).x;
 console.log('head / shoulders',fmt(head.getSize(new V()).x),fmt(shoulders.getSize(new V()).x),fmt(ratio)+'%',
  'chin Z',fmt(chin.max.z),'chest Z',fmt(breast.max.z),'clearance',fmt(breast.max.z-chin.max.z));
 assert.ok(chin.max.z<breast.max.z,'Chin extends beyond breastplate');
 if(variant==='a'){
  const current=scene.clone();
  sample(current,ref.clip,ref.phase);
  const after=measureHead(current,ref);
  assert.ok(after.framing.every(Number.isFinite)&&after.framing[0]>0,'Reference camera');
  for(const [part,{ref:target,model}] of Object.entries(after.ratios))
   console.log(part+' % (source, model)',fmt(target),fmt(model));
  if(version!=='a01')assert.deepEqual(after.failures,[],'Projected head outside source tolerance');
 }else if(ratio<21||ratio>25)console.warn('Review neutral proportions');
 if(version==='a02'){
  // Only the A01 → A02 helmet revision preserves every other part.
  const old=await loadGLB(new URL('04-model/a01.glb',dir));
  const current=scene.clone();
  for(const root of [current,old.scene])sample(root,ref.clip,ref.phase);
  current.traverse(o=>{
   if(!o.isMesh||o.parent.name==='neck')return;
   const prev=old.scene.getObjectByName(o.name);
   assert.deepEqual(o.geometry.attributes.position.array,prev.geometry.attributes.position.array,o.name);
   assert.deepEqual(o.matrixWorld.elements,prev.matrixWorld.elements,o.name);
  });
  const signature=clips=>clips.map(c=>[c.name,c.tracks.map(t=>[t.name,t.times,t.values])]);
  assert.deepEqual(signature(animations),signature(old.animations),'A01 motion drift');
 }
 const mount=node(mech.rig.weapon);
 const bore=meshBounds(mount,n=>/Rifle_Bore/i.test(n),mount);
 const clearance=carryClearance(node('waist'),mount),angles=[];
 const pistol=meshBounds(mount,n=>/Rifle_Pistol/i.test(n),mount);
 const foreEnd=meshBounds(mount,n=>/Rifle_Support/i.test(n),mount);
 const tip=bore.getCenter(new V());tip.z=bore.max.z;
 const muzzleGap=tip.distanceTo(new V(...mech.rig.tip));
 console.log('bore end',tip.toArray().map(fmt),'tip error',fmt(muzzleGap));
 assert.ok(muzzleGap<.1,'Check rig.tip and Rifle_Bore');

 // Evaluate the imported tracks independently, comparing their actual world
 // joint positions and muzzle to the live sampler on every authored key.
 const live=scene.clone(),mixer=new AnimationMixer(scene);
 const read=root=>{
  const list=[...keys,...(calf?mech.rig.exhaust:[])].map(k=>root.getObjectByName(k)),gun=root.getObjectByName(mech.rig.weapon);
  return ()=>[...list.map(world),gun.localToWorld(tip.clone())];
 };
 const bakedPose=read(scene),livePose=read(live);
 const edges={},fires=[],recoils=[];
 const contact=new V(2.5,-3.7,27); // standard fore-end seat in sd-rifle.mjs
 let keyError=0,gripGap=0,ankleDelta=0,palmGap=0,midGap=0,count=0;
 assert.deepEqual(clips.attack.shots,[.22,.31,.4,.49,.58]);
 for(const [id,{duration}] of Object.entries(clips)){
  const clip=animations.find(a=>a.name===id);
  assert.ok(clip?.tracks.length&&Math.abs(clip.duration-duration)<.001,'Missing or stale '+id);
  const action=mixer.clipAction(clip).setLoop(LoopOnce,1);
  action.clampWhenFinished=true;
  action.play();
  const frames=Math.round(duration*60);
  const times=Array.from({length:frames*2+1},(_,i)=>i/(frames*2));
  if(id==='attack')for(const t of clips.attack.shots)times.push(t,t+.042);
  for(const t of [...new Set(times)].sort((a,b)=>a-b)){
   mixer.setTime(t*clip.duration);
   const key=Math.abs(t*frames-Math.round(t*frames))<1e-6;
   if(key){
    sample(live,id,t);
    const pose=bakedPose();
    keyError=Math.max(keyError,maxGap(pose,livePose()));count++;
    if(t===0||t===1)edges[id+t]=pose;
   }
   gripGap=Math.max(gripGap,world(node(mech.rig.hand)).distanceTo(world(mount)));
   if(id==='hover')ankleDelta=Math.max(ankleDelta,Math.abs(world(node('ankleL')).y-world(node('ankleR')).y));
   if(id==='carry'){
    assert.ok(mount.worldToLocal(world(node('gripR'))).distanceTo(contact)<.002,'Carry hand detached');
    scene.updateMatrixWorld(true);
    clearance.measure(t);
    angles.push(carryAngles(node,mount,ref));
   }
   if(id==='attack'){
    const dir=mount.getWorldDirection(new V());
    if(t===.4){
     // Broad-phase only. Overlap does not prove the fingers are correctly curled.
     scene.updateMatrixWorld(true);
     const main=meshBounds(node('gripL'),n=>!n.startsWith('Rifle_'),mount);
     const support=meshBounds(node('gripR'),()=>true,mount);
     console.log('hand bounds @ third shot: pistol / fore-end',main.intersectsBox(pistol),support.intersectsBox(foreEnd));
     assert.ok(main.intersectsBox(pistol)&&support.intersectsBox(foreEnd),'Detached hand geometry');
    }
    if(t===0||t===1)assert.ok(dir.y<-.48,'Missing B low ready at '+t);
    if(t>=.2&&t<=.7){
     const gap=mount.worldToLocal(world(node('gripR'))).distanceTo(contact);
     if(key)palmGap=Math.max(palmGap,gap);else midGap=Math.max(midGap,gap);
    }
    if(clips.attack.shots.includes(t))fires.push(dir.angleTo(forward));
    if(clips.attack.shots.some(s=>s+.042===t))recoils.push(dir.y);
   }
  }
  mixer.stopAllAction();
 }
 console.log('carry elbow L / R / projected muzzle slope (degrees, min..max @ yaw',ref.yaw,'pitch',ref.pitch,')',
  ...[0,1,2].map(i=>{const data=angles.map(a=>a[i]);return [fmt(Math.min(...data)),fmt(Math.max(...data))]}));
 if(version==='a10'){
  for(const [l,r,pitch] of angles){
   assert.ok(l>105&&r>105&&l<152&&r<152,'Locked elbows in carry');
   assert.ok(pitch< -6&&pitch> -11,'Check muzzle against the art');
  }
  for(const side of ['L','R']){
   const tip=currentTip(side);
   assert.ok((side==='L'?-1:1)*tip.x>0&&tip.y<-.6,'Check hover jet direction');
  }
 }
 function currentTip(side){
  sample(live,'hover',.25);
  return world(live.getObjectByName('vernier'+side)).sub(world(live.getObjectByName('vector'+side))).normalize();
 }
 clearance.report();
 const transitions=[['hover0','accelerate0'],['accelerate1','brake0'],['brake1','hover0'],
  ['hover0','attack0'],['attack1','hover0'],['boost1','hover0'],['hit1','hover0']];
 const seam=Math.max(...transitions.map(([a,b])=>maxGap(edges[a],edges[b])));
 // Blend the shared boundary poses without advancing time. Matching joint
 // positions alone can miss twists that move the muzzle between endpoints.
 let blend=0;
 for(const [a,b] of transitions){
  const actions=[a,b].map(edge=>{
   const clip=animations.find(c=>c.name===edge.slice(0,-1));
   const action=mixer.clipAction(clip).reset().play();
   action.paused=true;
   action.time=Number(edge.at(-1))*clip.duration;
   return action;
  });
  for(const weight of [.25,.5,.75]){
   actions[0].setEffectiveWeight(1-weight);
   actions[1].setEffectiveWeight(weight);
   mixer.update(0);
   blend=Math.max(blend,maxGap(edges[a],bakedPose()));
  }
  mixer.stopAllAction();
 }
 console.log('clips',animations.length,'keys',count,'max bake error',fmt(keyError),'seam',fmt(seam),'blend',fmt(blend),'hover ankle Y',fmt(ankleDelta));
 console.log('grip error',fmt(gripGap),'support error (key / subframe)',fmt(palmGap),fmt(midGap),
  'shots (rad)',fires.map(fmt),'kick Y',recoils.map(fmt));
 assert.ok(keyError<.003&&seam<.005&&blend<.005&&ankleDelta<1,'Pose or transition drift');
 assert.ok(gripGap<.001&&palmGap<.002&&midGap<.5,'B → C grip drift');
 assert.ok(fires.length===5&&fires.every(v=>v<.04)&&recoils.length===5&&recoils.every(v=>v>.043),'Burst alignment');
}
const args=process.argv.slice(2).map(s=>s.toLowerCase());
const all=[...Array.from({length:10},(_,i)=>'a'+String(i+1).padStart(2,'0')),'c'];
for(const target of new Set(args.length?args.flatMap(v=>v==='all'?all:v):['a','c'])){
 try{await check(target)}
 catch(error){console.error(target,error);process.exitCode=1}
}
