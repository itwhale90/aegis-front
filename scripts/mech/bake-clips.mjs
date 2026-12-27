// Bake the same absolute poses used in the browser without re-tessellating the GLB.
import {PropertyBinding} from '../../assets/three/three.module.min.js';
export function bakeClips({file,root,clips,sample,json=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)))}){
 const chunks=[file.subarray(28+file.readUInt32LE(12))];
 let offset=chunks[0].length;
 const tracks=[];
 for(const [index,node] of json.nodes.entries()){
  const o=root.getObjectByName(PropertyBinding.sanitizeNodeName(node.name));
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
   sample(root,name,i/frames);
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
 json.buffers[0].byteLength=offset;
 const data=Buffer.from(JSON.stringify(json));
 const size=Math.ceil(data.length/4)*4,header=Buffer.alloc(20+size+8,32);
 header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(header.length+offset,8);
 header.writeUInt32LE(size,12);header.write('JSON',16);data.copy(header,20);
 header.writeUInt32LE(offset,20+size);header.writeUInt32LE(0x004e4942,24+size);
 return Buffer.concat([header,...chunks]);
}
