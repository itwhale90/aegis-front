import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {readFileSync,existsSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {studioURL,studioPort,studioStatus,alpha2URL,available} from './services.mjs';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
async function ensure(url,script){
 if(url===studioURL){
  const status=await studioStatus();
  if(status==='ready')return;
  if(status==='incompatible')throw Error(studioPort+' 포트에서 호환되지 않는 Studio가 실행 중입니다.\n'+
   '작업을 저장하고 기존 서버 창에서 Ctrl+C를 누른 뒤 Run-Studio.cmd를 다시 실행하세요.\n'+
   '창이 없으면 netstat -ano | findstr :'+studioPort+' 로 수신 중인 PID를 찾고 작업 관리자에서 해당 프로젝트의 server.mjs인지 확인하세요.');
  if(status==='occupied')throw Error(studioPort+' 포트에서 Studio를 확인할 수 없습니다. 포트를 사용하는 프로그램을 확인한 뒤 다시 실행하세요.');
 }else if(await available(url))return;
 const child=spawn(process.execPath,[script],{detached:true,stdio:'ignore',windowsHide:true});
 let fail;
 child.on('error',e=>fail=e);
 child.unref();
 for(let i=0;i<50;i++){
  await delay(120);
  if(await available(url))return;
  if(fail||child.exitCode!==null)break;
 }
 throw fail||Error('Cannot start '+url+' — check the port and restart the local server.');
}
async function checkStudio(){
 await ensure(studioURL,'server.mjs');
 const request=async name=>{
  const response=await fetch(studioURL+name,{redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error(studioURL+name+' HTTP '+response.status);
  return name?response.json():response.text();
 };
 const [home,catalog,alpha2]=await Promise.all([request(''),request('pages.json'),request('alpha2.json')]);
 if(!home.includes('AEGIS FRONT STUDIO'))throw Error('Studio 시작 화면을 확인하세요.');
 if(!['pages','docs','issues'].every(key=>Array.isArray(catalog?.[key]))||typeof alpha2?.ready!=='boolean')
  throw Error('Studio 목록과 Alpha 2 상태 API를 확인할 수 없습니다. 기존 프로젝트 서버를 다시 시작하세요.');
 console.log('AEGIS FRONT STUDIO',studioURL);
}
try{await checkStudio()}
catch(error){
 console.error('[Studio]',error.message);
 process.exit(1);
}
try{
 const build='test-output/alpha2-web/';
 if(existsSync(build+'latest.txt')){
  const id=readFileSync(build+'latest.txt','ascii').trim();
  if(!/^[a-f0-9]{32}$/.test(id)||!existsSync(build+id+'/site/index.html'))throw Error('Incomplete Alpha 2 export');
  await ensure(alpha2URL,'godot/alpha2/serve-web.mjs');
  console.log('Godot Alpha 2',alpha2URL);
 }
}catch(e){console.warn(e.message,'Native game: Run-Game.cmd')}
