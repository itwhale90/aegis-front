import {Quaternion as Q,Vector3 as V} from '../../../assets/three/three.module.min.js';
import {localLinks} from '../../../production/parts/kits/limbs/fit.mjs';
import {wheelScale} from '../../../production/parts/kits/heron-d/roller.mjs';
import {solveLeg,roadDistance} from './dash.mjs';
import {addFiringClips,rollerRifle} from './roller-rifle.mjs';
import {rollerShield} from './roller-shield.mjs';

const pitch=a=>new Q().setFromAxisAngle(new V(1,0,0),a);
const ease=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
const tracks=(nodes,clip)=>Object.fromEntries(clip.channels.map(({target:{node,path},sampler})=>
 [nodes[node].name+'/'+path,clip.samplers[sampler].output]));
const rotation=(data,i)=>id=>new Q().fromArray(data[id+'/rotation'],4*i).normalize();
const root=(data,i)=>new V().fromArray(data['Hull/translation'],3*i);

// Blend axle targets rather than knee angles. The latter would lift the
// wheels during the transition from the wide stance to the narrower dash.
function truck(side,links,roller,scale,home,rest,start,get,set,pos,blend,dash,phase){
 const sign=side==='L'?-1:1;
 const link=id=>new V(...links[id+side]);
 const socket=link('hip'),a=link('knee'),b=link('ankle');
 function foot(origin,read){
  const q=read('Hull'),p=origin.clone().add(socket.clone().applyQuaternion(q));
  p.add(a.clone().applyQuaternion(q.multiply(read('hip'+side))));
  p.add(b.clone().applyQuaternion(q.multiply(read('knee'+side))));
  return {p,q:q.multiply(read('ankle'+side))};
 }
 const old=foot(start,get),goal=foot(home,rest);
 const target=old.p.clone().lerp(goal.p,blend);
 const offset=goal.p.z-links['hip'+side][2]-a.z-b.z-sign*3;
 if(dash){
  // Fade the stagger with distance actually rolled. A time-based fade
  // pulls the trailing wheel backwards before the chassis gains speed.
  const dir=phase<.5?1:-1;
  const distance=roadDistance(Math.min(phase,1-phase),scale)+dir*(old.p.z-goal.p.z+offset);
  target.z=old.p.z+offset*Math.max(0,1-distance/Math.max(2*Math.abs(offset),16))**2;
 }
 const hull=get('Hull').slerp(rest('Hull'),blend);
 const d=target.clone().sub(pos).sub(socket.applyQuaternion(hull));
 const {up,lo}=solveLeg(a,b,d,sign*.329*blend);
 const bend=up.clone().invert().multiply(lo);
 set('hip'+side,hull.invert().multiply(up));
 set('knee'+side,bend);
 set('kneeGuard'+side,new Q().slerp(bend,.5));
 set('ankle'+side,lo.invert().multiply(old.q.slerp(goal.q,blend)));
 if(dash)for(const {id,radius} of roller.axles){
  const delta=target.z-old.p.z-offset;
  set(id+side,get(id+side).multiply(pitch(delta/(radius*scale))));
 }
}

// Use the original flight cycle for thrust, trailing legs and deceleration.
// Sample at the attack's clock instead of copying the longer boost take.
function airDrive(data,i,boost,t){
 const k=t*(boost['Hull/rotation'].length/4-1),a=Math.floor(k),b=Math.ceil(k);
 for(const [key,out] of Object.entries(data)){
  if(!/^(hip|knee|ankle|jetMount|nozzle|vernier|vector|booster|Hull)/.test(key)||!boost[key])continue;
  const src=boost[key];
  if(key.endsWith('/rotation')){
   new Q().fromArray(src,4*a).slerp(new Q().fromArray(src,4*b),k-a).toArray(out,4*i);
  }else new V().fromArray(src,3*a).lerp(new V().fromArray(src,3*b),k-a).toArray(out,3*i);
 }
}

export function connectStance(rig,frame,roller,grip,clips){
 const {nodes,animations}=rig,links=localLinks(nodes);
 const clipData=name=>tracks(nodes,animations.find(c=>c.name===name));
 const idle=clipData('hover'),home=root(idle,0),rest=rotation(idle,0);
 const boost=clipData('boost'),scale=wheelScale[frame];
 const rifle=grip==='rifle',shield=grip==='shield';
 if(rifle&&!roller)addFiringClips(rig,clips);
 const fire=rifle&&rollerRifle(rig,frame,links,clips.attack.shots);
 const bash=shield&&rollerShield(rig,links,frame,clips.attack.peak);
 for(const clip of animations){
  const {name}=clip;
  if(name==='hover')continue;
  const moving=name==='rollingShot',aim=fire&&(moving||name==='attack'),charge=bash&&name==='attack';
  const dash=roller&&['dash','boost','accelerate','brake'].includes(name);
  const data=tracks(nodes,clip),last=clip.samplers[0].input.length-1;
  for(let i=0;i<=last;i++){
   const t=i/last,phase=name==='accelerate'?t/2:name==='brake'?.5+t/2:t;
   const edge=name==='down'?t:Math.min(phase,1-phase);
   const blend=1-ease(dash?(edge-.08)/.20:edge/.17);
   if(!blend&&!aim&&!charge&&!dash)continue;
   const get=rotation(data,i);
   const set=(id,q)=>{if(data[id+'/rotation'])q.toArray(data[id+'/rotation'],4*i)};
   if(!roller&&moving)airDrive(data,i,boost,t);
   if(!roller&&charge){
    // Let the shield close first, stream the feet through contact and
    // bring them forward to brake as the elbow absorbs the hit.
    const hit=clips.attack.peak;
    airDrive(data,i,boost,t<hit?.46*ease((t-.14)/(hit-.14)):.46+.54*ease((t-hit)/(1-hit)));
   }
   const start=root(data,i),pos=start.clone().lerp(home,blend);
   if(dash||roller&&blend)for(const s of ['L','R']){
    truck(s,links,roller,scale,home,rest,start,get,set,pos,blend,dash,phase);
   }
   const written=new Set();
   if(blend)for(const key of Object.keys(data)){
    if(!idle[key]||key==='Hull/translation'||written.has(data[key]))continue;
    written.add(data[key]);
    const [id,path]=key.split('/');
    if(roller&&/^(hip|knee|ankle|roller)/.test(id))continue;
    // Paired cannon hands are already solved together in waist space.
    if(grip==='heavyGun'&&/^(shoulder|elbow|wrist|grip)/.test(id))continue;
    if(path==='rotation')set(id,get(id).slerp(rest(id),blend));
    else new V().fromArray(data[key],3*i).lerp(new V().fromArray(idle[key]),blend).toArray(data[key],3*i);
   }
   if(aim||charge){
    // Solvers use the world sight line. The pelvis may yaw or bank below it.
    const write=(id,q)=>set(id,id==='waist'?get('Hull').invert().multiply(q):q);
    if(aim){
     const motion=fire(t,moving,write);
     if(moving&&!roller)pos.z=home.z+(motion.roll+motion.surge)*scale;
    }else{
     const {roll,surge,drive,wind,shock,brake}=bash(t,write);
     if(!roller){
      pos.set(home.x,home.y-5*wind+3*drive-4*shock+2*brake,home.z+(roll+surge)*scale);
     }
    }
   }
   pos.toArray(data['Hull/translation'],3*i);
  }
 }
}
