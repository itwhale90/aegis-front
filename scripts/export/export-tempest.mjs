// npm install --prefix .local/lancer-tools three@0.180.0
// node scripts/export/export-tempest.mjs
// 11-tempest.png only shows a front 3/4 view. Rear vents, jet mounts and
// launcher depth are inferred. +Z forward, +Y up. Effects live in the viewer.
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import * as T from '../../assets/three/three.module.min.js';
import {GLTFExporter} from '../../.local/lancer-tools/node_modules/three/examples/jsm/exporters/GLTFExporter.js';
import {GLTFLoader} from '../../.local/lancer-tools/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {makeTempest,poseTempest,clips,seconds} from '../../web/src/mechs/tempest-model.mjs';

globalThis.FileReader=class {
 readAsArrayBuffer(blob){
  blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.()});
 }
};
const model=makeTempest(),{root,hips,chest,legs,pods,slide}=model;
const remove=[];
root.traverse(o=>{if(o.isLineSegments||o.name==='Ink')remove.push(o)});
for(const o of remove)o.removeFromParent();
const nodes=[hips,chest,slide,...legs.flatMap(l=>[l.leg,l.knee,l.foot]),...pods.map(p=>p.rack)];
const animations=clips.map((name,i)=>{
 const frames=Math.round(seconds[i]*30),times=[],tracks=[];
 const samples=nodes.flatMap(node=>['position','quaternion'].map(key=>({node,key,values:[]})));
 for(let f=0;f<=frames;f++){
  times.push(seconds[i]*f/frames);
  poseTempest(model,i,f/frames);
  for(const {node,key,values} of samples)values.push(...node[key].toArray());
 }
 for(const {node,key,values} of samples){
  const width=key==='position'?3:4;
  if(!values.some((v,j)=>Math.abs(v-values[j%width])>1e-6))continue;
  const Track=width===3?T.VectorKeyframeTrack:T.QuaternionKeyframeTrack;
  tracks.push(new Track(node.name+'.'+key,times,values));
 }
 return new T.AnimationClip(name,seconds[i],tracks);
});
poseTempest(model,0,0);
const data=await new GLTFExporter().parseAsync(root,{binary:true,animations});
const loaded=await new GLTFLoader().parseAsync(data,'');
assert.deepEqual(loaded.animations.map(a=>a.name),clips);
assert.ok(loaded.scene.getObjectByName('Muzzle'));
const mixer=new T.AnimationMixer(loaded.scene);
for(const [i,clip] of loaded.animations.entries()){
 mixer.clipAction(clip).play();
 for(const t of [.15,.4,.55,.88]){
  mixer.setTime(seconds[i]*t);
  poseTempest(model,i,t);
  for(const node of nodes){
   const copy=loaded.scene.getObjectByName(node.name);
   assert.ok(copy.position.distanceTo(node.position)<.04 && copy.quaternion.angleTo(node.quaternion)<.01,node.name);
  }
 }
 mixer.stopAllAction();
}
await writeFile(new URL('../../tmp/initial-mechs/assets/tempest.glb',import.meta.url),new Uint8Array(data));
console.log(data.byteLength,clips);
