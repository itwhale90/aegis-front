import {Quaternion as Q,Vector3 as V} from '../../../assets/three/three.module.min.js';
import {wheelScale} from '../../../production/parts/kits/heron-d/roller.mjs';
import {localLinks} from '../../../production/parts/kits/limbs/fit.mjs';
import {solveLeg} from './dash.mjs';
import {stances,stanceLoad} from './idle-motion.mjs';
import {addFiringClips,rollerRifle} from './roller-rifle.mjs';
import {rollerShield} from './roller-shield.mjs';
import {bladeLoad} from '../weapons/beam-blades.mjs';
import {heavyStance} from '../weapons/heavy-cannon.mjs';

const pitch=a=>new Q().setFromAxisAngle(new V(1,0,0),a);
function ease(a,b,t){
 const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
 return u*u*(3-2*u);
}

// Drop compresses both knees. Split rolls the trucks apart, surge moves
// the pelvis between stationary axles and roll advances the entire stance.
function weight(t,name,grip,{peak:p,shots},frame){
 const ramp=(a,b)=>ease(a,b,t);
 const hold=(a,b,c,d)=>ramp(a,b)*(1-ramp(c,d));
 if(name==='hover'){
  const idle=Math.sin(2*Math.PI*t);
  return {drop:.28*idle,surge:.24*idle};
 }
 if(name==='hit'){
  const impact=hold(.06,p,p,.71),bounce=hold(.32,.58,.58,1);
  return {drop:6*impact+1.6*bounce,split:4*impact,surge:-5*impact+2*bounce,roll:-5*hold(.15,.4,.52,1),lean:-.13*impact+.08*bounce};
 }
 if(name==='down'){
  const buckle=ramp(.26,.78),rock=hold(0,.23,.23,.56);
  return {drop:14*buckle+4*rock,split:6*buckle,surge:-6*rock+3*buckle,roll:-8*ramp(.1,.5),lean:-.15*rock+.37*buckle};
 }
 if(name==='guard'||name==='block'){
  const brace=hold(.02,p*.78,p+.13,.98),catchHit=hold(p,p+.065,p+.065,p+.28);
  return {drop:6*brace+2*catchHit,split:7*brace,surge:3*brace-3.5*catchHit,lean:.16*brace-.085*catchHit};
 }
 if(shots){
  if(grip==='heavyGun')return heavyStance(name,t,frame);
  const beam=name==='beam',last=shots.at(-1);
  const aim=hold(0,shots[0]-.038,last+.115,.97);
  const recoil=Math.max(...shots.map(s=>hold(s,s+.031,s+.031,s+(beam?.23:.098))));
  return {drop:(beam?8:5.6)*aim+(beam?2.4:1)*recoil,split:(beam?7:5.8)*aim,
   surge:2.8*aim-(beam?4:1.55)*recoil,lean:.115*aim-.023*recoil,roll:beam?-4*hold(p,p+.16,p+.24,1):0};
 }
 const shield=grip==='twinShields';
 if(grip==='blades'&&name==='attack')return bladeLoad(t,frame);
 const travel=shield?18:name==='rush'?22:12;
 const wind=hold(0,p*.48,p*.48,p*.87);
 const push=hold(p*.48,p-.012,p+.028,p+.23);
 const skid=hold(p,p+.094,p+.094,.94);
 const stride=hold(.025,p*.85,p+.14,.97);
 return {drop:6*wind+7*push+5*skid,split:7*stride,surge:-3*wind+5*push-4*skid,
  roll:-3*wind+travel*hold(p*.48,p,p+.074,.99)-2*skid,
  lean:.12*wind+(shield?.19:.145)*push-.075*skid};
}

function motionSlice(clip,dash,start,end,duration){
 const last=dash.samplers[0].input.length-1;
 const a=Math.round(last*start),b=Math.round(last*end);
 const input=Float32Array.from({length:b-a+1},(_,i)=>duration*i/(b-a));
 clip.channels=structuredClone(dash.channels);
 clip.samplers=dash.samplers.map(s=>{
  const width=s.output.length/s.input.length;
  return {...s,input,output:s.output.slice(width*a,width*(b+1))};
 });
}

export function bakeRollerCombat(rig,frame,axles,grip,clips,rifle='hybrid',braced=false){
 const links=localLinks(rig.nodes),scale=wheelScale[frame];
 const dash=rig.animations.find(c=>c.name==='dash');
 const rest=rig.animations.find(c=>c.name==='hover');
 const grounded=grip==='rifle'&&rifle==='hybrid';
 const base=frame==='heavy'?.87:1;
 const crouch=stances.C.drop+1.45*stanceLoad(grip==='heavyGun'?'cannon':grip);
 if(grounded)addFiringClips(rig,clips);
 const movement={boost:[0,1,'지상 기동'],accelerate:[0,.5,'롤러 가속'],brake:[.5,1,'롤러 제동']};
 clips.hover={...clips.hover,label:'지상 대기'};
 // Resolve the planted idle first so both firing clips return to the
 // same grip even if the donor stores its animations in a different order.
 for(const clip of [rest,...rig.animations.filter(c=>c!==rest)]){
  const {name}=clip;
  if(clip===dash)continue;
  if(movement[name]){
   const [start,end,label]=movement[name];
   motionSlice(clip,dash,start,end,clips[name].duration);
   clips[name]={...clips[name],label};
   continue;
  }
  const {input}=clip.samplers[0];
  const fire=grounded&&['attack','rollingShot'].includes(name)
   ?rollerRifle(rig,frame,links,clips[name].shots):null;
  const bash=grip==='shield'&&name==='attack'?rollerShield(rig,links,frame,clips[name].peak):null;
  // The lance idle omits the stationary waist channel.
  if(!clip.channels.some(c=>rig.nodes[c.target.node].name==='waist'&&c.target.path==='rotation')){
   const output=Float32Array.from({length:input.length*4},(_,i)=>i%4===3?1:0);
   const sampler=clip.samplers.push({input,output,interpolation:'LINEAR'})-1;
   clip.channels.push({sampler,target:{node:rig.nodes.findIndex(n=>n.name==='waist'),path:'rotation'}});
  }
  // The airborne destruction clip tumbles through the floor. Lose power
  // from the carried grip instead and let the torso fold over the trucks.
  if(name==='down')for(const {target,sampler} of clip.channels){
   if(target.path==='translation'&&/^shield[LR]$/.test(rig.nodes[target.node].name)){
    clip.samplers[sampler].output.fill(0);
   }
   if(target.path!=='rotation')continue;
   const neutral=rest.channels.find(c=>c.target.node===target.node&&c.target.path===target.path);
   if(!neutral)continue;
   const q=new Q().fromArray(rest.samplers[neutral.sampler].output);
   const out=clip.samplers[sampler].output;
   input.forEach((time,i)=>new Q().fromArray(out,4*i).slerp(q,ease(.09,.4,time/input.at(-1))).toArray(out,4*i));
  }
  for(const side of ['L','R'])for(const {id} of axles){
   const sampler=clip.samplers.push({input,output:new Float32Array(input.length*4),interpolation:'LINEAR'})-1;
   clip.channels.push({sampler,target:{node:rig.nodes.findIndex(n=>n.name===id+side),path:'rotation'}});
  }
  const tracks=Object.fromEntries(clip.channels.map(({target:{node,path},sampler})=>
   [rig.nodes[node].name+'/'+path,clip.samplers[sampler].output]));
  input.forEach((time,i)=>{
   const get=id=>new Q().fromArray(tracks[id+'/rotation'],4*i);
   const set=(id,q)=>q.toArray(tracks[id+'/rotation'],4*i);
   const t=time/input.at(-1);
   const {drop,split=0,spread=0,surge=0,roll=0,lean=0,road=0}=bash?bash(t,set):
    fire?fire(t,name==='rollingShot',set):weight(t,name,grip,clips[name],frame);
   const carry=braced&&(fire||bash||grip==='heavyGun'&&clips[name].shots);
   const sink=(carry?crouch:1.9*base)+drop*base;
   const source=fire||bash?get('waist'):get('Hull').multiply(get('waist'));
   const torso=pitch(lean).multiply(source);
   const counter=torso.clone().invert().multiply(source);
   set('Hull',new Q());
   tracks['Hull/translation'].set([0,-sink,(roll+surge)*scale],3*i);
   set('waist',torso);
   set('neck',name==='down'?pitch(2*lean).multiply(get('neck')):counter.clone().multiply(get('neck')));
   for(const side of ['L','R']){
    const s=side==='L'?-1:1;
    // Keep both hands in the same weapon space through the torso lean.
    set('shoulder'+side,counter.clone().multiply(get('shoulder'+side)));
    if(grip==='lance'&&side==='L'){
     // Limit the depression of the long tip, not its lateral sweep.
     const parent=torso.clone().multiply(get('shoulderL')).multiply(get('elbowL'));
     const wrist=parent.clone().multiply(get('wristL'));
     const axis=new V(0,0,1).applyQuaternion(get('gripL')).applyQuaternion(wrist);
     if(axis.y<-.30){
      const level=new V(axis.x,0,axis.z).setLength(Math.sqrt(.91)).setY(-.30);
      const correction=new Q().setFromUnitVectors(axis,level);
      set('wristL',parent.invert().multiply(correction).multiply(wrist));
     }
    }
    const a=new V(...links['knee'+side]),b=new V(...links['ankle'+side]);
    const d=a.clone().add(b).add(new V(s*(1.4+spread*scale),sink,s*3+(s*split-surge)*scale));
    const {up,lo}=solveLeg(a,b,d,s*spread*.06);
    set('hip'+side,up);
    set('knee'+side,up.clone().invert().multiply(lo));
    set('ankle'+side,lo.clone().invert());
    const travel=fire||grip==='blades'?road+roll:roll;
    for(const {id,radius} of axles)set(id+side,pitch((travel+s*split)/radius));
    for(const jet of ['nozzle','vernier'])tracks[jet+side+'/scale']?.fill(.001,i*3,i*3+3);
   }
  });
 }
}
