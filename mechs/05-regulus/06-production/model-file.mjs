import {readFileSync} from 'node:fs';

const base=new URL('../',import.meta.url);
const mech=JSON.parse(readFileSync(new URL('mech.json',base),'utf8'));
export const revision=Number(mech.version.slice(1));
export function modelFile(version=revision){
 if(!Number.isInteger(version))throw Error('Invalid model version');
 return new URL(version===revision?mech.model:'../../test-output/regulus-r'+version+'.glb',base);
}
