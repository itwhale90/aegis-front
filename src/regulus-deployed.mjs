import * as T from '../assets/three/three.module.min.js';
import {GLTFLoader} from '../assets/three/GLTFLoader.js';
import {inkPass} from './regulus-ink.mjs';
import {effects} from './regulus-effects.mjs';
import {finishEffects} from './regulus-finish.mjs';
import {sortieRig,pixelScale} from './regulus-sortie.mjs';

const size=240;
export const rigOffset=29;
export async function deployed(cell){
 const root=(await new GLTFLoader().loadAsync('art/regulus/regulus-r10.glb')).scene;
 const renderer=new T.WebGLRenderer({alpha:true,antialias:false});
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,700);
 const key=new T.DirectionalLight(),rim=new T.DirectionalLight();
 key.position.set(-3,6,4);rim.position.set(2,4,-4);
 scene.add(root);renderer.setSize(size,size,false);
 const meshes=[],jets=[];
 root.traverse(o=>{
  if(o.isMesh)meshes.push({o,gray:o.material});
  if(o.name.startsWith('Jet_'))jets.push(o);
 });
 const ink=inkPass(meshes,key,rim,true),rig=sortieRig(root,cell);
 const at=name=>root.getObjectByName(name).getWorldPosition(new T.Vector3());
 const half=size/2/pixelScale;
 Object.assign(camera,{left:-half,right:half,top:half,bottom:-half});
 camera.updateProjectionMatrix();
 const project=v=>{
  const p=v.clone().project(camera);
  return [Math.round((1+p.x)*size/2),Math.round((1-p.y)*size/2)];
 };
 const layer=parent=>{
  const obj=document.createElementNS('http://www.w3.org/2000/svg','foreignObject');
  for(const [key,value] of Object.entries({x:-size/2,y:-size/2-rigOffset,width:size,height:size}))obj.setAttribute(key,value);
  const c=document.createElement('canvas');c.width=c.height=size;
  obj.append(c);parent.append(obj);
  return c.getContext('2d');
 };
 let body,flash;
 function attach(unit,overlay){
  const old=unit.querySelector('.grounded-sprite');
  old.replaceChildren();old.removeAttribute('transform');
  body=layer(old);flash=layer(overlay);
 }
 function draw(f,heading,pitch,fx){
  const a=heading+f.turn;
  const z=f.state.z??0;
  // Project from exactly the same ground basis and pitch as the escorts.
  camera.position.set(-Math.sin(a)*Math.cos(pitch),Math.sin(pitch),Math.cos(a)*Math.cos(pitch))
   .multiplyScalar(200).add(new T.Vector3(0,rig.height,z));
  camera.lookAt(0,rig.height,z);camera.updateMatrixWorld(true);
  for(const jet of jets)jet.visible=fx;
  ink(renderer,scene,camera,body,size);
  flash.clearRect(0,0,size,size);
  if(fx){
   const contact=rig.contact(f);
   effects(body,f.id,f.phase,f.state,project,at,root,pixelScale,contact,rig.trail(f));
   finishEffects(body,f.phase,f.state,project,at,root,pixelScale,contact);
   // Keep the actual hit visible when the target is closer to the camera.
   if(f.after>=0&&f.after<.26){
    const [x,y]=project(contact);
    const power=1-Math.max(0,f.after-rig.hold)/.19;
    flash.save();flash.translate(x,y);flash.globalAlpha=power;
    for(let i=0;i<10;i++){
     flash.rotate(Math.PI/5);
     const r=(i%2?13:23)*(1+.4*(1-power));
     flash.fillStyle=i%2?'#ffdf71':'#fffbe1';
     flash.beginPath();flash.moveTo(-2,0);flash.lineTo(0,r);flash.lineTo(2,0);flash.fill();
    }
    flash.restore();
   }
  }
 }
 return {attach,draw,frame:rig.frame,hold:rig.hold};
}
