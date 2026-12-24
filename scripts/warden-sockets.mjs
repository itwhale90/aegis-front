import {mkdirSync,writeFileSync} from 'node:fs';
import {frames,makeFrame,poseFrame} from '../src/humanoid-frame.mjs';
import {sockets} from '../src/warden-sockets.mjs';
const m=makeFrame(frames.find(f=>f.id==='W'));
poseFrame(m,1,0);
mkdirSync('test-output',{recursive:true});
writeFileSync('test-output/warden-sockets.json',JSON.stringify(Object.fromEntries(
 Object.entries(sockets(m)).map(([key,node])=>[key,node.matrixWorld.elements]))));
