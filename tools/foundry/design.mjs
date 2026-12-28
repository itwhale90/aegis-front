import {precision,finishPrecision,salvo} from './weapons/specialists.mjs';
import {fieldRifle} from '../../production/parts/kits/heron-d/field-rifle.mjs';
import {fitPack,seatJets,jetGuards} from './propulsion.mjs';
import {fitFeet} from './feet.mjs';
import {fitShins} from './shins.mjs';
import {fitThighs} from './thighs.mjs';
import {imperialHead} from './heads.mjs';
import {styles,handKey} from '../../production/parts/kits/heron-d/hands.mjs';
import {bakeHands} from './frames/hand-motion.mjs';
import {legion,imperialKits} from '../../production/parts/kits/imperial.mjs';
import {bakeRollerCombat} from './frames/roller-combat.mjs';
import {bakeIdle} from './frames/idle-motion.mjs';
import {connectStance} from './frames/stance.mjs';
import {bakeAir} from './frames/air-motion.mjs';
// Development-only SD-02 assembly. One body definition, independent skin and loadout.
import {fields,validateFinish} from './core.mjs';
import {pack} from './glb.mjs';
import {rollerKey,rollers} from '../../production/parts/kits/heron-d/roller.mjs';
import {bakeDash} from './frames/dash.mjs';
import {plateStudies} from './frames/heron-plates.mjs';
import {paint,paletteFor,editMark} from './paint.mjs';
import {validAssignments} from './paint-schemes.mjs';
import {facetShell} from './faceted.mjs';
import {patternRecipe,patternOf,defaultPattern} from './examples/patterns.mjs';
import {slotOf} from './slots.mjs';
import {loadFrames,donors} from './frames/core.mjs';
import {loadHeron,fitTrailingLegs,bindKneeGuards,roenFinish,nativeRamps,generalSections} from './frames/heron.mjs';
import {shells,transform} from './frames/shells.mjs';
import {shieldFinish} from './imprint.mjs';
import {fieldShield} from '../../production/parts/kits/heron-d/field-shield.mjs';
import {plate} from '../../production/parts/kits/plate.mjs';
import {bakeFlight} from './flight/motion.mjs';
import {fitBoots} from './flight/boots.mjs';
import {defaultFlight} from '../../web/src/mechs/sd-flight.mjs';
import {bakeRifle} from './rifle/pose.mjs';
import {mountHeavy,poseHeavy} from './weapons/heavy-cannon.mjs';
import {mountBlades,poseBlades,spectra} from './weapons/beam-blades.mjs';

const weapons=[
 ['none','비무장'],['lance','창 · 레귤루스'],['claws','클로 · 펜리르'],['twinShields','쌍방패 · 램파트'],
 ['rifle','공용 전투 소총'],['shield','공용 돌격 방패'],['blades','공용 광선 쌍날'],
 ['cannon','공용 양손 중포','heavyGun'],['spire','어깨포 · 스파이어','cannon'],
 ['sniper','장거리 정밀 소총','rifle'],['missiles','다연장 미사일 포드','none']
 // Variants can specify a different ID, an existing grip and a geometry
 // factory (local weapon surfaces only). The motion still belongs to grip.
].map(([id,label,grip=id,geometry])=>({id,label,grip,geometry}));
const frameNames={light:'경량',standard:'표준',heavy:'중장'};
const frames={lower:{focus:'ankleL',offset:[0,7,0],span:62},full:{yaw:32,pitch:9,span:202},upper:{focus:'waist',offset:[0,9,0],span:119},face:{focus:'neck',offset:[0,7,0],span:61}};
for(const side of ['L','R'])frames['hand'+side]={focus:'grip'+side,offset:[0,0,0],span:78};
function check(ok,msg){if(!ok)throw Error(msg)}

export async function loadStudio(loadedFrames){
 const [{library:existing,bodies,mount,version},heron]=await Promise.all([
  loadedFrames??loadFrames({includeWeapons:true}),loadHeron()
 ]);
 const shoulders=plateStudies.map(({id,name})=>({id,label:id+' · '+name,key:id==='A'?heron.key:heron.key+'-'+id}));
 const {shoulderL,shoulderR,feet}=heron.modules;
 const extras=shoulders.slice(1).map(({id,label,key})=>({...heron,key,plate:id,name:'헤론 '+label,modules:{shoulderL,shoulderR}}));
 for(const roller of rollers)extras.push({...heron,key:roller.key,name:roller.label,roller,templates:Object.values(heron.modules).flat(),modules:{feet}});
 const imperial=imperialKits(heron);
 const compact=imperialKits(heron,true);
 const fistKey='heron-d@Grip2',hands=['handL','handR'];
 extras.push(...imperial,...compact,{...heron,key:fistKey,fist:true,name:'공용 파지형 II',modules:{handL:heron.modules.handL,handR:heron.modules.handR}});
 for(const [handStyle,label] of Object.entries(styles)){
  extras.push({...heron,key:handKey(handStyle),name:'H3 '+handStyle+' · '+label,handStyle,
   modules:{handL:heron.modules.handL,handR:heron.modules.handR}});
 }
 const rollerFor=key=>rollers.find(r=>r.key===key);
 const library={...existing,extras,kits:[heron,...existing.kits]};
 const {slots,groups,kits,marks,paints,liveries}=library;
 const sources=[...kits,...extras,...library.units];
 const keys=slots.map(s=>s.id);
 const units=Object.entries(frameNames).map(([id,name])=>({
  id,name,frame:name,version,frames,
  recipe:{schema:2,frame:id,parts:Object.fromEntries(keys.map(s=>[s,s==='weapon'?'none':'base'])),
   colors:{...liveries[0].colors},mark:{...library.units[0].recipe.mark}}
 }));
 const choices=new Map(keys.map(id=>[id,id==='weapon'?weapons:[
  {id:'base',label:id==='feet'?'체형 기본 · 비행 부츠':'체형 기본'},
  ...sources.filter(d=>d.modules[id]).map(d=>({id:d.key,label:d.name+(d.chassis?' 원형':'')}))
 ]]));
 function options(r,id){
  const items=choices.get(id);
  check(items,'미등록 부위');
  return items;
 }
 function validate(r){
  const mapped=r!=null&&Object.hasOwn(r,'assignments');
  const faceted=r?.panelStyle==='faceted';
  const beam=spectra.some(s=>s.id===r?.spectrum);
  const automatic=['regular','elite','heavy'].includes(r?.handGrade);
  check(fields(r,['schema','frame','parts','colors','mark',...(automatic?['handGrade']:[]),...(mapped?['assignments']:[]),...(faceted?['panelStyle']:[]),...(beam?['spectrum']:[])])&&r.schema===2&&bodies.has(r.frame),'등록된 체형의 설계 파일을 선택하세요.');
  if(mapped)check(validAssignments(r.assignments,keys),'장갑 배색 오류');
  check(fields(r.parts,keys),'부품 목록 오류');
  for(const {id,label} of slots)check(options(r,id).some(c=>c.id===r.parts[id]),'미등록 부품 · '+label);
  validateFinish(r);
  return r;
 }
 function fromLegacy(r){
  const host=library.validate(r);
  const frame=host.kind==='scout'?'light':host.kind==='shield'?'heavy':'standard';
  const weapon=weapons.find(w=>w.id!=='none'&&donors[w.grip]===host.id).id;
  const {parts,colors,mark}=structuredClone(r);
  return validate({schema:2,frame,parts:{...parts,weapon},colors,mark});
 }
 function autoHands(r,grade='regular'){
  const next=structuredClone(r);
  next.handGrade=grade;
  const style=grade==='heavy'||next.frame==='heavy'?'C':grade==='elite'?'B':'A';
  for(const slot of hands)next.parts[slot]=handKey(style);
  return validate(next);
 }
 function changeFrame(r,frame){
  const next=validate({...structuredClone(r),frame});
  const id=patternOf(r);
  const updated=id&&id!=='01'?patternRecipe(id,next):next;
  return r.handGrade?autoHands(updated,r.handGrade):updated;
 }
 function dress(r,ids,key){
  const next=structuredClone(r);
  for(const id of ids){
   next.parts[id]=key;
   if(id.startsWith('shoulder')&&extras.some(p=>p.plate&&p.key===key))editMark(next.mark,id.at(-1),{mode:'plate'});
  }
  if(ids.some(id=>hands.includes(id))){
   if(ids.length>2&&r.handGrade)return autoHands(next,r.handGrade);
   delete next.handGrade;
  }
  return validate(next);
 }
 function equip(r,id,key){
  check(choices.has(id),'미등록 부위');
  const next=dress(r,[id],key);
  if(id==='weapon'&&key==='shield'&&!next.mark.zones?.shield&&next.mark.id==='crest-roen-aegis-wing')
   editMark(next.mark,'shield',{id:next.mark.id,color:next.mark.color});
  return next;
 }
 function groupChoices(r,id){
  const group=groups.find(g=>g.id===id);
  check(group,'미등록 부위');
  const {members,label}=group;
  const common=options(r,members[0]).filter(c=>members.every(s=>options(r,s).some(o=>o.id===c.id)));
  if(id==='legs')common.push(...options(r,'feet').filter(c=>rollerFor(c.id)));
  const rollerSet=id==='legs'&&rollerFor(r.parts.feet)&&['thigh','shin','jets'].every(slot=>r.parts[slot]===heron.key);
  const current=rollerSet?r.parts.feet:common.find(c=>members.every(s=>r.parts[s]===c.id))?.id??'';
  return {members,label,choices:common,current,fixed:[]};
 }
 function equipGroup(r,id,key){
  if(id==='legs'&&rollerFor(key))return equip(generalPart(r,'legs'),'feet',key);
  return dress(r,groupChoices(r,id).members,key);
 }
 function applyKit(r,id){
  const kit=kits.find(k=>k.id===id);
  check(kit,'등록되지 않은 외장');
  return dress(r,Object.keys(kit.modules),kit.key);
 }
 function general(frame,weapon='none'){
  const unit=units.find(u=>u.id===frame);
  check(unit,'미등록 체형');
  return roenFinish(equip(applyKit(unit.recipe,heron.id),'weapon',weapon));
 }
 function generalPart(r,id){
  const section=generalSections.find(s=>s.id===id);
  check(section,'미등록 일반형 모듈');
  return dress(r,section.members,heron.key);
 }
 function cannon(r){
  function donor(id){
   const d=sources.find(s=>s.key===r.parts[id]);
   return d?.chassis?kits.find(k=>k.markKind===d.kind):d;
  }
  const lift=Math.max(...['head','shoulderL','back'].map(id=>donor(id)?.railLift?.[r.frame]??0));
  const back=donor('back');
  if(!back||back===heron)return mount(r.frame,'cannon',lift,true);
  // Large moving pods occupy the Spire elevator's original seat. Carry
  // the trunnion on an overhead yoke from the spine, above their swept arc.
  const clearance={
   regulus:[15,14,23],fenrir:[25,18,28],paladin:[2,2,7],rampart:[16,15,26],
   flint:[7,6,15],crag:[11,9,17],swift:[16,13,18],spire:[2,2,6]
  };
  const height=clearance[back.id][{light:0,standard:1,heavy:2}[r.frame]];
  const fit=mount(r.frame,'cannon',Math.max(height,lift));
  const node=fit.rig.nodes.find(n=>n.name==='cannon'),y=node.translation[1];
  node.translation[2]-=19;
  for(const a of fit.rig.animations)for(const ch of a.channels){
   if(fit.rig.nodes[ch.target.node]!==node||ch.target.path!=='translation')continue;
   const values=a.samplers[ch.sampler].output;
   for(let j=2;j<values.length;j+=3)values[j]-=19;
  }
  const foot=fit.parts.find(p=>p.name==='Pack_Elevator');
  fit.parts=fit.parts.filter(p=>!p.name.startsWith('Pack_Elevator')).map(p=>p.parent==='waist'?
   {...p,positions:p.positions.map((v,i)=>i%3===2?v-19:v)}:p);
  fit.parts.push({...foot,...plate([[-4,8],[-11,8],[-11,y-4],[-4,y-4]].map(([x,h])=>[x,h,-18]),[0,0,17],.09)},
   {...foot,name:'Pack_ElevatorBridge',...plate([[-5,y-5],[-25,y-5],[-25,y+2],[-5,y+2]].map(([x,h])=>[x,h,-26]),[0,0,9],.1)});
  return fit;
 }
 function build(r,{merge=true,flight:comparison,rifle,heronPlate='A',idle,air=true}={}){
  const current=comparison===undefined&&(!rifle||rifle==='hybrid');
  idle??=current?'C':'original';
  const flight=comparison===undefined?defaultFlight:comparison;
  check(['A','B','C','D'].includes(flight),'미등록 비행 시안');
  const {frame,parts:{weapon}}=validate(r);
  const {joints:anchors,parts:armor}=bodies.get(frame);
  const joints=structuredClone(anchors);
  const {grip,geometry}=weapons.find(w=>w.id===weapon);
  const fit=grip==='heavyGun'?mountHeavy(mount(frame,'rifle'),armor,frame):
   grip==='cannon'?cannon(r):mount(frame,grip,0,false,geometry);
  const {rig,hide=[]}=fit;
  // Hero weapons can reference shared donor channels. A second assembly
  // must start with the original tracks, not the previous roller solve.
  if(['claws','twinShields','lance'].includes(grip))rig.animations=structuredClone(rig.animations);
  const clips={...fit.clips};
  if(weapon==='sniper')clips.attack={...clips.attack,peak:.5,shots:[.5]};
  if(flight!=='A')bakeFlight(rig,frame,flight);
  const plasma=grip==='blades'?mountBlades(fit,clips,r.spectrum,frame):null;
  if(grip!=='rifle')check(rifle===undefined||rifle==='original','소총 전용 자세');
  else if(rifle!=='original'){
   bakeRifle(rig,frame,rifle,clips.attack.shots);
  }
  // A claw replaces the visible fist only. Its donor is still in the recipe.
  const regions={};
  const single=r.mark.zones?.shield;
  // Old Crag recipes restore their factory stripes when the stamp is removed.
  const stripes=!single||(single.id==='none'&&r.parts.chest!==heron.key);
  const stock=weapon==='shield'?fieldShield(fit.parts,stripes,frame):weapon==='sniper'?precision(fieldRifle(fit.parts,frame)):weapon==='rifle'?fieldRifle(fit.parts,frame):fit.parts;
  const gear=shieldFinish(stock,weapon,armor.find(p=>p.tone==='ivory'),r.mark);
  let pieces=shells(library,frame,rig,armor,r,heronPlate).filter(p=>!hide.includes(slotOf(p))).concat(gear);
  const roller=rollerFor(r.parts.feet);
  if(roller){
   const trailing=roller.id==='roller2'&&r.parts.thigh===heron.key&&r.parts.shin===heron.key;
   if(trailing)pieces=fitTrailingLegs(rig,pieces,joints,frame,transform);
   clips.dash=bakeDash(rig,frame,roller.axles,trailing,grip);
   bakeRollerCombat(rig,frame,roller.axles,grip,clips,rifle,current&&idle==='C');
   if(trailing)bindKneeGuards(rig);
  }
  if(grip==='heavyGun')poseHeavy(rig,frame,!!roller);
  if(plasma)poseBlades(rig,!!roller);
  // The old flight and grip studies compare their own unmodified takes.
  if(idle!=='original'){
   bakeIdle(rig,{idle,frame,weapon:weapon==="sniper"||weapon==="missiles"?grip:weapon,rifle,roller});
   if(current&&idle==='C')connectStance(rig,frame,roller,grip,clips);
   if(air&&current&&idle==='C'&&!roller)bakeAir(rig,grip,clips);
  }
  seatJets(rig,frame,roller);
  pieces=jetGuards(pieces,rig,r.parts.jets,frame);
  pieces=fitPack(pieces,r.parts.back,frame,roller);
  pieces=fitShins(pieces,rig,r.parts.shin,frame);
  pieces=fitThighs(pieces,rig,r.parts.thigh,frame);
  // The comparison variants include their footwear. In production the
  // flight pose follows the frame, even with a custom pair of feet.
  const boots=comparison===undefined?r.parts.feet==='base':flight==='C'||flight==='D';
  const fitted=boots?fitBoots(pieces,frame,joints):pieces;
  const surfaces=fitFeet(fitted,boots?'base':r.parts.feet,frame);
  if(weapon==='missiles')salvo(rig,clips,surfaces,frame);
  const parts=(r.panelStyle==='faceted'?surfaces.flatMap(facetShell):surfaces).map(p=>plasma&&Object.hasOwn(plasma,p.tone)?p:paint(p,r,regions));
  bakeHands(rig,parts);
  if(weapon==='sniper')finishPrecision(rig,clips);
  const bytes=pack({...rig,parts},{merge,sceneOrder:true});
  const info=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+new DataView(bytes.buffer).getUint32(12,true))));
  return {bytes,info,clips,hide,regions,palette:{...nativeRamps(r,paletteFor(r,parts)),...plasma},joints,parts:parts.length,meshes:info.meshes.length};
 }
 function preset(search){
  const style=search.get("hands");
  const custom=Object.hasOwn(styles,style)?handKey(style):null;
  const grade=search.get('grade')||'regular';
  const spec=legion.find(u=>u.id===search.get('imperial'));
  if(spec){
   const kit=search.get('rev')==='1'?imperial.find(k=>k.key===spec.key):compact.find(k=>k.key===spec.key+'-V2');
   let r=dress(general(spec.frame,spec.weapon),Object.keys(kit.modules),kit.key);
   if(search.get('rev')!=='1')r.parts.head=imperialHead;
   r=custom||style==='grip2'?dress(r,hands,custom??fistKey):autoHands(r,grade);
   r=equipGroup(r,'legs',rollers.find(o=>o.id==='roller2').key);
   r.colors={crimson:'#a63545',ivory:'#928b91',steel:'#56505c',joint:'#36313f',mask:'#17141e',ion:'#ff153e',core:'#ffb49d'};
   r.mark={id:'crest-empire',side:'both',color:'#80182e',scale:1};
   editMark(r.mark,'both',{mode:'plate'});
   if(spec.weapon==='rifle')r.assignments={weapon:{crimson:'steel'}};
   if(spec.weapon==='shield')editMark(r.mark,'shield',{id:r.mark.id,color:'#e8b9a1'});
   if(spec.weapon==='blades')r.spectrum='walter';
   if(search.has('weapon'))r=equip(r,'weapon',search.get('weapon'));
   return validate(r);
  }
  const old=library.units.find(u=>u.id===search.get('base'));
  if(!old&&search.get('kit')===heron.id){
   let r=general(search.get('frame')??'standard',search.get('weapon')??'none');
   if(custom||style==='grip2')r=dress(r,hands,custom??fistKey);
   else if(style==='auto'||search.has('grade'))r=autoHands(r,grade);
   const crest=search.get('shieldMark');
   if(search.has('spectrum'))r.spectrum=search.get('spectrum');
   if(r.parts.weapon==='shield'&&marks.some(m=>m.id===crest))editMark(r.mark,'shield',{id:crest});
   const plate=shoulders.find(p=>p.id===search.get('plate'));
   if(plate)r=equipGroup(r,'shoulders',plate.key);
   const roller=rollers.find(o=>o.id===search.get('legs'));
   return roller?equipGroup(r,'legs',roller.key):r;
  }
  let r=old?fromLegacy(old.recipe):units[1].recipe;
  if(search.has('frame'))r=changeFrame(r,search.get('frame'));
  if(search.get('kit'))r=applyKit(r,search.get('kit'));
  if(search.has('weapon'))r=equip(r,'weapon',search.get('weapon'));
  if(search.has('spectrum'))r.spectrum=search.get('spectrum');
  return old?r:patternRecipe(defaultPattern,r);
 }
 return {autoHands,shoulders,rollerKey,rollers,generalKey:heron.key,general,generalPart,generalSections,roenFinish,units,kits,slots,groups,marks,paints,liveries,options,equip,groupChoices,equipGroup,applyKit,changeFrame,build,fromLegacy,preset};
}
