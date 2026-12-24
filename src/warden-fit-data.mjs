import * as T from '../assets/three/three.module.min.js';
import {resizeFrame,poseFrame} from './humanoid-frame.mjs';

// Hand placed on art/warden/v/01-key.png (1086 × 1448). Hidden pivots are estimates.
export const ref={
 top:34,bottom:1372,cx:543,
 boxes:{head:[469,164,723,346],chest:[405,303,785,545]},
 points:{
  head:['정수리',588,164],chin:['턱',656,345],hips:['골반',546,624],
  shoulder0:['어깨 · 앞',344,359],fore0:['팔꿈치 · 앞',271,520],hand0:['손목 · 앞',208,687],
  shin0:['무릎 · 앞',360,883],toe0:['발끝 · 앞',168,1372],
  shoulder1:['어깨 · 뒤',761,385],fore1:['팔꿈치 · 뒤',733,521],hand1:['손목 · 뒤',765,696],
  shin1:['무릎 · 뒤',629,863],toe1:['발끝 · 뒤',609,1333],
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
export const fields=groups.flatMap(g=>g[1]);
export function preset(recommended=false){
 return Object.fromEntries(fields.map(f=>[f[0],f[recommended?5:4]]));
}
// Constrained fit against projected landmarks, keeping the original hover rig.
export const fitted={...preset(),width:81,height:78,depth:90,span:95,hull:112,waist:112,
 arm:95,leg:116,spread:2,sweep:1,barrel:82,yaw:30,pitch:4,dx:4,dy:-1};
export function restore(text){
 const data=JSON.parse(text);
 if(data?.version!==1||fields.some(([k,,min,max])=>!Number.isInteger(data.values?.[k])||data.values[k]<min||data.values[k]>max))throw Error('저장값을 확인해 주세요');
 return {...preset(),...Object.fromEntries(fields.map(([k])=>[k,data.values[k]]))};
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
 poseFrame(m,1,0,{spread:T.MathUtils.degToRad(v.spread),sweep:T.MathUtils.degToRad(v.sweep)});
}

// Measure projected vertices before outlines and user alignment. Local axes use model units.
export function measure(m,pitch){
 const basis=new T.Matrix4().makeRotationX(pitch*Math.PI/180);
 const bounds={},vec=new T.Vector3(),matrix=new T.Matrix4();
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
  }
 });
 const points={},pos=node=>node.getWorldPosition(new T.Vector3()).applyMatrix4(basis);
 const head=bounds.head;
 points.head=head.getCenter(new T.Vector3());points.head.y=head.max.y;
 points.chin=pos(m.head).add(new T.Vector3(0,0,.78*m.head.scale.z).applyQuaternion(m.root.quaternion).applyMatrix4(basis));
 points.chin.y=head.min.y;
 points.hips=pos(m.hips);points.muzzle=pos(m.muzzle);
 m.limbs.forEach((l,i)=>{
  for(const key of ['shoulder','fore','hand','shin'])points[key+i]=pos(l[key]);
  points['toe'+i]=bounds['foot'+i].getCenter(new T.Vector3());
  points['toe'+i].y=bounds['foot'+i].min.y;
  points['pod'+i]=bounds['pod'+i].getCenter(new T.Vector3());
 });
 return {bounds,points};
}
