import {Quaternion as Q,Vector3 as V,Euler,MathUtils} from '../../../assets/three/three.module.min.js';
import {parents} from '../../../src/mechs/humanoid.mjs';
import {pulse} from '../../../src/mechs/red-motion.mjs';

// Velka clips are baked at 60 Hz, in units of the source rig (U). Read
// rotations from the original timeline and only write into the cloned clip.
const bodies={light:1,standard:0,heavy:-1};
const sources={none:'line',rifle:'line',shield:'shield',blades:'scout',cannon:'cannon'};
const vec=xyz=>new V(...xyz);
const turn=(x,y=0,z=0)=>new Q().setFromEuler(new Euler(x,y,z));
const align=(a,b)=>new Q().setFromUnitVectors(a.clone().normalize(),b.clone().normalize());
const tracks=(a,nodes)=>Object.fromEntries(a.channels.map(({target,sampler})=>[
 target.path+'/'+nodes[target.node].name,a.samplers[sampler].output
]));
const links=nodes=>Object.fromEntries(nodes.map(n=>[n.name,vec(n.translation??[])]));

// Solve in waist space. Normalized reach and the original elbow plane survive
// a change in the ratio of upper arm to forearm, even for Rampart's bent links.
function arm(a,b,destination,pole){
 const d=MathUtils.clamp(destination.length(),Math.abs(a.length()-b.length())+.001,a.length()+b.length()-.001);
 const axis=destination.clone().normalize();
 const along=(a.lengthSq()-b.lengthSq()+d*d)/(2*d);
 const bend=pole.clone().addScaledVector(axis,-pole.dot(axis)).normalize()
  .multiplyScalar(Math.sqrt(Math.max(0,a.lengthSq()-along*along))).addScaledVector(axis,along);
 return [align(a,bend),align(b,axis.multiplyScalar(d).sub(bend))];
}

function movement(id,t){
 const smooth=MathUtils.smoothstep;
 return {
  wave:id==='hover'?Math.sin(2*Math.PI*t):0,
  speed:id==='boost'?pulse(t,0,.37,.55,.82):id==='accelerate'?smooth(t,0,.86):id==='brake'?1-smooth(t,0,.47):0,
  stop:id==='boost'?pulse(t,.55,.81,.82,1):id==='brake'?pulse(t,0,.47,.5,1):0,
  hit:id==='hit'?pulse(t,.2,.28,.32,.8):0,
  down:id==='down'?smooth(t,.16,.95):0
 };
}

function arms(side,old,now,read,write,weapon,torsoDelta,weight,m){
 const s=side==='L'?-1:1;
 const shoulder='shoulder'+side,elbow='elbow'+side,wrist='wrist'+side,grip='grip'+side;
 const a=now[elbow],b=now[wrist],reach=a.length()+b.length();
 const upper=read(shoulder),fore=upper.clone().multiply(read(elbow));
 let up,lower,hand;
 if(weapon==='none'){
  // Let the fist trail the elbow in flight. On braking it swings forward
  // but never crosses the centre of the breastplate.
  const {wave,speed,stop,hit,down}=m;
  const open=.34+.06*stop+.09*hit+.1*down+.03*s;
  const drop=-.76+.045*weight+.06*stop+.09*hit+.15*down+.014*wave;
  const lead=.34+.045*s-.43*speed+.17*stop-.18*hit-.37*down;
  const target=new V(s*open,drop,lead).clampLength(0,.945).multiplyScalar(reach);
  [up,lower]=arm(a,b,target,new V(s*.9,-.7,-1));
  hand=turn(-.26+.44*speed-.21*stop+.47*down,s*.14,s*.1);
  if(side==='L')write(grip,new Q());
 }else if(weapon==='blades'){
  // Rail and fist form one rigid link. Its local basis is corrected at the
  // grip, not by scaling or independently animating either blade.
  const oldAxis=old[wrist].clone().add(old[grip]),axis=b.clone().add(now[grip]);
  up=upper.multiply(align(a,old[elbow]));
  lower=fore.multiply(align(axis,oldAxis));
 }else{
  const bend=old[elbow].clone().applyQuaternion(upper);
  const target=old[wrist].clone().applyQuaternion(fore).add(bend);
  target.multiplyScalar(reach/(old[elbow].length()+old[wrist].length()));
  [up,lower]=arm(a,b,target,bend);
  // Preserve the muzzle/guard direction in world space, including recoil.
  hand=torsoDelta.clone().multiply(fore).multiply(read(wrist));
 }
 write(shoulder,up);
 write(elbow,up.clone().invert().multiply(lower));
 if(hand)write(wrist,lower.clone().invert().multiply(hand));
}

function bake(source,clip,nodes,old,now,weapon,weight){
 const input=tracks(source,nodes),output=tracks(clip,nodes);
 const time=source.samplers[0].input;
 if(source.samplers.some(s=>s.input.length!==time.length))throw Error('Expected baked Velka clip '+source.name);
 const hip=new V(0,old.hipL.y,0),pivot=new V(0,now.hipL.y,0);
 for(let i=0;i<time.length;i++){
  const read=name=>new Q().fromArray(input['rotation/'+name],4*i).normalize();
  function write(name,q){
   const dst=output['rotation/'+name];
   q.normalize();
   // Keep neighbouring quaternion keys in one hemisphere.
   if(i&&q.dot(new Q().fromArray(dst,4*i-4))<0)q.set(-q.x,-q.y,-q.z,-q.w);
   q.toArray(dst,4*i);
  }
  const m=movement(source.name,time[i]/time.at(-1));
  const {speed,stop,hit,wave,down}=m;
  const pitch=weight*(.052+.073*speed-.088*stop-.079*hit+.005*wave);
  const hull=read('Hull'),root=turn(pitch,0,weight*.045*hit).multiply(hull);
  // Remove the old pivot before adding the new one. Changing leg length
  // must not translate a mech forward when the torso leans into a dash.
  const travel=new V().fromArray(input['translation/Hull'],3*i)
   .add(hip.clone().applyQuaternion(hull)).sub(hip);
  travel.y+=weight*(1.6+.53*wave+.74*speed+.51*stop-.81*hit)*(1-down);
  travel.z-=weight*1.6*hit;
  travel.add(pivot).sub(pivot.clone().applyQuaternion(root)).toArray(output['translation/Hull'],3*i);
  write('Hull',root);
  const waist=read('waist');
  const delta=root.clone().multiply(waist).invert().multiply(hull).multiply(waist);
  write('neck',new Q().slerp(delta,.7).multiply(read('neck')));
  if(weapon==='cannon'){
   write('cannon',delta.clone().multiply(read('cannon')));
   if(input['translation/cannon']){
    new V().fromArray(input['translation/cannon'],3*i).sub(old.cannon).applyQuaternion(delta)
     .add(now.cannon).toArray(output['translation/cannon'],3*i);
   }
  }
  for(const side of ['L','R']){
   const s=side==='L'?-1:1,leg='hip'+side,jet='jetMount'+side,tip='nozzle'+side;
   const stance=turn(weight*(.07*speed-.11*stop-.05*hit),0,-s*weight*.058);
   write(leg,stance.clone().multiply(read(leg)));
   // Retain the exhaust vector even when the nozzle is shorter or steeper.
   const correction=align(now[tip],old[tip]);
   write(jet,read(leg).invert().multiply(stance.invert()).multiply(read(leg)).multiply(read(jet)).multiply(correction));
   write(tip,correction.invert().multiply(read(tip)));
   arms(side,old,now,read,write,weapon,delta,weight,m);
  }
 }
}

export function retarget(unit,joints,frame,weapon,railLift=0){
 if(!Object.hasOwn(bodies,frame)||sources[weapon]!==unit.kind)throw Error('Invalid frame or weapon');
 const {nodes,scenes,scene}=unit.chassis;
 const target=structuredClone({nodes,scenes,scene}),out=target.nodes;
 const old=links(nodes);
 for(const n of out){
  // Match the raised elevator and clear the heavy cap during beam recoil.
  if(n.name==='cannon')n.translation[1]+=(frame==='heavy'?3:0)+railLift;
  const key=n.name.replace(/^pauldron/,'shoulder');
  if(!Object.hasOwn(parents,key))continue;
  const position=vec(joints[key]),parent=parents[key];
  if(parent)position.sub(vec(joints[parent]));
  n.translation=position.toArray();
 }
 const now=links(out);
 if(weapon==='blades')for(const side of ['L','R']){
  const grip='grip'+side,wrist='wrist'+side;
  const axis=links=>links[wrist].clone().add(links[grip]);
  // Correct the rail's local mount. Even the fist keeps the body's rest basis.
  const rail=side==='L'?'weapon':'bladeR';
  out.find(n=>n.name===rail).rotation=align(axis(old),axis(now)).toArray();
 }
 const animations=[];
 for(const source of unit.chassis.animations){
  if(weapon==='none'&&source.name==='attack')continue;
  const clip=structuredClone(source);
  // The source already has its equipment's own anticipation and recovery.
  // Correct only the difference in frame mass, never shift contact times.
  const reference={none:0,rifle:0,blades:1,shield:-1,cannon:-.35}[weapon];
  bake(source,clip,nodes,old,now,weapon,bodies[frame]-reference);
  // Spire's animated cap translation is absolute in the original GLB.
  // The new frame has a fixed pauldron pivot at its own shoulder.
  const cap=tracks(clip,nodes)['translation/pauldronL'];
  if(cap)for(let i=0;i<cap.length;i+=3)now.pauldronL.toArray(cap,i);
  animations.push(clip);
 }
 return {...target,animations};
}
