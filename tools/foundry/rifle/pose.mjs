import {Quaternion as Q,Vector3 as V} from '../../../assets/three/three.module.min.js';
import {rifleSolver} from '../../../web/src/mechs/sd-rifle.mjs';

export function bakeRifle({nodes,animations},frame,variant,shots){
 const links=Object.fromEntries(nodes.map(n=>[n.name,new V(...(n.translation??[]))]));
 const solve=rifleSolver(links,frame,variant,shots);
 for(const clip of animations){
  if(clip.name==='down'||clip.name==='rest')continue;
  const {channels,samplers}=clip;
  const tracks=Object.fromEntries(channels.filter(c=>c.target.path==='rotation').map(({target,sampler})=>[nodes[target.node].name,samplers[sampler]]));
  const time=tracks.Hull.input;
  if(!tracks.gripR){
   tracks.gripR={input:time,output:new Float32Array(4*time.length),interpolation:'LINEAR'};
   channels.push({target:{node:nodes.findIndex(n=>n.name==='gripR'),path:'rotation'},sampler:samplers.length});
   samplers.push(tracks.gripR);
  }
  for(let i=0;i<time.length;i++){
   function read(k){return new Q().fromArray(tracks[k].output,4*i).normalize()}
   function write(k,q){
    const dst=tracks[k].output;
    q.normalize();
    if(i&&q.dot(new Q().fromArray(dst,4*i-4))<0)q.set(-q.x,-q.y,-q.z,-q.w);
    q.toArray(dst,4*i);
   }
   solve(clip.name,time[i]/time.at(-1),read,write);
  }
 }
}
