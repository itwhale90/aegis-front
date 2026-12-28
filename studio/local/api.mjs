import {randomUUID} from 'node:crypto';
import {createEditor} from './editor.mjs';
import {createAudioCatalog,createVoiceCatalog} from './audio.mjs';
import {createAutomation} from './automation.mjs';
import {review} from './review.mjs';

function fail(status,message){throw Object.assign(Error(message),{status})}
const bound=256*1024;
async function bodyOf(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))fail(415,'JSON 요청만 지원합니다.');
 const chunks=[];
 let size=0;
 for await(const chunk of req){
  if((size+=chunk.length)>bound)fail(413,'요청 내용이 너무 깁니다.');
  chunks.push(chunk);
 }
 let data;
 try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{}
 if(!data||Array.isArray(data)||typeof data!=='object')fail(400,'요청 형식을 확인하세요.');
 return data;
}

// No browser-provided file names, command lines or remote targets.
export function createStudioAPI(root,port){
 const session=randomUUID();
 const editor=createEditor(root),ops=createAutomation(root),audio=createAudioCatalog(root),voices=createVoiceCatalog(root);
 const actions={
  session:()=>({session}),
  voices:voices.read,
  'voices-save':voices.save,
  audio:audio.read,
  'audio-save':audio.save,
  review:()=>review(root),
  list:()=>editor.list(),
  writing:()=>editor.writing(),
  previewPublish:data=>editor.previewPublish(data),
  publish:data=>editor.publish(data),
  playScene:async({scene})=>{
   if(typeof scene!=='string'||!/^(0[1-9]|1[0-3])$/.test(scene))fail(400,'테스트할 장면을 선택하세요.');
   const {playScene}=await import('./play.mjs');
   return playScene(root,scene);
  },
  read:({id})=>editor.read(id),
  validate:({id,revision,values})=>editor.validate(id,revision,values),
  save:({id,revision,values})=>editor.save(id,revision,values),
  previewRestore:({id,revision,backup})=>editor.previewRestore(id,revision,backup),
  restore:({id,revision,backup})=>editor.restore(id,revision,backup),
  overview:()=>ops.overview(),audit:()=>ops.audit(),
  run:({id})=>ops.run(id),job:({id})=>ops.job(id),handoff:()=>ops.handoff()
 };
 let writing=false;
 return async function api(req,res,action){
  function reply(status,payload){
   res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(JSON.stringify(payload));
  }
  try{
   const h=req.headers;
   if(req.method!=='POST')fail(405,'Studio에서 실행하세요.');
   const referrer=h.referer?.split('?')[0];
   if(!['127.0.0.1:'+port,'localhost:'+port].includes(h.host)||h.origin!=='http://'+h.host||
      !['/studio','/studio/','/studio/index.html'].some(p=>referrer===h.origin+p)||
      (h['sec-fetch-site']&&h['sec-fetch-site']!=='same-origin')||h['x-studio']!==(action==='session'?'v4':session))
    fail(403,'로컬 Studio를 다시 열어 주세요.');
   if(!Object.hasOwn(actions,action))fail(404,'지원하지 않는 작업입니다.');
   const data=await bodyOf(req);
   const write=['save','audio-save','voices-save','restore','run','handoff','publish','playScene'].includes(action);
   if(write&&writing)fail(409,'진행 중인 작업을 마친 뒤 다시 시도하세요.');
   if(write)writing=true;
   try{
    if(['save','audio-save','voices-save','restore','publish','playScene'].includes(action)&&(await ops.overview()).active)
     fail(409,'빌드나 검사가 끝난 후 저장하세요.');
    reply(200,await actions[action](data));
   }finally{if(write)writing=false}
  }catch(error){
   const status=Number.isInteger(error.status)&&error.status>=400&&error.status<600?error.status:500;
   reply(status,{message:String(error.message).replaceAll(root,'프로젝트'),current:error.current,key:error.key});
  }
 };
}
