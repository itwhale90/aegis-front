import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {readPackages} from '../mech/mech-packages.mjs';
import {catalogOf,rosterSourceForAlpha} from '../mech/mech-presentation.mjs';
const file=new URL('../../godot/alpha2/roster.mjs',import.meta.url);
const models=catalogOf(readPackages());
const source=rosterSourceForAlpha(models);
if(!existsSync(file)||readFileSync(file,'utf8').replaceAll('\r\n','\n')!==source)writeFileSync(file,source);
console.log('Alpha presentation:',Object.keys(models).join(', '));
