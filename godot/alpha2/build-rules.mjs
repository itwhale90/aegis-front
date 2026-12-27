import {readPackages} from '../../scripts/mech/mech-packages.mjs';
import {catalogOf,rosterSourceForAlpha} from '../../scripts/mech/mech-presentation.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {run,esbuild} from './tools.mjs';

process.chdir(import.meta.dirname);
writeFileSync('roster.mjs',rosterSourceForAlpha(catalogOf(readPackages())));
mkdirSync('runtime',{recursive:true});
const builder=await esbuild();
run(builder,['worker.mjs','--bundle','--platform=neutral','--format=iife','--define:import.meta.url=undefined','--minify','--outfile=runtime/rules.cjs']);
