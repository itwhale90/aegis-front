import {Box3,Vector3,OrthographicCamera} from '../../assets/three/three.module.min.js';

// Named sections include the pivot's descendants. Use projected vertices, not
// projected world bounding boxes, which inflate measurements at oblique angles.
export function measureSections(root,sections,yaw=0,tilt=0){
 const cam=new OrthographicCamera(),a=yaw*Math.PI/180,p=tilt*Math.PI/180;
 cam.position.set(-Math.sin(a)*Math.cos(p),Math.sin(p),Math.cos(a)*Math.cos(p)).multiplyScalar(200);
 cam.up.set(Math.sin(a)*Math.sin(p),Math.cos(p),-Math.cos(a)*Math.sin(p));
 cam.lookAt(0,0,0);cam.updateMatrixWorld(true);root.updateMatrixWorld(true);
 const boxes={},v=new Vector3();
 for(const [name,keys] of Object.entries(sections)){
  const box=new Box3();
  for(const key of keys){
   const node=key==='*'?root:root.getObjectByName(key);
   if(!node)throw Error('Missing section '+key);
   node.traverse(o=>{
    if(!o.isMesh||o.name.startsWith('Jet_'))return;
    const points=o.geometry.attributes.position;
    for(let i=0;i<points.count;i++){
     box.expandByPoint(v.fromBufferAttribute(points,i).applyMatrix4(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse));
    }
   });
  }
  if(box.isEmpty())throw Error('Empty section '+name);
  boxes[name]=box.getSize(new Vector3()).toArray();
 }
 return boxes;
}

export function assessRatios(root,plan){
 const sizes=measureSections(root,plan.sections,plan.yaw,plan.tilt);
 return plan.tests.map(([label,k,axis,other,otherAxis,min,max])=>{
  const value=100*sizes[k][axis]/sizes[other][otherAxis];
  return {label,percent:+value.toFixed(2),min,max,pass:value>=min&&value<=max};
 });
}
