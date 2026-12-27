import {Vector3,Matrix3,Matrix4,Quaternion} from '../../../../assets/three/three.module.min.js';

const child={shoulder:'elbow',elbow:'wrist',wrist:'grip',hip:'knee',knee:'ankle'};
const vector=xyz=>new Vector3(...xyz);
const diagonal=(x,y,z)=>new Matrix3().set(x,0,0,0,y,0,0,0,z);
export const localLinks=nodes=>Object.fromEntries(nodes.map(n=>[n.name,n.translation??[0,0,0]]));

// Rotate into the destination link's neutral basis, extending along the bone
// only. In particular the heavy forearm points forward, not straight down.
function segment(source,target,width){
 const a=vector(source),b=vector(target),length=b.length()/a.length();
 if(!Number.isFinite(length)||length<=0)throw Error('관절 길이 확인');
 a.normalize();b.normalize();
 const align=new Quaternion().setFromUnitVectors(a,b);
 const rotation=new Matrix3().setFromMatrix4(new Matrix4().makeRotationFromQuaternion(align));
 const stretch=diagonal(width,width,width);
 const axis=a.toArray();
 for(let i=0;i<9;i++)stretch.elements[i]+=(length-width)*axis[i%3]*axis[Math.floor(i/3)];
 return rotation.multiply(stretch);
}

// Width is independent of reach. Leave room at the grip for a rifle stock
// and at the hip for the nozzle links. All left/right reflections live in
// the source mesh, never in a node's scale.
const profiles={
 light:{arm:.89,hand:.88,leg:.88,belt:.93,foot:.87},
 standard:{arm:1,hand:1,leg:1,belt:1,foot:1},
 heavy:{arm:1.29,hand:1.24,leg:1.24,belt:1.35,foot:1.29}
};
export function basis(parent,source,target,frame,id){
 const side=parent.at(-1),link=parent.slice(0,-1),end=child[link]+side;
 const {arm,hand,leg,belt,foot}=profiles[frame];
 const offset=new Vector3();
 const bulky=id==='crag'||id==='rampart';
 let matrix;
 if(parent==='Hull'){
  const w=bulky?belt*.91:belt;
  matrix=diagonal(w,frame==='heavy'?1.04:1,frame==='heavy'?1.08:.97);
  offset.y=target.hipL[1]-source.hipL[1]*matrix.elements[4];
 }else if(link==='ankle'){
  const height=target.hipL[1]+target.kneeL[1]+target.ankleL[1];
  matrix=diagonal(foot,height/11,.6+.4*foot);
 }else if(link==='grip'){
  const size=hand*(id==='crag'&&side==='L'?.72:1);
  // The rifle magazine starts at +5.36 U from the grip. Reserve that
  // depth on both fists, including unarmed previews and the heavy frame.
  matrix=diagonal(size,size,Math.min(size,id==='crag'&&side==='L'?.62:1));
 }else{
  if(!child[link])throw Error('사지 장착점 확인 '+parent);
  let width=link==='hip'||link==='knee'?leg:arm;
  if(bulky&&link==='hip')width*=.92;
  if(id==='crag'&&side==='L'&&link==='elbow')width*=.86;
  matrix=segment(source[end],target[end],width);
 }
 return {matrix,offset,normal:matrix.clone().invert().transpose()};
}

export function fitLimbs(parts,source,target,frame,id){
 const bases=new Map(),v=new Vector3();
 return parts.map(p=>{
  if(!bases.has(p.parent))bases.set(p.parent,basis(p.parent,source,target,frame,id));
  const {matrix,offset,normal}=bases.get(p.parent);
  const positions=p.positions.slice(),normals=p.normals.slice();
  for(let i=0;i<positions.length;i+=3){
   v.fromArray(positions,i).applyMatrix3(matrix).add(offset).toArray(positions,i);
   v.fromArray(normals,i).applyMatrix3(normal).normalize().toArray(normals,i);
  }
  return {...p,positions,normals};
 });
}
