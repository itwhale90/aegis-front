import {readFileSync,writeFileSync,mkdirSync,statSync} from 'node:fs';
import {basename} from 'node:path';
import {compileModel} from '../mech/mech-presentation.mjs';
import {loadLibrary} from '../../tools/foundry/core.mjs';

let library,studio;
const root=new URL('../../test-output/foundry/',import.meta.url);
async function emit(recipe,folder){
 const modular=recipe.schema===2;
 const assembler=modular?(studio??=await (await import('../../tools/foundry/design.mjs')).loadStudio()):(library??=await loadLibrary({compare:false}));
 const {bytes,host,palette,parts,meshes,info,clips}=assembler.build(recipe);
 // A frame recipe has no registered mech ID or gameplay presentation yet.
 const data=modular?{clips}:{model:compileModel(host,host.presentation,info),presentation:host.presentation};
 const out=new URL(folder+'/',root);
 mkdirSync(out,{recursive:true});
 writeFileSync(new URL('model.glb',out),bytes);
 // Alpha already batches by joint after importing individual surfaces. Keep
 // those import boundaries for identical LOD and normal generation.
 const alpha=assembler.build(recipe,{merge:false});
 if(!modular)compileModel(host,host.presentation,alpha.info);
 writeFileSync(new URL('alpha.glb',out),alpha.bytes);
 for(const [key,value] of Object.entries({recipe,palette,...data}))
  writeFileSync(new URL(key+'.json',out),JSON.stringify(value,null,2)+'\n');
 console.log(folder,host?.key??recipe.frame,parts+' → '+meshes+' meshes',info.animations.length+' clips',bytes.length+' B');
}
const args=process.argv.slice(2);
if(!args.length){
 library=await loadLibrary({compare:false});
 for(const unit of library.units)await emit(unit.recipe,unit.id);
}
for(const file of args){
 const name=basename(file,'.json');
 if(!/^[\p{L}\p{N}_-]+$/u.test(name)||statSync(file).size>65536)throw Error('설계 파일 이름 또는 용량 확인');
 await emit(JSON.parse(readFileSync(file)),'custom/'+name);
}
