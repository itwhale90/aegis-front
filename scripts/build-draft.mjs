import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {prepareBody} from './new-mech.mjs';
import {loadGLB,finalPlan} from './final-plan.mjs';
import {bakeClips} from './bake-clips.mjs';

export function blenderPath(){
 if(process.env.BLENDER)return process.env.BLENDER;
 for(const dir of ['.local','test-output']){
  const exe=new URL('../'+dir+'/blender-4.5.3-windows-x64/blender.exe',import.meta.url);
  if(existsSync(exe))return fileURLToPath(exe);
 }
 return 'blender';
}

export async function buildDraft(base,blender=blenderPath()){
 const mech=JSON.parse(readFileSync(new URL('mech.json',base)));
 if(mech.version!=='DRAFT'||mech.model!=='04-model/model.glb')throw Error('Only draft blockouts can be replaced');
 prepareBody(base);
 const py=fileURLToPath(new URL('06-production/build.py',base));
 execFileSync(blender,['--background','--factory-startup','--python-exit-code','1','--python',py],{stdio:'inherit',windowsHide:true});
 await bakeModel(base,mech);
 for(const [file,data] of Object.entries(await finalPlan(base)))writeFileSync(new URL('02-blueprint/'+file,base),data);
}

export async function bakeModel(base,mech){
 const source=new URL('06-production/blockout.glb',base);
 const {scene:root}=await loadGLB(source);
 const {sample,clips}=await import(new URL('05-motion/motion.mjs',base).href);
 const baked=bakeClips({file:readFileSync(source),root,sample,clips});
 writeFileSync(new URL(mech.model,base),baked);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const id=process.argv[2];
 if(!/^\d{2,}-[a-z0-9-]+$/.test(id))throw Error('Invalid mech ID');
 await buildDraft(new URL('../tmp/'+id+'/',import.meta.url));
 console.log('http://127.0.0.1:4179/mech-check.html?draft='+id);
}
