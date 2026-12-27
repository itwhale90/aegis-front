// Exercise the actual browser IIFE without Node globals, before publishing.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {dispatchJSON,start} from './engine.mjs';

const window={};
runInNewContext(readFileSync(process.argv[2],'utf8'),{window,structuredClone,console,location:{href:'https://example.invalid/'}});
let checks=0;
function send(raw,command){
 const payload=JSON.stringify({raw,command});
 const result=JSON.parse(window.aegisDispatch(payload));
 assert.deepEqual(result,JSON.parse(dispatchJSON(payload)));
 checks++;
 return result;
}
for(const [id,x,y,hp] of [['a6',4,7,2],['a7',5,6,3],['a1',5,6,0],['a1',6,7,2]]){
 let p=send(start(),{op:'select',id});
 if(p.state.units[id].x!==x || p.state.units[id].y!==y){
  const {steps}=p.menu.moves.find(m=>m.x===x && m.y===y);
  p=send(p.raw,{op:'move',steps});
 }
 const {cmd,changes}=p.menu.attack.find(m=>m.x===5 && m.y===7);
 const attack=send(p.raw,{op:'act',cmd});
 assert.deepEqual(attack.frames[0].changes,changes);
 assert.equal(attack.state.units.e4.hp,hp);
 const restored=send(attack.raw,{op:'restore'});
 assert.equal(restored.state.units.e4.hp,hp);
 send(restored.raw,{op:'end'});
}
console.log('V6 WEB PASS', checks, 'commands');
