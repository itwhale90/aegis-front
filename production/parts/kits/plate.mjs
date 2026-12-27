function assert(valid,message='Degenerate plate face'){
 if(!valid)throw Error(message);
}
const diff=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
const cross=(u,v)=>[0,1,2].map(i=>u[(i+1)%3]*v[(i+2)%3]-u[(i+2)%3]*v[(i+1)%3]);
const midpoint=points=>[0,1,2].map(i=>points.reduce((n,p)=>n+p[i],0)/points.length);
// Convex plate with a tapered front bevel. Compute face winding after
// reflection, so both sides use the same profile without inverted normals.
export function plate(outline,offset,bevel){
 const c=midpoint(outline),base=outline.map(p=>diff(p,offset));
 const front=outline.map(p=>p.map((x,i)=>x+(c[i]-x)*bevel));
 const lip=outline.map(p=>p.map((x,i)=>x-offset[i]*.23));
 const center=midpoint([...front,...base]),positions=[],normals=[],indices=[];
 function face(poly){
  const [a,b,c]=poly,u=diff(b,a),v=diff(c,a);
  const normal=cross(u,v);
  const len=Math.hypot(...normal);
  assert(len>1e-7);
  const flip=dot(normal,diff(a,center))<0;
  const unit=normal.map(n=>n/(flip?-len:len)),start=positions.length/3;
  for(const point of flip?poly.reverse():poly){positions.push(...point);normals.push(...unit);}
  for(let i=2;i<poly.length;i++){
   const tri=cross(diff(poly[i-1],poly[0]),diff(poly[i],poly[0]));
   assert(dot(tri,unit)>1e-7,'Reversed or degenerate plate triangle');
   indices.push(start,start+i-1,start+i);
  }
 }
 face(front.slice());face(base.slice());
 for(let i=0;i<front.length;i++){
  const j=(i+1)%front.length;
  face([base[i],base[j],lip[j],lip[i]]);
  face([lip[i],lip[j],front[j],front[i]]);
 }
 return {positions:new Float32Array(positions),normals:new Float32Array(normals),indices:new Uint16Array(indices)};
}
