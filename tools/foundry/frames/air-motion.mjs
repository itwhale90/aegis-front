// Shared by the workshop, the isolated comparison takes and Alpha 2.
import {handle} from '../../../production/parts/kits/heron-d/heavy-cannon.mjs';
import {Euler,Quaternion as Q,Vector3 as V,MathUtils} from '../../../assets/three/three.module.min.js';
import {chain,gripOffset,constrain} from '../../../web/src/mechs/sd-rifle.mjs';
import {unpack,pack} from '../glb.mjs';

export const beats=[['가속 준비',.085],['급가속',.22],['순항',.47],['급제동',.8],['자세 복귀',1]];
const rad=Math.PI/180;
const turn=(x,y=0,z=0)=>new Q().setFromEuler(new Euler(x*rad,y*rad,z*rad,'ZXY'));
const local=(parent,world)=>parent.clone().invert().multiply(world);
const align=(link,x,y,z)=>new Q().setFromUnitVectors(link.clone().normalize(),new V(x,y,z).normalize());
const ramp=(t,a,b)=>MathUtils.smoothstep(t,a,b);
const pulse=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d));

// Each row is a whole-body key. Pitch is measured from vertical, degrees.
// Chest, twist, bank, muzzle, lift, L thigh/shin/boot, R thigh/shin/boot.
const coil=[19,-17,0,16,-4, -24,44,58, -34,38,56];
const launch=[48,-16,-3,6,3, 62,76,118, 50,66,110];
const glide=[41,-16,-2,7,5, 51,65,108, 36,55,99];
const split=[35,-19,4,14,4, 50,64,104, 3,54,87];
const stop=[-19,-16,1,5,1, -48,-29,2, -56,-19,7];
const bank=[
 [22,7,-9,13,-4, 5,32,58, -53,16,35],
 [45,18,-16,7,3, 59,73,115, -23,54,73],
 [31,-17,13,8,6, 40,58,100, -40,30,54],
 [-21,16,-12,3,1, -21,11,25, -65,-43,-4]
];
// Stagger the legs, boots and thruster gimbals without advancing the
// sight line or shifting the chassis along the tactical movement path.
function sample(t,keys,lag=0){
 const at=t-lag*(1-ramp(t,.805,.985));
 const a=ramp(at,.071,.215),b=ramp(at,.255,.44),c=ramp(at,.615,.794);
 const weight=pulse(at,0,.082,.806,.985);
 const value=k=>MathUtils.lerp(MathUtils.lerp(MathUtils.lerp(keys[0][k],keys[1][k],a),keys[2][k],b),keys[3][k],c);
 return {value,weight};
}

const movementKeys=id=>id==='C'?bank:[coil,launch,id==='mix'?split:glide,stop];

// Other field rigs have different joint lengths, axes and weapons. Transfer
// the targets in degrees instead of copying a Heron hand or pelvis transform.
export function fieldFlight(){
 return Object.fromEntries(['mix','C'].map(id=>{
  const keys=movementKeys(id);
  const frames=Array.from({length:61},(_,i)=>{
   const t=i/60,{value,weight}=sample(t,keys);
   const frame=[weight,value(0)-2*pulse(t,.33,.48,.49,.665),value(1),value(2),value(4)];
   for(let j=0;j<2;j++)for(let n=0;n<3;n++){
    const phase=sample(t,keys,.004*j+.018*n);
    frame.push(phase.value(5+3*j+n),phase.weight);
   }
   return frame.map(v=>Math.round(v*10000)/10000);
  });
  return [id,frames];
 }));
}

function solver(rig,id,grip){
 const {nodes,animations}=rig;
 const link=Object.fromEntries(nodes.map(n=>[n.name,new V(...n.translation??[])]));
 const heavy=grip==='heavyGun',armed=grip==='rifle'||heavy,style=id==='C';
 const keys=movementKeys(id);
 const size=link.shoulderR.x/25;
 const trigger=armed&&chain(link,'L',heavy?[.48,-1,-.52]:[.49,-1,-.44]);
 const support=armed&&chain(link,'R',[heavy?.56:.55,-1,-.38]);
 const rest={},hover=animations.find(a=>a.name==='hover');
 for(const {target,sampler} of hover.channels){
  const name=nodes[target.node].name,out=hover.samplers[sampler].output;
  if(target.path==='rotation')rest[name]=new Q().fromArray(out).normalize();
  if(target.path==='translation'&&name==='Hull')rest.pos=new V().fromArray(out);
  if(target.path==='scale')rest[name+'Scale']=new V().fromArray(out);
 }
 const chest0=rest.Hull.clone().multiply(rest.waist);
 const hand=p=>p.Hull.clone().multiply(p.waist).multiply(p.shoulderL).multiply(p.elbowL).multiply(p.wristL);
 const carry=armed&&hand(rest).multiply(rest.gripL);
 const anchor=heavy&&link.shoulderL.clone()
  .add(link.elbowL.clone().applyQuaternion(rest.shoulderL))
  .add(link.wristL.clone().applyQuaternion(rest.shoulderL.clone().multiply(rest.elbowL)));
 return t=>{
  const p={...rest},body=sample(t,keys),k=body.value,w=body.weight;
  const launchPulse=pulse(t,.065,.17,.235,.42);
  const brake=pulse(t,.615,.79,.813,.96);
  const recover=pulse(t,.814,.904,.904,1);
  const float=pulse(t,.33,.48,.49,.665);
  const twist=k(1),roll=k(2);
  const chest=chest0.clone().slerp(turn(k(0)-2*float,twist,roll),w).multiply(turn(3*recover));
  // Yaw the pelvis under the thorax. Keeping its pitch small prevents
  // the pivot at the GLB origin from adding a false forward lunge.
  p.Hull=rest.Hull.clone().slerp(turn(0,-twist*.32,roll*.20),w);
  p.pos=rest.pos.clone().add(new V(-roll*.22*w,k(4)*w+1.6*float-2.2*recover,0));
  p.waist=local(p.Hull,chest);
  p.neck=local(chest,chest0.clone().multiply(rest.neck).slerp(turn(2+launchPulse*2-brake*3,0,roll*.18),w));
  for(const [j,side] of ['L','R'].entries()){
   const s=j?1:-1,start=5+3*j;
   const hip='hip'+side,knee='knee'+side,foot='ankle'+side;
   let parent=p.Hull,base=rest.Hull.clone();
   for(const [n,bone] of [hip,knee,foot].entries()){
    const phase=sample(t,keys,.004*j+.018*n);
    const spread=style?12:7;
    base.multiply(rest[bone]);
    const drift=n*pulse(t,.345,.505,.51,.672)*(s-1.5);
    const world=base.clone().slerp(turn(phase.value(start+n)+drift,s*(n===2?9:3),s*spread*(n===0?1:.52)),phase.weight);
    p[bone]=local(parent,world);parent=world;
   }
   const shin=p.Hull.clone().multiply(p[hip]).multiply(p[knee]);
   const thrust=pulse(t,.061,.18,.6,.729);
   const tuck=j===0?0:style?pulse(t,.07,.205,.59,.73):id==='mix'?pulse(t,.26,.45,.59,.71):0;
   // Ease back through vertical before braking. Keep the tucked jet clear of the other leg.
   const plume=turn(14+64*thrust-58*brake-35*tuck,0,s*(11+10*brake+5*tuck));
   const vector='vector'+side,mount='jetMount'+side,nozzle='nozzle'+side;
   if(rest[vector]){
    const neutral=rest.Hull.clone().multiply(rest[hip]).multiply(rest[knee]).multiply(rest[vector]);
    p[vector]=local(shin,neutral.slerp(plume,w));
   }
   // Legacy thigh jets have a fixed nozzle direction in the gimbal.
   if(rest[mount]&&rest[nozzle]){
    const thigh=p.Hull.clone().multiply(p[hip]);
    const neutral=rest.Hull.clone().multiply(rest[hip]).multiply(rest[mount]).multiply(rest[nozzle]);
    p[mount]=local(thigh,neutral.slerp(plume,w)).multiply(rest[nozzle].clone().invert());
   }
   for(const jet of ['vernier'+side+'Scale',nozzle+'Scale']){
    if(rest[jet])p[jet]=rest[jet].clone().lerp(new V(1.1+.38*launchPulse,
     1+(.94+.065*Math.sin(52*t+j*.7))*thrust+.88*launchPulse+1.18*brake-.72*tuck,1.1+.38*launchPulse),w);
   }
   const plate='pauldron'+side;
   if(rest[plate])p[plate]=rest[plate].clone().multiply(turn(-7*launchPulse,0,s*3*w));
  }

  // A single world-space gun axis drives both wrists. C releases the
  // support hand to balance the bank and catches it again during glide.
  const free=style&&!heavy?Math.max(pulse(t,.064,.206,.268,.437),pulse(t,.596,.767,.81,.989)):0;
  const reach=heavy?pulse(t,0,.215,.74,1):pulse(t,.009,.139,.812,.983);
  if(armed){
   const aim=carry.clone().slerp(turn(k(3),heavy?12:0,roll*.23),reach);
   const gun=local(chest,aim);
   const offset=gripOffset(trigger,gun,heavy?[0,.35,1]:undefined);
   const palm=(heavy?new V(...handle):new V(7*size,0,11*size)).applyQuaternion(gun);
   const wrist=new V(-10-5*free,-10-1.8*launchPulse+5*brake,24+4*launchPulse)
    .multiplyScalar(size).applyQuaternion(chest.clone().invert()).sub(offset);
   if(heavy)wrist.lerp(anchor,1-reach);
   constrain(wrist,offset.clone().add(palm),trigger,support);
   const set=(key,q)=>p[key]=heavy?q.clone():rest[key].clone().slerp(q,reach);
   trigger.place(wrist,gun,set,offset);
   support.place(wrist.clone().add(offset).add(palm),heavy?gun:gun.clone().multiply(turn(6)),set);
   p.gripL=local(hand(p),aim);
  }
  // Keep the shoulder rail rigid to the pack. The helmet can only pivot
  // inside the available clearance between the rail and the backpack.
  if(rest.cannon){
   p.pauldronL=rest.pauldronL;
   p.neck=rest.neck.clone().slerp(p.neck,.35);
  }
  for(const side of armed?['R']:['L','R']){
   const s=side==='R'?1:-1;
   // Carry shields and the lance on the incoming wrist line rather than
   // swinging their tips through the ground with the torso.
   if(grip==='twinShields'||(grip==='shield'&&s===1)||(grip==='lance'&&s===-1)){
    const key='shoulder'+side;
    p[key]=local(chest,chest0.clone().multiply(rest[key]).premultiply(turn(-12*launchPulse+5*brake)));
    continue;
   }
   const sweep=armed?free:w;
   const drive=pulse(t,.073,.225,.59,.807);
   const lead=style&&grip==='blades'&&s<0?pulse(t,.06,.2,.61,.88):0;
   const up=align(link['elbow'+side],s*(.48+.62*brake),-.76+.46*drive-.43*lead,-.28-.78*drive+.79*lead);
   const fore=align(link['wrist'+side],s*(.29+.72*brake-.5*lead),-.62+.65*lead,.52-1.38*drive-.76*brake+1.94*lead);
   for(const [key,q] of [['shoulder',local(chest,up)],['elbow',local(up,fore)],['wrist',new Q()]]){
    if(p[key+side])p[key+side]=p[key+side].clone().slerp(q,sweep);
   }
  }
  return p;
 };
}

export function airStudy(built,id){
 if(id==='original')return built;
 if(!['B','C','mix'].includes(id))throw Error('미등록 비행 시안');
 const rig=unpack(built.bytes);
 bakeMovement(rig,id,rig.parts.some(p=>p.parent==='weapon')?'rifle':'none');
 return {bytes:pack(rig,{merge:false,sceneOrder:true}),clips:built.clips,palette:built.palette};
}

export function bakeAir(rig,grip,clips){
 const boost=rig.animations.find(a=>a.name==='boost');
 const special=structuredClone(boost);
 special.name='airSpecial';
 rig.animations.push(special);
 clips.boost={...clips.boost,label:'부유 이동 · B+D+B'};
 clips.airSpecial={...clips.boost,label:'기동형 도약 · C',peak:.22};
 bakeMovement(rig,'mix',grip);
 bakeMovement(rig,'C',grip,['airSpecial']);
}

function bakeMovement(rig,id,grip,targets=['boost','accelerate','brake']){
 const pose=solver(rig,id,grip);
 for(const clip of rig.animations){
  if(!targets.includes(clip.name))continue;
  const tracks=clip.channels.map(({target,sampler})=>{
   const name=rig.nodes[target.node].name;
   const key=target.path==='rotation'?name:target.path==='translation'?(name==='Hull'?'pos':null):name+'Scale';
   const s=clip.samplers[sampler];
   s.output=s.output.slice();
   return [key,s.output,target.path==='rotation'];
  });
  const last=clip.samplers[0].input.length-1;
  for(let i=0;i<=last;i++){
   const t=i/last;
   const sample=pose(clip.name==='accelerate'?t/2:clip.name==='brake'?.5+t/2:t);
   for(const [key,out,rotation] of tracks){
    const value=sample[key];
    if(!value)continue;
    if(rotation){
     const q=value.clone().normalize();
     if(i&&q.dot(new Q().fromArray(out,4*i-4))<0)q.set(-q.x,-q.y,-q.z,-q.w);
     q.toArray(out,4*i);
    }else value.toArray(out,3*i);
   }
  }
 }
}
