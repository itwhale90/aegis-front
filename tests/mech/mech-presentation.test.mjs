import {test} from 'node:test';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readPackages} from '../../scripts/mech/mech-packages.mjs';
import {glbInfo,compileModel,catalogOf,rosterSourceForAlpha,readPresentation} from '../../scripts/mech/mech-presentation.mjs';

const packages=readPackages();
const models=catalogOf(packages);
const base=id=>new URL('../../mechs/'+id+'/',import.meta.url);
const get=id=>packages.find(p=>p.mech.id===id).mech;
const mech=get('05-regulus');
const dir=base(mech.id);
const profile=()=>JSON.parse(readFileSync(new URL(mech.presentation,dir)));
const source=()=>glbInfo(new URL(mech.model,dir));
const hash=v=>createHash('sha256').update(v).digest('hex');

test('기준 5fa4e86 · GLB, 도면, 일러스트, 전용 모션은 재생성하지 않는다',()=>{
 for(const [id,expected] of Object.entries({
  '05-regulus':'eabcf33aa777b5ff9967052b9cc93f40ddcdc460ec9b708600c21d41ba009971',
  '09-fenrir':'51b8b33b1375750e13a588622219be175ae4737947c85b45e0e61615b63ed967',
  '18-rampart':'d56c64f96fddbdb6ac374e33f25e633e8a52a5bcbea3b3a447594e25dea24df3'
 })){
  const m=get(id);
  const files=[m.model,...new Set(m.images.map(i=>i.file)),...readdirSync(new URL('05-motion/',base(id)))
   .filter(f=>f.endsWith('.mjs')).sort().map(f=>'05-motion/'+f)];
  const records=files.map(f=>{
   const b=readFileSync(new URL(f,base(id)));
   if(!/\.(svg|mjs)$/.test(f))return [f,hash(b)];
   // Compare against the original bytes at 5fa4e86, before the two module roots moved.
   let text=b.toString().replaceAll('\r\n','\n');
   if(f.endsWith('.mjs'))text=text
    .replaceAll("from '../../../web/src/","from '../../../src/")
    .replaceAll("from '../../../core/mechs/packages.generated.mjs'","from '../../../src/mechs/packages.generated.mjs'");
   return [f,hash(text)];
  });
  assert.equal(hash(JSON.stringify(records)),expected,id);
 }
});

test('Alpha 명단은 검증한 패키지에서 생성하고 웹 전장과 도감 공개 범위를 분리한다',()=>{
 assert.equal(rosterSourceForAlpha(models),readFileSync(new URL('../../godot/alpha2/roster.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n'));
 assert.equal(get('09-fenrir').battle,undefined);
 assert.equal(models.fenrir.field.ability,'precision');
 assert.equal(readPresentation({...mech,presentation:undefined},dir),null);
 assert.equal(compileModel(mech,{schemaVersion:1,enabled:false},null),null);
 const preview=compileModel({...mech,battle:null},{...profile(),preview:{type:'scout',damage:2}},source());
 assert.deepEqual(catalogOf([{presentation:preview}]),{});
 assert.ok(catalogOf([{presentation:preview}],{includePreview:true}).regulus);
 assert.throws(()=>catalogOf([...packages,packages[0]]),/Duplicate/);
});

test('무장 끝은 로컬 단위로 한 번만 계산하고 양방패와 여섯 발톱을 구분한다',()=>{
 const tips=k=>models[k].sockets.tips;
 assert.ok(Math.abs(Math.hypot(...tips('regulus')[0].offset)-mech.rig.length)<1e-9);
 assert.equal(tips('fenrir').length,6);
 for(const id of ['fenrir','rampart']){
  const [a,b]=[tips(id)[0],tips(id).at(-1)];
  assert.deepEqual(b.offset,[-a.offset[0],a.offset[1],a.offset[2]]);
 }
 assert.ok(tips('rampart').every(s=>s.width===32&&s.height===66&&s.axis[2]===1));
});

test('필수 설정 오류는 ID와 필드 경로를 알리고 누락 분사는 생략한다',()=>{
 for(const [path,value] of [['schemaVersion',2],['scale',0],['motion',{hitStop:0}],['profile','invalid'],
  ['clips.attack','missing'],['effects.jet','wrong'],['sockets',{jets:[{node:'nozzleL',axis:[0,0,0]}]}],
  ['sockets',{chest:{node:'missing',offset:[0,1,2]}}]]){
  const p=profile();
  const [key,sub]=path.split('.');
  if(sub)p[key][sub]=value;else p[key]=value;
  assert.throws(()=>compileModel(mech,p,source()),e=>e.message.includes(mech.id+' · presentation.'+path));
 }
 const p=profile(),glb=source(),warnings=[];
 p.sockets={jets:[{node:'absent'}]};
 assert.deepEqual(compileModel(mech,p,glb,w=>warnings.push(w)).sockets.jets,[]);
 assert.equal(warnings.length,1);
 delete p.clips.attack;
 const orphan=compileModel(mech,p,glb,()=>{});
 assert.throws(()=>catalogOf([{presentation:orphan}]),/missing shared attack/);
});

test('중복 장착점은 전체 경로로 지정한다',()=>{
 const p=profile(),glb=source();
 for(const parent of ['hipL','hipR']){
  const n=glb.nodes.find(n=>n.name===parent);
  n.children.push(glb.nodes.push({name:'extra'})-1);
 }
 p.sockets={jets:[{node:'extra'}]};
 assert.throws(()=>compileModel(mech,p,glb),/full GLB path/);
 p.sockets.jets[0].node='Regulus_R1/hipL/extra';
 assert.ok(compileModel(mech,p,glb));
});

test('검방은 한 손에 검끝, 반대 손에만 방어면을 둔다',()=>{
 const m=get('10-paladin'),p=JSON.parse(readFileSync(new URL(m.presentation,base(m.id))));
 const glb=glbInfo(new URL(m.model,base(m.id)));
 const {actions,sockets}=compileModel(m,p,glb);
 assert.deepEqual(actions,{default:'sword',bonus:'flurry'});
 const [sword,shield]=sockets.tips;
 assert.equal(sword.node,m.rig.weapon);
 assert.equal(Math.hypot(...sword.offset),m.rig.length);
 assert.equal(sword.width,undefined);
 assert.equal(shield.node,m.rig.secondary.weapon);
 assert.deepEqual(shield.offset,m.rig.secondary.tip);
 assert.equal(shield.width,p.guard.width);
 assert.throws(()=>compileModel({...m,rig:{...m.rig,secondary:{...m.rig.secondary,hand:m.rig.hand}}},p,glb),/secondary.hand/);
 delete p.clips.combo;
 assert.throws(()=>compileModel(m,p,glb),/clips.combo/);
});

test('전장 공격은 소총과 어깨포, 단일 방패와 양팔 블레이드의 접점을 분리한다',async()=>{
 const {flint,crag,swift,spire}=models;
 for(const model of [flint,crag,swift,spire]){
  assert.equal(model.action,'tactical');
  assert.deepEqual(model.actions,{});
  assert.equal(model.sockets.jets.length,2);
  assert.equal(model.sockets.tips[0].node,model.rig.weapon);
  assert.equal(Math.hypot(...model.sockets.tips[0].offset),model.rig.length);
  const {clips}=await import(new URL('05-motion/motion.mjs',base(model.id)));
  for(const [key,beats] of Object.entries(model.beats)){
   const clip=clips[model.clips[key]];
   assert.deepEqual(beats,clip.shots??[clip.peak]);
  }
  if(model.guard)assert.equal(model.guard.peak,clips[model.guard.clip].peak);
 }
 assert.equal(flint.beats.attack.length,5);
 assert.equal(crag.sockets.tips.length,1);
 assert.equal(crag.sockets.tips[0].side,'R');
 assert.equal(crag.sockets.tips[0].width,crag.guard.width);
 assert.equal(swift.sockets.tips[1].node,swift.rig.secondary.weapon);
 assert.deepEqual(swift.sockets.tips[1].offset,swift.rig.secondary.tip);
 assert.equal(swift.guard,undefined);
 assert.equal(swift.passThrough,true);
 assert.deepEqual(swift.beats.attack,[.5]);
 const scout=get(swift.id),config=JSON.parse(readFileSync(new URL(scout.presentation,base(scout.id))));
 const original=glbInfo(new URL(scout.model,base(scout.id)));
 delete config.passThrough;
 assert.equal(compileModel(scout,config,original).passThrough,undefined);
 assert.throws(()=>compileModel(scout,{...config,passThrough:'false'},original),/passThrough/);
 assert.deepEqual(spire.sockets.tips[1],{...spire.rig.trackedTips.beam,side:'R'});
 const m=get(spire.id),p=JSON.parse(readFileSync(new URL(m.presentation,base(m.id))));
 const glb=glbInfo(new URL(m.model,base(m.id)));
 assert.throws(()=>compileModel(m,{...p,passThrough:true},glb),/passThrough/);
 assert.throws(()=>compileModel(m,{...p,beats:{attack:[.5,.4]}},glb),/beats.attack/);
 assert.throws(()=>compileModel({...m,rig:{...m.rig,trackedTips:{}}},p,glb),/trackedTips.beam.offset/);
 delete p.clips.beam;
 assert.throws(()=>compileModel(m,p,glb),/clips.beam/);
});
