import * as T from '../../assets/three/three.module.min.js';
import {poseFrame} from './humanoid-frame.mjs';

const angle=(id,label,min,max,unit='°')=>[id,label,min,max,0,0,unit];
const sides=['주먹 쪽','소총 쪽'];
export const poseGroups=[
 ['상체',[angle('lean','상체 숙임',-10,30),angle('pelvis','골반 기울기',-15,25),
   angle('neck','목 높이',-5,18,'%'),angle('forward','머리 전진',-10,30,'%'),angle('nod','고개 숙임',-15,25)]],
 ['팔',sides.flatMap((_,i)=>[
   angle('swing'+i,'어깨 전방',-25,30),angle('open'+i,'어깨 벌림',-18,35),
   angle('flare'+i,'팔꿈치 벌림',-20,25),angle('bend'+i,'팔꿈치 굽힘',-25,45),
   angle('wrist'+i,i?'총구 내림':'손목 굽힘',-35,35),
   angle('turn'+i,i?'총구 좌우':'손목 좌우',-35,35)])],
 ['다리',sides.flatMap((_,i)=>[
   angle('thigh'+i,'허벅지 전방',-35,35),angle('abduct'+i,'다리 벌림',-15,25),
   angle('knee'+i,'무릎 굽힘',-25,45),angle('ankle'+i,'발끝 내림',-30,45),
   angle('toe'+i,'발끝 바깥',-30,45)])]
];
export {sides};
const rad=T.MathUtils.degToRad;
export function poseHover(m,v){
 const {gun,hips,head,chest}=m;
 // Start each edit from the same IK solution, including after a rifle rotation.
 gun.rotation.set(0,0,0);
 poseFrame(m,1,0,{spread:rad(v.spread),sweep:rad(v.sweep)});
 hips.rotation.x=rad(v.pelvis);
 chest.rotation.x+=rad(v.lean-v.pelvis);
 head.position.set(0,1.01+v.neck/100,.19+v.forward/100);
 head.rotation.x+=rad(v.nod-v.lean);
 for(const [i,l] of m.limbs.entries()){
  const {shoulder,upper,fore,hand,thigh,shin,foot,s}=l;
  shoulder.rotation.set(-rad(v['swing'+i]),0,s*rad(v['open'+i]));
  fore.rotateX(-rad(v['bend'+i]));
  fore.rotateZ(s*rad(v['flare'+i]));
  thigh.rotation.x-=rad(v['thigh'+i]);
  thigh.rotation.z+=s*rad(v['abduct'+i]);
  shin.rotation.x+=rad(v['knee'+i]);
  foot.rotation.set(.65+rad(v['ankle'+i]),s*rad(v['toe'+i]),0);
  // Keep the grip centered on the wrist in chest space, even with a scaled barrel.
  const q=shoulder.quaternion.clone().multiply(upper.quaternion);
  if(i===1){
   gun.position.copy(hand.position).applyQuaternion(fore.quaternion).add(fore.position)
    .applyQuaternion(q).add(shoulder.position);
   gun.rotation.set(.24+rad(v.wrist1),rad(v.turn1),0,'YXZ');
  }
  hand.quaternion.copy(q.multiply(fore.quaternion).invert());
  if(i===1)hand.quaternion.multiply(gun.quaternion);
  else {hand.rotateX(rad(v.wrist0));hand.rotateY(rad(v.turn0))}
 }
 m.root.updateMatrixWorld(true);
}
