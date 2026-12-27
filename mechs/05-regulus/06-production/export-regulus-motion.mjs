import {bakeClips} from '../../../scripts/mech/bake-clips.mjs';
// Append standard glTF animation samplers to Blender's binary without
// retessellating the armour. Each channel is sampled from the live rig.
import {readFileSync,writeFileSync} from 'node:fs';
import {Color,PropertyBinding} from '../../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../../assets/three/GLTFLoader.js';
import {enamel,paint} from '../05-motion/ink.mjs';
import {clips,sampleRegulus} from '../05-motion/motion.mjs';
import {fitLanceGrip,setLanceRest} from '../05-motion/pose.mjs';
import {modelFile,revision} from './model-file.mjs';

const version=Number(process.argv[2]??revision);
if(![12,13,14,15].includes(version))throw Error('Expected 12, 13, 14 or 15');
const file=readFileSync(version===15?new URL('../../../test-output/regulus-equipped.glb',import.meta.url):modelFile(10));
const {scene:root}=await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer,'');
root.updateMatrixWorld(true);
const end=20+file.readUInt32LE(12),json=JSON.parse(file.toString('utf8',20,end));
const sources=json.nodes.map(n=>root.getObjectByName(PropertyBinding.sanitizeNodeName(n.name)));
if(sources.some(o=>!o)||new Set(sources).size!==sources.length)throw Error('Blender node name mismatch');
if(version===15){
 const mount=root.getObjectByName('lance');
 const glove=mount.parent.children.filter(o=>o.isMesh);
 setLanceRest(mount);
 fitLanceGrip(glove,true);
 for(const part of [mount,...glove]){
  json.nodes[sources.indexOf(part)].rotation=part.quaternion.toArray();
 }
}
const swatches=new Map();
for(const [index,node] of json.nodes.entries()){
 const o=sources[index];
 if(o.isMesh){
  const family=paint({o,gray:o.material});
  if(!swatches.has(family)){
   const light=['amber','core'].includes(family);
   const rgb=new Color(enamel[family][light?4:2]).toArray();
   const mat={name:family,pbrMetallicRoughness:{baseColorFactor:[...rgb,1],metallicFactor:.15,roughnessFactor:.64}};
   if(light)mat.emissiveFactor=rgb;
   swatches.set(family,json.materials.push(mat)-1);
  }
  for(const p of json.meshes[node.mesh].primitives)p.material=swatches.get(family);
 }
}
json.scenes[0].name='Regulus R'+version;
const destination=process.argv.includes('--verify')?new URL('../../../test-output/check-regulus.glb',import.meta.url):modelFile(version);
writeFileSync(destination,bakeClips({file,json,root,clips,sample:(...args)=>sampleRegulus(...args,false,version)}));
console.log(json.animations.map(a=>[a.name,a.channels.length]));
