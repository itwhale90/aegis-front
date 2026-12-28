import {Quaternion,Vector3} from '../../../assets/three/three.module.min.js';
import {plate} from '../../../production/parts/kits/plate.mjs';

const ease=(a,b,t)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)};
const pitch=a=>new Quaternion().setFromAxisAngle(new Vector3(1,0,0),a);
const oct=(x,y,w,h,c)=>[[x-w+c,y-h],[x+w-c,y-h],[x+w,y-h+c],[x+w,y+h-c],[x+w-c,y+h],[x-w+c,y+h],[x-w,y+h-c],[x-w,y-h+c]];
function builder(parts,template){
 return (parent,name,tone,path,z,depth)=>{
  parts.push({...template,parent,name,tone,sourceTone:tone,...plate(path.map(([x,y])=>[x,y,z]),[0,0,depth],.08)});
 };
}

export function precision(stock){
 const parts=stock.filter(p=>!/^Rifle_(Barrel|Brake|Muzzle|Bore|Sight|Optic|Collar)/.test(p.name));
 const add=builder(parts,stock[0]);
 const tube=(name,tone,z,start,x,y,a,b)=>add('weapon','Precision_'+name,tone,oct(x,y,a,b,Math.min(a,b)*.48),z,z-start);
 tube('Rail','steel',56,31,0,6,4.25,4.1);
 tube('Shroud','crimson',53,38,0,6,4.55,4.4);
 tube('Barrel','joint',78,54,0,6,2.4,2.4);
 tube('Brake','steel',83,73,0,6,3.5,3.6);
 tube('Bore','mask',83.3,82,0,6,2.5,2.5);
 tube('Lens','ion',83.5,83,0,6,1.15,1.15);
 tube('Mount','joint',25,12,0,14,2.4,2.2);
 tube('Scope','steel',32,6,0,17.6,3,3);
 tube('Bell','mask',35,26,0,17.6,3.9,3.9);
 tube('Glass','ion',35.3,34,0,17.6,2.65,2.65);
 for(const s of [-1,1]){
  tube('Line'+s,'ion',52,40,s*4.52,6,.24,.58);
  tube('Runner'+s,'ivory',69,53,s*2.35,6,.45,.62);
 }
 return parts;
}

export function finishPrecision(rig,clips){
 rig.animations=rig.animations.filter(a=>a.name!=='rollingShot');
 delete clips.rollingShot;
 const shot=rig.animations.find(a=>a.name==='attack');
 for(const s of shot.samplers)s.input=Float32Array.from(s.input,t=>t*1.65);
 clips.attack={...clips.attack,label:'정밀 조준 · 단발',duration:1.65,tip:[0,6,83.5]};
}

export function salvo(rig,clips,parts,frame){
 const {nodes,animations}=rig;
 const waist=nodes.findIndex(n=>n.name==='waist');
 const add=builder(parts,parts.find(p=>p.tone==='steel'));
 const hover=animations.find(a=>a.name==='hover');
 const duration=2.1,events=Array.from({length:12},(_,i)=>.55+i*.088);
 const input=Float32Array.from({length:127},(_,i)=>i/60);
 const clip={name:'attack',channels:[],samplers:[]};
 function track(node,path,fn){
  const output=Float32Array.from(Array.from(input,fn).flat());
  const sampler=clip.samplers.push({input,output,interpolation:'LINEAR'})-1;
  clip.channels.push({target:{node,path},sampler});
 }
 const lift=t=>ease(.04,.47,t)*(1-ease(1.68,2.1,t));
 const recoil=(t,side)=>events.reduce((v,at,i)=>side!=null&&i%2!==side?v:v+ease(at,at+.032,t)*(1-ease(at+.032,at+.116,t)),0);
 for(const {target:{node,path},sampler} of hover.channels){
  const a=hover.samplers[sampler].output.slice(0,path==='rotation'?4:3);
  track(node,path,t=>{
   if(path!=='rotation')return Array.from(a);
   const name=nodes[node].name;
   const tilt=name==='waist'?.18*lift(t)-.046*recoil(t):name==='neck'?-.2*lift(t):/^shoulder[LR]$/.test(name)?-.25*lift(t):0;
   return pitch(tilt).multiply(new Quaternion().fromArray(a)).toArray();
  });
 }
 function joint(parent,name,translation,scale){
  const i=nodes.push({name,translation,...(scale?{scale}:{})})-1;
  (nodes[parent].children??=[]).push(i);return i;
 }
 const size={light:.82,standard:.92,heavy:1}[frame];
 for(let k=0;k<2;k++){
  const sign=k?1:-1,name='Pod_'+(k?'R':'L');
  const x=sign*({light:22,standard:25,heavy:30}[frame]),y={light:38,standard:42,heavy:49}[frame];
  const base=joint(waist,name+'Base',[x,y,-11]);
  add(name+'Base',name+'Arm','joint',oct(-x*.36,-12,Math.abs(x)*.39,5,2),2,10);
  add(name+'Base',name+'Strut','steel',oct(0,-8,5,10,2),4,10);
  const pod=joint(base,name,[0,0,0],[size,size,size]);
  nodes[pod].rotation=pitch(-.06).toArray();
  track(pod,'rotation',t=>pitch(-.06-.64*lift(t)-.062*recoil(t,k)).toArray());
  track(pod,'translation',t=>[0,2*lift(t),-1.8*recoil(t,k)]);
  add(name,name+'Case','steel',oct(0,0,15,11,3),12,29);
  add(name,name+'Shell','crimson',oct(0,0,15.6,11.6,3),8,19);
  add(name,name+'Lip','ivory',oct(0,0,15.2,11.2,2.7),14,4);
  add(name,name+'Face','mask',oct(0,0,14,9.8,2.2),14.5,2);
  for(let i=0;i<6;i++){
   const u=sign*(i%3-1)*8.8,v=i<3?4.5:-4.5,at=events[i*2+k],id=name+'Round'+i;
   add(name,id+'Ring','steel',oct(u,v,4.12,4.12,2),15,1);
   add(name,id+'Well','mask',oct(u,v,3.45,3.45,1.9),15.3,1);
   const round=joint(pod,id,[u,v,15]);
   add(id,id+'Body','ivory',oct(0,0,2.8,2.8,1.5),1,12);
   add(id,id+'Cap','crimson',oct(0,0,2.95,2.95,1.6),2,2);
   const flame=joint(round,id+'Jet',[0,0,-10],[.001,.001,.001]);
   add(id+'Jet',id+'Trail','ion',oct(0,0,1.6,1.6,.65),0,12);
   track(round,'translation',t=>[u,v,15+76*ease(at,at+.27,t)*(1-ease(at+.26,at+.34,t))]);
   track(round,'scale',t=>Array(3).fill(Math.max(.001,1-ease(at+.18,at+.25,t)+ease(1.91,2.09,t))));
   track(flame,'scale',t=>Array(3).fill(.001+ease(at+.05,at+.12,t)*(1-ease(at+.20,at+.26,t))));
  }
 }
 animations.push(clip);
 clips.attack={label:'다연장 포드 · 12발 교차 발사',duration,shots:events.map(t=>t/duration),peak:.48,salvo:true};
}
