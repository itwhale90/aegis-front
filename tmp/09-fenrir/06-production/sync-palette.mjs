import {readFileSync,writeFileSync} from 'node:fs';
import {Color} from '../../../assets/three/three.module.min.js';
import {palette} from '../../../mechs/09-fenrir/05-motion/palette.mjs';

// The viewer applies stepped sRGB shading. Store the representative shade in linear GLB space.
const bands={ivory:3,steel:2,mask:2,joint:2,ion:4,core:4};
const file=new URL('../../../mechs/09-fenrir/04-model/model.glb',import.meta.url);
const bytes=readFileSync(file);
if(bytes.toString('ascii',0,4)!=='glTF'||bytes.toString('ascii',16,20)!=='JSON')throw Error('Invalid GLB');
const end=20+bytes.readUInt32LE(12);
const model=JSON.parse(bytes.toString('utf8',20,end));
for(const mat of model.materials){
 const value=palette[mat.name]?.[bands[mat.name]];
 if(value===undefined)throw Error('Missing palette entry for '+mat.name);
 const rgb=new Color(value).toArray().map(v=>Number(v.toFixed(7)));
 mat.pbrMetallicRoughness.baseColorFactor=[...rgb,1];
}
// Preserve the geometry and motion chunks verbatim.
const json=Buffer.from(JSON.stringify(model));
const padded=Buffer.alloc(Math.ceil(json.length/4)*4,0x20);
json.copy(padded);
const out=Buffer.concat([bytes.subarray(0,20),padded,bytes.subarray(end)]);
out.writeUInt32LE(out.length,8);
out.writeUInt32LE(padded.length,12);
writeFileSync(file,out);
