// Only edit registered game sources or separate writing drafts. Never take a path,
// JSON pointer or replacement file from the client.
import {createHash,randomUUID} from 'node:crypto';
import {lstat,mkdir,readFile,readdir,realpath,rename,unlink,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';

const sortie='godot/alpha2/campaign/first-sortie.json';
const battleHint='저장 후 Alpha 2 규칙을 다시 빌드하고 새 작전에서 확인하세요. 기존 전투 기록과 호환되지 않을 수 있습니다.';
const writing=[
 {id:'revision',name:'대본 비교',file:'story/drafts/prologue-v2.json',
  hint:'수정 전은 고정된 원본입니다. 임시 저장은 수정 후만 갱신하며, 게임 적용은 별도로 확인합니다. 되돌리기는 직전 1회만 지원합니다.'},
 {id:'voices',name:'인물별 언어 설계서',file:'story/guidelines/voices.json',
  hint:'말투와 호칭, 감정 표현을 인물별로 저장합니다. 대본 비교에서 화법을 확인하며 직접 퇴고하세요. 기존 대사는 자동으로 바뀌지 않습니다.'}
];
const sources=[
 {id:'dialogue',name:'대사',file:'godot/alpha2/game/story/dialogue.ko.json',
  hint:'화자와 대사 ID를 유지합니다. 무음 연출은 제외합니다. Alpha 2를 다시 실행하면 반영됩니다.'},
 {id:'images',name:'장면 이미지',file:'godot/alpha2/game/story/sequence.json',
  hint:'Alpha 2에서 사용하는 CG만 선택합니다. 코드로 합성되는 컷은 고정되며 기존 초점과 확대율은 유지됩니다.'},
 {id:'stats',name:'기체 능력치',file:sortie,hint:'첫 출격 아군 3기 · '+battleHint},
 {id:'stage',name:'스테이지',file:sortie,
  hint:'첫 출격 · 왼쪽 위는 (0, 0)입니다. 구조 동선과 리베르, 들것을 겨눈 적은 고정됩니다. '+battleHint}
];
const pilot={S:'리베르 · 01 구형 유인기',L:'리아 · 05 경량 순찰기',K:'브루노 · 03 중장갑기'};
const art=['01','02','02B','03A','03B','04','05A','05','05C','08'].map(s=>{
 const value='CG-'+s;
 return {value,label:value,image:'/art/events/prologue/'+(s.startsWith('05')?'v02/':'')+value+'.png'};
});
const direction=['N','E','S','W'].map((value,i)=>({value,label:['북','동','남','서'][i]}));
function fail(message,key,status=400){
 throw Object.assign(new Error(message),{status,key});
}
function schema(id,data){
 const fields=[],paths=new Map(),values={};
 function add(path,key,group,label,type,constraints){
  fields.push({key,group,label,type,...constraints});
  paths.set(key,path);
  values[key]=path.reduce((p,k)=>p[k],data);
 }
 if(id==='voices'){
  const labels={tone:'기본 말투',address:'상대별 호칭과 높임말',emotion:'감정이 드러나는 방식',avoid:'피해야 할 표현',example:'대표 대사'};
  for(const [speaker,voice] of Object.entries(data.voices)){
   for(const [key,label] of Object.entries(labels))
    add(['voices',speaker,key],speaker+'.'+key,voice.name+' · '+speaker,label,'text',{max:500});
  }
 }else if(id==='revision'){
  for(const key of Object.keys(data.lines)){
   const scene=key==='01_instinct'?'12':key.split('_')[0];
   add(['lines',key],key,key==='summary'?'요약':Number(scene)>11?'첫 출격 '+scene:'프롤로그 '+scene,key,'text',{max:key==='summary'?180:80});
  }
 }else if(id==='dialogue'){
  for(const [key,line] of Object.entries(data.lines)){
   if(['08_walk','09_duel','11_shoes','13_record'].includes(key))continue;
   const scene=key==='01_instinct'?'12':key.split('_')[0];
   const group=key==='summary'?'프롤로그 요약':'장면 '+scene;
   const label=key+' · '+(data.speakers[line.speaker]?.name||'연출');
   add(['lines',key,'text'],key,group,label,'text',{max:key==='summary'?180:80,optional:line.optional===true});
  }
 }else if(id==='images'){
  for(const [name,shots] of Object.entries(data.scenes))shots.forEach((shot,i)=>{
   if(!shot.image||shot.mode==='hailen'||shot.live)return;
   add(['scenes',name,i,'image'],name+'.'+i,name,shot.lines[0]+' · '+shot.label,'select',{options:art});
  });
 }else if(id==='stats'){
  data.allies.forEach((u,i)=>{
   const ability=(key,label,min,max)=>add(['allies',i,key],u.id+'.'+key,pilot[u.id],label,'number',{min,max});
   ability('max','최대 체력',1,30);
   ability('mobility','이동력',u.id==='S'?2:1,10);
   ability('guard','방어 시 피해 감소',0,10);
   if(u.id==='K')ability('shieldHp','초기 실드',0,10);
  });
 }else{
  const title='작전 조건';
  add(['title'],'title',title,'작전명','text',{max:32});
  for(const [key,label,min,max] of [['turnLimit','제한 턴',2,30],['range','적 사거리',4,10],['power','적 공격력',1,10]]){
   add([key],key,title,label,'number',{min,max});
  }
  for(const [key,label] of [['clear','이동 목표'],['intercept','구조 목표'],['escape','승리 조건 안내']]){
   add(['goals',key],'goals.'+key,'안내 문구',label,'text',{max:60});
  }
  for(const side of ['allies','enemies'])data[side].forEach((u,i)=>{
   if(['S','e1'].includes(u.id))return;
   const group=pilot[u.id]||'적 '+u.id;
   for(const [key,label,max] of [['x','열 X',data.map[0].length-1],['y','행 Y',data.map.length-1]]){
    add([side,i,key],u.id+'.'+key,group,label,'number',{min:0,max});
   }
   add([side,i,'facing'],u.id+'.facing',group,'방향','select',{options:direction});
  });
 }
 return {fields,values,paths};
}

function check({type,key,options,min,max,label,optional},value){
 if(optional&&value==='')return;
 if(type==='number'&&(!Number.isInteger(value)||value<min||value>max))fail(label+' 범위는 '+min+'~'+max+' 정수입니다.',key);
 if(type==='select'&&!options.some(o=>o.value===value))fail(label+' 선택값을 확인하세요.',key);
 if(type!=='text')return;
 if(typeof value!=='string'||!value.trim()||value.length>max||/[\x00-\x09\x0b-\x1f\x7f]/.test(value)||!value.isWellFormed()){
  fail(label+'에 1~'+max+'자의 올바른 문구를 입력하세요.',key);
 }
 const rows=value.split('\n');
 // _draw_hailen reads lines[1]. _draw_locks and the dialogue overlay have fixed slots.
 const fixed=key==='03_week'?2:key==='07_lock'?4:0;
 const limit=max===500?8:key==='summary'?4:key==='title'||key.startsWith('goals.')?1:2;
 if(rows.some(row=>!row.trim())||(fixed?rows.length!==fixed:rows.length>limit)){
  fail(label+'은 빈 줄 없이 '+(fixed?'정확히 '+fixed+'줄로':limit+'줄 이내로')+' 입력하세요.',key);
 }
}
function validateSortie(data){
 const cell=p=>p.x+','+p.y;
 const reserved=new Set([data.clear,data.stretcher,data.intercept,...data.exits].map(cell));
 const rifle=data.enemies.find(u=>u.id==='e1');
 for(let y=rifle.y+1;y<data.stretcher.y;y++)reserved.add(rifle.x+','+y);
 const start=data.allies.find(u=>u.id==='S');
 for(let x=data.clear.x+1;x<start.x;x++)reserved.add(x+','+start.y);
 const seen=new Set();
 for(const unit of [...data.allies,...data.enemies]){
  const pos=cell(unit),tile=data.map[unit.y]?.[unit.x];
  if(!tile||!['road','plain'].includes(data.legend[tile])||reserved.has(pos)||seen.has(pos)){
   fail(unit.id+' ('+pos+') 위치는 건물, 다른 기체 또는 구조·집결 경로와 겹칩니다.',unit.id+'.x');
  }
  seen.add(pos);
 }
 // first-sortie.restore accepts either a full shield or zero after a hit.
 const shield=data.allies.find(u=>u.id==='K');
 if([data.power,data.power-shield.guard].some(hit=>hit>0&&hit<shield.shieldHp)){
  fail('첫 출격은 실드가 일부만 남은 기록을 복원할 수 없습니다. 초기 실드를 줄이거나 방어 수치와 적 공격력을 맞추세요.','K.shieldHp');
 }
}

// Walk the already parsed JSON, replacing only changed primitive tokens. Keep
// compact rows, indentation, escaped literals and the source line endings intact.
function patch(text,changes){
 const tokens=text.matchAll(/"(?:[^"\\]|\\.)*"|[{}[\],:]|[^\s[\]{},:]+/g);
 let out='',offset=0;
 const next=()=>tokens.next().value;
 function walk(path,t){
  const token=t[0];
  if(token==='{'||token==='['){
   let n=0;
   for(let item=next();item[0]!=='}'&&item[0]!==']';item=next()){
    if(item[0]===',')continue;
    if(token==='{'){
     const name=JSON.parse(item[0]);next();walk([...path,name],next());
    }else walk([...path,n++],item);
   }
  }else{
   const key=JSON.stringify(path);
   if(!changes.has(key))return;
   out+=text.slice(offset,t.index)+JSON.stringify(changes.get(key));
   offset=t.index+token.length;
  }
 }
 walk([],next());
 return out+text.slice(offset);
}

const history='test-output/studio-v4/editor/';
const backupPattern=/^\d{13}-[a-f0-9-]{36}$/;
const hash=text=>createHash('sha256').update(text).digest('hex');
const pending=new Set();

export function createEditor(root){
 async function pathFor(name,dir=false){
  let path=await realpath(root);
  for(const part of name.split('/')){
   path=join(path,part);
   if(dir)await mkdir(path).catch(err=>{if(err.code!=='EEXIST')throw err});
   const info=await lstat(path);
   if(info.isSymbolicLink()||(!info.isDirectory()&&(!info.isFile()||info.nlink!==1)))fail('편집 경로의 링크를 허용하지 않습니다.',null,403);
  }
  return path;
 }
 async function load(id,revision){
  const spec=[...sources,...writing].find(s=>s.id===id);
  if(!spec)fail('등록되지 않은 편집 대상입니다.',null,404);
  const file=await pathFor(spec.file);
  const text=await readFile(file,'utf8');
  const data=JSON.parse(text);
  const {fields,values,paths}=schema(id,data);
  const folder=await pathFor(history+id,true);
  const backups=(await readdir(folder)).filter(s=>s.endsWith('.json')&&backupPattern.test(s.slice(0,-5)))
   .sort().reverse().map(s=>({id:s.slice(0,-5),at:new Date(Number(s.slice(0,13))).toISOString()}));
  const rolling=['dialogue','revision','voices'].includes(id);
  const current={...spec,revision:hash(text),fields,values,backups:rolling?backups.slice(0,1):backups};
  if(id==='revision'){
   const {data:game,current:gameDoc}=await load('dialogue');
   current.game={revision:gameDoc.revision,backups:gameDoc.backups,file:gameDoc.file};
   current.notes=data.notes||{};
   current.before=data.before;
   current.original=game.lines;
   current.speakers=game.speakers;
   current.voices=JSON.parse(await readFile(await pathFor(writing[1].file),'utf8')).voices;
  }
  if(id==='stage'){
   const {map,allies,enemies,stretcher,exits,clear,intercept}=data;
   current.mapPreview={map,allies,enemies,stretcher,exits,clear,intercept};
  }
  if(arguments.length>1&&revision!==current.revision){
   throw Object.assign(new Error('원본 파일이 변경됐습니다. 최신 값과 비교한 뒤 다시 편집하세요.'),{status:409,current});
  }
  return {current,paths,data,text,file,folder,backups,rolling};
 }
 async function publish({revision,gameRevision,scope,keys,group},write){
  const {current:draft}=await load('revision',revision);
  const {current:game}=await load('dialogue',gameRevision);
  const valid=new Set(draft.fields.map(f=>f.key));
  if(scope==='all'||scope==='before')keys=[...valid];
  else if(scope==='scene'&&typeof group==='string')keys=draft.fields.filter(f=>f.group===group).map(f=>f.key);
  else if(scope!=='selected')fail('적용 범위를 확인하세요.');
  if(!Array.isArray(keys)||!keys.length||keys.length>valid.size||keys.some(k=>!valid.has(k)))fail('적용할 대사를 확인하세요.');
  if(scope!=='selected'&&game.fields.some(f=>!valid.has(f.key)))fail('게임에 새 대사가 있습니다. 개선안 ID를 먼저 확인하세요.');
  const input=Object.fromEntries(keys.map(k=>[k,scope==='before'?draft.before[k]??'':draft.values[k]]));
  return change('dialogue',gameRevision,input,false,write,revision);
 }
 async function change(id,revision,input,restore,write,draftRevision){
  const {current,paths,data,text,file,folder,backups,rolling}=await load(id,revision);
  if(restore){
   if(!current.backups.some(b=>b.id===input))fail('복구할 백업이 없습니다.',null,404);
   const saved=JSON.parse(await readFile(await pathFor(history+id+'/'+input+'.json'),'utf8'));
   if(id==='dialogue'){
    for(const [key,line] of Object.entries(data.lines))if(line.optional&&!saved.lines[key])saved.lines[key]={...line,text:''};
   }
   input=schema(id,saved).values;
   if(id==='revision')for(const k of paths.keys())if(!Object.hasOwn(input,k)&&!Object.hasOwn(data.before,k))input[k]=current.values[k];
   if(Object.keys(input).length!==paths.size)fail('백업의 필드 구성이 달라 복구할 수 없습니다.');
  }
  if(!input||typeof input!=='object'||Array.isArray(input))fail('편집값이 올바르지 않습니다.');
  for(const key of Object.keys(input))if(!paths.has(key))fail('등록되지 않은 항목입니다.',key);
  const changes=[],replacements=new Map();
  for(const field of current.fields){
   const {key,label,group}=field;
   if(!Object.hasOwn(input,key))continue;
   const before=current.values[key],after=input[key];
   check(field,after);
   if(before===after)continue;
   const path=paths.get(key);
   path.slice(0,-1).reduce((node,k)=>node[k],data)[path.at(-1)]=after;
   changes.push({key,label,group,before,after});
   replacements.set(JSON.stringify(path),after);
   if(id==='images'){
    const image=field.options.find(o=>o.value===after).image.slice(1);
    try{
     if(!(await lstat(await pathFor(image))).isFile())fail('이미지 파일을 확인하세요. '+image,key);
    }catch(error){
     if(error.code==='ENOENT')fail('선택한 이미지가 없습니다. '+image,key);
     throw error;
    }
   }
  }
  if(current.file===sortie)validateSortie(data);
  if(!write)return {changes};
  if(!changes.length)return current;
  const result=patch(text,replacements);
  if(!isDeepStrictEqual(JSON.parse(result),data))fail('저장 검증에 실패했습니다.');
  if(pending.has(file))fail('다른 저장이 진행 중입니다. 다시 확인하세요.',null,409);
  pending.add(file);
  const tmp=file+'.'+randomUUID()+'.tmp';
  try{
   await writeFile(tmp,result,{flag:'wx'});
   await load(id,revision);
   await writeFile(join(folder,Date.now()+'-'+randomUUID()+'.json'),text,{flag:'wx'});
   if(draftRevision)await load('revision',draftRevision);
   await load(id,revision);
   await rename(tmp,file);
   // Only retire generated undo snapshots after the new source and its backup are durable.
   if(rolling)for(const b of backups){
    try{await unlink(await pathFor(history+id+'/'+b.id+'.json'))}
    catch(err){console.warn('이전 자동 백업 정리 보류',id,err.code)}
   }
   return (await load(id)).current;
  }finally{
   pending.delete(file);
   await unlink(tmp).catch(()=>{});
  }
 }
 return {
  list:()=>structuredClone(sources),
  writing:()=>structuredClone(writing),
  previewPublish:data=>publish(data,false),
  publish:data=>publish(data,true),
  read:async id=>(await load(id)).current,
  validate:(id,revision,values)=>change(id,revision,values,false,false),
  save:(id,revision,values)=>change(id,revision,values,false,true),
  previewRestore:(id,revision,backup)=>change(id,revision,backup,true,false),
  restore:(id,revision,backup)=>change(id,revision,backup,true,true)
 };
}
