// SD-02 hand-held families. A grip is a pose plus a motion donor, independent
// of the body or paint recipe. Only the weapon subtree can change dimensions.
import {Quaternion as Q,Vector3 as V,MathUtils} from '../../../assets/three/three.module.min.js';
import {parents} from '../../../web/src/mechs/humanoid.mjs';
import {unpack} from '../glb.mjs';

export const families={
 lance:{source:'05-regulus',attack:'thrust',roots:['lance'],size:{light:.94,standard:1,heavy:1.06}},
 claws:{source:'09-fenrir',attack:'rend',roots:['clawL','clawR'],size:{light:.81,standard:.9,heavy:1},hide:['handL','handR']},
 twinShields:{source:'18-rampart',attack:'attack',roots:['shieldL','shieldR'],size:{light:.8,standard:.9,heavy:1}}
};
const vector=xyz=>new V(...xyz);
const align=(a,b)=>new Q().setFromUnitVectors(a.clone().normalize(),b.clone().normalize());
const sides=['L','R'];
const url=path=>new URL('../../../mechs/'+path,import.meta.url);
async function read(file){
 if(file.protocol==='file:')return (await import('node:fs/promises')).readFile(file);
 const r=await fetch(file);
 if(!r.ok)throw Error('무기 원형 누락 '+file.pathname);
 return new Uint8Array(await r.arrayBuffer());
}

async function model(id){
 const meta=JSON.parse(new TextDecoder().decode(await read(url(id+'/mech.json'))));
 return unpack(await read(url(id+'/'+meta.model)));
}

function skeleton(source,family,scale,joints){
 const nodes=[{name:'Hull'}],indices={Hull:0};
 function add(name,parent,data){
  indices[name]=nodes.length;
  (nodes[indices[parent]].children??=[]).push(nodes.length);
  nodes.push({name,...data});
 }
 for(const [name,parent] of Object.entries(parents)){
  const position=vector(joints[name]);
  if(parent)position.sub(vector(joints[parent]));
  add(name,parent??'Hull',{translation:position.toArray()});
 }
 for(const side of sides)add('pauldron'+side,'waist',{translation:nodes[indices['shoulder'+side]].translation.slice()});

 // The standard closed fist has a local +Z bore. Turn it with the handle,
 // then compensate on the weapon. This keeps the authored blade/face angle.
 const cant=new Q().setFromAxisAngle(new V(0,1,0),Math.PI/2);
 if(family===families.lance){
  const fist=source.nodes.find(n=>n.name==='Armor_Fist');
  const grip=new Q(...fist.rotation).multiply(cant);
  const lance=source.nodes.find(n=>n.name==='lance');
  add('lance','gripL',{scale:[scale,scale,scale],rotation:grip.clone().invert().multiply(new Q(...lance.rotation)).toArray()});
  return {nodes,indices,lanceGrip:grip};
 }else if(family===families.twinShields){
  for(const side of sides){
   const q=side==='L'?cant:cant.clone().invert();
   add('shield'+side,'grip'+side,{scale:[scale,scale,scale],rotation:q.clone().invert().toArray()});
  }
 }else{
  function append(node,parent){
   const {name,children,...transform}=node;
   if(parent.startsWith('grip'))transform.scale=[scale,scale,scale];
   add(name,parent,transform);
   for(const index of children??[])append(source.nodes[index],name);
  }
  for(const root of family.roots)append(source.nodes.find(n=>n.name===root),'grip'+root.at(-1));
 }
 return {nodes,indices};
}

// Carry each link's twist and bend plane across skeletons. F23 baked an
// extra wrist offset and R21 moves its jets. Those offsets must never
// replace SD-02's bone lengths or neutral joint translations.
function arm(side,old,now,read,write,shieldScale,lanceGrip,recovery,trail){
 const shoulder='shoulder'+side,elbow='elbow'+side,wrist='wrist'+side;
 const upper=read(shoulder),lower=upper.clone().multiply(read(elbow));
 const hand=lower.clone().multiply(read(wrist));
 const a=now[elbow],b=now[wrist];
 const up=upper.clone().multiply(align(a,old[elbow]));
 const fore=lower.clone().multiply(align(b,old[wrist]));
 if(lanceGrip&&side==='L'){
  // Sweep the shaft in front of the knee guard during low carry. The
  // wrist cancels the shoulder correction, preserving the R15 spear axis.
  const axis=new V(0,0,1).applyQuaternion(lanceGrip).applyQuaternion(hand);
  const carry=MathUtils.smoothstep(axis.x,.12,.72)*(1-MathUtils.smoothstep(axis.y,-.28,.15));
  const swing=new Q().setFromAxisAngle(new V(1,0,0),-.48*carry-.95*trail)
   .premultiply(new Q().setFromAxisAngle(new V(0,0,1),recovery));
  up.premultiply(swing);
  fore.premultiply(swing);
 }
 if(shieldScale){
  const grip='grip'+side;
  const plate=read('shield'+side);
  const normal=new V(0,0,1).applyQuaternion(plate).applyQuaternion(hand);
  const basis=new Q().setFromAxisAngle(new V(0,1,0),side==='L'?Math.PI/2:-Math.PI/2);
  write(grip,plate.multiply(basis));

  // Close the two inside edges, which are 14 U inboard of R21's grip.
  // Ease the reach correction out as the shields swing apart in a bash.
  const pole=old[elbow].clone().applyQuaternion(upper);
  const original=old[shoulder].clone().add(pole)
   .add(old[wrist].clone().applyQuaternion(lower)).add(old[grip].clone().applyQuaternion(hand));
  const closing=1-MathUtils.smoothstep(Math.abs(original.x),14.5,32);
  const target=a.clone().applyQuaternion(up).add(b.clone().applyQuaternion(fore));
  const palm=now[grip].clone().applyQuaternion(hand);
  target.x=MathUtils.lerp(target.x,original.x*shieldScale-now[shoulder].x-palm.x,closing);
  // Clear the shoulder on the wind-up without tipping either shield. The
  // front plate starts 15 U ahead of the handle. Reserve 4 U for its rim.
  const cap=new V(side==='L'?-5:5,0,0);
  // Include the deep crest/lip of the donor shoulders, even on light rigs.
  const radius=now[shoulder].length()*.47+6;
  const clearance=normal.dot(target.clone().add(palm).sub(cap))+11*shieldScale;
  const lift=Math.max(0,radius-clearance);
  if(closing>0||lift>0){
   target.z+=lift/Math.max(.6,normal.z);
   const d=MathUtils.clamp(target.length(),Math.abs(a.length()-b.length())+.001,a.length()+b.length()-.001);
   const axis=target.normalize(),along=(a.lengthSq()-b.lengthSq()+d*d)/(2*d);
   const bend=pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    .multiplyScalar(Math.sqrt(Math.max(0,a.lengthSq()-along*along))).addScaledVector(axis,along);
   up.premultiply(align(a.clone().applyQuaternion(up),bend));
   fore.premultiply(align(b.clone().applyQuaternion(fore),axis.multiplyScalar(d).sub(bend)));
  }
 }
 write(shoulder,up);
 write(elbow,up.clone().invert().multiply(fore));
 write(wrist,fore.clone().invert().multiply(hand));
}

function motion(source,clip,{nodes,indices,lanceGrip},family,scale){
 const links=list=>Object.fromEntries(list.map(n=>[n.name,vector(n.translation??[])]));
 const old=links(source.nodes),now=links(nodes);
 const name=clip.name===family.attack?'attack':clip.name;
 const time=clip.samplers[0].input;
 const result={name,channels:[],samplers:[]},rotation={};
 function track(key,path,data){
  const sampler=result.samplers.length;
  result.channels.push({target:{node:indices[key],path},sampler});
  result.samplers.push({input:time,output:data,interpolation:'LINEAR'});
  return data;
 }
 const input={};
 for(const {target:{node,path},sampler} of clip.channels){
  let key=source.nodes[node].name;
  if(key==='Regulus_R1')key='Hull';
  if(key.startsWith('Jet_Plume')&&path==='scale')key=key.endsWith('.001')?'nozzleR':'nozzleL';
  if(!Object.hasOwn(indices,key))continue;
  const {output,input:times}=clip.samplers[sampler];
  if(times.length!==time.length)throw Error('원본 모션 샘플 수 확인 '+name);
  if(path==='rotation'){
   input[key]=output;
   if(!/^(shoulder|elbow|wrist|shield|jetMount|nozzle)[LR]$/.test(key))track(key,path,output);
  }else if(path==='scale'&&key==='Hull'){
   // R15 shrinks the entire display model on destruction. Keep the fall,
   // discard the vanish effect and undo its pelvic pivot compensation.
   input.shrink=output;
  }else if(path==='scale'||key.startsWith('shield')){
   track(key,path,output);
  }else if(key==='Hull')input.travel=output;
 }
 const travel=track('Hull','translation',new Float32Array(3*time.length));
 const pivot=new V(0,now.hipL.y-old.hipL.y,0);
 for(let i=0;i<time.length;i++){
  const read=key=>new Q().fromArray(input[key],4*i).normalize();
  function write(key,q){
   const out=rotation[key]??=track(key,'rotation',new Float32Array(4*time.length));
   q.normalize();
   if(i&&q.dot(new Q().fromArray(out,4*i-4))<0)q.set(-q.x,-q.y,-q.z,-q.w);
   q.toArray(out,4*i);
  }
  const offset=pivot.clone();
  if(input.shrink)offset.y+=old.hipL.y*(1-input.shrink[3*i]);
  new V().fromArray(input.travel,3*i).add(pivot).sub(offset.applyQuaternion(read('Hull'))).toArray(travel,3*i);
  if(lanceGrip)write('gripL',lanceGrip.clone());
  // Keep the pommel outside the broad cap through drive and recovery.
  // Preserve the original R15 impact timing and spear angle.
  const t=time[i]/time.at(-1);
  const trail=name==='boost' ? MathUtils.smoothstep(t,.08,.245)*(1-MathUtils.smoothstep(t,.55,.725)):0;
  const recovery=name==='rush' ? .86*MathUtils.smoothstep(t,.46,.6)*(1-MathUtils.smoothstep(t,.73,.85)):
   name==='attack' ? .88*MathUtils.smoothstep(t,.34,.46)*(1-MathUtils.smoothstep(t,.66,.79)):0;
  for(const side of sides){
   arm(side,old,now,read,write,family===families.twinShields?scale:0,lanceGrip,recovery,trail);
   const jet='jetMount'+side,tip='nozzle'+side;
   const fix=align(now[tip],old[tip]);
   write(jet,read(jet).multiply(fix));
   const flame=input[tip]?read(tip):align(new V(0,-1,0),old[tip]);
   write(tip,fix.invert().multiply(flame));
  }
 }
 return result;
}

// R15/F23 have one continuous acceleration and braking take. Cut at an
// actual cruise key shared by both halves, without resampling either take.
function split(boost,clips,name){
 const time=boost.samplers[0].input,middle=Math.floor(time.length/2);
 const [start,end,peak]=name==='accelerate'?[0,middle,.82]:[middle,time.length-1,.52];
 const input=time.slice(start,end+1).map(t=>t-time[start]);
 clips[name]={label:name==='accelerate'?'가속':'감속',duration:Number(input.at(-1).toFixed(4)),peak};
 const samplers=boost.samplers.map(s=>{
  const n=s.output.length/time.length;
  return {...s,input,output:s.output.slice(start*n,(end+1)*n)};
 });
 return {name,channels:boost.channels,samplers};
}

function meshes(source,family,materials){
 const color={gold:'ion',amber:'core'};
 return source.parts.filter(p=>family.roots.includes(p.parent)||
  (family===families.claws&&/^(grip|finger\d|tip\d|thumb|thumbTip)[LR]$/.test(p.parent))).map(p=>{
  const parent=p.parent.replace(/^grip/,'claw');
  let tone=color[p.tone]??p.tone;
  if((family===families.twinShields&&p.name.startsWith('Face'))||
     (family===families.claws&&/^(WristCowl|Brow)/.test(p.name)))tone='crimson';
  if(!materials.has(tone))throw Error('무기 도색 확인 '+tone);
  return {...p,parent,name:'Arsenal_'+p.name,tone,material:materials.get(tone)};
 });
}

export async function loadWeapons(materialSource){
 const [paint,...donors]=await Promise.all([
  materialSource??model('37-flint').then(m=>m.parts),
  ...Object.values(families).map(v=>model(v.source))
 ]);
 const materials=new Map(paint.map(p=>[p.tone,p.material]));
 const library=new Map(await Promise.all(Object.entries(families).map(async ([id,family],i)=>{
  const source=donors[i],parts=meshes(source,family,materials);
  const {clips}=await import(url(family.source+'/05-motion/motion.mjs').href);
  return [id,{source,parts,clips}];
 })));
 // Supply an optional mesh adapter for a new weapon in the same family.
 // Clone only when adapting so edits cannot contaminate later previews.
 function build(frame,weapon,joints,geometry){
  const family=families[weapon],scale=family?.size?.[frame];
  if(!library.has(weapon)||!Number.isFinite(scale))throw Error('미등록 체형 또는 무장');
  const {source,parts,clips:original}=library.get(weapon);
  const target=skeleton(source,family,scale,joints);
  const clips={},animations=[];
  for(const clip of source.animations){
   const out=motion(source,clip,target,family,scale);
   clips[out.name]=original[clip.name];
   animations.push(out);
   if(out.name==='boost'&&!original.accelerate)animations.push(split(out,clips,'accelerate'),split(out,clips,'brake'));
  }
  const meshes=geometry?geometry(structuredClone(parts),frame):parts;
  return {rig:{nodes:target.nodes,animations,scene:0,scenes:[{nodes:[0]}]},parts:meshes,clips,hide:family.hide??[]};
 }
 return {build};
}
