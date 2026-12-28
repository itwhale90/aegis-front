import {Quaternion as Q,Vector3 as V,Euler} from '../../../assets/three/three.module.min.js';
import {chain,constrain,gripOffset} from '../../../web/src/mechs/sd-rifle.mjs';
import {heavyCannon,handle,bore} from '../../../production/parts/kits/heron-d/heavy-cannon.mjs';

const turn=(x,y=0,z=0)=>new Q().setFromEuler(new Euler(x,y,z,'YXZ'));
const ease=(t,a,b)=>{
 const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
 return u*u*(3-2*u);
};
function windowAt(t,a,b,c,d){return ease(t,a,b)*(1-ease(t,c,d))}

// Both shots use a fresh idle timeline: no surviving rifle volleys,
// offhand releases or shoulder elevator tracks in this weapon family.
export function mountHeavy(fit,armor,frame){
 const {rig,clips}=fit;
 const idle=rig.animations.find(a=>a.name==='hover');
 for(const [name,label,duration,peak] of [['attack','중포 단발',1.35,.46],['beam','중포 · 관통 빔',1.75,.5]]){
  const clip=structuredClone(idle);
  clip.name=name;
  const time=Float32Array.from(clip.samplers[0].input,(_,i)=>duration*i/(clip.samplers[0].input.length-1));
  for(const s of clip.samplers)s.input=time;
  if(name==='beam')rig.animations.push(clip);
  else rig.animations[rig.animations.findIndex(a=>a.name===name)]=clip;
  clips[name]={label,duration,peak,shots:[peak],muzzle:bore};
 }
 return {rig,clips,parts:heavyCannon([...armor,...fit.parts],frame)};
}

function cycle(name,t){
 const beam=name==='beam',fire=beam||name==='attack',at=beam?.5:.46;
 // The trucks set first, then the torso settles onto the sight line.
 // Recoil propagates from arms to pelvis to wheels, in that order.
 const aim=fire?windowAt(t,.055,at-.105,.76,.99):0;
 const load=fire?windowAt(t,.025,at-.14,.755,.99):0;
 const brace=fire?windowAt(t,.012,at-.145,.755,.99):0;
 const kick=fire?windowAt(t,at,at+.028,at+.045,at+.208):0;
 const lift=fire?windowAt(t,at+.005,at+.061,at+.065,at+.224):0;
 const sink=fire?windowAt(t,at+.046,at+.136,at+.146,at+.275):0;
 const coast=Math.max(0,Math.min(1,(t-at-.018)/.157));
 const slide=fire?(1-(1-coast)**3)*(1-ease(t,at+.227,.995)):0;
 const run=name==='accelerate'?t*.5:name==='brake'?.5+t*.5:['boost','dash'].includes(name)?t:0;
 const drive=windowAt(run,.11,.28,.58,.79);
 const brake=windowAt(run,.58,.78,.78,1);
 const flinch=name==='hit'?windowAt(t,.12,.28,.32,.82):0;
 const fold=name==='down'?ease(t,.23,.92):0;
 return {beam,aim,load,brace,kick,lift,sink,slide,drive,brake,flinch,fold};
}

export function heavyStance(name,t,frame){
 const {load,brace,lift,sink,beam,slide}=cycle(name,t);
 // The heavy chassis has shorter thighs and larger wheel carriers.
 return {drop:(beam?22:19)*load-3.8*lift+4*sink,split:(frame==='heavy'?11:15)*brace,spread:10*brace,
  surge:7*load-9*lift-3*sink,roll:-(beam?33:26)*slide};
}

// Solve both arms together in waist space after ground/flight retargeting.
// The weapon is rigidly attached to the trigger grip for the whole clip.
export function poseHeavy({nodes,animations},frame,ground){
 const links=Object.fromEntries(nodes.map(n=>[n.name,new V(...(n.translation??[]))]));
 const rear=chain(links,'L',[.48,-1,-.52]);
 const front=chain(links,'R',[.56,-1,-.38]);
 const weight={light:.91,standard:1,heavy:1.2}[frame];
 for(const clip of animations){
  const tracks=Object.fromEntries(clip.channels.filter(c=>c.target.path==='rotation').map(c=>[nodes[c.target.node].name,clip.samplers[c.sampler].output]));
  const times=clip.samplers[0].input;
  if(!tracks.gripR){
   tracks.gripR=new Float32Array(times.length*4);
   const sampler=clip.samplers.push({input:times,output:tracks.gripR,interpolation:'LINEAR'})-1;
   clip.channels.push({target:{node:nodes.findIndex(n=>n.name==='gripR'),path:'rotation'},sampler});
  }
  const root=clip.samplers[clip.channels.find(c=>nodes[c.target.node].name==='Hull'&&c.target.path==='translation').sampler].output;
  times.forEach((time,i)=>{
   const t=time/times.at(-1);
   const {beam,aim,load,kick,lift,sink,slide,drive,brake,flinch,fold}=cycle(clip.name,t);
   const read=k=>new Q().fromArray(tracks[k],i*4).normalize();
   const write=(k,q)=>{
    const out=tracks[k];
    if(i&&new Q().fromArray(out,i*4-4).dot(q)<0)q=new Q(-q.x,-q.y,-q.z,-q.w);
    q.toArray(out,4*i);
   };
   const hull=read('Hull'),inv=hull.clone().invert();
   if(!ground){
    root[3*i+2]-=(beam?23:18)*slide+4*lift;
    root[3*i+1]+=3*lift-6*load-2.6*sink;
   }
   const recoil=kick*(beam?1.25:1)*(frame==='heavy'?.89:frame==='light'?1.09:1);
   const lean=.115+.37*load+.42*drive-.23*brake-.48*lift+.06*sink-.25*flinch+.33*fold;
   const torso=turn(lean,-.22-.218*aim-.055*drive+.08*flinch,.03*flinch);
   const axis=turn(.20*(1-aim)-.12*drive-.22*brake-.21*flinch+.1*fold-(beam?.027:.145)*kick,
    .52*(1-aim)-.19*drive+.14*flinch+.22*fold,.055*(1-aim));
   const gun=torso.clone().invert().multiply(axis);
   const offset=gripOffset(rear,gun,[0,.35,1]);
   const grip=new V(-11.5,frame==='heavy'?1:-2.5,20).multiplyScalar(weight);
   grip.y+=weight*(10*aim-3*lift+3*drive+4*brake+4*flinch+8*fold);
   grip.z+=1.6*load;
   grip.add(new V(0,0,-2.6*recoil).applyQuaternion(gun));
   const hand=grip.sub(offset);
   const support=new V(...handle).applyQuaternion(gun);
   constrain(hand,offset.clone().add(support),rear,front);
   write('waist',inv.multiply(torso));
   write('neck',torso.clone().invert().multiply(turn(.07+.055*drive-.04*aim-.1*flinch+.91*fold)));
   rear.place(hand,gun,write,offset);
   front.place(hand.clone().add(offset).add(support),gun,write);
  });
 }
}
