// SD-02 flight pass. Bake into an assembled rig, never into a cached weapon donor.
import {Quaternion,Vector3} from '../../../assets/three/three.module.min.js';
import {defaultFlight,solveFlight} from '../../../web/src/mechs/sd-flight.mjs';

export function bakeFlight({nodes,animations},frame,variant=defaultFlight){
 const outlets=Object.fromEntries(['L','R'].map(s=>[s,
  new Vector3(...nodes.find(n=>n.name==='nozzle'+s).translation).normalize()]));
 for(const clip of animations){
  if(clip.name==='down'||clip.name==='rest')continue;
  const tracks={};
  for(const {target,sampler} of clip.channels){
   if(target.path!=='rotation')continue;
   const name=nodes[target.node].name;
   if(!/^(Hull|(hip|knee|ankle|jetMount|nozzle)[LR])$/.test(name))continue;
   const track=clip.samplers[sampler];
   // The hero weapon adapter can share its original typed arrays.
   if(name!=='Hull')track.output=track.output.slice();
   tracks[name]=track;
  }
  const time=tracks.Hull.input;
  for(const track of Object.values(tracks)){
   if(track.input.length!==time.length)throw Error('하체 시간축 불일치 · '+clip.name);
  }
  for(let i=0;i<time.length;i++){
   const t=time[i]/time.at(-1);
   const read=k=>new Quaternion().fromArray(tracks[k].output,4*i).normalize();
   function write(k,q){
    const out=tracks[k].output;
    q.normalize();
    if(i&&q.dot(new Quaternion().fromArray(out,4*i-4))<0)q.set(-q.x,-q.y,-q.z,-q.w);
    q.toArray(out,4*i);
   }
   solveFlight(frame,variant,clip.name,t,read,write,outlets);
  }
 }
}
