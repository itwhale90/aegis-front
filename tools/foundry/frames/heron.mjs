import {glove} from './hand-motion.mjs';
import {fist} from '../../../production/parts/kits/heron-d/fist.mjs';
// D06 is a suit on SD-02. Only its surfaces, relaxed fingers and calf sockets
// are imported. The complete RD-02 lower assembly also adjusts knee height.
import {Matrix3,Quaternion,Vector3} from '../../../assets/three/three.module.min.js';
import {basis,fitLimbs,localLinks} from '../../../production/parts/kits/limbs/fit.mjs';
import {palette} from '../../../production/parts/kits/heron-d/palette.mjs';
import {read} from '../core.mjs';
import {unpack} from '../glb.mjs';
import {slotOf} from '../slots.mjs';
import {editMark} from '../paint.mjs';

const root=new URL('../../../production/parts/kits/heron-d/',import.meta.url);
const colors={crimson:'#304eb5',ivory:'#ead8c6',steel:'#434967',joint:'#222640',mask:'#0d1024',ion:'#10e1ff',core:'#ccfaff'};
export const generalSections=[
 ['arms','어깨 → 손',['shoulderL','shoulderR','upperL','upperR','forearmL','forearmR','handL','handR']],
 ['torso','가슴 → 배',['chest','waist','back']],
 ['legs','허벅지 → 발',['thigh','shin','feet','jets']]
].map(([id,label,members])=>({id,label,members}));

export function roenFinish(r){
 const mark={id:'crest-roen-aegis-wing',side:'both',color:'#ffcb52',scale:1};
 editMark(mark,'both',{mode:'plate'});
 if(r.parts.weapon==='shield')editMark(mark,'shield',{id:mark.id,color:mark.color});
 const next={...r,colors:{...colors},mark};
 delete next.panelStyle;
 delete next.assignments;
 return next;
}

export function nativeRamps(r,result){
 for(const k of Object.keys(colors))if(palette[k]&&r.colors[k]===colors[k])result[k]=palette[k];
 if(r.colors.ion===colors.ion)result.glow=palette.glow;
 return result;
}

function relaxedHands(arms){
 const transforms={};
 const rest=arms.animations.find(a=>a.name==='rest');
 for(const {target,sampler} of rest.channels){
  const name=arms.nodes[target.node].name;
  if(!/^(digits|tips|thumb)/.test(name))continue;
  const t=transforms[name]??={q:new Quaternion(),v:new Vector3()};
  (target.path==='translation'?t.v:t.q).fromArray(rest.samplers[sampler].output);
 }
 return arms.parts.flatMap(p=>{
  if(p.parent.startsWith('grip'))return [p];
  const pose=transforms[p.parent];
  if(!pose)return [];
  const v=new Vector3(),positions=p.positions.slice(),normals=p.normals.slice();
  for(let i=0;i<positions.length;i+=3){
   v.fromArray(positions,i).applyQuaternion(pose.q).add(pose.v).toArray(positions,i);
   v.fromArray(normals,i).applyQuaternion(pose.q).toArray(normals,i);
  }
  return [{...p,parent:'grip'+p.parent.at(-1),positions,normals}];
 });
}

export async function loadHeron(){
 const files=await Promise.all(['head','arms','torso','legs'].map(async id=>
  unpack(await read(new URL(id+'.glb',root)))));
 const source=localLinks(files.flatMap(g=>g.nodes));
 const parts=files.flatMap(g=>g.parts).filter(p=>!p.name.startsWith('Roen')).map(p=>{
  if(/^(digits|tips|thumb)/.test(p.parent))return {...p,parent:'grip'+p.parent.at(-1)};
  if(p.parent==='waist'&&/^(Back|Louver|Spine_)/.test(p.name))return {...p,name:'Pack_'+p.name};
  return p;
 });
 const modules=Object.groupBy(parts,slotOf);
 return {id:'heron-d',key:'heron-d@D06',name:'헤론 D06',modules,source,
  relaxed:Object.groupBy(relaxedHands(files[1]),slotOf),limbs:true};
}

// Keep the nozzle on the shin but reproduce the common thigh-mounted
// exhaust direction in knee space. Share timing with the weapon's clip.
function mountJets(rig,source,links,frame){
 const {nodes,animations}=rig;
 for(const s of ['L','R']){
  const knee=nodes.find(n=>n.name==='knee'+s);
  const {matrix}=basis(knee.name,source,links,frame,'heron-d');
  const translation=new Vector3(...source['vector'+s]).applyMatrix3(matrix).toArray();
  const vector=nodes.length;
  (knee.children??=[]).push(vector);
  nodes.push({name:'vector'+s,translation,children:[vector+1]},
   {name:'vernier'+s,translation:source['vernier'+s]});
  for(const a of animations){
   const track=(k,path='rotation')=>{
    const c=a.channels.find(({target:t})=>nodes[t.node].name===k+s&&t.path===path);
    return a.samplers[c.sampler];
   };
   const mount=track('jetMount'),tip=track('nozzle'),leg=track('knee');
   const output=new Float32Array(mount.output.length);
   const q=new Quaternion(),tmp=new Quaternion(),prev=new Quaternion();
   for(let i=0;i<output.length;i+=4){
    q.fromArray(leg.output,i).invert().multiply(tmp.fromArray(mount.output,i))
     .multiply(tmp.fromArray(tip.output,i)).normalize();
    if(i&&prev.dot(q)<0)q.set(-q.x,-q.y,-q.z,-q.w);
    q.toArray(output,i);prev.copy(q);
   }
   const bind=(node,path,data)=>a.channels.push({target:{node,path},sampler:a.samplers.push(data)-1});
   bind(vector,'rotation',{...mount,output});
   bind(vector+1,'scale',track('nozzle','scale'));
  }
 }
}

const scales={
 light:{capY:0,neckY:0,head:[.94,.97,.97],shoulder:[.86,.9,.89],chest:[.86,.94,.90],belt:[.94,1,.93]},
 heavy:{capY:-3.3,neckY:1.65,head:[1.055,1.04,1.06],shoulder:[1.23,1.1,1.2],chest:[1.22,1.15,1.19],belt:[1.46,1.30,1.17]}
};
export function fitHeron(kit,items,id,frame,links,rig,weapon,transform){
 const {source}=kit;
 if(id==='jets')mountJets(rig,source,links,frame);
 if(kit.handStyle)return glove(kit,id.at(-1),weapon==='sniper'?'rifle':weapon,frame);
 if(kit.fist&&id.startsWith('hand')&&weapon!=='none')items=fist(items,id.at(-1),weapon);
 if(id.startsWith('hand')&&weapon==='none')items=kit.relaxed[id];
 if(frame==='standard')return items;
 const {head,shoulder,chest,belt,capY,neckY}=scales[frame];
 const stretch=(parts,[x,y,z],offset)=>transform(parts,new Matrix3().set(x,0,0,0,y,0,0,0,z),offset);
 if(id==='head')return stretch(items,head,new Vector3(0,neckY,0));
 if(id.startsWith('shoulder'))return stretch(items,shoulder,new Vector3(0,capY,0));
 if(id==='back'||id==='chest'){
  const socket=p=>p.name.startsWith('Arm_');
  const lift=links.shoulderL[1]-source.shoulderL[1]*chest[1]+capY;
  return [...stretch(items.filter(p=>!socket(p)),chest),
   ...stretch(items.filter(socket),chest,new Vector3(0,lift,links.shoulderL[2]-source.shoulderL[2]*chest[2]))];
 }
 if(id==='waist'){
  const offset=new Vector3(0,links.waist[1]-source.waist[1]*belt[1],0);
  return [...stretch(items.filter(p=>p.parent==='Hull'),belt,offset),
   ...stretch(items.filter(p=>p.parent==='waist'),chest)];
 }
 if(id==='jets')return [...items.filter(p=>!p.parent.startsWith('knee')),
  ...fitLimbs(items.filter(p=>p.parent.startsWith('knee')),source,links,frame,kit.id)];
 // The heavy femur ends 9 U earlier while its tibia points further back.
 // Keep the pivot and rear mount fixed, recess only the front greave.
 if(frame==='heavy'&&id==='shin'){
  const shell=p=>/^(Greave|Shin|Side_Vent)/.test(p.name);
  const front=stretch(items.filter(shell),[1,.82,.88],new Vector3(0,-1.35,-.85));
  items=[...items.filter(p=>!shell(p)),...front];
 }
 if(frame==='heavy'&&id==='thigh'){
  const cap=p=>/^Knee(\.\d+)?$/.test(p.name);
  items=[...items.filter(p=>!cap(p)),...stretch(items.filter(cap),[1,1,1],new Vector3(0,0,1.5))];
 }
 return fitLimbs(items,source,links,frame,kit.id);
}

// RD-02 paired with the D06 leg shells. Move the real hinge toward the
// kneecap while retaining hip/ankle sockets and the original SD-02 donor.
export function fitTrailingLegs(rig,parts,joints,frame,transform){
 const lift={light:11,standard:11,heavy:5}[frame];
 const anchors=Object.fromEntries(rig.nodes.map(n=>[n.name,n]));
 const thigh=joints.hipL[1]-joints.kneeL[1];
 const shin=joints.kneeL[1]-joints.ankleL[1];
 const move=(node,dy)=>{
  const [x,y,z]=node.translation;
  node.translation=[x,y+dy,z];
 };
 for(const side of ['L','R']){
  const knee='knee'+side;
  move(anchors[knee],lift);
  move(anchors['ankle'+side],-lift);
  joints[knee][1]+=lift;
  if(anchors['vector'+side])move(anchors['vector'+side],-lift*.7);
 }
 // Narrow the cuff at the ankle, blending to full width below the knee.
 // Transform normals by the inverse transpose of the local taper.
 const taper=p=>{
  const positions=p.positions.slice(),normals=p.normals.slice();
  const [x0,y0,z0]=anchors['ankle'+p.parent.at(-1)].translation;
  for(let i=0;i<positions.length;i+=3){
   const h=positions[i+1]-lift-y0;
   const t=Math.max(0,Math.min(1,h/19));
   const cut={light:.4,standard:.36,heavy:.31}[frame];
   const f=1-cut+cut*t*t*(3-2*t),df=cut*6*t*(1-t)/19;
   const x=positions[i]-x0,z=positions[i+2]-z0;
   positions[i]=x0+x*f;
   positions[i+1]-=lift;
   positions[i+2]=z0+z*f;
   const n=new Vector3().fromArray(normals,i);
   n.x/=f;n.z/=f;n.y-=df*(x*n.x+z*n.z);
   n.normalize().toArray(normals,i);
  }
  return [{...p,positions,normals}];
 };
 // Keep the pin round and the boot, nozzle and upper cuff rigid. Only the
 // internal spars span the full axis change. Seat the greave from the ankle.
 const adjust=(p,dy,scale=1,dz=0)=>transform([p],
  new Matrix3().set(1,0,0,0,scale,0,0,0,1),new Vector3(0,dy,dz));
 return parts.flatMap(p=>{
  const name=p.name.replace(/\.\d+$/,'');
  if(/^hip[LR]$/.test(p.parent)){
   if(name==='Femur')return adjust(p,0,(thigh-lift)/thigh);
   if(name==='KneeSeal'){
    const scale=(thigh-lift-6)/(thigh-6);
    return adjust(p,6*(scale-1),scale);
   }
   if(name==='Knee'){
    const side=p.parent.at(-1),parent='kneeGuard'+side;
    const [x,y,z]=anchors['knee'+side].translation;
    return transform([{...p,parent}],new Matrix3(),new Vector3(-x,-y-(frame==='heavy'?6.5:5.5),.4-z));
   }
   // The patella's old decorative hinge now coincides with the knee pin.
   if(name.startsWith('Patella_'))return [];
  }
  if(/^knee[LR]$/.test(p.parent)){
   if(name==='Tibia')return adjust(p,0,(shin+lift)/shin);
   if(name.startsWith('KneePivot'))return [p];
   if(/^(Calf|Jetpack_Bracket)/.test(name))return adjust(p,-lift*.7);
   if(/^(Greave|Shin|Side_Vent)/.test(name))return taper(p);
  }
  return [p];
 });
}

// A floating kneecap bisects the bend. Bake after dash so the same hinge
// behaviour is exported for flight, braking and every weapon clip.
export function bindKneeGuards({nodes,animations}){
 for(const side of ['L','R']){
  const hip=nodes.find(n=>n.name==='hip'+side);
  const knee=nodes.findIndex(n=>n.name==='knee'+side);
  const node=nodes.push({name:'kneeGuard'+side,translation:nodes[knee].translation.slice()})-1;
  hip.children.push(node);
  for(const clip of animations){
   const link=clip.channels.find(({target:t})=>t.node===knee&&t.path==='rotation');
   if(!link)continue;
   const source=clip.samplers[link.sampler],output=new Float32Array(source.output.length);
   const guard=new Quaternion(),joint=new Quaternion();
   for(let i=0;i<output.length;i+=4){
    guard.identity().slerp(joint.fromArray(source.output,i),.5).toArray(output,i);
   }
   const sampler=clip.samplers.push({...source,output})-1;
   clip.channels.push({target:{node,path:'rotation'},sampler});
  }
 }
}
