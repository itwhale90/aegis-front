// The same GLB check runs for the gallery, the rules bundle and the Godot scene.
// All geometry stays in unscaled GLB units until the model root is instantiated.
import {readFileSync} from 'node:fs';
import {parents} from '../src/mechs/humanoid.mjs';
import {abilities} from '../src/battle/abilities.mjs';
import {CLASSES} from '../src/battle/data.mjs';

const actionsByProfile = {
 lance:{default:'thrust',bonus:'lance'},
 rend:{default:'rend'},
 bash:{default:'bash'}
};
export function glbInfo(file){
 const bytes=readFileSync(file);
 if(bytes.toString('ascii',0,4)!=='glTF')throw Error('Invalid GLB '+file);
 return JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
}
const positive=n=>Number.isFinite(n)&&n>0;
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const direction=v=>vector(v)&&Math.hypot(...v)>0;
const mirror=([x,y,z])=>[-x,y,z];
const sides=['L','R'];

export function compileModel(mech,p,glb,warn=console.warn){
 const {id,name,rig,battle}=mech;
 const check=(ok,field)=>{if(!ok)throw Error(id+' · presentation.'+field)};
 check(p?.schemaVersion===1,'schemaVersion');
 check(typeof p.enabled==='boolean','enabled');
 if(!p.enabled)return null;
 const {profile,clips,scale,weight,span,chest,guard,effects,alphaField,preview}=p;
 check(Object.hasOwn(actionsByProfile,profile),'profile');
 check(positive(scale),'scale');
 check(positive(weight),'weight');
 check(positive(span),'span');
 if(p.motion!==undefined){
  check(p.motion&&typeof p.motion==='object'&&!Array.isArray(p.motion),'motion');
  for(const [key,n] of Object.entries(p.motion)){
   check(['hoverPitch','approach','jetPower','hitStop','cameraShake'].includes(key)
    &&Number.isFinite(n)&&n>=.5&&n<=1.5,'motion.'+key);
  }
 }
 check(vector(chest)||p.sockets?.chest,'chest');
 for(const k of ['impact','jet'])check(/^[a-f0-9]{6}$/i.test(effects?.[k]),'effects.'+k);
 const field=battle??alphaField;
 check(!battle||!alphaField,'alphaField (already in web roster)');
 if(field){
  check(Object.hasOwn(abilities,field.ability)&&abilities[field.ability]===field.type,'field.ability');
  for(const k of ['trait','effect','attack','strike'])check(field[k]?.trim(),'field.'+k);
  check((field.type==='shield')===(profile==='bash'),'field.type');
  check((field.weapon?.attackKind??CLASSES[field.type].attackKind)===(profile==='bash'?'bash':'melee'),'field.attackKind');
 }else check(preview,'preview');
 if(preview)check(Object.hasOwn(CLASSES,preview.type)&&positive(preview.damage),'preview');
 const animations=new Set(glb.animations.map(a=>a.name));
 for(const k of ['idle','move','hit'])check(animations.has(clips?.[k]),'clips.'+k);
 for(const [k,v] of Object.entries(clips))check((k==='attack'&&v===null)||animations.has(v),'clips.'+k);
 const parent=new Map();
 glb.nodes.forEach((n,i)=>n.children?.forEach(c=>parent.set(c,i)));
 const path=i=>parent.has(i)?path(parent.get(i))+'/'+glb.nodes[i].name:glb.nodes[i].name;
 const lookup=new Map();
 glb.nodes.forEach((n,i)=>{
  if(n.mesh!=null)return;
  for(const k of new Set([path(i),n.name]))lookup.set(k,lookup.has(k)?null:i);
 });
 const joint=(node,field)=>{
  check(lookup.get(node)!=null,field+' ('+node+(lookup.get(node)===null?' · use full GLB path':'')+')');
  return lookup.get(node);
 };
 for(const [k,v] of Object.entries(parents)){
  if(/^nozzle[LR]$/.test(k)&&!lookup.has(k))continue;
  const i=joint(k,'rig.'+k);
  if(v)check(glb.nodes[parent.get(i)]?.name===v,'rig.'+k+'.parent');
 }
 joint(rig?.hand,'rig.hand');
 joint(rig?.weapon,'rig.weapon');
 const sockets=structuredClone(p.sockets??{});
 check(sockets&&typeof sockets==='object'&&!Array.isArray(sockets),'sockets');
 if('chest' in sockets)check(sockets.chest?.node,'sockets.chest.node');
 if(sockets.chest)check(vector(sockets.chest.offset),'sockets.chest.offset');
 if(sockets.feet)check(Array.isArray(sockets.feet)&&sockets.feet.length===2,'sockets.feet');
 if(sockets.jets===undefined)sockets.jets=(rig.exhaust??[]).map(node=>({node}));
 check(Array.isArray(sockets.jets),'sockets.jets');
 sockets.jets=sockets.jets.filter((s,i)=>{
  if(!s?.node||!lookup.has(s.node)){
   warn(id+' · sockets.jets.'+i+' missing, jet disabled');return false;
  }
  return true;
 });
 let shield;
 if(profile==='bash'){
  check(guard&&animations.has(guard.clip),'guard.clip');
  check(positive(guard.peak)&&guard.peak<=1,'guard.peak');
  check(positive(guard.width)&&positive(guard.height)&&direction(guard.axis),'guard.plane');
  const front=rig.trackedTip?.offset;
  check(vector(front),'rig.trackedTip.offset');
  joint(rig.secondary?.weapon,'rig.secondary.weapon');
  shield={...guard,front};
  sockets.tips??=sides.map((side,i)=>({side,node:i?rig.secondary.weapon:rig.weapon,offset:i?mirror(front):front,
    axis:guard.axis,width:guard.width,height:guard.height}));
 }else if(profile==='rend'&&!sockets.tips){
  const offset=rig.trackedTip?.offset;
  check(vector(offset),'rig.trackedTip.offset');
  check(Array.isArray(sockets.digits)&&sockets.digits.length===3,'sockets.digits');
  sockets.tips=sides.flatMap((side,i)=>sockets.digits.map(d=>({node:d+side,side,offset:i?mirror(offset):offset})));
  delete sockets.digits;
 }else if(!sockets.tips){
  check(direction(rig.tip)&&positive(rig.length),'rig.tip');
  sockets.tips=[{node:rig.weapon,side:'L',offset:rig.tip.map(n=>n/Math.hypot(...rig.tip)*rig.length)}];
 }
 const expected={lance:'L',rend:'LLLRRR',bash:'LR'}[profile];
 check(Array.isArray(sockets.tips)&&sockets.tips.length===expected.length&&sockets.tips.every((t,i)=>t?.side===expected[i]),'sockets.tips');
 check(new Set(sockets.tips.map(t=>t.node)).size===expected.length,'sockets.tips.nodes');
 for(const [k,list] of Object.entries(sockets)){
  check(['chest','feet','tips','jets'].includes(k),'sockets.'+k);
  for(const [i,s] of (k==='chest'?[list]:list).entries()){
   const f='sockets.'+k+'.'+i;
   check(s?.node,f+'.node');
   joint(s.node,f+'.node');
   if(k==='tips'||s.offset!==undefined)check(vector(s.offset),f+'.offset');
   if(s.axis!==undefined)check(direction(s.axis),f+'.axis');
   if(k==='tips'&&shield)check(direction(s.axis)&&positive(s.width)&&positive(s.height),f+'.plane');
   if(s.emitter)check(typeof s.emitter==='string'&&glb.nodes.some((n,j)=>n.mesh!=null&&path(j).includes('/'+s.node+'/')&&n.name.startsWith(s.emitter.replace(/\*$/,''))),f+'.emitter');
  }
 }
 return {id,name,type:field?.type??preview.type,field:alphaField??null,actions:actionsByProfile[profile],motion:p.motion??{},
  action:profile,scale,weight,span,chest,clips,rig,sockets,jet:effects.jet,color:effects.impact,
  ...(shield?{guard:shield}:{}),...(preview?{preview}:{}),playable:!!field};
}

export function readPresentation(mech,dir){
 if(mech.presentation===undefined)return null;
 if(mech.presentation!=='presentation.json')throw Error(mech.id+' · presentation path');
 const p=JSON.parse(readFileSync(new URL(mech.presentation,dir),'utf8'));
 return compileModel(mech,p,glbInfo(new URL(mech.model,dir)));
}

export function catalogOf(packages,{includePreview=false}={}){
 const models={};
 for(const {presentation:m} of packages){
  if(!m||!m.playable&&!includePreview)continue;
  const key=m.id.replace(/^\d+-/,'');
  if(key in models||key in CLASSES)throw Error('Duplicate presentation key '+key);
  models[key]={...m,file:'res://models/'+key+'.glb'};
 }
 for(const m of Object.values(models)){
  if(m.clips.attack)continue;
  const ref=Object.values(models).find(n=>n.action===m.action&&n.clips.attack);
  if(!ref)throw Error(m.id+' · missing shared attack for '+m.action);
  m.poseSource={file:ref.file,clip:ref.clips.attack};
 }
 return models;
}
export function rosterForAlpha(models){
 const entries=Object.entries(models).filter(([,m])=>m.playable).map(([key,{id,name,type,actions,field}])=>[key,{id,name,type,actions,field}]);
 return Object.fromEntries(entries);
}
export function rosterSourceForAlpha(models){
 return '// Generated by node scripts/prepare-presentation.mjs\nexport const roster = '+JSON.stringify(rosterForAlpha(models),null,2)+';\n';
}
