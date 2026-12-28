import {Quaternion as Q,Vector3 as V,Euler,Color} from '../../../assets/three/three.module.min.js';
import {plate} from '../../../production/parts/kits/plate.mjs';

export const spectra=[
 {id:'roen',label:'로엔 공국 · 청록',beam:'#21efda',core:'#dbffff'},
 {id:'walter',label:'발테르 제국 · 진홍',beam:'#ff153e',core:'#ffdfcd'},
 {id:'black',label:'흑기사단 · 자적',beam:'#a31259',core:'#f69bff'}
];
const duration=1.45;
const ramp=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
const window=(a,b,c,d,t)=>ramp(a,b,t)*(1-ramp(c,d,t));
export function bladeTravel(t){
 const x=t*duration;
 // Integral of a linear spool-up, cruise and coast. Never reverse on recovery.
 const rise=(a,b)=>Math.max(0,x-a)**2/(2*(b-a))-Math.max(0,x-b)**2/(2*(b-a));
 return 720*(rise(.31,.45)-rise(.755,1.065));
}
export function bladeLoad(t,frame){
 const x=t*duration,wind=window(0,.24,.31,.46,x),drive=window(.31,.46,.73,.94,x),
   brake=window(.73,.94,.995,1.45,x),reach=window(.39,.55,.62,.775,x);
 // The heavy trucks already widen the stance by 16%. Respect the rear
 // knee's reach so the rear axle stays planted at full extension.
 const stride=frame==='heavy'?12:16;
 return {drop:9*wind+12*drive+11*brake+1.5*reach,split:8*wind+stride*drive-8*brake,
  spread:3*wind+3.5*drive+6*brake,surge:-2*wind+7*drive-4*brake,road:bladeTravel(t)};
}

// A split ceramic cuff, recessed charging slit and two jaws around each lens.
// Both visible blades telescope from sockets on the hand, never the camera.
export function mountBlades(fit,clips,id='roen',frame='standard'){
 const {rig}=fit,{beam,core}=spectra.find(s=>s.id===id);
 const parts=[],sample=fit.parts[0];
 for(const side of ['R','L']){
  const s=side==='R'?1:-1,parent=s===1?'bladeR':'weapon',edge='edge'+side;
  const node=rig.nodes.find(n=>n.name===parent);
  node.rotation=new Q().setFromEuler(new Euler(Math.PI/2,0,0)).toArray();
  node.translation=[s*4.6,1,0];
  node.children=[rig.nodes.push({name:edge,translation:[0,0,6],scale:[.001,.001,.001]})-1];
  function shell(name,tone,outline,w,mid=0,p=parent){
   const part={...sample,name:'Arc_'+name+side,parent:p,tone,sourceTone:sample.tone,
    ...plate(outline.map(([z,y])=>[s*(mid+w),y,z]),[2*w*s,0,0],.1)};
   if(tone==='plasma'||tone==='filament'){
    const rgb=new Color(tone==='plasma'?beam:core).toArray();
    part.material={name:tone,doubleSided:true,emissiveFactor:rgb,
     pbrMetallicRoughness:{baseColorFactor:[...rgb,1],metallicFactor:0,roughnessFactor:1}};
   }
   parts.push(part);
  }
  shell('Brace','mask',[[-9,-2],[-6,-3.6],[3,-3.6],[6,-2],[6,2],[3,3.6],[-6,3.6],[-9,1.8]],2.6,-.6);
  shell('Cowl','ivory',[[-9,-1],[-6,-3],[2,-3],[4,0],[2,3],[-6,3],[-9,1]],.98,2.1);
  shell('Slot','mask',[[-7,-1],[2,-1],[1,1],[-6,1]],.35,3.05);
  shell('Pulse','plasma',[[-5.8,-.58],[1,-.58],[.5,.58],[-5,.58]],.28,3.36);
  for(const k of [-1,1])shell('Prong'+(k>0?'A':'B'),'steel',[[1,3.6*k],[3,2*k],[8,2*k],[6,3.6*k]],2);
  shell('Lens','plasma',[[5,-2],[6.2,-2],[6.2,2],[5,2]],1.65);
  shell('Edge','plasma',[[0,-1.6],[6,-2.4],[29,-1.85],[38,0],[26,2.1],[4,2.45],[0,1.7]],.94,0,edge);
  shell('Line','filament',[[0,-.68],[6,-1.12],[27,-.9],[36,0],[25,1.05],[4,1.1],[0,.7]],1.09,0,edge);
 }
 fit.parts=parts;
 const clip=rig.animations.find(c=>c.name==='attack');
 const input=Float32Array.from({length:88},(_,i)=>i/60);
 // Initialize secondary tracks (pack fins, vents, etc.) from the idle pose.
 const idle=rig.animations.find(c=>c.name==='hover');
 clip.channels=structuredClone(idle.channels);
 clip.samplers=idle.samplers.map(({output,input:old})=>{
  const width=output.length/old.length;
  return {input,output:Float32Array.from({length:width*input.length},(_,i)=>output[i%width]),interpolation:'LINEAR'};
 });
 for(const side of ['R','L']){
  const output=new Float32Array(3*input.length);
  input.forEach((t,i)=>{
   const pulse=window(.12,.23,.235,.30,t),blade=window(.234,.3,1.01,1.105,t);
   const width=.001+({light:.93,standard:1,heavy:1.15}[frame])*(.99*blade+.61*pulse);
   output.set([width,width,.001+.041*pulse+.999*blade],i*3);
  });
  const sampler=clip.samplers.push({input,output,interpolation:'LINEAR'})-1;
  clip.channels.push({sampler,target:{node:rig.nodes.findIndex(n=>n.name==='edge'+side),path:'scale'}});
 }
 clips.attack={label:'고속 통과 베기 · F',duration,peak:.55/duration,cuts:[.55/duration],release:.70/duration,side:'R',beam};
 const solid=hex=>Array(5).fill(parseInt(hex.slice(1),16));
 return {plasma:solid(beam),filament:solid(core)};
}

// Angles are torso pitch, yaw and bank. Each pair of vectors gives the
// elbow direction and the continuation through the fist in travel space.
// F: in +Z travel the right blade reaches across the +X lane. Keep the
// off arm streaming aft and let translation carry the edge past the target.
const keys=[
 [.19,[22,6,2], [4,-10,-7],[3,-7,-10], [-5,-11,-5],[-4,-7,-9]],
 [.305,[36,9,4], [4,-8,-10],[3,-4,-13], [-5,-9,-8],[-4,-5,-12]],
 [.415,[46,6,3], [4,-7,-12],[5,-3,-14], [-4,-6,-12],[-3,-3,-14]],
 [.475,[43,-3,-2], [5,-10,-7],[12,-5,-4], [-4,-6,-12],[-3,-3,-14]],
 [.525,[39,-13,-6], [3,-12,-2],[11,-3,9], [-4,-6,-12],[-3,-3,-14]],
 [.55,[40,-15,-9], [2,-12,1],[11,-2,10], [-4,-6,-12],[-3,-3,-14]],
 [.6,[40,-14,-8], [2,-12,0],[12,-1,8], [-4,-6,-12],[-3,-3,-14]],
 [.675,[43,-6,-3], [4,-9,-8],[12,-2,-6], [-4,-6,-12],[-3,-3,-14]],
 [.755,[45,2,1], [4,-7,-11],[4,-3,-14], [-4,-6,-12],[-3,-3,-14]],
 [.81,[38,7,6], [5,-8,-10],[4,-3,-13], [-4,-7,-11],[-4,-4,-13]],
 [.945,[14,21,12], [6,-10,-7],[6,-5,-11], [-5,-9,-8],[-5,-6,-11]],
 [1.035,[11,17,9], [6,-11,-5],[6,-7,-9], [-5,-11,-6],[-5,-8,-8]],
 [1.18,[15,6,3], [5,-12,-3],[4,-9,-4], [-5,-12,-2],[-4,-9,-3]]
];
const orient=(a,b)=>new Q().setFromUnitVectors(a.normalize(),new V(...b).normalize());
const turn=([x,y,z])=>new Q().setFromEuler(new Euler(x*Math.PI/180,y*Math.PI/180,z*Math.PI/180,'YXZ'));

export function poseBlades(rig,ground){
 const clip=rig.animations.find(c=>c.name==='attack'),idle=rig.animations.find(c=>c.name==='hover');
 const tracks=c=>Object.fromEntries(c.channels.map(({target:{node,path},sampler})=>
  [rig.nodes[node].name+'/'+path,c.samplers[sampler].output]));
 const rest=tracks(idle),out=tracks(clip);
 const link=id=>new V(...rig.nodes.find(n=>n.name===id).translation);
 const start=id=>new Q().fromArray(rest[id+'/rotation']);
 const poses=keys.map(([x,angles,ur,fr,ul,fl])=>{
  const waist=turn(angles),pose={waist,neck:waist.clone().invert().multiply(turn([angles[0]*.13,angles[1]*.1,0]))};
  for(const [side,up,fore] of [['R',ur,fr],['L',ul,fl]]){
   const upper=orient(link('elbow'+side),up),lower=orient(new V(0,-1,0),fore);
   pose['shoulder'+side]=waist.clone().invert().multiply(upper);
   pose['elbow'+side]=upper.clone().invert().multiply(lower);
   pose['pauldron'+side]=start('pauldron'+side).slerp(pose['shoulder'+side],.32);
  }
  return [x,pose];
 });
 const home=Object.fromEntries(Object.keys(poses[0][1]).map(id=>[id,start(id)]));
 poses.unshift([0,home]);poses.push([duration,home]);
 function interpolate(id,t){
  const k=Math.max(1,poses.findIndex(([x])=>x>=t));
  const [a,before]=poses[k-1],[b,after]=poses[k];
  const f=(t-a)/(b-a);
  return before[id].clone().slerp(after[id],k===1||k===poses.length-1?ramp(0,1,f):f);
 }
 clip.samplers[0].input.forEach((t,i)=>{
  t=Math.min(t,duration);
  for(const id of Object.keys(home)){
   const q=interpolate(id,t),track=out[id+'/rotation'];
   // Round the corners of the swing over ~2 frames without pausing at
   // the contact keys. The two end poses remain exactly at idle.
   const h=Math.min(.032-.022*window(.465,.53,.57,.64,t),t,duration-t);
   if(h>0)q.slerp(interpolate(id,t-h).slerp(interpolate(id,t+h),.5),.5);
   q.normalize();
   if(i&&q.dot(new Q().fromArray(track,i*4-4))<0)q.set(-q.x,-q.y,-q.z,-q.w);
   q.toArray(track,i*4);
  }
  const boost=window(.3,.37,.745,.89,t);
  for(const side of ['R','L']){
   if(ground){
    const aim=orient(new V(0,-1,0),[side==='R'?.13:-.13,-.15,-1]);
    const rot=id=>new Q().fromArray(out[id+side+'/rotation'],i*4);
    for(const [pivot,nozzle,jet] of [['jetMount','nozzle','nozzle'],['knee','vector','vernier']]){
     const track=out[nozzle+side+'/rotation'];
     if(!track)continue;
     const exhaust=rot('hip').multiply(rot(pivot)).invert().multiply(aim);
     start(nozzle+side).slerp(exhaust,boost).toArray(track,i*4);
     out[jet+side+'/scale'].fill(.001+boost,3*i,3*i+3);
    }
   }else{
    const s=side==='R'?1:-1;
    const load=window(0,.25,.30,.37,t),bank=window(.745,.89,1.01,1.45,t);
    const pitch=20*load+42*boost+bank*8+s*(10*load+13*boost-14*bank);
    turn([pitch,0,s*(6*load+14*boost+10*bank)]).multiply(start('hip'+side)).toArray(out['hip'+side+'/rotation'],i*4);
    turn([10*load+13*boost+16*bank,0,0]).multiply(start('knee'+side)).toArray(out['knee'+side+'/rotation'],i*4);
    out['Hull/translation'][3*i+1]=rest['Hull/translation'][1]-6*load+2*boost-4*bank;
    for(let j=3*i;j<3*i+3;j++)out['nozzle'+side+'/scale'][j]=rest['nozzle'+side+'/scale'][j%3]*(1+boost);
   }
  }
 });
}
