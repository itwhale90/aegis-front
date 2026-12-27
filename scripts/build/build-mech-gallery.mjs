import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {readPackages,rosterSource} from '../mech/mech-packages.mjs';

export const packages=readPackages();
const root=fileURLToPath(new URL('../../',import.meta.url));

const assetRoot='assets/special-mechs';
const names=[
 ['warden-arc','워든 아크','균형 사격형'],['aegis','아이기스','대형 방패'],['strider','스트라이더','쌍검 기동형'],['lancer','랜서','빔 포격형'],
 ['kestrel','케스트럴','장거리 저격형'],['bulwark','불워크','구조·공병형'],['oracle','오라클','드론 전자전형'],
 ['fenrir','펜리르','클로 격투형'],['paladin','팔라딘','검과 소형 방패'],['tempest','템페스트','다연장 미사일'],['eclipse','이클립스','도끼창 지휘관형'],
 ['seraph','세라프','날개형 요격기'],['manticore','맨티코어','대형 개틀링'],['vesper','베스퍼','쌍단검 은밀 기동'],['thunderhead','썬더헤드','장갑 돌파형'],
 ['nereid','네레이드','수리 드론 지원형'],['rampart','램파트','쌍방패 방어형'],['helix','헬릭스','분리 총열 레일건'],['corsair','커세어','곡도·산탄총'],
 ['ignis','이그니스','화염방사형'],['boreas','보레아스','쌍권총 고속형'],['atlas','아틀라스','쌍열 중포'],['solstice','솔스티스','대검 지휘관형'],
 ['arbalest','아바레스트','석궁형 레일 발사기'],['citadel','시타델','다층 방패'],['revenant','레버넌트','낫 기동형'],['hussar','후사르','돌격창·원형 방패'],
 ['rivet','리벳','드릴 공병형'],['odyssey','오디세이','드론 지휘형'],['headhunter','헤드헌터','대형 도끼'],['firefly','파이어플라이','쌍권총 기동형'],
 ['breakwater','브레이크워터','작살 발사기'],['prism','프리즘','삼지 빔 발사기'],['redoubt','리다우트','양팔 4문 기관포'],['phoenix','피닉스','비대칭 날개 사격형'],
 ['aurora','오로라','균형 사격형'],['bastion','바스티온','방패 밀치기'],['shrike','슈라이크','쌍검 기동형'],['meridian','메리디안','빔 포격형'],
 ['talon','탈론','창 돌격형'],['halcyon','할시온','저격형'],['goliath','골리앗','대형 해머'],['wisp','위스프','전자전 사격형']
];
const index=new Map(),covered=new Set();
const files=dir=>fs.existsSync(path.join(root,dir))?fs.readdirSync(path.join(root,dir),{withFileTypes:true}):[];
function entry(id){
 if(!index.has(id)){
  const slug=id.replace(/^\d+-/,''),known=names.find(r=>r[0]===slug);
  index.set(id,{id,number:/^\d+-/.test(id)?Number(id.split('-')[0]):null,name:known?.[1]??slug,role:known?.[2]??'기체 이미지',variants:[]});
 }
 return index.get(id);
}
function add(e,file,kind,label,metadata=null){
 const bytes=fs.readFileSync(path.join(root,file));
 if(bytes.toString('hex',0,8)!=='89504e470d0a1a0a')throw Error(`Invalid PNG: ${file}`);
 if(covered.has(file))throw Error(`Duplicate asset: ${file}`);
 covered.add(file);
 e.variants.push({file,kind,label,width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20),metadata,bytes:bytes.length});
}
for(const item of files(`${assetRoot}/concepts`).filter(f=>f.isFile()&&f.name.endsWith('.png'))){
 const id=item.name.slice(0,-4),e=entry(id);
 add(e,`${assetRoot}/concepts/${item.name}`,'concept','디자인 시안');
}
for(const {mech} of packages){
 const {id,name,role,images}=mech,e=entry(id);
 // Keep the draft concept accessible when a gallery entry graduates to a package.
 const original=images.find(image=>image.id==='original');
 const source=fs.readFileSync(path.join(root,'mechs',id,original.file));
 e.variants=e.variants.filter(image=>{
  if(source.equals(fs.readFileSync(path.join(root,image.file)))){
   covered.delete(image.file);
   return false;
  }
  image.kind='legacy';
  return true;
 });
 add(e,'mechs/'+id+'/'+original.file,'concept',original.label+(original.transparent===false?' · PNG':' · 투명 PNG'));
 e.variants.at(-1).transparent=original.transparent!==false;
 const main=images.find(image=>image.id==='main');
 e.preview='mechs/'+id+'/'+main.file;
 if(main.galleryCover)e.galleryCover=true;
 if(mech.faction)e.faction=mech.faction;
 e.version=mech.version;
 if(fs.existsSync(path.join(root,'mechs',id,'05-motion/palette.mjs')))e.palette='05-motion/palette.mjs';
 Object.assign(e,{name,role,detailPage:'mech-viewer.html?id='+id});
}
for(const mech of files(`${assetRoot}/game-ready`).filter(f=>f.isDirectory())){
 const e=entry(mech.name),dir=`${assetRoot}/game-ready/${mech.name}`;
 for(const version of files(dir).filter(f=>f.isDirectory()&&/^v\d+$/.test(f.name)).sort((a,b)=>b.name.localeCompare(a.name,undefined,{numeric:true}))){
  const vdir=`${dir}/${version.name}`,meta=fs.existsSync(path.join(root,vdir,'sprite.json'))?`${vdir}/sprite.json`:null;
  if(meta&&e.variants.length===0){const details=JSON.parse(fs.readFileSync(path.join(root,meta),'utf8').replace(/^\uFEFF/,''));if(details.name)e.name=details.name;if(details.role)e.role=details.role;if(details.faction)e.faction=details.faction;}
  for(const [file,kind,label] of [['base.png','base','기본 이미지'],['hover.png','legacy','이전 비행 대기'],['attack.png','legacy','이전 공격 자세']]){
   if(fs.existsSync(path.join(root,vdir,file)))add(e,`${vdir}/${file}`,kind,`${version.name} · ${label}`,meta);
  }
 }
}
for(const [file,id,name] of [['pilot-lineup.png','pilot-lineup','주요 조종사 기체 모음'],['support-rival-lineup.png','support-rival-lineup','지원·라이벌 기체 모음']]){
 if(fs.existsSync(path.join(root,assetRoot,file))){const e=entry(id);Object.assign(e,{name,role:'부대 디자인 모음'});add(e,`${assetRoot}/${file}`,'lineup','부대 시안');}
}
const entries=[...index.values()].filter(e=>e.variants.length).sort((a,b)=>(a.number??100)-(b.number??100)||a.id.localeCompare(b.id));
for(const e of entries){
 e.variants.sort((a,b)=>({base:0,concept:1,legacy:2,lineup:3}[a.kind]-{base:0,concept:1,legacy:2,lineup:3}[b.kind]));
 e.category=e.variants.some(v=>v.kind==='base')?'base':e.variants.some(v=>v.kind==='concept')?'concept':e.variants[0].kind;
}
fs.writeFileSync(path.join(root,'core/mechs/packages.generated.mjs'),rosterSource(packages));
const output={entries,imageCount:covered.size};
fs.writeFileSync(path.join(root,assetRoot,'gallery.json'),JSON.stringify(output,null,2)+'\n');
console.log(`${entries.length} entries / ${covered.size} original images indexed.`);
