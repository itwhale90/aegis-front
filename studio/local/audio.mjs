import {createHash,randomUUID} from 'node:crypto';
import {readFile,realpath,rename,unlink,writeFile} from 'node:fs/promises';
import {dirname,join,relative} from 'node:path';

const hash=text=>createHash('sha256').update(text).digest('hex');
const validGain=db=>Number.isFinite(db)&&db>=-18&&db<=6&&Number.isInteger(db*2);
const wav=path=>typeof path==='string'&&/^\/art\/audio\/(?:[\w-]+\/)*[\w.-]+\.wav$/i.test(path);
function fail(status,message){throw Object.assign(Error(message),{status})}

function catalogFile(root,path,validate){
 const file=join(root,path);
 async function load(){
  if(relative(join(await realpath(root),path),await realpath(file)))
   fail(403,'오디오 목록 경로를 확인하세요.');
  const text=await readFile(file,'utf8'),data=JSON.parse(text);
  return {data,revision:hash(text),ids:validate(data)};
 }
 async function update(revision,edit){
  const current=await load();
  const check=value=>{
   if(value!==revision)fail(409,'오디오 목록이 변경되었습니다. 다시 불러오세요.');
  };
  check(current.revision);
  edit(current.data,current.ids);
  const text=JSON.stringify(current.data,null,2)+'\n';
  const tmp=join(dirname(file),'.'+randomUUID()+'.tmp');
  try{
   await writeFile(tmp,text,{flag:'wx'});
   check((await load()).revision);
   await rename(tmp,file);
  }finally{await unlink(tmp).catch(()=>{})}
  return {revision:hash(text),data:current.data};
 }
 return {load,update};
}

export function createAudioCatalog(root){
 const {load,update}=catalogFile(root,'art/audio/catalog.json',data=>{
  const ids=new Set();
  if(!Array.isArray(data.items))fail(500,'오디오 목록을 확인하세요.');
  for(const item of data.items){
   if(!item||typeof item.id!=='string'||!item.id||ids.has(item.id)||
      !['sfx','bgm'].includes(item.kind)||typeof item.name!=='string'||typeof item.scene!=='string'||
      !wav(item.src)||(item.original!==null&&!wav(item.original))||
      !validGain(item.db)||!Number.isFinite(item.base))fail(500,'오디오 항목을 확인하세요.');
   ids.add(item.id);
  }
  return ids;
 });
 async function read(){
  const {data,revision}=await load();
  return {revision,items:data.items};
 }
 async function save({revision,gains}){
  const saved=await update(revision,(data,ids)=>{
   if(!gains||typeof gains!=='object'||Array.isArray(gains)||!Object.keys(gains).length||
      Object.entries(gains).some(([id,db])=>!ids.has(id)||!validGain(db)))
    fail(400,'음원과 볼륨 범위(-18~+6 dB, 0.5 dB 단위)를 확인하세요.');
   for(const item of data.items)if(Object.hasOwn(gains,item.id))item.db=gains[item.id];
  });
  return {revision:saved.revision,items:saved.data.items};
 }
 return {read,save};
}

function validMix({cast,crowd,voiceDb,crowdDb,space}){
 return ['A','B','C'].includes(cast)&&['small','large'].includes(crowd)&&
  validGain(voiceDb)&&validGain(crowdDb)&&typeof space==='boolean';
}

export function createVoiceCatalog(root){
 const {load,update}=catalogFile(root,'art/audio/voices/catalog.json',data=>{
  const ids=new Set();
  if(!data||!validMix(data)||!Array.isArray(data.lines)||!data.lines.length)
   fail(500,'음성 목록을 확인하세요.');
  for(const line of data.lines){
   if(!line||typeof line.id!=='string'||!line.id||ids.has(line.id)||typeof line.text!=='string'||!line.text.trim())
    fail(500,'음성 대사를 확인하세요.');
   ids.add(line.id);
  }
 });
 async function read(){
  const {data,revision}=await load();
  return {...data,revision};
 }
 async function save({revision,cast,crowd,voiceDb,crowdDb,space}){
  const mix={cast,crowd,voiceDb,crowdDb,space};
  const saved=await update(revision,data=>{
   if(!validMix(mix))fail(400,'음성 설정과 볼륨 범위(-18~+6 dB, 0.5 dB 단위)를 확인하세요.');
   Object.assign(data,mix);
  });
  return {...saved.data,revision:saved.revision};
 }
 return {read,save};
}
