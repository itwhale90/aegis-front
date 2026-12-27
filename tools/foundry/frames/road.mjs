import {Vector3} from '../../../assets/three/three.module.min.js';
import {roadDistance} from './dash.mjs';

// The test bench follows the hull. Move road seams by the same distance as
// the tread, projected through the live orthographic camera. No GLB scenery.
export function drawRoad(canvas,camera,t,scene){
 const axle=scene.getObjectByName('rollerDriveL');
 if(!axle)return;
 const ctx=canvas.getContext('2d'),size=canvas.width,v=new Vector3();
 // The two drive wheels have the same nominal radius. During a dash the
 // axle's height above the road is the scaled radius for either foot.
 const phase=roadDistance(t,axle.getWorldPosition(v).y/6)%36;
 const point=(x,z)=>{
  v.set(x,0,z).project(camera);
  return [(v.x+1)*size/2,(1-v.y)*size/2];
 };
 ctx.save();
 ctx.globalCompositeOperation='destination-over';
 const line=(x,z,u,w,color,width=1)=>{
  ctx.beginPath();ctx.moveTo(...point(x,z));ctx.lineTo(...point(u,w));
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
 };
 for(const side of [-1,1]){
  line(side*33,-86,side*33,86,'#80b8dc55');
  for(let i=-2;i<=2;i++){
   const z=i*36-phase;
   line(side*30,z,side*30,z+15,'#9ce5ff88',2);
   line(side*12,z,side*33,z,'#93c5eb40');
  }
 }
 ctx.restore();
}
