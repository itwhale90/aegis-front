import {plate} from '../../../production/parts/kits/plate.mjs';

// The study and interchangeable shoulders share the same plate geometry.
export const plateStudies=[
 {id:'A',name:'기본형',note:'D06 원본',tag:'12°'},
 {id:'B',name:'확대형',note:'가로·세로 120%',tag:'12°'},
 {id:'C',name:'백익형',note:'쐐기형 국장판 · 이중 익판',tag:'24°'}
];
const face=/^(Backing|Badge_|Bolt|Insignia_)/;
const cos=Math.cos(Math.PI/15),sin=Math.sin(Math.PI/15);

// Safe paint regions in the hinge plane (forward, up). Each row bounds
// a*u+b*v <= limit. Leave the four D06 bolts and the C rim and pins exposed.
const d06Bounds=[[1,0,5.55],[-1,0,5.55],[0,1,7.5],[0,-1,7.5],
 [1,1,8.7],[1,-1,8.7],[-1,1,8.7],[-1,-1,8.7]];
const wingBounds=[[0,-1,6.35],[0,1,6.84],[.529,1,8.58],[1,-.163,5.75],
 [1,-.51,7.27],[-.651,-1,8.55],[-1,-.139,5.74],[-1,1,9.7]];
const wingScale=1.27,wingLift=.15;

// Fit before cutting onto the D06 mesh. Preserve the user's mark centre,
// rotation and aspect ratio, then compensate only on the tapered C variant.
export function fitHeronInk(tris,s,cx,cy,dx,dy){
 const u0=-s*dx,v0=dy;
 const vertices=tris.flat();
 function fit(bounds,scale=1,lift=0){
  let gain=1;
  for(const [a,b,limit] of bounds){
   const room=(limit-b*lift)/scale-a*u0-b*v0;
   for(const [x,y] of vertices){
    const d=-s*a*(x-cx-dx)+b*(y-cy-dy);
    if(d>room)gain=Math.min(gain,room/d);
   }
  }
  return gain;
 }
 const basic=fit(d06Bounds),ratio=fit(wingBounds,wingScale,wingLift)/basic;
 if(basic<1)for(const p of vertices){
  p[0]+=(1-basic)*(cx+dx-p[0]);
  p[1]+=(1-basic)*(cy+dy-p[1]);
 }
 if(ratio!==1)return {scale:wingScale*ratio,du:wingScale*u0*(1-ratio),dv:wingScale*v0*(1-ratio)};
}

// Blender's plate basis is (forward, up, out), centred on the hinge.
// Scale along the two enamel axes, including the stamp, but not the thickness.
function mapFace(part,s,scale,place,normal){
 const positions=part.positions.slice(),normals=part.normals.slice();
 for(let i=0;i<positions.length;i+=3){
  const x=s*positions[i]-8.8,z=positions[i+2];
  const u=cos*z-sin*x,v=positions[i+1]-2.5,h=cos*x+sin*z;
  positions.set(place(u*scale,v*scale,h),i);
  const a=s*normals[i],b=normals[i+2];
  const n=normal((cos*b-sin*a)/scale,normals[i+1]/scale,cos*a+sin*b);
  const len=Math.hypot(...n);
  normals.set(n.map(value=>value/len),i);
 }
 return {...part,positions,normals};
}

export function studyPlate(items,side,id){
 if(id==='A'||!items.some(p=>p.name==='Badge_Enamel'+side))return items;
 const s=side==='L'?-1:1;
 const angle=(id==='B'?12:24)*Math.PI/180,c=Math.cos(angle),t=Math.sin(angle);
 const vector=(u,v,h)=>[s*(h*c-u*t),v,u*c+h*t];
 const point=(u,v,h)=>{
  const [x,y,z]=vector(u,v,h);
  return [x+s*8.8,y+2.5,z];
 };
 if(id==='B')return items.map(p=>face.test(p.name)?mapFace(p,s,1.2,point,vector):p);
 if(id!=='C')throw Error('미등록 국장판');
 const parts=items.filter(p=>!face.test(p.name));
 const add=(name,tone,outline,h,depth,bevel=.06)=>{
  const template=items.find(p=>p.tone===tone);
  parts.push({...template,name:name+side,...plate(outline.map(([u,v])=>point(u,v,h)),vector(0,0,depth),bevel)});
 };
 // The two rear vanes are separate backed wedges. The white leading edge
 // folds over the crown, leaving an uninterrupted plane for the gold crest.
 add('Wing_Carrier','joint',[[-9,8],[4,8],[8,4],[6,-5],[1,-10.5],[-6,-7]],.1,1.65);
 add('Wing_Lower','crimson',[[-13.5,3],[-3,5.8],[-3,-3],[-8,-4]],.4,1.2);
 add('Wing_Pinion','ivory',[[-16,10.5],[-5,8.5],[-3,4],[-11,5]],.85,1.45);
 add('Wing_Bezel','mask',[[-8.6,8.7],[4.5,8.7],[8.7,4.6],[7,-5.8],[1.6,-11.75],[-6.6,-6.3]],.9,1.25);
 add('Badge_Enamel','crimson',[[-7.7,7.8],[4.1,7.8],[7.9,4.2],[6.2,-5.5],[1.5,-10.65],[-5.8,-5.9]],1.3,.65,.08);
 add('Wing_Crown','ivory',[[-10,9.8],[4.8,9.8],[3.5,7.1],[-6.5,7.1]],1.73,2.4);
 add('Wing_Corner','ivory',[[4.8,9.8],[8.9,5.3],[6.9,5.3],[3.5,7.1]],1.73,2.4);
 add('Wing_Keel','ivory',[[8.9,5.3],[7.3,-5.7],[5.3,-4.5],[6.9,5.3]],1.73,2.4);
 add('Wing_Tip','ivory',[[7.3,-5.7],[1.6,-11.75],[5.3,-4.5]],1.73,2.4);
 // Recessed hex pins at the two corners, clear of the emblem.
 for(const [index,[x,y]] of [[-5.8,5.45],[.95,-7.6]].entries()){
  const hex=r=>Array.from({length:6},(_,i)=>[x+r*Math.cos(i*Math.PI/3),y+r*Math.sin(i*Math.PI/3)]);
  add('Recess_'+index,'mask',hex(.94),1.39,.27);
  add('Lock_'+index,'steel',hex(.62),1.59,.27,.18);
 }
 for(const p of items)if(p.imprint){
  const {scale=wingScale,du=0,dv=0}=p.wingFit??{};
  parts.push(mapFace(p,s,scale,(u,v,h)=>point(u+du,v+dv+wingLift,h+.46),vector));
 }
 return parts;
}
