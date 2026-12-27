import {mkdirSync,writeFileSync} from 'node:fs';
import {models,frame,pose} from '../../tools/frame/mech-standard.mjs';
import {sockets} from '../../tools/warden/warden-sockets.mjs';
mkdirSync('test-output',{recursive:true});
for(const [id,{values}] of Object.entries(models)){
 const m=frame();
 pose(m,values);
 writeFileSync('test-output/'+id+'-standard.json',JSON.stringify(Object.fromEntries(
 Object.entries(sockets(m)).map(([key,node])=>[key,node.matrixWorld.elements]))));
}
