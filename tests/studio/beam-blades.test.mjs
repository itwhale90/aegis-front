import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Quaternion,Vector3} from '../../assets/three/three.module.min.js';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {spectra,bladeTravel} from '../../tools/foundry/weapons/beam-blades.mjs';
import {trials,sources} from '../../godot/alpha2/trials.mjs';
import {bladeSamples,bladeRate,bladeDuration} from '../../tools/foundry/blade-sound.mjs';

const studio=await loadStudio();
const make=(frame,legs,spectrum)=>studio.build(studio.preset(new URLSearchParams({
 kit:'heron-d',frame,weapon:'blades',legs,spectrum
})));
const field=trials.heronBlades;
test('F · 칼날이 닿은 뒤에도 같은 속도로 통과하고 0.15초 뒤에 한 번만 절단',()=>{
 const clip=make('standard','roller2','roen').clips.attack;
 assert.deepEqual(clip.cuts,[clip.peak]);
 assert.equal(clip.peak,.55/clip.duration);
 assert.equal(clip.side,field.sockets.tips[0].side);
 assert.equal(clip.release,field.release);
 assert.ok(Math.abs((clip.release-clip.peak)*clip.duration-.15)<1e-6);
 const advance=i=>bladeTravel(i/87)-bladeTravel((i-1)/87);
 for(let i=1;i<=87;i++){
  assert.ok(advance(i)>=-1e-6);
  if(i>=29&&i<=44)assert.ok(advance(i)>8&&Math.abs(advance(i)-advance(33))<1e-6);
 }
 assert.ok(advance(56)<advance(44)&&advance(65)<1e-6);
});
for(const {id} of studio.units)test(id+' · 고속 통과 시 오른손만 베고 왼손은 뒤로 유지',()=>{
 for(const legs of ['base','roller','roller2']){
  const {bytes,clips}=make(id,legs,'roen');
  const {nodes,animations}=unpack(bytes),clip=animations.find(c=>c.name==='attack');
  const tracks=Object.fromEntries(clip.channels.map(({target:{node,path},sampler})=>
   [nodes[node].name+'/'+path,clip.samplers[sampler].output]));
  const parents=new Map(nodes.flatMap(n=>(n.children??[]).map(i=>[nodes[i].name,n])));
  assert.equal(clips.attack.duration,bladeDuration);
  assert.deepEqual(clips.attack.cuts,field.beats.attack);
  assert.equal(clip.samplers[0].input.length,88);
  for(const {node,offset,side} of field.sockets.tips){
   const edge=nodes.find(n=>n.name===node);
   assert.equal(parents.get(parents.get(node).name).name,'grip'+side);
   function tip(i,origin=edge,point=offset){
    const p=new Vector3(...point);
    for(let n=origin;n;n=parents.get(n.name)){
     const get=path=>tracks[n.name+'/'+path];
     if(get('scale'))p.multiply(new Vector3().fromArray(get('scale'),3*i));
     p.applyQuaternion(get('rotation')?new Quaternion().fromArray(get('rotation'),4*i):new Quaternion(...n.rotation??[]));
     p.add(get('translation')?new Vector3().fromArray(get('translation'),3*i):new Vector3(...n.translation??[]));
    }
    return p;
   }
   const ankle=nodes.find(n=>n.name==='ankle'+side);
   const ground=tip(0,ankle,[]).y;
   for(let i=0;i<=87;i++){
    const t=tip(i),length=tracks[node+'/scale'][i*3+2];
    if(i<7||i>=67)assert.ok(length<.003);
    if(i>=19&&i<=60)assert.ok(length>.97);
    if(clips.dash){
     assert.ok(t.y>5,id+' '+legs+' '+side+' '+i+' '+t.y);
     assert.ok(Math.abs(tip(i,ankle,[]).y-ground)<.01,'차축 접지 '+i);
    }
    if(side==='L'&&i>=24&&i<=45)assert.ok(t.z< -40&&t.x<0);
   }
   if(side==='R'){
    assert.ok(tip(24).z< -35&&tip(33).z>40&&tip(45).z< -35);
    assert.ok(tip(33).x>65&&tip(36).x>65);
    assert.ok(tip(33).y<tip(33,edge,[]).y);
   }
   assert.ok(tip(87).distanceTo(tip(0))<.001);
  }
 }
});
test('세 발광색은 같은 자세와 장갑을 공유하며 알파 2는 로엔의 제작실 결과를 사용',()=>{
 const base=make('standard','roller2','roen');
 assert.deepEqual(Buffer.from(base.bytes),readFileSync(new URL('../../godot/alpha2/'+sources.heronBlades+'.glb',import.meta.url)));
 const common=info=>info.materials.filter(m=>!['plasma','filament'].includes(m.name));
 for(const {id,beam} of spectra){
  const {info,clips,bytes}=make('standard','roller2',id);
  assert.equal(clips.attack.beam,beam);
  assert.deepEqual(common(info),common(base.info));
  assert.deepEqual(unpack(bytes).animations,unpack(base.bytes).animations);
 }
 const channels=bladeSamples();
 assert.equal(channels.length,2);
 for(const ch of channels){
  assert.equal(ch.length,bladeRate*bladeDuration);
  assert.ok(ch.every(v=>Math.abs(v)<1));
 }
});
