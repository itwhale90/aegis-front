import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {readFileSync,existsSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {studioURL,alphaURL,available} from './services.mjs';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
async function ensure(url,script){
 if(await available(url))return;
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
await ensure(studioURL,'server.mjs');
console.log('AEGIS FRONT STUDIO',studioURL);
try{
 const build='test-output/alpha-web/';
 if(existsSync(build+'latest.txt')){
  const id=readFileSync(build+'latest.txt','ascii').trim();
  if(!/^[a-f0-9]{32}$/.test(id)||!existsSync(build+id+'/site/index.html'))throw Error('Incomplete Alpha export');
  await ensure(alphaURL,'godot/alpha/serve-web.mjs');
  console.log('Godot Alpha',alphaURL);
 }
}catch(e){console.warn(e.message,'Native game: Run-Game.cmd')}
const home=await fetch(studioURL);
if(!home.ok||!(await home.text()).includes('AEGIS FRONT STUDIO'))throw Error('Studio page unavailable');
