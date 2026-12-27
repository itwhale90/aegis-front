import {loadGLB} from '../../../../scripts/mech/final-plan.mjs';
import {AnimationMixer} from '../../../../assets/three/three.module.min.js';
import assert from 'node:assert/strict';
const {scene,animations}=await loadGLB(new URL('../04-model/model.glb',import.meta.url));
const all=[];scene.traverse(o=>{if(o.isMesh)all.push(o)});
assert(!all.some(o=>/Pouch|Clip_Silver/.test(o.name)));assert(all.filter(o=>/^Hip_Ivory_[LR]/.test(o.name)).length===2);
for(const slot of ['arms','torso','legs']){
 const file=new URL('../../../parts/kits/heron-d/'+slot+'.glb',import.meta.url);
 const {scene:group,animations:clips}=await loadGLB(file);
 const meshes=[];group.traverse(o=>{if(o.isMesh){assert.equal(o.userData.part,slot);meshes.push([o,scene.getObjectByName(o.name)])}});
 assert.equal(meshes.length,all.filter(o=>o.userData.part===slot).length);
 let err=0;
 for(const c of animations){
  const a=new AnimationMixer(scene),b=new AnimationMixer(group);
  a.clipAction(c).play();if(slot!=='torso'||c.name!=='rest')b.clipAction(clips.find(t=>t.name===c.name)).play();
  for(let n=0;n<=60;n++){
   a.setTime(c.duration*n/60);b.setTime(c.duration*n/60);scene.updateMatrixWorld(true);group.updateMatrixWorld(true);
   for(const [o,ref] of meshes){
    const m=o.matrixWorld.elements,r=ref.matrixWorld.elements;
    for(let i=0;i<16;i++)err=Math.max(err,Math.abs(m[i]-r[i]));
   }
  }
  a.stopAllAction();b.stopAllAction();
 }
 console.log(slot,meshes.length,clips.length,'max deviation',err);
 assert(err<.0001)
}
