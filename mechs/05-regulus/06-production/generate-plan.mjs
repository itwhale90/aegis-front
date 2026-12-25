import {readFileSync,writeFileSync} from 'node:fs';
import {measurements} from './plan.mjs';
import {drawing} from './drawing.mjs';
const dir=new URL('../02-blueprint/',import.meta.url);
const data=JSON.parse(readFileSync(new URL('dimensions.json',dir),'utf8').replace(/^\uFEFF/,''));
writeFileSync(new URL('blueprint.svg',dir),drawing(data));
writeFileSync(new URL('joints.json',dir),JSON.stringify(measurements(data),(_,n)=>typeof n==='number'?+n.toFixed(4):n,2));
