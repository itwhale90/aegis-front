import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from '../../assets/three/three.module.min.js';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {bore,handle} from '../../production/parts/kits/heron-d/heavy-cannon.mjs';
import {trials} from '../../godot/alpha2/trials.mjs';

const studio=await loadStudio();
const field=trials.heronCannon;
for(const frame of ['light','standard','heavy'])for(const legs of ['auto','roller','roller2']){
 test(frame+' · '+legs+' · 양손 중포의 그립, 포구, 조준과 반동',()=>{
  const recipe=studio.preset(new URLSearchParams({kit:'heron-d',frame,legs,weapon:'cannon'}));
  const {bytes,clips}=studio.build(recipe);
  const {nodes,animations}=unpack(bytes);
  assert.equal(nodes.some(n=>n.name==='cannon'),false);
  assert.equal(nodes.find(n=>n.name==='gripL').children.includes(nodes.findIndex(n=>n.name==='weapon')),true);
  assert.deepEqual(field.sockets.tips.map(t=>[t.node,t.offset]),[['weapon',bore]]);
  const offset=Object.fromEntries(nodes.map(n=>[n.name,new Vector3(...(n.translation??[]))]));
  for(const clip of animations){
   const {name}=clip;
   const tracks=Object.fromEntries(clip.channels.map(({target,sampler})=>
    [nodes[target.node].name+'/'+target.path,clip.samplers[sampler].output]));
   const input=clip.samplers[0].input;
   const fire=['attack','beam'].includes(name);
   const {peak,shots,muzzle}=clips[name];
   if(fire){
    assert.deepEqual(muzzle,bore);
    assert.deepEqual(shots,[peak]);
    assert.deepEqual(shots,field.beats[name]);
   }
   let pre,post;
   for(let i=0;i<input.length;i++){
    const t=input[i]/input.at(-1);
    const rotation=id=>new Quaternion().fromArray(tracks[id+'/rotation'],4*i);
    const hull=rotation('Hull');
    const torso=hull.clone().multiply(rotation('waist'));
    const hand=side=>{
     const q=torso.clone(),p=offset.waist.clone().applyQuaternion(hull);
     for(const link of ['shoulder','elbow','wrist','grip']){
      const key=link+side;
      p.add(offset[key].clone().applyQuaternion(q));
      q.multiply(rotation(key));
     }
     return {p,q};
    };
    const {p,q}=hand('L');
    const socket=xyz=>new Vector3(...xyz).applyQuaternion(q).add(p);
    assert.ok(socket(handle).distanceTo(hand('R').p)<.001,name+' support '+i);
    const port=socket(bore).add(new Vector3().fromArray(tracks['Hull/translation'],3*i));
    if(legs!=='auto')assert.ok(port.y>(name==='down'?8:20),name+' muzzle '+i);
    if(!fire)continue;
    assert.ok(new Vector3(1,0,0).applyQuaternion(torso).x>.89);
    if(t>=peak-.055&&t<=peak){
     assert.ok(new Vector3(0,0,1).applyQuaternion(q).z>.9999);
     pre=port.z;
    }
    if(t>peak+.04&&t<peak+.055)post=port.z;
   }
   if(fire)assert.ok(pre-post>1,name+' recoil '+(pre-post));
  }
 });
}
