import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3,Vector3,AnimationMixer,LoopOnce} from '../../../assets/three/three.module.min.js';
import {loadGLB,measure} from '../../../scripts/mech/final-plan.mjs';
import {parents} from '../../../web/src/mechs/humanoid.mjs';
import {sample,clips,poseHand} from '../05-motion/motion.mjs';

const here=new URL('../',import.meta.url);
const json=file=>JSON.parse(readFileSync(new URL(file,here)));
const mech=json('mech.json');
const {scene,animations}=await loadGLB(new URL(mech.model,here));
const ref=json('../../mechs/05-regulus/02-blueprint/final.json');
const frame=(await loadGLB(new URL('04-model/frame.glb',here))).scene;
const report=JSON.parse(JSON.stringify(measure(scene,mech)));
assert.deepEqual(report.joints,ref.joints);
assert.deepEqual(report.joints,json('02-blueprint/final.json').joints);
assert.deepEqual(animations.map(a=>a.name),Object.keys(clips));
assert.equal(report.sockets.gripGap,0);
const pt=node=>node.getWorldPosition(new Vector3());
for(const k of Object.keys(parents)){
 assert.ok(pt(scene.getObjectByName(k)).distanceTo(pt(frame.getObjectByName(k)))<.001,k);
}
const box=node=>new Box3().setFromObject(node,true);
const previous=(await loadGLB(new URL('04-model/f07.glb',here))).scene;
const width=(root,name)=>box(root.getObjectByName(name)).getSize(new Vector3()).x;
for(const name of ['Helmet','Muzzle']){
 const ratio=width(scene,name)/width(previous,name);
 assert.ok(ratio<.86&&ratio>.8,name+' vs F07');
}
for(const side of ['L','R']){
 const pod=scene.getObjectByName('booster'+side);
 const panels=pod.children.filter(o=>o.name.startsWith('Flash')).map(box);
 const axis=box(pod.children.find(o=>/^Pod[0-9]*$/.test(o.name))).getCenter(new Vector3()).x;
 assert.equal(panels.length,2);
 const offsets=panels.map(p=>p.getCenter(new Vector3()).x-axis);
 assert.ok(Math.abs(offsets[0]+offsets[1])<.01&&!panels[0].intersectsBox(panels[1]));
 const bridge=box(pod.children.find(o=>o.name.startsWith('Saddle')));
 assert.ok(panels.every(panel=>panel.intersectsBox(bridge)),side+' connected dorsal shell');
 const fingers=[0,1,2].map(i=>pt(scene.getObjectByName('finger'+i+side)));
 assert.ok(fingers[0].z>fingers[1].z+5&&fingers[1].z>fingers[2].z+5);
 assert.ok(pt(scene.getObjectByName('thumbTip'+side)).z>fingers[0].z);
}
// Sweep each detached hand in its own space. Only compare cutting surfaces.
const probe=(await loadGLB(new URL(mech.model,here))).scene;
for(const side of ['L','R']){
 const hand=probe.getObjectByName('grip'+side);
 hand.removeFromParent();
 hand.position.set(0,0,0);
 const find=n=>hand.getObjectByName(n+side);
 const blades=i=>[find('finger'+i),find('tip'+i)].map(n=>box(n.children.find(o=>o.name.startsWith('Talon'))));
 for(let j=0;j<=60;j++){
  const curl=-.21+.57*j/60;
  poseHand(hand,side,curl,Math.max(0,1-Math.abs(curl)/.18));
  hand.updateMatrixWorld(true);
  const rows=[0,1,2].map(blades);
  for(const [i,row] of rows.entries()){
   for(const other of rows.slice(i+1)){
    assert.ok(row.every(a=>other.every(b=>!a.intersectsBox(b))),side+' neighbouring digits '+j);
   }
   const axis=pt(find('tip'+i)).sub(pt(find('finger'+i))).normalize();
   const blade=find('tip'+i).children.find(o=>o.name.startsWith('Talon'));
   const points=blade.geometry.attributes.position;
   const bevel=new Vector3();
   for(let k=0;k<points.count;k++){
    const vertex=new Vector3().fromBufferAttribute(points,k);
    if(vertex.lengthSq()>bevel.lengthSq())bevel.copy(vertex);
   }
   bevel.transformDirection(blade.matrixWorld);
   assert.ok(axis.dot(bevel)>.36,side+' blade folds back at '+j);
  }
 }
}
console.log('61 hand poses per side · three separate blades');
const f08=await loadGLB(new URL('04-model/f08.glb',here));
const size=(root,name)=>box(root.getObjectByName(name)).getSize(new Vector3());
const f22=await loadGLB(new URL('04-model/f22.glb',here));
const collar=box(scene.getObjectByName('Pectoral'));
const slits=scene.getObjectByName('waist').children.filter(o=>o.name.startsWith('Slits'));
assert.equal(slits.length,4);
assert.ok(collar.min.y>box(f22.scene.getObjectByName('Pectoral')).min.y+2);
assert.ok(slits.every(o=>box(o).max.y<collar.max.y-4),'lamps below the raised lateral collar');
const guard=scene.getObjectByName('Guard');
assert.equal(guard.parent.name,'Hull');
for(const side of ['L','R']){
 const cap=scene.getObjectByName('hip'+side).children.find(o=>o.name.startsWith('HipCap'));
 const a=box(cap),b=box(guard);
 assert.ok(side==='L'?a.max.x<b.min.x:b.max.x<a.min.x,'hip guard clearance '+side);
}
const f21=await loadGLB(new URL('04-model/f21.glb',here));
function shellSize(root,side){
 const bounds=new Box3();
 for(const o of root.getObjectByName('booster'+side).children){
  if(o.isMesh&&!/^(Dock|Gimbal)/.test(o.name)) bounds.union(box(o));
 }
 return bounds.getSize(new Vector3());
}
for(const side of ['L','R']){
 const before=shellSize(f21.scene,side),after=shellSize(scene,side);
 console.log('Pod shell '+side+' (U)',before.toArray(),after.toArray());
 assert.ok(after.x/before.x>.80&&after.x/before.x<.87&&Math.abs(after.z-before.z)<.01);
 const stripes=scene.getObjectByName('mantle'+side).children.filter(o=>o.name.startsWith('Rank'));
 assert.equal(stripes.length,3);
 for(const stripe of stripes){
  const p=box(stripe).getCenter(new Vector3());
  assert.ok(Math.abs(p.x)>36&&Math.abs(p.z)<8,'outer shoulder '+side);
 }
 for(const [joint,parts] of [['hip',['KneeBorder','KneeStripe']],['knee',['GreaveFacet','ShinPlate']]]){
  const meshes=scene.getObjectByName(joint+side).children;
  for(const prefix of parts) assert.ok(meshes.some(o=>o.isMesh&&o.name.startsWith(prefix)),prefix+side);
 }
}
for(const name of ['Helmet','Muzzle']){
 assert.ok(width(scene,name)<=width(f08.scene,name)+.01,name+' body excluding horns');
}
const podRatio=size(scene,'boosterL').z/size(f08.scene,'boosterL').z;
const beltRatio=width(scene,'Belt')/width(f08.scene,'Belt');
console.log('Pod length, belt width vs F08',podRatio,beltRatio);
assert.ok(podRatio>1.09&&podRatio<1.16);
assert.ok(beltRatio>=.84&&beltRatio<=.91);
const gaps={};
function clearance(pose){
 scene.updateMatrixWorld(true);
 for(const [side,s] of [['L',-1],['R',1]]){
  const part=k=>scene.getObjectByName(k+side);
  assert.equal(part('claw').parent,part('grip'));
  assert.equal(part('claw').position.length(),0);
  const claw=box(part('claw'));
  const thigh=new Box3();
  for(const obj of part('hip').children)if(obj.isMesh)thigh.union(box(obj));
  const inner=b=>s>0?b.min.x:-b.max.x;
  const outer=b=>s>0?b.max.x:-b.min.x;
  const gap=inner(claw)-outer(thigh);
  let distance=Infinity;
  for(const j of part('jetMount').children.filter(o=>o.isMesh)){
   const digits=[];
   part('claw').traverse(o=>{if(o.isMesh)digits.push(o)});
   for(const c of digits){
    const jet=box(j),finger=box(c);
    const delta=jet.max.clone().sub(finger.min).min(finger.max.clone().sub(jet.min)).min(new Vector3());
    distance=Math.min(distance,delta.length());
   }
  }
  assert.ok(gap>0&&distance>0,pose+side+' claw clearance');
  gaps[pose+side]=[gap,distance].map(v=>+v.toFixed(2));
 }
}
clearance('neutral');
for(const phase of [0,.25,.5,.75,1]){
 sample(scene,'hover',phase);
 clearance('hover'+phase);
}
console.log('Minimum lateral thigh clearance and jet box distance (U)',gaps);

const {trackedTip}=mech.rig;
const tip=root=>root.getObjectByName(trackedTip.node).localToWorld(new Vector3(...trackedTip.offset));
const baked=(await loadGLB(new URL(mech.model,here))).scene;
assert.ok(tip(baked).distanceTo(new Vector3(...report.sockets.tip))<.001);
const mixer=new AnimationMixer(baked);
const markers=[...Object.keys(parents),'tip1L','tip0L','tip2L','tip1R','thumbL','thumbR','thumbTipL','thumbTipR'];
for(const animation of animations){
 const id=animation.name;
 const action=mixer.clipAction(animation).setLoop(LoopOnce,1);
 action.clampWhenFinished=true;action.play();
 let deviation=0;
 for(const t of [0,.17,.28,.47,.57,.76,.98]){
  const steps=Math.round(clips[id].duration*60);
  const phase=Math.round(steps*t)/steps;
  sample(scene,id,phase);
  mixer.setTime(phase*animation.duration);
  for(const k of markers){
   deviation=Math.max(deviation,pt(scene.getObjectByName(k)).distanceTo(pt(baked.getObjectByName(k))));
  }
  deviation=Math.max(deviation,tip(scene).distanceTo(tip(baked)));
 }
 action.stop();
 console.log(id,'max GLB sample deviation',deviation.toFixed(5));
 assert.ok(deviation<.002);
}
sample(scene,'rend',0);
const rest=tip(scene);
sample(scene,'rend',clips.rend.peak);
const impact=tip(scene);
console.log('strike',impact.toArray());
// Compare the same normalized strike frame in both baked exports.
function contact(model,tracks){
 const animation=tracks.find(a=>a.name==='rend');
 const playback=new AnimationMixer(model);
 playback.clipAction(animation).play();
 playback.setTime(clips.rend.peak*animation.duration);
 model.updateMatrixWorld(true);
 return tip(model);
}
const delta22=contact(f22.scene,f22.animations).distanceTo(contact(baked,animations));
console.log('Strike drift from F22',delta22);
assert.ok(delta22<.002);
const delta21=contact(f21.scene,f21.animations).distanceTo(contact(baked,animations));
console.log('Strike drift from F21',delta21);
assert.ok(delta21<.002);
const f15=await loadGLB(new URL('04-model/f15.glb',here));
const change=contact(f15.scene,f15.animations).distanceTo(contact(baked,animations));
console.log('Strike drift from F15',change);
assert.ok(change<.002);
const drift=contact(f08.scene,f08.animations).distanceTo(contact(baked,animations));
console.log('Strike drift from F08',drift);
assert.ok(drift<.002);
assert.ok(impact.z-rest.z>35&&Math.abs(impact.x)<10&&impact.y>50&&impact.y<80);
sample(scene,'rend',1);
assert.ok(tip(scene).distanceTo(rest)<.001);
