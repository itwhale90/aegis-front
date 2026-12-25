// Orthographic rays through the projected lens, including both swept halves.
import {Vector3,Raycaster} from '../../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../../assets/three/GLTFLoader.js';
import {readFileSync} from 'node:fs';
import {modelFile} from './model-file.mjs';
export async function loadModel(){
 const file=modelFile();
 const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(file)).buffer,'');
 scene.updateMatrixWorld(true);return scene;
}
export function exposure(scene,angle,step=.1){
 const a=angle*Math.PI/180,ray=new Raycaster(),dir=new Vector3(-Math.sin(a),0,Math.cos(a)),right=new Vector3(Math.cos(a),0,Math.sin(a));
 const lens=[],objects=[],blocked={};
 scene.traverse(o=>{if(o.isMesh){objects.push(o);if(/^Armor_(Visor|LensCore)/.test(o.name))lens.push(o)}});
 let total=0,visible=0;
 for(let x=-19;x<19;x+=step)for(let y=84;y<96;y+=step){
  ray.set(new Vector3(0,y,0).addScaledVector(dir,150).addScaledVector(right,x),dir.clone().negate());
  if(!ray.intersectObjects(lens,false).length)continue;
  total++;
  const {object}=ray.intersectObjects(objects,false)[0];
  if(lens.includes(object))visible++;
  else blocked[object.name]=(blocked[object.name]??0)+1;
 }
 return {angle,total,visible,percent:Math.round(100*visible/total),blocked};
}
