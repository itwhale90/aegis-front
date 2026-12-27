// node scripts/foundry/build-frames.mjs [standard rifle] — no arguments builds all 15.
import {mkdirSync,writeFileSync} from 'node:fs';
import {loadFrames,donors,sources} from '../../tools/foundry/frames/core.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';

const args=process.argv.slice(2);
if(args.length&&!(args.length===2&&Object.hasOwn(sources,args[0])&&Object.hasOwn(donors,args[1])))
 throw Error('사용법  node scripts/foundry/build-frames.mjs [light|standard|heavy none|rifle|shield|blades|cannon]');
const {build,version}=await loadFrames();
for(const frame of args.length?[args[0]]:Object.keys(sources)){
 for(const weapon of args.length?[args[1]]:Object.keys(donors)){
  const dir=new URL('../../test-output/frames/models/'+frame+'/'+weapon+'/',import.meta.url);
  const {bytes,palette,joints,clips}=build(frame,weapon);
  const runtime=build(frame,weapon,{merge:true});
  const meshes=[bytes,runtime.bytes].map(b=>unpack(b).parts.length);
  mkdirSync(dir,{recursive:true});
  writeFileSync(new URL('alpha.glb',dir),bytes);
  writeFileSync(new URL('model.glb',dir),runtime.bytes);
  const recipe={frame,blueprint:version,reference:sources[frame],weapon,motion:donors[weapon],joints,clips,palette};
  writeFileSync(new URL('recipe.json',dir),JSON.stringify(recipe,null,2)+'\n');
  console.log(frame,weapon,meshes.join(' → '),'meshes',Object.keys(clips).length,'clips');
 }
}
