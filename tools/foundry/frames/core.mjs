// Offline authoring only. Pick the body before looking up an equipment donor.
import {loadLibrary} from '../core.mjs';
import {loadWeapons,families} from '../weapons/index.mjs';
import {pack,unpack} from '../glb.mjs';
import {retarget} from './motion.mjs';
import {bakeFlight} from '../flight/motion.mjs';
import {bakeRifle} from '../rifle/pose.mjs';
import {slotOf} from '../slots.mjs';
import {plate} from '../../../production/parts/kits/plate.mjs';
import {localLinks} from '../../../production/parts/kits/limbs/fit.mjs';
import {parents} from '../../../web/src/mechs/humanoid.mjs';

const here=import.meta.url;
export const sources={light:'39-swift',standard:'05-regulus',heavy:'18-rampart'};
export const donors={none:'37-flint',rifle:'37-flint',shield:'38-crag',blades:'39-swift',cannon:'40-spire'};

async function bytes(path){
 const url=new URL('../../../production/parts/frames/'+path,here);
 if(url.protocol==='file:')return (await import('node:fs/promises')).readFile(url);
 const r=await fetch(url);
 if(!r.ok)throw Error('프레임 자료 누락 '+path);
 return new Uint8Array(await r.arrayBuffer());
}
async function body(frame,profiles){
 const model=await bytes((profiles?'':'v1/')+frame+'.glb');
 const {parts,nodes}=unpack(model);
 const joints=profiles?profiles[frame]:Object.fromEntries(nodes.filter(n=>Object.hasOwn(parents,n.name)).map(n=>[n.name,n.translation]));
 if(!joints||!Object.keys(parents).every(k=>joints[k]?.length===3&&joints[k].every(Number.isFinite)))
  throw Error(frame+' · 필수 관절 누락');
 // The Blender file has unparented socket guides in world U. A revised
 // blueprint must not silently stretch a released set of rigid plates.
 for(const [key,xyz] of Object.entries(joints)){
  const guide=nodes.find(n=>n.name===key);
  if(!guide||xyz.some((v,i)=>Math.abs(v-(guide.translation?.[i]??0))>.001))
   throw Error(frame+' · 도면과 장갑 기준점 불일치 '+key);
 }
 for(const p of parts)if(!slotOf(p)||slotOf(p)==='weapon')throw Error('본체 슬롯 확인 '+p.name);
 return [frame,{joints,parts}];
}
export async function loadFrames({legacy=false,includeWeapons=false}={}){
 const profiles=legacy?null:JSON.parse(new TextDecoder().decode(await bytes('profiles.json')));
 const [library,models]=await Promise.all([loadLibrary({compare:false,includeKits:!legacy}),Promise.all(Object.keys(sources).map(key=>body(key,profiles)))]);
 const bodies=new Map(models);
 const heroes=includeWeapons?await loadWeapons(Object.values(library.units[0].modules).flat()):null;
 const equipment=new Map(await Promise.all(library.units.map(async u=>{
  const {clips}=await import(new URL('../../../mechs/'+u.id+'/05-motion/motion.mjs',here).href);
  return [u.id,{unit:u,clips}];
 })));
 // Retain the original animated exhaust and its visibility switches on both legs.
 const jets=equipment.get(donors.none).unit.modules.jets.filter(p=>p.parent.startsWith('nozzle'));
 // Fit the upper shells to the body, never to the equipped weapon. Keep the
 // frame's own spine, narrow neck seal and all propulsion and arm anchors.
 const upper=library.slots.filter(({id})=>['head','chest','shoulderL','shoulderR'].includes(id));
 function refit(armor,frame,kit){
  const base=equipment.get({light:'39-swift',standard:'37-flint',heavy:'38-crag'}[frame]).unit;
  const recipe=library.applyKit(base.recipe,kit);
  return [...armor.filter(p=>!upper.some(s=>s.id===slotOf(p))||
   (p.parent==='waist'&&/^(Spine|NeckSeal)/.test(p.name))),...library.assemble(recipe,upper)];
 }
 const catalog=new Map(library.kits.map(k=>[k.id,k]));
 function suit(parts,frame,rig,kit,arms,legs){
  const replacements=[],replaced=new Set(),links=localLinks(rig.nodes);
  for(const [group,choice] of [['arms',arms],['legs',legs]]){
   const id=choice??(catalog.get(kit)?.limbs?kit:'');
   if(!id)continue;
   const donor=catalog.get(id);
   if(!donor?.limbs)throw Error('등록되지 않은 팔·하체 외장');
   const slots=library.groups.find(g=>g.id===group).members;
   for(const slot of slots)replaced.add(slot);
   replacements.push(...library.fit(donor,slots,frame,links));
  }
  return [...parts.filter(p=>!replaced.has(slotOf(p))),...replacements];
 }
 function mount(frame,weapon,railLift=0,brace=false,geometry){
  if(!bodies.has(frame))throw Error('미등록 체형 또는 무장');
  const {joints}=bodies.get(frame);
  if(heroes&&Object.hasOwn(families,weapon))return heroes.build(frame,weapon,joints,geometry);
  if(!Object.hasOwn(donors,weapon))throw Error('미등록 체형 또는 무장');
  const {unit,clips}=equipment.get(donors[weapon]);
  // Clearance at recoil and in the down clip. Lift the complete mount
  // instead of squeezing the helmet or changing the shoulder position.
  const rig=retarget(unit,joints,frame,weapon,railLift);
  const parts=[];
  if(weapon!=='none'){
   const height=weapon==='cannon'?rig.nodes.find(n=>n.name==='cannon').translation[1]
    -unit.chassis.nodes.find(n=>n.name==='cannon').translation[1]:0;
   if(weapon==='cannon'&&brace){
    // Bridge the narrow backpack to the outboard elevator foot even at
    // maximum extension. This bracket travels with the weapon, not the shell.
    const foot=unit.modules.weapon.find(p=>p.name==='Pack_Elevator');
    const outline=[[-6,7],[-16,7],[-26,12+height],[-26,19+height],[-17,19+height],[-6,16]];
    parts.push({...foot,name:'Pack_ElevatorBrace',
     ...plate(outline.map(([x,y])=>[x,y,-10]),[0,0,-9],.12)});
   }
   for(const p of unit.modules.weapon){
    // Lift the trunnion and its elevator by the same amount as the barrel.
    if(height&&p.parent==='waist'&&/^Pack_(Elevator|Trunnion)/.test(p.name))
     parts.push({...p,positions:p.positions.map((v,i)=>i%3===1?v+height:v)});
    else parts.push(p);
   }
  }
  const active=Object.fromEntries(rig.animations.map(({name})=>[name,clips[name]]));
  return {rig,parts,clips:active};
 }
 function build(frame,weapon,{merge=false,kit='',arms,legs}={}){
  const {rig,parts:weapons,clips,hide=[]}=mount(frame,weapon,catalog.get(kit)?.railLift?.[frame],!!kit);
  if(!legacy)bakeFlight(rig,frame);
  if(!legacy&&weapon==='rifle')bakeRifle(rig,frame,undefined,clips.attack.shots);
  const {joints,parts:armor}=bodies.get(frame);
  const parts=suit(kit?refit(armor,frame,kit):armor,frame,rig,kit,arms,legs).filter(p=>!hide.includes(slotOf(p)));
  parts.push(...jets,...weapons);
  return {bytes:pack({...rig,parts},{merge,sceneOrder:true}),palette:library.basePalette,joints:structuredClone(joints),clips};
 }
 return {build,mount,bodies,library,kits:library.kits.map(({id,name,limbs})=>({id,name,limbs:!!limbs})),version:profiles?.version??'SD-01'};
}
