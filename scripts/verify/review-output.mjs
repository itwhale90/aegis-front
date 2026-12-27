import {lstatSync,realpathSync,rmSync,existsSync} from 'node:fs';
import {basename,dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

// Only used at the end of successful runs, with the new mkdtemp directory.
// Keep screenshots, summaries, input/output traces and failed projects for diagnosis.
const root=fileURLToPath(new URL('../../test-output',import.meta.url));
const scratch={
 'foundry-alpha':['stock/game','assembled/game'],
 'frames-alpha':['game'],
 presentation:['game','mechs']
};
export function finishReview(directory){
 if(process.env.AEGIS_KEEP_REVIEW_PROJECT==='1')return;
 const path=resolve(directory);
 const match=/^(foundry-alpha|frames-alpha|presentation)-[a-zA-Z0-9]{6}$/.exec(basename(path));
 if(!match||dirname(path)!==root||realpathSync(path)!==path)throw Error('Unexpected review path: '+path);
 for(const name of scratch[match[1]]){
  const dir=join(path,name);
  if(!existsSync(dir))continue;
  if(realpathSync(dir)!==dir||!lstatSync(dir).isDirectory()||
     ['.git','.vercel','.env'].some(file=>existsSync(join(dir,file))))throw Error('Protected review folder: '+dir);
  rmSync(dir,{recursive:true});
 }
}
