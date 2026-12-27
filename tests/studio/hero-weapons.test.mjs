import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AnimationMixer,LoopOnce,Quaternion,Vector3} from '../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {parents} from '../../web/src/mechs/humanoid.mjs';
import {shaftAxis} from '../../mechs/05-regulus/05-motion/setup.mjs';
import {slotOf} from '../../tools/foundry/slots.mjs';
import {pack} from '../../tools/foundry/glb.mjs';
import {loadWeapons,families} from '../../tools/foundry/weapons/index.mjs';

const read=p=>readFileSync(new URL('../../'+p,import.meta.url));
const {version,...frames}=JSON.parse(read('production/parts/frames/profiles.json'));
const {build}=await loadWeapons();

test('동일 무장 계열의 새 외형이 원형이나 파지 동작을 바꾸지 않는다',()=>{
 const source=build('standard','lance',frames.standard);
 const before=structuredClone(source.parts);
 const custom=build('standard','lance',frames.standard,(parts,frame)=>{
  assert.equal(frame,'standard');
  parts[0].positions[0]+=1;
  return parts;
 });
 assert.notDeepEqual(custom.parts,before);
 assert.deepEqual(custom.rig,source.rig);
 assert.deepEqual(build('standard','lance',frames.standard).parts,before);
});

async function player(data){
 const {scene,animations}=await new GLTFLoader().parseAsync(data,'');
 const mixer=new AnimationMixer(scene);
 const joint=id=>scene.getObjectByName(id);
 return {
  play(id,phase){
   mixer.stopAllAction();
   const clip=animations.find(a=>a.name===id);
   const action=mixer.clipAction(clip).setLoop(LoopOnce,1);
   action.clampWhenFinished=true;
   action.play();
   mixer.setTime(clip.duration*phase);
  },
  point:id=>joint(id).getWorldPosition(new Vector3()),
  direction:id=>joint(id).getWorldQuaternion(new Quaternion()).normalize(),
  local:(id,p)=>joint(id).localToWorld(p)
 };
}

for(const [weapon,family] of Object.entries(families)){
 const folder='mechs/'+family.source+'/';
 const {model}=JSON.parse(read(folder+'mech.json'));
 const original=await player(Uint8Array.from(read(folder+model)).buffer);
 for(const [frame,joints] of Object.entries(frames))test(version+' '+frame+' · '+weapon+' 원형과 접점·동작 비교',async()=>{
  const {rig,parts,clips,hide}=build(frame,weapon,joints);
  assert.ok(parts.length&&parts.every(p=>slotOf(p)==='weapon'&&/^(mask|joint|crimson|steel|ivory|ion|core)$/.test(p.tone)));
  assert.deepEqual(hide,weapon==='claws'?['handL','handR']:[]);
  const view=await player(pack({...rig,parts},{merge:true,sceneOrder:true}).buffer);
  for(const key in parents)assert.ok(view.point(key).distanceTo(new Vector3(...joints[key]))<.001,key);
  assert.deepEqual(Object.keys(clips),rig.animations.map(a=>a.name));
  for(const id of ['hover','boost','accelerate','brake','attack','hit','down'])assert.ok(clips[id]?.label);
  for(const a of rig.animations){
   for(const s of a.samplers)assert.ok(s.output.every(Number.isFinite));
   for(const c of a.channels){
    const key=rig.nodes[c.target.node].name;
    if(c.target.path==='translation')assert.match(key,/^(Hull|shield[LR])$/);
    if(c.target.path==='scale')assert.match(key,/^nozzle[LR]$/);
   }
  }
  function sample(id,t){
   view.play(id,t);
   return rig.nodes.map(n=>view.point(n.name));
  }
  const hover=sample('hover',0),cruise=sample('accelerate',1);
  for(const [id,{peak}] of Object.entries(clips)){
   for(const t of [0,1]){
    if(id==='down'&&t)continue;
    const target=(id==='accelerate'&&t)||(id==='brake'&&!t)?cruise:hover;
    sample(id,t).forEach((p,i)=>assert.ok(p.distanceTo(target[i])<.001,id+' '+rig.nodes[i].name));
   }
   for(const t of [.2,peak,.75]){
    view.play(id,t);
    const split=weapon!=='twinShields'&&['accelerate','brake'].includes(id);
    original.play(split?'boost':id==='attack'?family.attack:id,split?(t+(id==='brake'?1:0))/2:t);
    for(const socket of family.roots){
     const hand=socket==='lance'?'gripL':'grip'+socket.at(-1);
     if(id!=='down')assert.ok(view.point(hand).distanceTo(view.point(socket))<.001);
     assert.ok(view.direction(socket).angleTo(original.direction(socket))<.001,id+' '+socket);
    }
    if(weapon==='lance'){
     const axis=shaftAxis().applyQuaternion(view.direction('lance'));
     assert.ok(axis.dot(new Vector3(0,0,1).applyQuaternion(view.direction('gripL')))>.999);
     if(t===peak&&['attack','rush'].includes(id))assert.ok(axis.z>.995);
    }
    if(weapon==='claws'){
     const digits=rig.nodes.filter(n=>/^(finger|tip|thumb)/.test(n.name));
     assert.equal(digits.length,16);
     for(const {name} of digits)assert.ok(view.direction(name).angleTo(original.direction(name))<.001,id+' '+name);
    }
    if(weapon==='twinShields'&&['guard','block'].includes(id)&&t===peak){
     const a=view.local('shieldL',new Vector3(14,0,18)),b=view.local('shieldR',new Vector3(-14,0,18));
     assert.ok(a.distanceTo(b)<.8&&a.x<b.x);
    }
   }
  }
 });
}
