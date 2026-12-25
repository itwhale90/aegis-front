// Append standard glTF animation samplers to Blender's binary without
// retessellating the armour. Each channel is sampled from the live rig.
import {readFileSync,writeFileSync} from 'node:fs';
import {Color,PropertyBinding} from '../assets/three/three.module.min.js';
import {GLTFLoader} from '../assets/three/GLTFLoader.js';
import {enamel,paint} from '../src/regulus-ink.mjs';
import {clips,sampleRegulus} from '../src/regulus-motion.mjs';
import {fitLanceGrip,setLanceRest} from '../src/regulus-pose.mjs';

const version=Number(process.argv[2]??12);
if(![12,13,14,15].includes(version))throw Error('Expected 12, 13, 14 or 15');
const path=id=>new URL('../art/regulus/regulus-'+id+'.glb',import.meta.url);
const file=readFileSync(version===15?new URL('../test-output/regulus-equipped.glb',import.meta.url):path('r10'));
const {scene:root}=await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer,'');
root.updateMatrixWorld(true);
const end=20+file.readUInt32LE(12),json=JSON.parse(file.toString('utf8',20,end));
const chunks=[file.subarray(end+8)];
let offset=chunks[0].length;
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
const tracks=[];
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
 if(o.isMesh&&!o.name.startsWith('Jet_'))continue;
 if(node.matrix)throw Error('Expected TRS '+o.name);
 for(const [path,prop] of [['rotation','quaternion'],['translation','position'],['scale','scale']]){
  tracks.push({index,path,ref:o[prop],initial:o[prop].toArray()});
 }
}
function append(values,width){
 const bytes=Buffer.from(Float32Array.from(values).buffer);
 const view=json.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length})-1;
 offset+=bytes.length;chunks.push(bytes);
 const a={bufferView:view,componentType:5126,count:values.length/width,type:width===1?'SCALAR':'VEC'+width};
 if(width===1){a.min=[0];a.max=[Math.fround(values.at(-1))]}
 return json.accessors.push(a)-1;
}
json.animations=[];
for(const [name,{duration}] of Object.entries(clips)){
 const frames=Math.round(duration*60);
 const seconds=Array.from({length:frames+1},(_,i)=>duration*i/frames);
 const input=append(seconds,1);
 const anim={name,samplers:[],channels:[]};
 const samples=tracks.map(()=>[]);
 for(let i=0;i<=frames;i++){
  sampleRegulus(root,name,i/frames,false,version);
  tracks.forEach(({ref},j)=>samples[j].push(...ref.toArray()));
 }
 tracks.forEach(({index,path,initial},i)=>{
  const values=samples[i],width=initial.length;
  if(values.every((v,j)=>Math.abs(v-initial[j%width])<1e-7))return;
  const output=append(values,width);
  const sampler=anim.samplers.push({input,output,interpolation:'LINEAR'})-1;
  anim.channels.push({sampler,target:{node:index,path}});
 });
 json.animations.push(anim);
}
json.scenes[0].name='Regulus R'+version;
json.buffers[0].byteLength=offset;
const data=Buffer.from(JSON.stringify(json));
const size=Math.ceil(data.length/4)*4,header=Buffer.alloc(20+size+8,32);
header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(header.length+offset,8);
header.writeUInt32LE(size,12);header.write('JSON',16);data.copy(header,20);
header.writeUInt32LE(offset,20+size);header.writeUInt32LE(0x004e4942,24+size);
writeFileSync(path('r'+version),Buffer.concat([header,...chunks]));
console.log(json.animations.map(a=>[a.name,a.channels.length]));
