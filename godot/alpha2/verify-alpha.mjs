import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {dispatchJSON,missions} from './engine.mjs';
import {template} from '../../core/maps/map-design.mjs';

const script=new URL('./runtime/rules.cjs',import.meta.url);
let result;
const self={postMessage:text=>result=text};
runInNewContext(readFileSync(script,'utf8'),{self,structuredClone,console});
const lines=[],expected=[];
function request(raw,command){
 const data=JSON.stringify({raw,command,compact:true});
 result=undefined;
 self.onmessage({data});
 const source=dispatchJSON(data);
 assert.equal(result,source);
 const parsed=JSON.parse(result);
 assert.ok(!parsed.error,parsed.error);
 lines.push(data);
 expected.push(source);
 return parsed;
}
const design=template();
const custom=request(null,{op:'inspect',design}).mission;
for(const map of [...missions(),custom]){
 const p=request(null,{op:'deploy',mode:map.id,squad:map.allies,...(map.id==='custom'?{design}:{})});
 const m=request(p.raw,{op:'move',steps:p.menu.moves[0].steps});
 assert.deepEqual(request(m.raw,{op:'restore'}).state,m.state);
 const end=request(p.raw,{op:'end'});
 assert.equal(end.state.turn,2);
 assert.deepEqual(request(end.raw,{op:'restore'}).state,end.state);
 const target=p.menu.attack.find(o=>o.cmd?.target);
 if(target)assert.deepEqual(request(p.raw,{op:'act',cmd:target.cmd}).frames[0].changes,target.changes);
}
for(const mode of ['ST-P00','ST-P01','ST-P02','ST-01-01']){
 let p=request(null,{op:'deploy',mode,squad:[]});
 assert.equal(p.state.scenario,mode);
 if(mode==='ST-01-01'){
  for(const phase of ['intercept','escape']){
   p=request(p.raw,{op:'move',steps:p.menu.moves[0].steps});
   assert.equal(p.state.phase,phase);
   assert.deepEqual(request(p.raw,{op:'restore'}).state,p.state);
  }
  p=request(p.raw,{op:'act',cmd:p.menu.shield.cmd});
  assert.equal(request(p.raw,{op:'end'}).state.units.S.hp,2);
 }
 assert.deepEqual(request(p.raw,{op:'restore'}).state,p.state);
}
const pc=spawnSync(process.execPath,[fileURLToPath(script)],{
 input:lines.join('\n')+'\n',maxBuffer:32*1024*1024,timeout:20000
});
assert.equal(pc.status,0,pc.stderr?.toString()||pc.error?.message);
let offset=0;
for(const response of expected){
 const len=pc.stdout.readUInt32LE(offset);
 offset+=4;
 assert.equal(pc.stdout.toString('utf8',offset,offset+len),response);
 offset+=len;
}
assert.equal(pc.stdout.length,offset);
console.log('Alpha rules: native stream, worker and source match on '+lines.length+' requests.');
