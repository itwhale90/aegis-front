import {performance} from 'node:perf_hooks';
import {initial} from '../../core/maps/stages.mjs';
import {reachable,traceBeam} from '../../core/battle/rules.mjs';
const iterations=1000;
for(const count of [9,90]){
 const s=initial();let k=0;
 while(Object.keys(s.units).length<count){const id=`stress${k++}`;s.units[id]={...s.units.e3,id,x:k%12,y:Math.floor(k/12)%9};}
 const run=()=>{reachable(s,'a2');traceBeam(s,'a4','E');};
 for(let i=0;i<100;i++)run();const times=[];
 for(let i=0;i<iterations;i++){const t=performance.now();run();times.push(performance.now()-t);}
 times.sort((a,b)=>a-b);console.log(JSON.stringify({units:count,iterations,work:'reachable + traceBeam, same fixed map and origin',medianMs:+times[500].toFixed(3),p95Ms:+times[950].toFixed(3)}));
}
