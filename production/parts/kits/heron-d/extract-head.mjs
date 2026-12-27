// Extract the approved helmet in neck-local space. Never import the draft rig.
import {readFileSync,writeFileSync} from 'node:fs';
import {pack,unpack} from '../../../../tools/foundry/glb.mjs';
const draft=new URL('../../../drafts/42-heron-d/04-model/model.glb',import.meta.url);
const parts=unpack(readFileSync(draft)).parts.filter(p=>p.parent==='neck');
if(!parts.some(p=>p.name==='MonoEye'))throw Error('D06 센서 누락');
writeFileSync(new URL('head.glb',import.meta.url),pack({nodes:[{name:'neck'}],parts},{merge:false}));
