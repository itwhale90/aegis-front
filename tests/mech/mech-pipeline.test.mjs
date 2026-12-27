import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,AnimationMixer,LoopOnce} from '../../assets/three/three.module.min.js';
import {measure,loadGLB,finalPlan} from '../../scripts/mech/final-plan.mjs';
import {readPackages,rosterSource} from '../../scripts/mech/mech-packages.mjs';
import {roster,mechOf,abilities} from '../../core/battle/roster.mjs';
import {parents,proportions,commonClips} from '../../web/src/mechs/humanoid.mjs';
import {classTraits} from '../../core/battle/traits.mjs';
import {attackName,CLASSES} from '../../core/battle/data.mjs';
import {template,readDesign,testBattle,resizeDesign} from '../../core/maps/map-design.mjs';
import {valid,save,load} from '../../core/battle/storage.mjs';
import {apply,shot} from '../../core/battle/rules.mjs';
const packages=readPackages();
const read=url=>readFileSync(url,'utf8').replaceAll('\r\n','\n');

test('기체 등록 · 도감과 전장 목록이 같으며 각 기체에 병종과 고유 판정이 있다',()=>{
 assert.equal(read(new URL('../../core/mechs/packages.generated.mjs',import.meta.url)),rosterSource(packages));
 assert.equal(new Set(roster.map(m=>m.id)).size,roster.length);
 for(const m of roster){
  assert.ok(CLASSES[m.type]&&classTraits[m.type]?.trait&&m.trait&&m.effect,m.id);
  assert.equal(abilities[m.ability],m.type);
  assert.equal(mechOf({mech:m.id}),m);
 }
 for(const type in CLASSES)assert.equal(mechOf({type}).type,type);
});

test('편집맵 · 기동형 두 종류와 적 레귤루스의 저장·복원, 미리보기와 실피해',()=>{
 const d=template();
 d.positions.a2.mech='05-regulus';
 assert.equal(mechOf(testBattle(d).units.a2).name,'레귤루스');
 d.positions.a2.mech='scout';
 d.positions.a6={team:'ally',type:'scout',mech:'05-regulus',x:4,y:7};
 d.positions.e7.mech='05-regulus';d.positions.e7.type='scout';
 const {design}=resizeDesign(readDesign(JSON.parse(JSON.stringify(d))),18,16);
 const s=testBattle(design);
 assert.equal(attackName(s.units.a2),'황색 빔 검');
 assert.equal(attackName(s.units.a6),'창 찌르기');
 assert.equal(mechOf(s.units.e7).name,'레귤루스');
 assert.equal(s.units.e7.team,'enemy');
 const store={getItem(k){return this[k]},setItem(k,v){this[k]=v}};
 assert.ok(valid(s));save(store,s);
 const restored=load(store).state;
 assert.deepEqual(restored.units,s.units);
 const preview=shot(restored,'a6','e4'),hp=restored.units.e4.hp;
 const {state}=apply(restored,{type:'attack',id:'a6',target:'e4'});
 assert.equal(state.units.e4.hp,hp-preview.damage);
 assert.equal(state.units.a6.acted,true);
 assert.deepEqual(state.units.a2,s.units.a2);
 d.positions.a2.type='shield';
 assert.throws(()=>readDesign(d));
 d.positions.a2.mech='unknown';assert.throws(()=>readDesign(d));
 assert.equal(testBattle(template()).units.a2.type,'scout');
});

for(const {mech} of packages){
 const base=new URL('../../mechs/'+mech.id+'/',import.meta.url);
 test(mech.name+' · 최종 GLB 정투영 및 관절 데이터가 현재 도면과 일치한다',async()=>{
  const files=await finalPlan(base);
  if(mech.id==='05-regulus'&&mech.version==='R15'){
   assert.deepEqual(JSON.parse(files['final.json']).changes,{neck:[0,0,-2.2],crown:[0,-1,-2.2],crest:[0,0,-2.6419]});
  }
  for(const [key,value] of Object.entries(files))assert.ok(read(new URL('02-blueprint/'+key,base))===value,key+' stale, run npm run mech:plan -- '+mech.id);
  const {joints,sockets,bounds}=JSON.parse(files['final.json']);
  assert.equal(sockets.gripGap,0);
  assert.equal(bounds.FRONT.height,bounds.LEFT.height);
  assert.equal(bounds.FRONT.width,bounds.TOP.width);
  assert.equal(bounds.RIGHT.width,bounds.TOP.height);
  for(const key of Object.keys(parents))assert.ok(joints[key].every(Number.isFinite));
  const body=proportions(joints,{arms:1.1,legs:1.2});
  assert.ok(body.hipL[1]>joints.hipL[1]&&Math.abs(body.toeL[1])<.001);
  assert.ok(body.gripL[1]-body.shoulderL[1]<joints.gripL[1]-joints.shoulderL[1]);
 });
 test(mech.name+' · 전 동작의 손잡이, 실제 무기 끝과 추진구를 검사한다',async()=>{
  const {scene,animations}=await loadGLB(new URL(mech.model,base));
  const {clips}=await import(new URL(mech.viewer,base).href);
  const {battle={},rig}=mech;
  for(const key of [...Object.keys(commonClips),battle.strike,battle.movingStrike,...Object.values(battle.actions??{})].filter(Boolean))assert.ok(clips[key]?.duration>0&&clips[key].peak>=0&&clips[key].peak<=1,key);
  for(const frame of mech.frames)if(frame.focus)assert.ok(scene.getObjectByName(frame.focus),frame.focus);
  const obj=name=>scene.getObjectByName(name);
  const weapon=obj(rig.weapon);
  const direction=new Vector3(...rig.tip).normalize();
  const localTip=direction.clone().multiplyScalar(rig.length);
  let end=-Infinity;
  scene.updateMatrixWorld(true);
  weapon.traverse(mesh=>{
   if(!mesh.isMesh)return;
   const attr=mesh.geometry.attributes.position;
   for(let i=0;i<attr.count;i++){
    const p=weapon.worldToLocal(mesh.localToWorld(new Vector3().fromBufferAttribute(attr,i)));
    end=Math.max(end,p.dot(direction));
   }
  });
  assert.ok(Math.abs(end-rig.length)<.1);
  const mixer=new AnimationMixer(scene);
  for(const clip of animations){
   const action=mixer.clipAction(clip).setLoop(LoopOnce,1);
   action.clampWhenFinished=true;action.play();
   for(const phase of [0,.18,clips[clip.name].peak,.72,1]){
    mixer.setTime(clip.duration*phase);
    const {sockets}=measure(scene,mech,{clip:clip.name,phase});
    assert.ok(sockets.exhaust.every(n=>n.position.every(Number.isFinite)));
    const released=rig.release?.clip===clip.name&&phase>rig.release.start;
    for(const socket of [rig,rig.secondary].filter(Boolean)){
     const item=obj(socket.weapon),grip=obj(socket.hand);
     assert.equal(item.parent,grip);
     const gap=item.getWorldPosition(new Vector3()).distanceTo(grip.getWorldPosition(new Vector3()));
     assert.ok(released?gap>.01:gap<.01,clip.name+' '+socket.weapon+' phase '+phase+' distance '+gap);
    }
    assert.ok(new Vector3(...sockets.tip).distanceTo(weapon.localToWorld(localTip.clone()))<.001);
   }
   action.stop();
  }
 });
}
