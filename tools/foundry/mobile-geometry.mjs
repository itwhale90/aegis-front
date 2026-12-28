// One rigid bone at a time. Positions are in the foundry's 100-unit frame.
const sub=(a,b)=>a.map((x,k)=>x-b[k]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function plane(a,b,c){
 const [x,y,z]=sub(b,a),[i,j,k]=sub(c,a);
 return [y*k-z*j,z*i-x*k,x*j-y*i];
}
// Require a watertight convex shell. Reject ambiguous, concave and open parts.
function volume(faces){
 const points=[...new Set(faces.flat())];
 if(points.length<4||points.length>96)return;
 const edges=new Map(),planes=[];
 for(const f of faces){
  for(let j=0;j<3;j++){
   const key=[f[j].id,f[(j+1)%3].id].sort().join(':');
   edges.set(key,(edges.get(key)||0)+1);
  }
  let n=plane(...f),len=Math.hypot(...n);
  if(len<1e-7)return;
  n=n.map(x=>x/len);
  let d=dot(f[0],n);
  if(points.some(p=>dot(n,p)>d+.0001)){n=n.map(x=>-x);d=-d}
  if(points.some(p=>dot(n,p)>d+.0001))return;
  planes.push([n,d-.001]);
 }
 if([...edges.values()].some(n=>n!==2))return;
 return p=>planes.every(([n,d])=>dot(n,p)<d);
}
export function trimArmor(parts){
 const bones=new Map();
 for(const p of parts){
  if(p.material.emissiveFactor||!['OPAQUE',undefined].includes(p.material.alphaMode))continue;
  if(!bones.has(p.parent))bones.set(p.parent,[]);
  bones.get(p.parent).push(p);
 }
 for(const group of bones.values()){
  const coords=new Map(),shells=[],records=[],edges=[];
  for(const p of group){
   const v=[];
   for(let i=0;i<p.positions.length;i+=3){
    const a=Array.from(p.positions.subarray(i,i+3)),k=a.join();
    if(!coords.has(k)){a.id=coords.size;coords.set(k,a)}
    v.push(coords.get(k));
   }
   const faces=[],root=new Map();
   function find(x){while(root.has(x))x=root.get(x);return x}
   for(let i=0;i<p.indices.length;i+=3){
    const f=Array.from(p.indices.subarray(i,i+3),j=>v[j]);
    faces.push(f);
    for(let j=0;j<3;j++){
     const a=f[j],b=f[(j+1)%3],u=find(a),w=find(b);
     if(u!==w)root.set(w,u);
     const d=Math.hypot(...sub(a,b));
     if(d>0&&d<.24)edges.push({a,b,d});
    }
   }
   const components=new Map();
   for(const f of faces){
    const key=find(f[0]);
    if(!components.has(key))components.set(key,[]);
    components.get(key).push(f);
   }
   for(const faces of components.values()){
    const inside=volume(faces);
    if(inside)shells.push(inside);
    else for(const f of faces)for(const a of f)a.locked=true;
   }
   records.push({p,v,faces});
  }
  // Only contract short edges of closed armor. Never chain a displacement.
  for(const {a,b} of edges.sort((a,b)=>a.d-b.d)){
   if(a.locked||b.locked)continue;
   a.locked=b.locked=true;
   a.dest=b.dest=a.map((x,k)=>(x+b[k])*.5);
  }
  for(const {p,v,faces} of records){
   const indices=[],seen=new Set();
   faces.forEach((f,i)=>{
    const ids=p.indices.subarray(i*3,i*3+3);
    const key=Array.from(ids,j=>v[j].id+'/'+p.normals.subarray(j*3,j*3+3)).sort().join('|');
    if(seen.has(key)||shells.some(inside=>f.every(inside)))return;
    seen.add(key);
    if(new Set(f.map(a=>a.dest||a)).size===3)indices.push(...ids);
   });
   if(!indices.length)continue;
   v.forEach((a,i)=>{if(a.dest)p.positions.set(a.dest,i*3)});
   p.indices=new Uint32Array(indices);
  }
 }
}
