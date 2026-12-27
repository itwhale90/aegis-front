// Authoring-only import. Published models are read-only. Never silently rebind
// an existing donor ID to new geometry, paint or motion.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {unpack,pack} from '../../tools/foundry/glb.mjs';
import {slotOf,slots} from '../../tools/foundry/slots.mjs';
import {initialRecipe} from '../../tools/foundry/paint.mjs';

const root=new URL('../../production/parts/library/',import.meta.url);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const json=value=>JSON.stringify(value,null,2)+'\n';
const from=url=>JSON.parse(readFileSync(url));
const manifest=new URL('catalog.json',root);
const catalog=existsSync(manifest)?from(manifest):[];
const baseline=[['37-flint','표준'],['38-crag','중장'],['39-swift','경량'],['40-spire','표준']];
const args=process.argv.slice(2);
if(args.length){
 const [flag,id,frame]=args;
 if(flag!=='--add'||args.length!==3||!/^\d+-[a-z0-9-]+$/.test(id)||!['표준','경량','중장'].includes(frame))
  throw Error('사용법 · --add 번호-기체명 경량|표준|중장');
 baseline.push([id,frame]);
}
const files=new Map();
for(const [id,frame] of baseline){
 const dir=new URL('../../mechs/'+id+'/',import.meta.url);
 const m=from(new URL('mech.json',dir)),version=m.version,key=id+'@'+version;
 const raw=readFileSync(new URL(m.model,dir)),data=unpack(raw);
 if(!/^V\d+$/.test(version)||m.model!=='04-model/model.glb'||!['line','shield','scout','cannon'].includes(m.battle.type))
  throw Error(id+' · 벨카 양산기 규격과 무장 연결을 먼저 확인하세요.');
 const {ratios}=from(new URL('02-blueprint/body.json',dir));
 const variant={id,key,name:m.name,role:m.role,frame,version,kind:m.battle.type,ratios,
  source:sha(raw),rig:m.rig,battle:m.battle,presentation:from(new URL(m.presentation,dir)),
  art:m.images.find(i=>i.id==='main').file,files:{}};
 function emit(name,bytes){
  files.set(key+'/'+name,bytes);
  variant.files[name]=sha(bytes);
 }
 // Preserve the original scene order within each joint for the unmerged viewer.
 emit('frame.glb',pack({...data,parts:[]}));
 const groups=Object.fromEntries(slots.map(s=>[s.id,[]]));
 for(const part of data.parts)groups[slotOf(part)].push(part);
 for(const [slot,parts] of Object.entries(groups)){
  if(!parts.length)throw Error(key+' / '+slot+' 비어 있음');
  const nodes=[...new Set(parts.map(p=>p.parent))].map(name=>({name}));
  emit(slot+'.glb',pack({nodes,parts},{merge:false}));
 }
 emit('recipe.json',Buffer.from(json(initialRecipe(variant,slots))));
 const prior=catalog.find(v=>v.id===id);
 if(prior&&json(prior)!==json(variant))throw Error(key+' · 기존 부품 보호. 새 기체 ID로 등록하세요.');
 if(!prior)catalog.push(variant);
 console.log(key, data.parts.length,'meshes →',slots.length,'slots +',data.animations.length,'clips');
}
for(const [name,bytes] of files){
 const file=new URL(name,root);
 if(existsSync(file)){
  const current=readFileSync(file);
  const same=name.endsWith('.json')?current.toString().replaceAll('\r\n','\n')===bytes.toString():current.equals(bytes);
  if(!same)throw Error(name+' · 기존 버전 보호. 새 부품 번호를 등록하세요.');
 }
}
for(const [name,bytes] of files){
 const file=new URL(name,root);
 if(existsSync(file))continue;
 mkdirSync(new URL('./',file),{recursive:true});
 writeFileSync(file,bytes,{flag:'wx'});
}
if(!existsSync(manifest)||json(from(manifest))!==json(catalog))writeFileSync(manifest,json(catalog));
