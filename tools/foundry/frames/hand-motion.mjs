import {handParts} from '../../../production/parts/kits/heron-d/hands.mjs';

export function gripPose(weapon,side){
 if(weapon==='rifle'||weapon==='cannon')return side==='L'?'H03':weapon==='rifle'?'H01':'H05';
 if(weapon==='spire')return side==='L'?'H03':'H01';
 if(weapon==='lance')return side==='L'?'H05':'H01';
 if(weapon==='shield')return side==='R'?'H05':'H02';
 if(weapon==='blades')return 'H02';
 if(weapon==='twinShields')return 'H05';
 return 'H01';
}

export function glove(kit,side,weapon,frame){
 const pose=gripPose(weapon,side),support=weapon==='rifle'&&side==='R';
 const scale={light:.92,standard:1,heavy:1.1}[frame];
 // Keep grip sockets fixed and preserve the gap to the magazine.
 const axial=pose==='H05'&&(weapon==='lance'||weapon==='twinShields');
 const radius={rifle:2.5,spire:2.5,cannon:2,shield:1.9,lance:1.85,twinShields:1.65}[weapon];
 const clearance=(radius??0)*(axial?({light:.94,standard:1,heavy:1.06}[frame]):1)/scale;
 const at=key=>handParts(kit.handStyle,key,side,clearance).map(part=>{
  // The shaft and twin handles run along local Z. Keep the swivel seated.
  if(axial&&!/_(Swivel|Lock)$/.test(part.name)){
   for(const values of [part.positions,part.normals])for(let i=0;i<values.length;i+=3){
    const y=values[i+1];values[i+1]=values[i+2];values[i+2]=-y;
   }
  }
  part.positions=part.positions.map(n=>n*scale);
  return part;
 });
 const end=support?at('H04'):null;
 return at(pose).map((p,i)=>({...p,material:kit.modules['hand'+side][0].material,
  support:end&&/^Hand3_(Digit|Thumb|Tip)/.test(p.name)?end[i]:null}));
}

function center(p){
 const v=[0,0,0];
 p.positions.forEach((x,i)=>v[i%3]+=x);
 return v.map(x=>x*3/p.positions.length);
}

// Bake each rigid phalanx in grip-local space. No camera-dependent hand swaps.
export function bakeHands(rig,parts){
 const moving=parts.filter(p=>p.support);
 if(!moving.length)return;
 const wrist=rig.nodes.find(n=>n.name==='gripR');
 for(const part of moving){
  const start=center(part),finish=center(part.support),delta=part.support.angle-part.angle;
  const name='Support_'+part.name;
  const node=rig.nodes.push({name,translation:start})-1;
  (wrist.children??=[]).push(node);
  part.parent=name;
  part.positions=part.positions.map((v,i)=>v-start[i%3]);
  for(const clip of rig.animations){
   if(!['attack','rollingShot'].includes(clip.name))continue;
   const duration=Math.max(...clip.samplers.map(s=>s.input.at(-1)));
   const times=[0,.012,.054,.0965,.139,.181,.70,.762,.8235,.885,.947,1];
   const input=Float32Array.from(times,t=>duration*t);
   const blend=[0,0,.15625,.5,.84375,1,1,.84375,.5,.15625,0,0];
   function track(path,values){
    const sampler=clip.samplers.push({input,output:Float32Array.from(values),interpolation:'LINEAR'})-1;
    clip.channels.push({sampler,target:{node,path}});
   }
   track('translation',blend.flatMap(f=>start.map((v,i)=>v+f*(finish[i]-v))));
   track('rotation',blend.flatMap(f=>[0,Math.sin(f*delta/2),0,Math.cos(f*delta/2)]));
  }
 }
}
