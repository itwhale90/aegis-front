// Split the shell itself in joint space. The negative half-plane is the
// secondary enamel. Coordinates run from 0 to 1, +X outboard, +Y up, +Z front.
// Local bounds keep the cut on the same bevel when fitting a different frame.
const cuts=[
 [/^(Mantle|Escutcheon)(\.\d+)?$/, (x,y,z)=>y-.32*x-.15],
 [/^Plastron(\.\d+)?$/, (x,y,z)=>y+.2*z-.4],
 [/^Gauntlet(\.\d+)?$/, (x,y,z)=>y-.28*z-.23],
 [/^Cuisse(\.\d+)?$/, (x,y,z)=>z-.32*x-.34],
 [/^(Shin|Knee|Toe|Foot)(\.\d+)?$/, (x,y,z)=>y+.27*z-.45],
 [/^Wing_(Cap|Spar)/, (x,y,z)=>x+.37*y-.39],
 [/^paladin_Cloak_Mantle/, (x,y,z)=>y-.32*x-.13],
 [/^rampart_Tank/, (x,y,z)=>.65-x],
 [/^(Paul_Shell|Talon_Shell|regulus_Armor_Mantle\.)/, (x,y,z)=>y-.32*x-.15],
 [/^(Plus_Edge|Plus_Pad|Talon_Rim)/, (x,y,z)=>y-.35*x-.22],
 [/^(Mantle_Flank|Body_Lobe|Plus_Bastion)/, (x,y,z)=>y+.33*x-.51],
 [/^(Body_Shelf|Body_Ridge|Mantle_Keel)/, (x,y,z)=>y+.20*z-.40],
 [/^(Arm_Brace|regulus_elbow_Vambrace|Arsenal_WristCowl)/, (x,y,z)=>y-.28*z-.23],
 [/^Arsenal_Brow/, (x,y,z)=>y+.28*x-.52],
 [/^Rifle_Jacket/, (x,y,z)=>.86-z-.26*y],
 [/^(Leg_Greave|paladin_Leg_knee[LR]_Leg_Greave|rampart_Leg_knee[LR]_KneeHood_004)/, (x,y,z)=>y+.32*z-.40],
 [/^(Leg_Shell|fenrir_Leg_hip[LR]_HipCap|regulus_Leg_hip[LR]_Fauld)/, (x,y,z)=>z-.32*x-.34],
 [/^(Boot_Toe|crag_ankle[LR]_Bumper)/, (x,y,z)=>y+.18*z-.44],
 [/^(regulus_Pack_Sleeve|fenrir_Sleeve|Jetpack_Casing)/, (x,y,z)=>y-.31]
];
const insets=[
 [/^(Boot_Foot|fenrir_Leg_ankle[LR]_Toe|(?:crag|spire)_ankle[LR]_Toe)/, (x,y,z)=>y+.34*z-.56],
 [/^(Pack_(paladin_Pack_)?Case|paladin_Pack_Hood|Pack_rampart_Pack_Anchor)/, (x,y,z)=>y+.22*z-.54],
 [/^rampart_Collar/, (x,y,z)=>x-.34],
 [/^(Leg_Thigh|Leg_Cap|crag_ankle[LR]_Heel)/, (x,y,z)=>y+.18*z-.4],
 [/^(crag_hip[LR]_(Bastion|ThighCap)|fenrir_Leg_hip[LR]_(HipRail|Patella))/, (x,y,z)=>y+.25*z-.46],
 [/^(Plus_Shroud|Plus_Shield|Talon_Wing)/, (x,y,z)=>z+.26*y-.68]
];

function distances(part,plane){
 const p=part.positions;
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<p.length;i++){
  const k=i%3;
  lo[k]=Math.min(lo[k],p[i]);hi[k]=Math.max(hi[k],p[i]);
 }
 const mirror=part.parent.endsWith('L')||(!part.parent.endsWith('R')&&hi[0]+lo[0]<-1);
 const scale=hi.map((v,i)=>v-lo[i]||1);
 const values=new Float64Array(p.length/3);
 for(let i=0;i<values.length;i++){
  const x=(p[3*i]-lo[0])/scale[0],y=(p[3*i+1]-lo[1])/scale[1],z=(p[3*i+2]-lo[2])/scale[2];
  const d=plane(mirror?1-x:x,y,z);
  values[i]=Math.abs(d)<1e-6?0:d;
 }
 return values;
}

function split(part,plane){
 const d=distances(part,plane);
 const {positions:p,normals:n,indices}=part;
 const vertices=[],edges=new Map();
 const side=()=>({positions:[],normals:[],indices:[],local:new Map()});
 const primary=side(),secondary=side();
 // Both halves share exactly the same intersections, even on a hard edge
 // whose neighbouring faces have distinct vertex normals.
 function cross(i,j){
  if(i>j)[i,j]=[j,i];
  const key=i*d.length+j;
  if(edges.has(key))return edges.get(key);
  const t=d[i]/(d[i]-d[j]);
  const mix=a=>[0,1,2].map(k=>a[3*i+k]*(1-t)+a[3*j+k]*t);
  const normal=mix(n),length=Math.hypot(...normal)||1;
  const index=d.length+vertices.length;
  vertices.push({pos:mix(p),normal:normal.map(x=>x/length)});
  edges.set(key,index);
  return index;
 }
 function add(out,list){
  if(list.length<3)return;
  const ids=list.map(i=>{
   if(out.local.has(i))return out.local.get(i);
   const index=out.positions.length/3;
   out.local.set(i,index);
   if(i<d.length){
    out.positions.push(p[3*i],p[3*i+1],p[3*i+2]);
    out.normals.push(n[3*i],n[3*i+1],n[3*i+2]);
   }else{
    const v=vertices[i-d.length];out.positions.push(...v.pos);out.normals.push(...v.normal);
   }
   return index;
  });
  for(let k=1;k<ids.length-1;k++)out.indices.push(ids[0],ids[k],ids[k+1]);
 }
 for(let i=0;i<indices.length;i+=3){
  const a=[],b=[];
  let below=false;
  for(let k=0;k<3;k++){
   const u=indices[i+k],v=indices[i+(k+1)%3];
   if(d[u]>=0)a.push(u);
   if(d[u]<=0)b.push(u);
   if(d[u]<0)below=true;
   if(d[u]*d[v]<0){const mid=cross(u,v);a.push(mid);b.push(mid)}
  }
  add(primary,a);
  if(below)add(secondary,b);
 }
 if(!secondary.indices.length||!primary.indices.length)return [part];
 return [primary,secondary].map((out,i)=>({
  ...part,name:part.name+(i?'_Underplate':''),tone:i?'steel':'crimson',sourceTone:part.tone,
  positions:new Float32Array(out.positions),normals:new Float32Array(out.normals),
  indices:new Uint16Array(out.indices)
 }));
}

export function facetShell(part){
 const rules=part.tone==='crimson'?cuts:part.tone==='steel'?insets:null;
 const rule=rules?.find(([pattern])=>pattern.test(part.name));
 return rule?split(part,rule[1]):[part];
}
