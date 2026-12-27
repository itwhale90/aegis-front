import {slots,groups,incompatible,slotOf} from './slots.mjs';
import {paints,liveries,basePalette,marks,paint,decorate,paletteFor,markZones} from './paint.mjs';
import {pack,unpack} from './glb.mjs';
import {localLinks,fitLimbs} from '../../production/parts/kits/limbs/fit.mjs';

const root=new URL('../../production/parts/library/',import.meta.url);
const decoder=new TextDecoder();
function check(ok,reason){if(!ok)throw Error(reason)}
export async function read(url,hash){
 let bytes;
 if(url.protocol==='file:'){
  const fs=await import('node:fs/promises');
  bytes=new Uint8Array(await fs.readFile(url));
 }else{
  const res=await fetch(url);
  check(res.ok,'불러오기 실패 '+url.pathname);
  bytes=new Uint8Array(await res.arrayBuffer());
 }
 const json=url.pathname.endsWith('.json');
 if(json)bytes=new TextEncoder().encode(decoder.decode(bytes).replaceAll('\r\n','\n'));
 if(hash){
  check(globalThis.crypto?.subtle,'무결성 확인을 위해 localhost 또는 HTTPS로 접속하세요.');
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  check(Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('')===hash,'원본 버전 확인 필요 '+url.pathname);
 }
 return json?JSON.parse(decoder.decode(bytes)):bytes;
}
async function loadUnit(u,compare){
 const dir=new URL(u.key+'/',root),source=new URL('../../mechs/'+u.id+'/',import.meta.url);
 const files=new Map(await Promise.all(Object.entries(u.files).map(async ([name,hash])=>[name,await read(new URL(name,dir),hash)])));
 const modules=Object.fromEntries(slots.map(({id})=>[id,unpack(files.get(id+'.glb')).parts]));
 return {...u,art:new URL(u.art,source).href,modules,recipe:files.get('recipe.json'),
  chassis:unpack(files.get('frame.glb')),bytes:compare?await read(new URL('04-model/model.glb',source),u.source):null};
}
export function fields(obj,keys){
 return obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
}
const color=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c);
export function validateFinish(r){
 check(fields(r.colors,paints.map(s=>s.id))&&Object.values(r.colors).every(color),'도색 정보 오류');
 const m=r.mark;
 const split=r.schema===2&&m&&Object.hasOwn(m,'sides');
 const zones=r.schema===2&&m&&Object.hasOwn(m,'zones');
 check(fields(m,['id','side','color','scale',...(split?['sides']:[]),...(zones?['zones']:[])])&&marks.some(x=>x.id===m.id)&&['L','R','both'].includes(m.side)
  &&color(m.color)&&Number.isFinite(m.scale)&&m.scale>=.6&&m.scale<=1.15,'문양 정보 오류');
 if(split||zones){
  const within=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
  const valid=a=>
   fields(a,['id','mode','x','y','rotation','scale','color'])&&marks.some(x=>x.id===a.id)
   &&['surface','plate'].includes(a.mode)&&(a.color===null||color(a.color))
   &&within(a.scale,.6,1.15)&&within(a.x,-1,1)&&within(a.y,-1,1)&&within(a.rotation,-180,180);
  if(split)check(fields(m.sides,['L','R'])&&Object.values(m.sides).every(valid),'좌우 문양 정보 오류');
  if(zones)check(m.zones&&typeof m.zones==='object'&&!Array.isArray(m.zones)
   &&Object.entries(m.zones).every(([key,value])=>markZones.includes(key)&&valid(value)),'가슴·방패 문양 정보 오류');
 }
}
const weapons={line:'소총',shield:'방패',scout:'쌍날',cannon:'어깨포'};
// Limb parts are authored around their proximal pivot. Keep the joint origin
// and match the host's segment length. A positive uniform scale preserves normals.
function adapt(items,id,donor,host){
 const axis=/^(upper|forearm)/.test(id)?'arms':/^(thigh|shin|jets)$/.test(id)?'legs':null;
 if(!axis||donor.key===host.key)return items;
 const ratio=host.ratios[axis]/donor.ratios[axis];
 check(Number.isFinite(ratio)&&ratio>0,'잘못된 관절 길이');
 return ratio===1?items:items.map(p=>({...p,positions:p.positions.map(v=>v*ratio)}));
}
export async function loadLibrary({compare=true,includeKits=true}={}){
 const catalog=await read(new URL('catalog.json',root));
 const units=await Promise.all(catalog.map(u=>loadUnit(u,compare)));
 const kits=await Promise.all((includeKits?await read(new URL('../kits/catalog.json',root)):[]).map(async kit=>{
  const files=await Promise.all([kit,kit.limbs].filter(Boolean).map(f=>
   read(new URL('../kits/'+(f.file??kit.id+'/parts.glb'),root),f.source)));
  const [armor,limbs=[]]=files.map(bytes=>unpack(bytes).parts);
  const modules=Object.groupBy(armor,slotOf),limbModules=Object.groupBy(limbs,slotOf);
  return {...kit,modules:{...modules,...limbModules},limbModules};
 }));
 const sockets=new Map(units.map(u=>[u.id,localLinks(u.chassis.nodes)]));
 function fit(kit,ids,frame,links){
  const pieces=ids.flatMap(id=>kit.limbModules[id]);
  return fitLimbs(pieces,sockets.get('37-flint'),links,frame,kit.id);
 }
 const donors=new Map([...units,...kits].map(u=>[u.key,u]));
 function validate(r){
  check(fields(r,['schema','base','parts','colors','mark'])&&r.schema===1,'설계 형식 오류');
  check(fields(r.parts,slots.map(s=>s.id)),'부품 목록 오류');
  const host=donors.get(r.parts.weapon);
  check(host?.chassis&&host.id===r.base,'기본 프레임과 무장이 일치하지 않습니다.');
  for(const {id,label} of slots){
   const d=donors.get(r.parts[id]);
   check(d?.modules[id],'미등록 부품 · '+label);
   const reason=incompatible(host,id,d);
   check(!reason,label+' · '+reason);
  }
  validateFinish(r);
  return host;
 }
 function options(r,id){
  const host=validate(r);
  return [...donors.values()].filter(d=>d.modules[id]).map(d=>({id:d.key,label:d.name+(id==='weapon'?' · '+weapons[d.kind]:''),disabled:incompatible(host,id,d)}));
 }
 function equip(r,id,key){
  const prev=validate(r),next=structuredClone(r),donor=donors.get(key);
  check(Object.hasOwn(next.parts,id)&&donor?.modules[id],'부품을 확인하세요.');
  next.parts[id]=key;
  if(id==='weapon'){
   next.base=donor.id;
   for(const slot of slots){
    const s=slot.id;
    // Keep chosen accessories, but replace the previous weapon's mount kit.
    if(incompatible(donor,s,donors.get(next.parts[s]))||(next.parts[s]===prev.key&&incompatible(prev,s,donor)))next.parts[s]=key;
   }
  }
  validate(next);
  return next;
 }
 function groupChoices(r,id){
  const group=groups.find(g=>g.id===id);
  check(group,'미등록 부위');
  const lists=group.members.map(s=>({slot:s,list:options(r,s)}));
  // Permanently locked sockets follow the weapon. Every other member must
  // accept the same donor or the entire edit is refused.
  const free=lists.filter(({list})=>list.filter(c=>!c.disabled&&donors.get(c.id).chassis).length>1);
  const members=free.map(f=>f.slot);
  const choices=free[0].list.filter(c=>free.every(f=>f.list.some(o=>o.id===c.id&&!o.disabled)));
  const current=choices.find(c=>members.every(s=>r.parts[s]===c.id))?.id??'';
  const fixed=lists.filter(f=>!members.includes(f.slot)).map(f=>f.slot);
  const label=fixed.length?{arms:'팔',shoulders:'어깨 R',propulsion:'추진기'}[id]??group.label:group.label;
  return {members,choices,current,label,fixed};
 }
 function equipGroup(r,id,key){
  const {members,choices}=groupChoices(r,id);
  check(choices.some(c=>c.id===key),'부위 전체와 호환되지 않습니다.');
  return members.reduce((next,s)=>equip(next,s,key),r);
 }
 function applyKit(r,id){
  const kit=kits.find(k=>k.id===id),host=validate(r);
  check(kit,'등록되지 않은 외장');
  const next=structuredClone(r);
  for(const slot of Object.keys(kit.modules)){
   if(!incompatible(host,slot,kit))next.parts[slot]=kit.key;
  }
  validate(next);
  return next;
 }
 function assemble(r,requested=slots){
  const host=validate(r);
  return requested.flatMap(({id})=>{
   const d=donors.get(r.parts[id]),items=d.modules[id];
   if(d.limbModules?.[id]){
    const frame=host.kind==='scout'?'light':host.kind==='shield'?'heavy':'standard';
    return fit(d,[id],frame,sockets.get(host.id));
   }
   const shaped=id.startsWith('shoulder')?decorate(items,d,id.at(-1),r.mark):adapt(items,id,d,host);
   if(!d.fit)return shaped;
   const section=id.startsWith('shoulder')?'shoulder':id;
   const [sx,sy,sz]=d.fit[host.kind]?.[section]??[1,1,1];
   if(sx===1&&sy===1&&sz===1)return shaped;
   const factors=[sx,sy,sz];
   return shaped.map(p=>{
    const normals=p.normals.map((v,i)=>v/factors[i%3]);
    for(let i=0;i<normals.length;i+=3){
     const n=Math.hypot(normals[i],normals[i+1],normals[i+2])||1;
     for(let j=i;j<i+3;j++)normals[j]/=n;
    }
    return {...p,positions:p.positions.map((v,i)=>v*factors[i%3]),normals};
   });
  }).map(p=>paint(p,r));
 }
 function build(r,{merge=true}={}){
  const host=validate(r);
  const parts=assemble(r);
  const bytes=pack({...host.chassis,parts},{merge,sceneOrder:true});
  const info=JSON.parse(decoder.decode(bytes.subarray(20,20+new DataView(bytes.buffer).getUint32(12,true))));
  return {bytes,palette:paletteFor(r),parts:parts.length,meshes:info.meshes.length,info,host};
 }
 return {units,kits,slots,groups,paints,liveries,marks,basePalette,validate,options,equip,build,assemble,fit,applyKit,groupChoices,equipGroup};
}
