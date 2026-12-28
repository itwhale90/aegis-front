// Deliberately narrow GLB 2.0 codec for the rigid Velka skeleton and its
// joint-local triangle parts. No renderer, DOM, Node, or glTF exporter needed.
const MAGIC=0x46546c67, JSON_CHUNK=0x4e4f534a, BIN=0x004e4942;
const components={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array};
const widths={SCALAR:1,VEC3:3,VEC4:4,MAT4:16};
const align=n=>Math.ceil(n/4)*4;
function check(ok,message){
 if(!ok)throw Error('Foundry GLB · '+message);
}

export function unpack(bytes){
 const view=ArrayBuffer.isView(bytes)?new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength):new DataView(bytes);
 const word=i=>view.getUint32(i,true);
 check(word(0)===MAGIC&&word(4)===2&&word(8)===view.byteLength&&word(16)===JSON_CHUNK,'header');
 const end=20+word(12);
 const g=JSON.parse(new TextDecoder().decode(new Uint8Array(view.buffer,view.byteOffset+20,word(12))));
 check(!g.skins?.length&&!g.textures?.length&&!g.extensionsRequired?.length,'expected rigid, untextured model');
 if(end<view.byteLength)check(word(end+4)===BIN&&end+8+word(end)===view.byteLength,'binary chunk');
 const cache=new Map();
 function read(i,type){
  const a=g.accessors[i],v=g.bufferViews[a.bufferView],Ctor=components[a.componentType];
  check(Ctor&&a.type===type&&!a.sparse&&!a.normalized&&!v.buffer&&!v.byteStride,'unsupported accessor '+i);
  if(!cache.has(i)){
   const start=end+8+(v.byteOffset??0)+(a.byteOffset??0),length=a.count*widths[type]*Ctor.BYTES_PER_ELEMENT;
   check(start+length<=view.byteLength&&length+(a.byteOffset??0)<=v.byteLength,'accessor range '+i);
   const raw=new Uint8Array(view.buffer,view.byteOffset+start,length);
   // Own the data even when bytes is a subarray of a pooled Node Buffer.
   cache.set(i,new Ctor(raw.slice().buffer));
  }
  return cache.get(i);
 }
 const parents=[],remap=[],nodes=[],parts=[],animations=g.animations??[];
 const animated=new Set(animations.flatMap(a=>a.channels.map(c=>c.target.node)));
 // Keep the pivot even on a moving mesh. Its geometry then becomes a rigid
 // child. No track can ever be retargeted to a merged neighbour.
 g.nodes.forEach((n,i)=>{
  for(const child of n.children??[])parents[child]=i;
  if(n.mesh!=null&&!animated.has(i)&&!n.matrix&&!n.translation&&!n.rotation&&!n.scale&&!n.children?.length)return;
  remap[i]=nodes.length;
  const joint={...n};
  delete joint.mesh;
  nodes.push(joint);
 });
 for(const joint of nodes){
  if(!joint.children)continue;
  joint.children=joint.children.map(i=>remap[i]).filter(i=>i!=null);
  if(!joint.children.length)delete joint.children;
 }
 g.nodes.forEach((n,i)=>{
  if(n.mesh==null)return;
  const mesh=g.meshes[n.mesh],p=mesh.primitives[0];
  check(mesh.primitives.length===1&&(p.mode??4)===4&&!p.targets&&Object.keys(p.attributes).length===2,'expected POSITION/NORMAL triangles '+n.name);
  const material=g.materials[p.material],pivot=remap[i]!=null;
  const parent=pivot?n.name:g.nodes[parents[i]]?.name;
  check(parent&&material?.name,'missing joint or material '+n.name);
  parts.push({name:pivot?n.name+'_surface':n.name,parent,tone:material.name,material:structuredClone(material),
   positions:read(p.attributes.POSITION,'VEC3').slice(),normals:read(p.attributes.NORMAL,'VEC3').slice(),
   indices:read(p.indices,'SCALAR').slice()});
 });
 for(const a of animations){
  const types=[];
  for(const {target,sampler} of a.channels){
   check(['translation','rotation','scale'].includes(target.path),'animation path');
   types[sampler]=target.path==='rotation'?'VEC4':'VEC3';
   target.node=remap[target.node];
  }
  a.samplers=a.samplers.map((s,i)=>({...s,input:read(s.input,'SCALAR'),output:read(s.output,types[i])}));
 }
 const scenes=g.scenes.map(s=>({...s,nodes:s.nodes.map(i=>remap[i])}));
 return {nodes,scenes,scene:g.scene??0,animations,parts};
}

// The engine locates jet meshes by name and scans the pieces beneath each
// ankle for foot planting. Never merge either into unrelated hard surfaces.
function groupParts(parts,materials,merge){
 const groups=new Map(),tones=new Map();
 for(const p of parts){
  const material={...p.material,name:p.tone};
  const key=JSON.stringify(material);
  if(!tones.has(key))tones.set(key,materials.push(material)-1);
  const index=tones.get(key);
  const keep=!merge||p.imprint||p.name.startsWith('Jet_')||/^(ankle|toe)[LR]$/.test(p.parent);
  const group=keep?Symbol():index+'/'+p.parent;
  if(!groups.has(group))groups.set(group,{name:p.name,parent:p.parent,material:index,pieces:[]});
  groups.get(group).pieces.push(p);
 }
 return groups.values();
}

function combine(pieces){
 const n=pieces.reduce((size,p)=>size+p.positions.length,0);
 const positions=new Float32Array(n),normals=new Float32Array(n);
 const Index=n/3>=65536?Uint32Array:Uint16Array;
 const indices=new Index(pieces.reduce((size,p)=>size+p.indices.length,0));
 let start=0,k=0;
 for(const p of pieces){
  const size=p.positions.length;
  check(size&&size%3===0&&size===p.normals.length&&p.indices.length&&p.indices.length%3===0,'triangles '+p.name);
  positions.set(p.positions,start);
  normals.set(p.normals,start);
  for(const id of p.indices){
   check(Number.isInteger(id)&&id>=0&&id<size/3,'vertex index '+p.name);
   indices[k++]=id+start/3;
  }
  start+=size;
 }
 return {positions,normals,indices};
}

// Blender enumerates children by name, recursively. Preserve first material
// use as well as triangle order for overlapping trims and dark joint faces.
function sceneParts(nodes,roots,parts,compare){
 const byParent=new Map(nodes.map(n=>[n.name,(n.children??[]).map(i=>nodes[i])]));
 for(const piece of parts){
  const group=byParent.get(piece.parent);
  check(group,'missing parent '+piece.parent);
  group.push(piece);
 }
 function visit(n){
  if(n.positions)return [n];
  return byParent.get(n.name).sort(compare).flatMap(visit);
 }
 return roots.flatMap(i=>visit(nodes[i]));
}
export function pack(data,{merge=true,sceneOrder=false,skin=null}={}){
 const nodes=structuredClone(data.nodes),joints=new Map(nodes.map((n,i)=>[n.name,i]));
 check(joints.size===nodes.length&&nodes.every(n=>n.name&&n.mesh==null),'expected unique named joints');
 const children=new Set(nodes.flatMap(n=>n.children??[]));
 const roots=nodes.map((_,i)=>i).filter(i=>!children.has(i));
 const g={asset:{version:'2.0',generator:'Aegis Front Foundry'},nodes,scene:data.scene??0,
  scenes:data.scenes??[{nodes:roots}],materials:[],meshes:[],animations:[],bufferViews:[],accessors:[]};
 const chunks=[];
 let size=0;
 function append(values,type,target,bounds=false){
  const width=widths[type],count=values.length/width;
  check(count>0&&Number.isInteger(count),'invalid '+type+' accessor');
  const bufferView=g.bufferViews.push({buffer:0,byteOffset:size,byteLength:values.byteLength,target})-1;
  const componentType=values instanceof Uint8Array?5121:values instanceof Float32Array?5126:values instanceof Uint16Array?5123:5125;
  const accessor={bufferView,componentType,count,type};
  if(bounds){
   const min=Array(width).fill(Infinity),max=Array(width).fill(-Infinity);
   for(let i=0;i<values.length;i++){
    const j=i%width,v=values[i];
    min[j]=Math.min(min[j],v);
    max[j]=Math.max(max[j],v);
   }
   check(min.every(Number.isFinite)&&max.every(Number.isFinite),'non-finite bounds');
   Object.assign(accessor,{min,max});
  }
  chunks.push({at:size,bytes:new Uint8Array(values.buffer,values.byteOffset,values.byteLength)});
  size+=align(values.byteLength);
  return g.accessors.push(accessor)-1;
 }
 const compare=(a,b)=>a.name.toLowerCase()<b.name.toLowerCase()?-1:a.name.toLowerCase()>b.name.toLowerCase()?1:0;
 const input=sceneOrder?sceneParts(nodes,roots,data.parts,compare):data.parts??[];
 if(skin)skin(g,input,joints,append);
 else for(const {parent,name,material,pieces} of groupParts(input,g.materials,merge)){
  const joint=nodes[joints.get(parent)];
  check(joint,'missing parent '+parent);
  const {positions,normals,indices}=combine(pieces);
  const attributes={POSITION:append(positions,'VEC3',34962,true),NORMAL:append(normals,'VEC3',34962)};
  const primitive={attributes,indices:append(indices,'SCALAR',34963),material};
  const mesh=g.meshes.push({name,primitives:[primitive]})-1;
  // Retain the pixel renderer's section boundaries without extra meshes or
  // draw calls. GLTFLoader removes dots from Blender's numeric suffixes.
  const node={name,mesh};
  if(pieces.length>1){
   const sections=new Map(),runs=[];
   for(const p of pieces){
    const section=p.name.replaceAll('.','').replace(/^\w+?_(Layer)?/,'').replace(/\d+$/,'');
    if(!sections.has(section))sections.set(section,sections.size);
    runs.push([p.positions.length/3,sections.get(section)]);
   }
   if(sections.size>1)node.extras={inkRuns:runs};
  }
  (joint.children??=[]).push(nodes.push(node)-1);
 }
 if(sceneOrder&&!skin)for(const n of nodes)n.children?.sort((a,b)=>compare(nodes[a],nodes[b]));
 // Each 60 Hz clip shares one timeline among all tracks. Store it once.
 const times=new Map();
 for(const a of data.animations??[]){
  const types=[];
  for(const {target,sampler} of a.channels){
   check(data.nodes[target.node]&&a.samplers[sampler],'animation binding '+a.name);
   types[sampler]=target.path==='rotation'?'VEC4':'VEC3';
  }
  const samplers=a.samplers.map((s,i)=>{
   const type=types[i],scale=s.interpolation==='CUBICSPLINE'?3:1;
   check(s.input instanceof Float32Array&&s.output instanceof Float32Array&&s.input.length*widths[type]*scale===s.output.length,'animation values '+a.name);
   if(!times.has(s.input))times.set(s.input,append(s.input,'SCALAR',undefined,true));
   return {...s,input:times.get(s.input),output:append(s.output,type)};
  });
  g.animations.push({...a,samplers});
 }
 for(const key of ['materials','meshes','animations','bufferViews','accessors'])if(!g[key].length)delete g[key];
 if(size)g.buffers=[{byteLength:size}];
 const json=new TextEncoder().encode(JSON.stringify(g)),length=align(json.length);
 const result=new Uint8Array(20+length+(size?8+size:0)),view=new DataView(result.buffer);
 const word=(i,n)=>view.setUint32(i,n,true);
 word(0,MAGIC);word(4,2);word(8,result.length);word(12,length);word(16,JSON_CHUNK);
 result.set(json,20);
 result.fill(32,20+json.length,20+length);
 if(size){
  word(20+length,size);word(24+length,BIN);
  for(const {at,bytes} of chunks)result.set(bytes,28+length+at);
 }
 return result;
}
