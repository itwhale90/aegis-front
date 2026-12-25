import {segmentOf} from '../frame/humanoid-frame.mjs';

// Rigid local frames shared by the Blender exporter and the live pose solver.
export function sockets(m){
 const nodes={Head:m.head,Hull:m.trunk,Waist:m.waist,Hips:m.hips,Rifle:m.gun};
 for(const l of m.limbs){
  const suffix=l.s<0?'L':'R';
  for(const [key,node] of Object.entries({
   Shoulder:l.shoulder,Arm:segmentOf(l.upper),Elbow:l.fore,Cuff:segmentOf(l.fore),
   Hand:l.hand,Thigh:segmentOf(l.thigh),Knee:l.shin,Shin:segmentOf(l.shin),Boot:l.foot
  }))nodes[key+suffix]=node;
 }
 return nodes;
}

export function attachBlender(m,scene){
 const parts=Object.entries(sockets(m)).map(([key,target])=>{
  const part=scene.getObjectByName('Socket_'+key);
  if(!part||!part.children.length)throw Error('GLB 장착점 누락 '+key);
  return {part,target};
 });
 m.root.traverse(o=>{if(o.isMesh)o.visible=false});
 for(const {part,target} of parts){
  part.position.set(0,0,0);
  part.quaternion.identity();
  part.scale.setScalar(1);
  target.add(part);
 }
}
