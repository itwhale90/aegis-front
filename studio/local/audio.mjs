import {createHash,randomUUID} from 'node:crypto';
import {readFile,realpath,rename,unlink,writeFile} from 'node:fs/promises';
import {join,relative} from 'node:path';

const hash=text=>createHash('sha256').update(text).digest('hex');
const validGain=db=>Number.isFinite(db)&&db>=-18&&db<=6&&Number.isInteger(db*2);
const wav=path=>typeof path==='string'&&/^\/art\/audio\/(?:[\w-]+\/)*[\w.-]+\.wav$/i.test(path);
function fail(status,message){throw Object.assign(Error(message),{status})}

export function createAudioCatalog(root){
 const file=join(root,'art/audio/catalog.json');
 async function load(){
  if(relative(join(await realpath(root),'art/audio/catalog.json'),await realpath(file)))
   fail(403,'오디오 목록 경로를 확인하세요.');
  const text=await readFile(file,'utf8'),data=JSON.parse(text);
  const ids=new Set();
  if(!Array.isArray(data.items))fail(500,'오디오 목록을 확인하세요.');
  for(const item of data.items){
   if(!item||typeof item.id!=='string'||!item.id||ids.has(item.id)||
      !['sfx','bgm'].includes(item.kind)||typeof item.name!=='string'||typeof item.scene!=='string'||
      !wav(item.src)||(item.original!==null&&!wav(item.original))||
      !validGain(item.db)||!Number.isFinite(item.base))fail(500,'오디오 항목을 확인하세요.');
   ids.add(item.id);
  }
  return {data,ids,revision:hash(text)};
 }
 async function read(){
  const {data,revision}=await load();
  return {revision,items:data.items};
 }
 async function save({revision,gains}){
  const current=await load();
  const check=value=>{
   if(value!==revision)fail(409,'오디오 목록이 변경되었습니다. 다시 불러오세요.');
  };
  check(current.revision);
  if(!gains||typeof gains!=='object'||Array.isArray(gains)||!Object.keys(gains).length||
     Object.entries(gains).some(([id,db])=>!current.ids.has(id)||!validGain(db)))
   fail(400,'음원과 볼륨 범위(-18~+6 dB, 0.5 dB 단위)를 확인하세요.');
  for(const item of current.data.items)if(Object.hasOwn(gains,item.id))item.db=gains[item.id];
  const text=JSON.stringify(current.data,null,2)+'\n';
  const tmp=join(root,'art/audio','.'+randomUUID()+'.tmp');
  try{
   await writeFile(tmp,text,{flag:'wx'});
   check((await load()).revision);
   await rename(tmp,file);
  }finally{await unlink(tmp).catch(()=>{})}
  return {revision:hash(text),items:current.data.items};
 }
 return {read,save};
}
