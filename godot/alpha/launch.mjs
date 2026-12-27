import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {godot,run} from './tools.mjs';

process.chdir(import.meta.dirname);
// Godot can return zero despite reporting script errors. Inspect its own log too.
function runGodot(engine,logName,args){
 const log=resolve('runtime',logName+'.log');
 run(engine,['--path','game','--log-file',log,...args],{stdio:['ignore','ignore','inherit']});
 const output=readFileSync(log,'utf8');
 const error=output.match(/^(?:SCRIPT )?ERROR:.*/m);
 if(error)throw Error(error[0]+' (see '+log+')');
 return output;
}

const mode=process.argv[2]||'';
try{
 if(!['','--check','--review-story'].includes(mode))throw Error('Usage: Run-Alpha.cmd [--check | --review-story]');
 console.log('[1/4] Node.js '+process.version+' / Godot 4.8');
 const {gui,consoleExe}=await godot();
 console.log('[2/4] Building battle rules and assets');
 run(process.execPath,['build-rules.mjs']);
 // The native worker path in catalog.json must point to this PC, even after moving the repo.
 run(process.execPath,['prepare.mjs']);
 console.log('[3/4] Importing Godot resources');
 runGodot(consoleExe,'import',['--headless','--import']);
 if(mode){
  console.log('[4/4] Verifying Alpha');
  run(process.execPath,['verify-alpha.mjs']);
  const story=mode==='--review-story';
  const output=runGodot(consoleExe,'check',[...(story?['--resolution','1008x567']:['--headless']),
   '--audio-driver','Dummy','--fixed-fps','30','--quit-after','4500','--','--review-story']);
  if(!output.includes('STORY PASS'))throw Error('Playthrough did not finish. '+output.slice(-450));
  console.log(output.trim().split('\n').at(-1));
 }else{
  console.log('[4/4] Starting Aegis Front');
  const game=spawn(gui,['--path','game'],{detached:true,stdio:'ignore'});
  await once(game,'spawn');
  game.unref();
 }
}catch(error){
 console.error('[Alpha] '+error.message);
 process.exitCode=1;
}
