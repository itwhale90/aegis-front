// Single influence per vertex. Keep joint-local positions and normals as authored:
// identity inverse binds make the evaluated vertex exactly jointWorld * local.
import {trimArmor} from './mobile-geometry.mjs';
import {pack,unpack} from './glb.mjs';

function rigidSkin(g,parts,joints,append){
 if(joints.size>255)throw Error('Game skin exceeds 255 rigid joints');
 const groups=new Map();
 for(const part of parts){
  const mat=structuredClone(part.material);
  const pbr=mat.pbrMetallicRoughness;
  const color=pbr.baseColorFactor;
  if(!mat.emissiveFactor)pbr.baseColorFactor=[1,1,1,1];
  delete mat.name;
  const key=mat.emissiveFactor?part.name:JSON.stringify(mat);
  if(!groups.has(key))groups.set(key,{mat,items:[]});
  groups.get(key).items.push({part,color});
 }
 const matrices=new Float32Array(joints.size*16);
 for(let i=0;i<joints.size;i++)for(let j=0;j<4;j++)matrices[i*16+j*5]=1;
 const roots=g.scenes[g.scene].nodes;
 if(roots.length!==1)throw Error('Expected one rig root');
 g.skins=[{joints:[...joints.values()],skeleton:roots[0],inverseBindMatrices:append(matrices,'MAT4')}];
 const primitives=[];
 for(const {mat,items} of groups.values()){
  const positions=[],normals=[],indices=[],colors=[],bones=[],weights=[],seen=new Map();
  for(const {part:p,color} of items){
   const joint=joints.get(p.parent);
   if(joint==null)throw Error('Missing bone '+p.parent);
   const remap=[],used=new Set(p.indices);
   for(let i=0;i<p.positions.length;i+=3){
    if(!used.has(i/3))continue;
    const v=p.positions.subarray(i,i+3),n=p.normals.subarray(i,i+3);
    const key=joint+'|'+v+'|'+n+'|'+color;
    if(!seen.has(key)){
     seen.set(key,positions.length/3);
     positions.push(...v);normals.push(...n);colors.push(...color);
     bones.push(joint,0,0,0);weights.push(255,0,0,0);
    }
    remap[i/3]=seen.get(key);
   }
   for(const i of p.indices)indices.push(remap[i]);
  }
  const attributes={
   POSITION:append(new Float32Array(positions),'VEC3',34962,true),
   NORMAL:append(new Float32Array(normals),'VEC3',34962),

   JOINTS_0:append(new Uint8Array(bones),'VEC4',34962),
   WEIGHTS_0:append(new Uint8Array(weights),'VEC4',34962)
  };
  g.accessors[attributes.WEIGHTS_0].normalized=true;
  // Preserve additive blade palettes as separate materials. Standard armor
  // uses normalized 16-bit linear values to retain near-black faction colors.
  if(!mat.emissiveFactor){
   attributes.COLOR_0=append(Uint16Array.from(colors,x=>Math.round(x*65535)),'VEC4',34962);
   g.accessors[attributes.COLOR_0].normalized=true;
  }
  const Index=positions.length/3>=65536?Uint32Array:Uint16Array;
  primitives.push({attributes,indices:append(new Index(indices),'SCALAR',34963),
   material:g.materials.push({...mat,name:'Armor'+primitives.length})-1});
 }
 g.meshes.push({name:'FieldArmor',primitives});
 roots.push(g.nodes.push({name:'FieldArmor',mesh:0,skin:0})-1);
}

// Remove only interior keys of exactly constant runs. Preserve edge times,
// quaternion arcs, contact frames, clip duration and every moving sample.
function compact(s){
 const width=s.output.length/s.input.length;
 if(s.interpolation==='CUBICSPLINE'||s.input.length<3)return;
 const same=(i,j)=>{for(let k=0;k<width;k++)if(s.output[i*width+k]!==s.output[j*width+k])return false;return true};
 const times=[],values=[];
 for(let i=0;i<s.input.length;i++){
  if(i&&i+1<s.input.length&&same(i-1,i)&&same(i,i+1))continue;
  times.push(s.input[i]);values.push(...s.output.subarray(i*width,(i+1)*width));
 }
 if(times.length<s.input.length){s.input=new Float32Array(times);s.output=new Float32Array(values)}
}
export function gameSkin(bytes,{first=false}={}){
 const data=unpack(bytes);
 if(!first)trimArmor(data.parts);
 for(const clip of data.animations)for(const s of clip.samplers)compact(s);
 return pack(data,{skin:rigidSkin});
}
