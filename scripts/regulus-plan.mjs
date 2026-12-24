import {readFileSync,writeFileSync} from 'node:fs';
import {measurements} from '../src/regulus-plan.mjs';
import {drawing} from '../src/regulus-drawing.mjs';
const dir=new URL('../art/regulus/',import.meta.url);
const data=JSON.parse(readFileSync(new URL('03-dimensions.json',dir),'utf8').replace(/^\uFEFF/,''));
writeFileSync(new URL('04-plan.svg',dir),drawing(data));
writeFileSync(new URL('05-joints.json',dir),JSON.stringify(measurements(data),(_,n)=>typeof n==='number'?+n.toFixed(4):n,2));
