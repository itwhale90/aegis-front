import {cpSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {bakeModel,blenderPath} from '../mech/build-draft.mjs';
import {productionFolder} from '../mech/draft-paths.mjs';
import {finalPlan} from '../mech/final-plan.mjs';

// Repeat the original export in a fresh project tree with no tmp/ or published GLB.
const root=fileURLToPath(new URL('../../',import.meta.url));
const out=join(root,'test-output/prod11');
const blender=blenderPath();
const sha=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const read=file=>JSON.parse(readFileSync(file));
const packages=join(root,'mechs');
const ids=process.argv.length>2?process.argv.slice(2):readdirSync(packages,{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name);
mkdirSync(out,{recursive:true});
for(const id of ids){
 if(!/^\d{2,}-[a-z0-9-]+$/.test(id))throw Error('Invalid mech ID');
 const pkg=join('mechs',id),src=join(root,pkg),mech=read(join(src,'mech.json'));
 if(id!==mech.id||mech.version==='DRAFT'||!/^04-model\/[a-z0-9-]+\.glb$/.test(mech.model))throw Error('Expected a published GLB for '+id);
 const published=join(src,mech.model),before=sha(published);
 const cwd=mkdtempSync(join(out,id+'-')),dir=join(cwd,pkg),base=pathToFileURL(dir+'/');
 const tools=join(dir,'06-production');
 console.log(id,mech.version,'→',dir);
 for(const path of ['assets/three','web/src/mechs','core/mechs/packages.generated.mjs',
  'scripts/blender/humanoid-frame.py','scripts/blender/humanoid-blockout.py','scripts/blender/humanoid-plates.py','scripts/blender/velka-frame.py',
  'scripts/mech/draft-paths.mjs','scripts/mech/final-plan.mjs','scripts/mech/orthographic.mjs','scripts/mech/bake-clips.mjs']){
  cpSync(join(root,path),join(cwd,path),{recursive:true});
 }
 for(const file of ['mech.json','05-motion']){
  cpSync(join(src,file),join(dir,file),{recursive:true,filter:f=>!f.endsWith('.glb')});
 }
 cpSync(productionFolder(id),tools,{recursive:true,filter:f=>!f.endsWith('.glb')});
 mkdirSync(join(dir,'04-model'));
 const plans=join(src,'02-blueprint');
 for(const file of readdirSync(plans).filter(f=>f.endsWith('.json')&&f!=='final.json')){
  cpSync(join(plans,file),join(dir,'02-blueprint',file));
 }
 const recipe=read(join(tools,'source.json'));
 const run=(file,...args)=>execFileSync(process.execPath,[join(tools,file),...args],{cwd,stdio:'inherit',windowsHide:true});
 for(const file of recipe.before??[])run(file);
 execFileSync(blender,['--background','--factory-startup','--disable-autoexec',...(recipe.blend?[join(tools,recipe.blend)]:[]),
  '--python-exit-code','1','--python',join(tools,recipe.script),'--',...(recipe.args??[])],{cwd,stdio:'inherit',windowsHide:true});
 if(recipe.export)run(...recipe.export);
 else await bakeModel(base,mech);
 for(const file of recipe.after??[])run(file);
 for(const [file,data] of Object.entries(await finalPlan(base)))writeFileSync(join(dir,'02-blueprint',file),data);
 if(before!==sha(published))throw Error(id+' published GLB changed during verification');
 if(before!==sha(join(dir,mech.model)))throw Error(id+' '+mech.model+' differs');
 // Git can convert line endings on checkout. All other drawing changes matter.
 const drawing=file=>readFileSync(file,'utf8').replaceAll('\r\n','\n');
 for(const file of ['final.json','final.svg',...(recipe.drawings??[])]){
  if(drawing(join(dir,'02-blueprint',file))!==drawing(join(plans,file)))throw Error(id+' '+file+' differs');
 }
 console.log('PASS',id,before,'GLB + final.json + final.svg');
}
