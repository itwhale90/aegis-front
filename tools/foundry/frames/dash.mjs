import {Quaternion,Vector3} from '../../../assets/three/three.module.min.js';
import {wheelScale} from '../../../production/parts/kits/heron-d/roller.mjs';
import {localLinks} from '../../../production/parts/kits/limbs/fit.mjs';

const align=(a,b)=>new Quaternion().setFromUnitVectors(a.clone().normalize(),b.clone().normalize());
const ease=(a,b,t)=>{
 const f=Math.min(1,Math.max(0,(t-a)/(b-a)));
 return f*f*(3-2*f);
};
export const roadDistance=(t,scale)=>Math.PI*60*scale*ease(.08,.92,t);

const pitch=angle=>new Quaternion().setFromAxisAngle(new Vector3(1,0,0),angle);
const bank=angle=>new Quaternion().setFromAxisAngle(new Vector3(0,0,1),angle);
const turn=angle=>new Quaternion().setFromAxisAngle(new Vector3(0,1,0),angle);

// RD-02: preload, push off, coast, catch the weight on the front truck,
// then collect both feet. Keep the same lead foot throughout the glide.
function skate(t){
 const load=ease(0,.11,t)*(1-ease(.11,.28,t));
 const drive=ease(.11,.28,t)*(1-ease(.58,.79,t));
 const push=ease(.09,.235,t)*(1-ease(.235,.46,t));
 const brake=ease(.58,.79,t)*(1-ease(.79,1,t));
 // Bring the lead wheel home before the road stops. The body can then
 // settle without rolling the wheel backwards.
 const lead=ease(.11,.28,t)*(1-ease(.69,.92,t));
 return {load,drive,push,brake,lead};
}

function leanIntoDash({load,drive,push,brake},grip,links,get,rotate){
 const source=get('Hull').multiply(get('waist'));
 const weight=Math.min(1,load+drive+brake);
 const lean=.36*load+.875*drive+.12*push-.14*brake;
 const bankAngle=grip==='none'?.135:.045;
 const body=bank(bankAngle*drive-.06*brake).multiply(turn(.08*drive-.09*brake)).multiply(pitch(lean));
 const torso=source.clone().slerp(body,weight);
 rotate('waist',torso);
 const inverse=torso.clone().invert();
 const hold=inverse.clone().multiply(source);
 // The sensor keeps looking down the lane as the chest drops.
 rotate('neck',get('neck').slerp(inverse.clone().multiply(pitch(.09*drive+.055*brake)),weight));
 for(const side of ['L','R']){
  const rear=side==='R';
  const shoulder='shoulder'+side,elbow='elbow'+side;
  if(grip==='none'||(grip==='rifle'&&rear)){
   // Arm opposite the lead knee comes forward. Solve in hull space so
   // shorter and longer forearms trace the same direction.
   const upper=align(new Vector3(...links[elbow]),rear?
    new Vector3(.62,-.18,-1):new Vector3(-.56,-1,-.25));
   const lower=align(new Vector3(...links['wrist'+side]),rear?
    new Vector3(.24,-.52,-1):new Vector3(.64,.36,1));
   rotate(shoulder,hold.clone().multiply(get(shoulder)).slerp(inverse.clone().multiply(upper),drive));
   rotate(elbow,get(elbow).slerp(upper.invert().multiply(lower),drive));
  }else{
   // Long tips need clearance when the knees compress.
   let lift=new Quaternion();
   if(grip==='rifle')lift=pitch(-.48*drive-.18*brake);
   if(grip==='lance')lift=pitch(-.09*(load+brake));
   if(grip==='shield'&&rear)lift=pitch(-.14*drive-.075*brake);
   if(grip==='twinShields')lift=bank((rear?1:-1)*.18*drive);
   rotate(shoulder,inverse.clone().multiply(lift).multiply(source).multiply(get(shoulder)));
  }
 }
}

// Reuse the equipped weapon's boost grip. The hull stays upright, while the
// waist takes the lean and the two-link leg solves the road contact in 3D.
export function bakeDash(rig,frame,axles,skating=false,grip='none'){
 const clip=structuredClone(rig.animations.find(a=>a.name==='boost'));
 clip.name='dash';
 const tracks=Object.fromEntries(clip.channels.map(({target:{node,path},sampler})=>
  [rig.nodes[node].name+'/'+path,clip.samplers[sampler].output]));
 const links=localLinks(rig.nodes),scale=wheelScale[frame];
 const {input}=clip.samplers[0],duration=input.at(-1);
 for(const side of ['L','R']){
  const s=side==='L'?-1:1;
  const a=new Vector3(...links['knee'+side]),b=new Vector3(...links['ankle'+side]);
  for(const {id} of axles){
   const output=new Float32Array(input.length*4);
   const sampler=clip.samplers.push({input,output,interpolation:'LINEAR'})-1;
   clip.channels.push({sampler,target:{node:rig.nodes.findIndex(n=>n.name===id+side),path:'rotation'}});
   tracks[id+side+'/rotation']=output;
  }
  input.forEach((time,i)=>{
   const t=time/duration;
   const motion=skating?skate(t):{
    load:0,push:0,drive:ease(.08,.31,t)*(1-ease(.5,.75,t)),
    brake:ease(.59,.79,t)*(1-ease(.8,1,t))
   };
   const {load,drive,push,brake}=motion;
   const drop=(1.9+(skating?8*load+11*drive+2*push+10*brake:drive*4.7+brake*6.8))*(frame==='heavy'?.87:1);
   const d=a.clone().add(b).add(new Vector3(s*1.4,drop,s*3));
   const surge=skating?(12*drive+4*load-12*brake)*scale:0;
   // Recover the compact truck while it still has road speed.
   const remaining=1-ease(.08,.92,t);
   const collect=ease(.56,.69,t)*Math.min(1,remaining/(1-ease(.08,.92,.69)));
   let stride=(s*3-3)*drive+(s*3+7)*collect;
   if(skating){
    d.x+=s*(2*load+5*drive+6*brake);
    // Reserve some flexion even on the shortest heavy leg.
    const span=Math.sqrt(Math.max(0,(a.length()+b.length()-.55)**2-d.x*d.x-d.y*d.y));
    stride=s<0?(-.95*span-d.z)*drive+(-.13*span-d.z)*brake-4*scale*load:
     Math.min(span-d.z,13*scale*motion.lead-surge);
   }
   d.z+=stride;
   // Open the loaded knee without moving the roller contact point.
   const flare=({light:.09,standard:.13,heavy:.17})[frame];
   const {up,lo}=solveLeg(a,b,d,s*flare*(.6*load+.7*drive+brake));
   const rotate=(name,q)=>q.toArray(tracks[name+'/rotation'],4*i);
   if(side==='L'){
    const get=name=>new Quaternion().fromArray(tracks[name+'/rotation'],4*i);
    if(skating)leanIntoDash(motion,grip,links,get,rotate);
    else{
     const torso=get('Hull').multiply(get('waist'));
     torso.slerp(new Quaternion(),.24*brake+.13*drive);
     rotate('waist',torso);
    }
    rotate('Hull',new Quaternion());
    tracks['Hull/translation'].set([0,-drop,surge],3*i);
   }
   rotate('hip'+side,up);
   rotate('knee'+side,up.clone().invert().multiply(lo));
   // Keep both axles level. Splay on preload and braking, track straight at speed.
   const toe={light:.07,standard:.095,heavy:.12}[frame];
   const yaw=s*toe*(.6*load+brake)*(1-drive);
   rotate('ankle'+side,lo.clone().invert().multiply(turn(yaw)));
   // Exhaust is local -Y. Keep the same road-relative vector for either mount.
   const aim=align(new Vector3(0,-1,0),new Vector3(s*(.12+.09*brake),-.32+.26*drive,-1));
   if(tracks['vector'+side+'/rotation'])rotate('vector'+side,lo.clone().invert().multiply(aim));
   const tip=new Quaternion().fromArray(tracks['nozzle'+side+'/rotation'],4*i);
   rotate('jetMount'+side,up.clone().invert().multiply(aim).multiply(tip.invert()));
   // Replace the donor flight pulse. Ignition precedes travel, then cuts on braking.
   const kick=ease(.045,.16,t)*(1-ease(.16,.34,t));
   const power=Math.max(kick,drive)*(1-brake);
   const width=.001+power*(.78+.25*kick);
   const length=.001+power*(1.22+.62*kick+.055*Math.sin(48*t));
   for(const key of ['nozzle','vernier']){
    tracks[key+side+'/scale']?.set([width,length,width],3*i);
   }
   for(const {id,radius} of axles){
    const angle=(roadDistance(t,scale)+stride+surge)/(scale*radius);
    rotate(id+side,new Quaternion().setFromAxisAngle(new Vector3(1,0,0),angle));
   }
  });
 }
 rig.animations.push(clip);
 return {label:'롤러 대시',duration,peak:.42};
}

export function solveLeg(a,b,d,outward=0){
 const axis=d.clone().normalize(),pole=new Vector3(outward,0,1).projectOnPlane(axis).normalize();
 const x=(a.lengthSq()-b.lengthSq()+d.lengthSq())/(2*d.length());
 const knee=axis.multiplyScalar(x).addScaledVector(pole,Math.sqrt(Math.max(0,a.lengthSq()-x*x)));
 const up=align(a,knee),lo=align(b,d.sub(knee));
 return {up,lo};
}
