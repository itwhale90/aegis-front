// Fixed orthographic projection from actual triangles. No Blender, GPU or browser required.
import {deflateSync,crc32} from 'node:zlib';
import {Vector3} from '../../assets/three/three.module.min.js';
const word=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b};
function chunk(key,data){
 const bytes=Buffer.concat([Buffer.from(key),data]);
 return Buffer.concat([word(data.length),bytes,word(crc32(bytes))]);
}
function png(w,h,pixels){
 const header=Buffer.concat([word(w),word(h),Buffer.from([8,6,0,0,0])]);
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
  chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]).toString('base64');
}
export function geometry(root){
 const triangles=[],sun=new Vector3(-.4,.8,.45).normalize();
 root.traverse(o=>{
  if(!o.isMesh||o.name.startsWith('Jet_'))return;
  const {index,attributes:{position:p}}=o.geometry;
  const points=Array.from({length:p.count},(_,i)=>new Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld));
  for(let i=0;i<(index?.count??p.count);i+=3){
   const [a,b,c]=[0,1,2].map(n=>points[index?index.getX(i+n):i+n]);
   const light=b.clone().sub(a).cross(c.clone().sub(a)).normalize().dot(sun);
   const rgb=o.material.color.clone().multiplyScalar(light>.5?1.35:light>0?.8:.47).getHex();
   triangles.push([a.toArray(),b.toArray(),c.toArray(),rgb]);
  }
 });
 return triangles;
}

export const views={
 FRONT:([x,y,z])=>[x,-y,z], LEFT:([x,y,z])=>[z,-y,-x],
 BACK:([x,y,z])=>[-x,-y,-z], RIGHT:([x,y,z])=>[-z,-y,x], TOP:([x,y,z])=>[x,z,y]
};
export function project(tris,view,size=512){
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 const faces=tris.map(([a,b,c,color])=>{
  const pts=[a,b,c].map(view);
  for(const [x,y] of pts){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  return [...pts,color];
 });
 const scale=(size-26)/Math.max(x1-x0,y1-y0);
 const map=([x,y,z])=>[(x-(x1+x0)/2)*scale+size/2,(y-(y1+y0)/2)*scale+size/2,z];
 const zbuf=new Float64Array(size*size).fill(-Infinity),pixels=Buffer.alloc((1+4*size)*size);
 for(const [a,b,c,color] of faces){
  const [ax,ay,az]=map(a),[bx,by,bz]=map(b),[cx,cy,cz]=map(c);
  const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
  if(Math.abs(det)<1e-7)continue;
  for(let y=Math.ceil(Math.min(ay,by,cy));y<=Math.max(ay,by,cy);y++){
   for(let x=Math.ceil(Math.min(ax,bx,cx));x<=Math.max(ax,bx,cx);x++){
    const u=((x-ax)*(cy-ay)-(y-ay)*(cx-ax))/det;
    const v=((y-ay)*(bx-ax)-(x-ax)*(by-ay))/det;
    if(u<0||v<0||u+v>1)continue;
    const z=az+u*(bz-az)+v*(cz-az),i=y*size+x;
    if(z>zbuf[i]){
     zbuf[i]=z;
     pixels.writeUInt32BE(color*256+255,4*i+y+1);
    }
   }
  }
 }
 return {image:png(size,size,pixels),project:p=>map(view(p)),width:x1-x0,height:y1-y0};
}
