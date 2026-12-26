// Same stateless command processor for the Web Worker and desktop streams.
import {dispatchJSON} from './engine.mjs';
function run(payload){
 try {return dispatchJSON(payload)}
 catch(error){return JSON.stringify({error:'전투 입력 확인 필요 · '+error.message})}
}
if(typeof self!=='undefined'){
 self.onmessage=e=>self.postMessage(run(e.data));
}else{
 const {stdin,stdout}=process;
 const lines=process.getBuiltinModule('readline').createInterface({input:stdin,crlfDelay:Infinity});
 lines.on('line',line=>{
  const message=Buffer.from(run(line));
  const length=Buffer.alloc(4);
  length.writeUInt32LE(message.length);
  stdout.write(Buffer.concat([length,message]));
 });
}
