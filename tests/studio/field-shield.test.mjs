import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from '../../assets/three/three.module.min.js';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {trials} from '../../godot/alpha2/trials.mjs';

const studio=await loadStudio();
const design=(frame,shieldMark='crest-roen-aegis-wing')=>studio.preset(new URLSearchParams({
 kit:'heron-d',weapon:'shield',frame,legs:'roller2',shieldMark
}));
const inspect=r=>unpack(studio.build(r,{merge:false}).bytes);

test('로엔과 발테르는 방패 앞면 국장만 다르고 본체, 어깨 문양과 동작은 같다',()=>{
 const roen=inspect(design('standard')),empire=inspect(design('standard','crest-empire'));
 const stamp=p=>p.name==='Insignia_shield';
 assert.equal(roen.parts.filter(stamp).length,1);
 assert.equal(empire.parts.find(stamp).parent,'shieldPlate');
 assert.notDeepEqual(roen.parts.find(stamp).positions,empire.parts.find(stamp).positions);
 assert.deepEqual(roen.parts.filter(p=>!stamp(p)),empire.parts.filter(p=>!stamp(p)));
 assert.deepEqual(roen.animations,empire.animations);
 const empty=design('standard','none');
 assert.ok(!inspect(empty).parts.some(p=>stamp(p)||p.name.startsWith('Shield_Bars')));
 const saved=design('standard','crest-empire');
 const rifle=studio.equip(saved,'weapon','rifle');
 assert.deepEqual(studio.equip(JSON.parse(JSON.stringify(rifle)),'weapon','shield'),saved);
});

for(const frame of ['light','standard','heavy'])test(frame+' · 방패 선행, 접촉, 제동과 대기 복귀',()=>{
 const {nodes,animations}=inspect(design(frame));
 const clip=animations.find(a=>a.name==='attack');
 const keys=Object.fromEntries(clip.channels.map(({target,sampler})=>
  [nodes[target.node].name+'/'+target.path,clip.samplers[sampler].output]));
 const offsets=Object.fromEntries(nodes.map(n=>[n.name,new Vector3(...(n.translation??[]))]));
 const end=clip.samplers[0].input.length-1;
 function sample(t){
  const i=Math.round(end*t);
  const root=new Vector3().fromArray(keys['Hull/translation'],3*i);
  const pos=root.clone(),q=new Quaternion();
  for(const id of ['Hull','waist','shoulderR','elbowR','wristR','gripR','shieldR']){
   if(id!=='Hull')pos.add(offsets[id].clone().applyQuaternion(q));
   if(keys[id+'/rotation'])q.multiply(new Quaternion().fromArray(keys[id+'/rotation'],4*i));
  }
  const tip=trials.heronGuard.sockets.tips[0];
  const face=pos.add(new Vector3(...tip.offset).applyQuaternion(q));
  const normal=new Vector3(...tip.axis).applyQuaternion(q);
  return {root,face,normal};
 }
 const start=sample(0),load=sample(.24),drive=sample(.43);
 const hit=sample(trials.heronGuard.beats.attack[0]),stop=sample(.57);
 assert.ok(load.root.y<start.root.y-7&&load.root.z<0&&Math.abs(load.face.x)<7);
 assert.ok(drive.face.z>load.face.z+26&&hit.face.z>drive.face.z+10);
 assert.ok(Math.abs(hit.face.x)<1&&hit.normal.z>.999);
 assert.ok(stop.root.y<hit.root.y-6&&stop.face.z<hit.face.z-15);
 assert.ok(sample(1).face.distanceTo(start.face)<.001);
 for(let i=0;i<=end;i++)assert.ok(sample(i/end).face.y>40);
});
