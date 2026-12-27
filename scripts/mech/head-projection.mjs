// Compare projected uninked surfaces with landmarks on a single source image.
// Measure before adding pixel outlines. Ornaments and weapon/effect meshes are
// not part of the crown-to-sole denominator. No screen-space deformation.
import {Box3,OrthographicCamera,Vector3,MathUtils} from '../../assets/three/three.module.min.js';

export function measureHead(root,{yaw,pitch,parts,feet,source}){
 const a=-MathUtils.degToRad(yaw),b=MathUtils.degToRad(pitch);
 const cam=new OrthographicCamera();
 cam.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b));
 cam.lookAt(0,0,0);
 cam.updateMatrixWorld(true);
 root.updateMatrixWorld(true);
 const boxes={};
 for(const [name,match] of Object.entries({...parts,feet})){
  const box=boxes[name]=new Box3(),v=new Vector3();
  root.traverse(o=>{
   if(!o.isMesh||!match(o))return;
   const points=o.geometry.attributes.position;
   for(let i=0;i<points.count;i++){
    v.fromBufferAttribute(points,i).applyMatrix4(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
    box.expandByPoint(v);
   }
  });
  if(box.isEmpty())throw Error('Missing projected geometry for '+name);
 }
 const height=boxes.head.max.y-boxes.feet.min.y;
 const pixels=source.sole-source.head[1];
 if(!(pixels>0&&height>0))throw Error('Invalid head or sole landmarks');
 const ratios={},failures=[];
 for(const name of Object.keys(parts)){
  const [x,y,r,d]=source[name];
  const dim=boxes[name].getSize(new Vector3());
  for(const [axis,value,expected] of [['width',dim.x,r-x],['height',dim.y,d-y]]){
   const ref=100*expected/pixels,model=100*value/height,key=name+'.'+axis;
   ratios[key]={ref,model};
   if(!Number.isFinite(ref)||Math.abs(ref-model)>source.tolerancePP)failures.push(key);
  }
 }
 // Optional square source framing. Sample once at the reference pose, never
 // auto-fit the camera on animation frames or individual rotation angles.
 let framing;
 if(source.size){
  const span=height*source.size/pixels;
  const focus=(boxes.head.max.y-span*(.5-source.head[1]/source.size))/Math.cos(b);
  if(!Number.isFinite(focus)||Math.abs(Math.cos(b))<.01)throw Error('Invalid reference pitch');
  framing=[span,focus];
 }
 return {height,ratios,failures,framing};
}
