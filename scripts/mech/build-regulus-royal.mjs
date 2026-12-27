import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Color, ShapeUtils, Vector2, Vector3} from '../../assets/three/three.module.min.js';
import {finishDefaults} from '../../web/src/mechs/finish.mjs';
import {seats} from '../../web/src/mechs/finish-seats.mjs';
import {duchyPaths} from '../../web/src/mechs/roen-marks.mjs';

const root=new URL('../../',import.meta.url);
const read=file=>readFileSync(new URL(file,root));
const input=read('mechs/05-regulus/04-model/regulus.glb');
const size=input.readUInt32LE(12);
const g=JSON.parse(input.subarray(20,20+size));
const data=input.subarray(28+size);
assert.equal(data.length,g.buffers[0].byteLength);
const parts=[data];
const {colors}=finishDefaults('41-regulus-royal');
for(const material of g.materials){
 const color=colors[material.name];
 if(color)material.pbrMetallicRoughness.baseColorFactor=[...new Color(color).toArray(),1];
}
function raw(index,Type){
 const a=g.accessors[index],v=g.bufferViews[a.bufferView];
 assert(!v.byteStride&&!a.byteOffset);
 return new Type(data.buffer,data.byteOffset+v.byteOffset,v.byteLength/Type.BYTES_PER_ELEMENT);
}
function append(array,target,type){
 const bytes=Buffer.from(array.buffer);
 const bufferView=g.bufferViews.push({buffer:0,byteOffset:g.buffers[0].byteLength,byteLength:bytes.length,target})-1;
 const padding=(4-bytes.length%4)%4;
 parts.push(bytes,Buffer.alloc(padding));
 g.buffers[0].byteLength+=bytes.length+padding;
 const vec=type==='VEC3';
 const a={bufferView,count:array.length/(vec?3:1),type,componentType:vec?5126:5123};
 if(vec){
  const axes=[0,1,2].map(i=>array.filter((_,k)=>k%3===i));
  a.min=axes.map(axis=>Math.min(...axis));
  a.max=axes.map(axis=>Math.max(...axis));
 }
 return g.accessors.push(a)-1;
}
// Project the actual vector outlines onto each bevel, clipping triangles
// to the shell so the decal follows the folds during shoulder motion.
const seat=seats['05-regulus'];
// Leonis keeps its original ornate sword even when Roen changes the national mark.
const paths=duchyPaths.map(path=>path.map(([x,y])=>new Vector2(
 seat.x+(x/32-.5)*seat.width,seat.y+(.5-y/32)*seat.height)));
const shapes=[ [paths[0]], [paths[1]], paths.slice(2) ];
const triangles=shapes.flatMap(([outer,...holes])=>{
 const points=outer.concat(...holes);
 return ShapeUtils.triangulateShape(outer,holes).map(t=>t.map(i=>points[i]));
});
const area=([a,b,c])=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function clip(points,a,b){
 const result=[];
 for(let i=0;i<points.length;i++){
  const p=points[i],q=points[(i+1)%points.length],u=area([a,b,p]),v=area([a,b,q]);
  if(u>=0)result.push(p);
  if((u<0)!==(v<0))result.push(p.clone().lerp(q,u/(u-v)));
 }
 return result;
}
const waist=g.nodes.find(n=>n.name==='waist');
const shells=g.nodes.filter(n=>seat.mesh.test(n.name));
assert.equal(shells.length,2);
for(const shell of shells){
 assert(waist.children.includes(g.nodes.indexOf(shell)));
 const p=g.meshes[shell.mesh].primitives[0];
 const xyz=raw(p.attributes.POSITION,Float32Array),idx=raw(p.indices,Uint16Array);
 const sign=Math.sign(xyz[0]);
 const name='Armor_DuchyMark_'+(sign<0?'L':'R');
 const positions=[],normals=[],indices=[];
 let coverage=0;
 for(let i=0;i<idx.length;i+=3){
  const face=[0,1,2].map(j=>new Vector3().fromArray(xyz,idx[i+j]*3));
  const [a,b,c]=face;
  const n=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
  if(n.z<.45)continue;
  const outline=face.map(v=>new Vector2(v.x*sign,v.y));
  if(sign<0)outline.reverse();
  for(const triangle of triangles){
   let poly=triangle;
   for(let k=0;k<3;k++)poly=clip(poly,outline[k],outline[(k+1)%3]);
   for(let j=2;j<poly.length;j++){
    const t=[poly[0],poly[j-1],poly[j]];
    if(Math.abs(area(t))<1e-7)continue;
    if(area(t)*sign<0)t.reverse();
    coverage+=Math.abs(area(t));
    for(const v of t){
     const x=v.x*sign,y=v.y,z=a.z-((x-a.x)*n.x+(y-a.y)*n.y)/n.z;
     assert(Math.abs(z-seat.z-(v.x-seat.x)*seat.slopeX-(y-seat.y)*seat.slopeY)<seat.tolerance);
     indices.push(positions.length/3);
     positions.push(x,y,z+.055);
     normals.push(...n.toArray());
    }
   }
  }
 }
 const expected=triangles.reduce((sum,t)=>sum+Math.abs(area(t)),0);
 console.log(name,indices.length/3,'triangles; coverage',coverage/expected);
 assert(Math.abs(coverage/expected-1)<.001);
 const attributes={POSITION:append(Float32Array.from(positions),34962,'VEC3'),NORMAL:append(Float32Array.from(normals),34962,'VEC3')};
 const primitive={attributes,indices:append(Uint16Array.from(indices),34963,'SCALAR'),material:g.materials.findIndex(m=>m.name==='gold')};
 const mesh=g.meshes.push({name,primitives:[primitive]})-1;
 waist.children.push(g.nodes.push({name,mesh})-1);
}
const json=Buffer.from(JSON.stringify(g));
const meta=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
const header=Buffer.from(input.subarray(0,20)),chunk=Buffer.from(input.subarray(20+size,28+size));
const bin=Buffer.concat(parts);
assert.equal(bin.length,g.buffers[0].byteLength);
assert(bin.subarray(0,data.length).equals(data));
header.writeUInt32LE(28+meta.length+bin.length,8);
header.writeUInt32LE(meta.length,12);
chunk.writeUInt32LE(bin.length,0);
const dir=new URL('mechs/41-regulus-royal/04-model/',root);
mkdirSync(dir,{recursive:true});
writeFileSync(new URL('regulus.glb',dir),Buffer.concat([header,meta,chunk,bin]));
