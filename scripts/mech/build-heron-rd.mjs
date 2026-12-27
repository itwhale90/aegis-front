// node scripts/mech/build-heron-rd.mjs
// Export the foundry clips unchanged. Check each weapon before field import.
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from '../../assets/three/three.module.min.js';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {rollers} from '../../production/parts/kits/heron-d/roller.mjs';

const studio=await loadStudio();
for(const [weapon,file] of [['shield','rd-02-guard'],['rifle','rd-02'],['cannon','rd-02-cannon'],['blades','rd-02-blades']]){
 const recipe=studio.preset(new URLSearchParams({kit:'heron-d',frame:'standard',weapon,legs:'roller2'}));
 const {bytes}=studio.build(recipe);
 const {nodes,animations}=unpack(bytes);
 const tracks=clip=>Object.fromEntries(clip.channels.map(({target:{node,path},sampler})=>
  [nodes[node].name+'/'+path,clip.samplers[sampler].output]));
 // Check axle contact in rig space for each keyframe, including the braking lean.
 const {axles}=rollers.find(r=>r.id==='roller2');
 const offsets=Object.fromEntries(nodes.map(n=>[n.name,new Vector3(...(n.translation??[0,0,0]))]));
 for(const clip of animations){
  const pose=tracks(clip);
  for(let i=0;i<pose['Hull/translation'].length/3;i++){
   for(const side of ['L','R']){
    const p=new Vector3().fromArray(pose['Hull/translation'],i*3);
    const q=new Quaternion().fromArray(pose['Hull/rotation'],i*4);
    for(const joint of ['hip','knee','ankle']){
     const name=joint+side;
     p.add(offsets[name].clone().applyQuaternion(q));
     q.multiply(new Quaternion().fromArray(pose[name+'/rotation'],i*4));
    }
    for(const {id,radius} of axles){
     const y=p.y+offsets[id+side].clone().applyQuaternion(q).y;
     assert.ok(Math.abs(y-radius)<.001,`${clip.name} frame ${i} ${id+side} height ${y}`);
    }
   }
  }
 }
 await writeFile(new URL('../../production/parts/kits/heron-d/'+file+'.glb',import.meta.url),bytes);
 console.log(file,bytes.length,'bytes',animations.map(c=>c.name).join(', '));
}
