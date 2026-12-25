import * as T from '../../assets/three/three.module.min.js';
import {poseHover,poseGroups} from '../frame/humanoid-hover.mjs';
import {resizeFrame} from '../frame/humanoid-frame.mjs';

// Hand placed on art/warden/v/01-key.png (1086 × 1448). Hidden pivots are estimates.
export const ref={
 top:34,bottom:1372,cx:543,
 boxes:{head:[469,164,723,346],chest:[405,303,785,545]},
 points:{
  head:['정수리',588,164],chin:['턱',656,345],hips:['골반',546,624],
  shoulder0:['어깨 · 앞',344,359],fore0:['팔꿈치 · 앞',271,520],hand0:['손목 · 앞',208,687],
  shin0:['무릎 · 앞',360,883],toe0:['발끝 · 앞',158,1372],
  shoulder1:['어깨 · 뒤',761,385],fore1:['팔꿈치 · 뒤',733,521],hand1:['손목 · 뒤',765,696],
  shin1:['무릎 · 뒤',629,863],toe1:['발끝 · 뒤',437,1333],
  muzzle:['총구',985,751],pod0:['부스터 · 앞',417,198],pod1:['부스터 · 뒤',695,202]
 }
};
export const groups=[
 ['체형',[
 ['width','머리 폭',60,120,100,80],['height','머리 높이',60,120,100,75],['depth','머리 깊이',60,125,100,85],
 ['span','어깨 간격',85,120,100,108],['hull','흉부 깊이',80,125,100,110],['waist','허리 길이',85,125,100,110],
 ['arm','팔 길이',95,118,100,100],['leg','다리 길이',90,125,100,100],['spread','팔 벌림',-6,22,0,10,'°'],['sweep','다리 후방',-8,28,0,12,'°'],['barrel','소총 길이',80,130,100,110]]],
 ['시점',[
 ['yaw','좌우 회전',-180,180,36,36,'°'],['pitch','내려보기',-15,45,5,5,'°'],
 ['dx','좌우 위치',-20,20,0,0],['dy','상하 위치',-20,20,0,0],['zoom','크기',75,125,100,100],
 ['outer','외곽선',0,6,2,2,'px'],['inner','부품 경계',0,3,2,2,'px']]]
];
const legacy=groups.flatMap(g=>g[1]);
groups.push(...poseGroups);
export const fields=groups.flatMap(g=>g[1]);
export function preset(recommended=false){
 return Object.fromEntries(fields.map(f=>[f[0],f[recommended?5:4]]));
}
// Constrained fit against projected landmarks, keeping the original hover rig.
export const fitted={...preset(),width:81,height:78,depth:90,span:95,hull:112,waist:112,
 arm:95,leg:116,spread:2,sweep:1,barrel:82,yaw:30,pitch:4,dx:4,dy:-1};
export const flight={...fitted,dx:3,dy:-2,lean:9,pelvis:5,neck:7,forward:17,nod:7,
 swing0:9,open0:12,flare0:12,bend0:7,swing1:3,open1:-8,flare1:-6,bend1:12,wrist1:-8,turn1:15,
 thigh0:6,abduct0:6,knee0:2,ankle0:13,toe0:-2,thigh1:10,abduct1:-2,knee1:25,ankle1:5,toe1:-23};
// The shared hover rig starts at -0.26 / +0.04 radians of hip roll.
// Offset those separately to leave approximately five degrees on each side.
export const balanced={...flight,yaw:0,pitch:0,dx:0,dy:0,lean:10,pelvis:7,forward:14,nod:6,
 open0:6,open1:6,flare0:5,flare1:3,swing0:1,swing1:7,bend0:4,bend1:6,turn1:4,wrist1:-5,
 abduct0:-10,abduct1:3,thigh0:1,thigh1:5,knee0:1,knee1:21,ankle0:15,ankle1:6,toe0:4,toe1:4};
export function restore(text){
 const data=JSON.parse(text);
 const schema=data?.version===1?legacy:fields;
 if(![1,2].includes(data?.version)||schema.some(([k,,min,max])=>!Number.isInteger(data.values?.[k])||data.values[k]<min||data.values[k]>max))throw Error('저장값을 확인해 주세요');
 return {...preset(),...Object.fromEntries(schema.map(([k])=>[k,data.values[k]]))};
}
export function fitPose(m,v){
 resizeFrame(m,{arm:m.base.arm*v.arm/100,leg:m.base.leg*v.leg/100,span:m.base.span*v.span/100,depth:m.base.depth*v.hull/100});
 m.head.scale.set(v.width/100,v.height/100,v.depth/100);
 // Keep the original neck attached when scaling the helmet.
 const neck=m.head.getObjectByName('Neck');
 if(neck)neck.scale.set(1,1,1).divide(m.head.scale);
 m.chest.position.y=1.05*v.waist/100;
 m.waist.scale.y=v.waist/100;
 m.gun.scale.z=v.barrel/100;
 m.root.rotation.y=T.MathUtils.degToRad(v.yaw);
 poseHover(m,v);
}

// Measure projected vertices before outlines and user alignment. Local axes use model units.
export function measure(m,pitch){
 const basis=new T.Matrix4().makeRotationX(pitch*Math.PI/180);
 const tips={},bounds={},vec=new T.Vector3(),matrix=new T.Matrix4();
 const include=(id)=>{(bounds[id]??=new T.Box3()).expandByPoint(vec)};
 m.root.traverseVisible(o=>{
  if(!o.isMesh)return;
  const name=o.userData.name??o.name;
  const tag=o.parent.name==='Socket_Head'&&!/Neck|Center fin/.test(name)?'head':
   /^(Chest shell|Sternum wedge|Vent frame|Status strip|Shoulder bridge)/.test(name)?'chest':
   name.startsWith('Pointed foot')?'foot'+Number(o.parent.name.endsWith('R')):
   /^Emitter\.00[13]$/.test(name)?'pod'+Number(name.endsWith('3')):null;
  matrix.multiplyMatrices(basis,o.matrixWorld);
  const attr=o.geometry.attributes.position;
  for(let i=0;i<attr.count;i++){
   vec.fromBufferAttribute(attr,i).applyMatrix4(matrix);
   include('body');if(tag)include(tag);
   // Warden X boot nose vertices are in the last local Z section.
   if(tag?.startsWith('foot')&&attr.getZ(i)>.76){
    const tip=tips[tag]??={sum:new T.Vector3(),count:0};
    tip.sum.add(vec);tip.count++;
   }
  }
 });
 const points={},pos=node=>node.getWorldPosition(new T.Vector3()).applyMatrix4(basis);
 const head=bounds.head;
 points.head=head.getCenter(new T.Vector3());points.head.y=head.max.y;
 points.chin=new T.Vector3(0,-.3,.78).applyMatrix4(m.head.matrixWorld).applyMatrix4(basis);
 points.chin.y=head.min.y;
 points.hips=pos(m.hips);points.muzzle=pos(m.muzzle);
 m.limbs.forEach((l,i)=>{
  for(const key of ['shoulder','fore','hand','shin'])points[key+i]=pos(l[key]);
  const tip=tips['foot'+i];
  points['toe'+i]=tip?tip.sum.divideScalar(tip.count):bounds['foot'+i].getCenter(new T.Vector3());
  points['pod'+i]=bounds['pod'+i].getCenter(new T.Vector3());
 });
 return {bounds,points};
}
