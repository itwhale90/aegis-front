import {mkdirSync} from 'node:fs';
import {run,esbuild} from './tools.mjs';

process.chdir(import.meta.dirname);
run(process.execPath,['../../scripts/build/prepare-presentation.mjs']);
mkdirSync('runtime',{recursive:true});
const builder=await esbuild();
run(builder,['worker.mjs','--bundle','--platform=neutral','--format=iife','--define:import.meta.url=undefined','--minify','--outfile=runtime/rules.cjs']);
