import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Raycaster} from '../assets/three/three.module.min.js';
import {loadModel,exposure} from '../scripts/regulus-visibility.mjs';
import {setRegulusPose} from '../src/regulus-pose.mjs';

const [r8,r9]=await Promise.all(['r8','r9'].map(loadModel));
const at=(root,name)=>root.getObjectByName(name).getWorldPosition(new Vector3());
test('레귤루스 R9 · 눈 크기는 줄이되 양쪽 사선·측면에서 렌즈가 드러난다',()=>{
 for(const angle of [0,35,-35,60,-60,90,-90]){
  const {total,visible}=exposure(r9,angle,.2);
  assert.ok(visible/total>(Math.abs(angle)===60 ? .86 : .97),String(angle));
  if(!angle){
   const ratio=visible/exposure(r8,angle,.2).visible;
   assert.ok(ratio>.8&&ratio<.91);
  }
 }
});

test('레귤루스 R9 · 손잡이는 손에 고정되고 자세가 바뀌어도 창대 중심과 둘레가 몸을 관통하지 않는다',()=>{
 const tip=r9.getObjectByName('Lance_Head'),pos=tip.geometry.attributes.position;
 const objects=[];
 r9.traverse(o=>{
  if(o.isMesh&&!o.name.startsWith('Lance_')&&o.parent.name!=='gripL')objects.push(o);
 });
 for(const hover of [true,false]){
  setRegulusPose(r9,hover);
  r9.updateMatrixWorld(true);
  const start=at(r9,'gripL');
  assert.ok(start.distanceTo(at(r9,'lance'))<.0001);
  let end=start;
  for(let i=0;i<pos.count;i++){
   const v=tip.localToWorld(new Vector3().fromBufferAttribute(pos,i));
   if(v.distanceTo(start)>end.distanceTo(start))end=v;
  }
  const dir=end.clone().sub(start).normalize();
  const right=dir.clone().cross(new Vector3(0,1,0)).normalize(),up=dir.clone().cross(right);
  assert.ok(end.y<start.y-25&&end.z>start.z+35);
  for(let i=0;i<=8;i++){
   const a=i*Math.PI/4,radius=i===8?0:1.5;
   const from=start.clone().addScaledVector(right,radius*Math.cos(a)).addScaledVector(up,radius*Math.sin(a));
   const ray=new Raycaster(from,dir,5,end.distanceTo(start));
   assert.deepEqual(ray.intersectObjects(objects,false).map(h=>h.object.name),[]);
  }
 }
 r8.traverse(o=>{
  if(!o.isMesh&&o.name&&o!==r8)assert.ok(at(r8,o.name).distanceTo(at(r9,o.name))<.0001,o.name);
 });
});
