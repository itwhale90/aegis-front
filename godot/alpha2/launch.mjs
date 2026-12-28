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
const benchmark=mode==='--bench-issue';
const studio=/^--studio-scene=(0[1-9]|1[0-3])$/.test(mode);
try{
 if(!benchmark&&!studio&&!['','--check','--review-story','--review-roller','--review-beam'].includes(mode))throw Error('Usage: Run-Alpha.cmd [--bench-issue | --check | --review-story | --review-roller | --review-beam | --studio-scene=01..13]');
 console.log('[1/4] Node.js '+process.version+' / Godot 4.8');
 const {gui,consoleExe}=await godot();
 console.log('[2/4] Building battle rules and assets');
 run(process.execPath,['build-rules.mjs']);
 // The native worker path in catalog.json must point to this PC, even after moving the repo.
 run(process.execPath,['prepare.mjs',...(benchmark?['--baseline']:[])]);
 console.log('[3/4] Importing Godot resources');
 runGodot(consoleExe,'import',['--headless','--import']);
 if(benchmark){
  console.log('[4/4] Comparing three versions of the same deployment');
  for(const variant of ['baseline','first','optimized']){
   const result=runGodot(consoleExe,'bench-'+variant,['--resolution','1280x720','--disable-vsync',
    '--audio-driver','Dummy','--fixed-fps','30','--quit-after','3600','--','--bench-issue',
    ...(variant==='baseline'?['--baseline']:variant==='first'?['--first-skin']:[])]);
   if(!result.includes('ISSUE_BENCH '))throw Error('Benchmark did not finish: '+variant);
  }
  console.log('http://127.0.0.1:4179/godot/alpha2/compare.html');
 }else if(mode&&!studio){
  console.log('[4/4] Verifying Alpha');
  run(process.execPath,['verify-alpha.mjs']);
  const checks=mode==='--check'?['--review-story','--review-roller']:[mode];
  for(const check of checks){
   const roller=check==='--review-roller',beam=check==='--review-beam';
   const display=mode==='--check'?['--headless']:['--resolution',roller||beam?'1280x720':'1008x567'];
   const output=runGodot(consoleExe,roller?'check-roller':beam?'check-beam':'check',[...display,
    ...(beam?[]:['--audio-driver','Dummy']),'--fixed-fps','30','--quit-after','9000','--',check]);
   if(!output.includes(roller?'ROLLER REVIEW PASS':beam?'BEAM REVIEW PASS':'STORY PASS'))throw Error('Playthrough did not finish. '+output.slice(-450));
   console.log(output.trim().split('\n').at(-1));
  }
 }else{
  console.log('[4/4] Starting Aegis Front');
  const game=spawn(gui,['--path','game',...(studio?['--',mode]:[])],{detached:true,stdio:'ignore'});
  await once(game,'spawn');
  game.unref();
 }
}catch(error){
 console.error('[Alpha] '+error.message);
 process.exitCode=1;
}
