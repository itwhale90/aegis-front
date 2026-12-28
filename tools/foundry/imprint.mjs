// Work in the donor's joint space, before fitting the frame and splitting
// the two-tone enamel. Bake the result as child geometry of the same joint.
import {seats} from '../../web/src/mechs/finish-seats.mjs';
import {markFor,symbolTriangles} from './paint.mjs';
import {plate} from '../../production/parts/kits/plate.mjs';
import {fitHeronInk} from './frames/heron-plates.mjs';

const base={
 light:{mesh:/^(Mantle|Joint)\b/,x:1.4,y:3.5,width:6.5,height:6.1},
 standard:{mesh:/^(Escutcheon|Mantle)\b/,x:-1.7,y:3.25,width:8.4,height:8.4},
 heavy:{mesh:/^(Port|Mantle)\b/,x:1,y:3.5,width:6.6,height:5.3}
};
const originals={regulus:'05-regulus',paladin:'10-paladin',fenrir:'09-fenrir',rampart:'18-rampart'};
function seatFor(donor){
 if(donor.frameBase)return base[donor.frameBase];
 if(donor.id==='heron-d')return {mesh:/^Cap\b/,flank:true,x:0,y:4.2,width:9,height:8.4};
 if(donor.chassis)return seats[donor.id];
 const seat=seats[originals[donor.id]];
 if(seat){
  // The R15 escutcheon moved from waist to shoulder at kit conversion.
  return donor.id==='regulus'?{...seat,x:seat.x-24.11765,y:seat.y-13.82353}:seat;
 }
 // Upgraded Velka shells carry optics and vents on the front. Use the
 // broad outboard slope, with its horizontal axis running along local Z.
 const a=donor.markKind==='shield'?1.23:donor.markKind==='scout'?.88:1;
 return {mesh:/^(Talon|Paul)_Shell\b/,flank:true,x:-1*a,y:7*a,width:9*a,height:7.7*a};
}

const area=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(v-y)*(a-x);
function clip(poly,distance){
 const out=[];
 let prev=poly.at(-1),d=distance(prev);
 for(const point of poly){
  const e=distance(point);
  if((e<0)!==(d<0)){
   const t=d/(d-e);
   out.push(prev.map((v,i)=>v+t*(point[i]-v)));
  }
  if(e>=0)out.push(point);
  prev=point;d=e;
 }
 return out;
}
function planes(mesh,project){
 const {positions,indices}=mesh,faces=[];
 for(let i=0;i<indices.length;i+=3){
  const tri=[0,1,2].map(k=>{
   const j=indices[i+k]*3;
   return project(positions[j],positions[j+1],positions[j+2]);
  });
  const det=area(...tri);
  if(det<=1e-6||Math.max(...tri.map(p=>p[2]))<=0)continue;
  const [[x,y,z],[a,b,c],[u,v,w]]=tri;
  const dx=((c-z)*(v-y)-(b-y)*(w-z))/det,dy=((a-x)*(w-z)-(c-z)*(u-x))/det;
  const len=Math.hypot(dx,dy,1);
  if(len>6)continue;
  const edges=tri.map((a,i)=>p=>area(a,tri[(i+1)%3],p));
  faces.push({mesh,edges,depth:(px,py)=>z+dx*(px-x)+dy*(py-y),normal:[-dx/len,-dy/len,1/len]});
 }
 return faces;
}
// The three base shoulders have overlapping shells. Cut away only the
// portion hidden by another shell, including where two planes intersect.
function visible(poly,face,other){
 const edges=[...other.edges,p=>other.depth(...p)-face.depth(...p)];
 if(edges.some(edge=>poly.every(p=>edge(p)<=1e-7)))return [poly];
 const outside=[];
 for(const edge of edges){
  if(poly.length<3)break;
  const strip=clip(poly,p=>-edge(p));
  if(strip.length>=3)outside.push(strip);
  poly=clip(poly,edge);
 }
 return outside;
}
function stamp(template,tris,faces,restore){
 const positions=[],normals=[],indices=[];
 for(const face of faces){
  const {edges,depth,normal}=face;
  for(const t of tris){
   let clipped=t;
   for(const edge of edges)if(clipped.length>=3)clipped=clip(clipped,edge);
   if(clipped.length<3)continue;
   let pieces=[clipped];
   for(const other of faces)if(other.mesh!==face.mesh)pieces=pieces.flatMap(p=>visible(p,face,other));
   for(const poly of pieces)for(let j=2;j<poly.length;j++){
    const points=[poly[0],poly[j-1],poly[j]],det=area(...points);
    if(Math.abs(det)<1e-6)continue;
    if(det<0)points.reverse();
    for(const [x,y] of points){
     positions.push(...restore(x,y,depth(x,y)+.045));
     normals.push(...restore(...normal));
     indices.push(indices.length);
    }
   }
  }
 }
 if(!indices.length)throw Error('문양이 장갑 범위를 벗어났습니다.');
 return {...template,positions:new Float32Array(positions),normals:new Float32Array(normals),indices:new Uint16Array(indices)};
}

// Add a bevel and an inset field on shoulders without a dedicated badge.
// The plate follows the supporting plane. The emblem clips to its front.
function mountPlate(parts,template,faces,restore,x,y,r,side){
 const face=faces.filter(f=>f.edges.every(edge=>edge([x,y])>=-1e-5))
  .sort((a,b)=>b.depth(x,y)-a.depth(x,y))[0];
 if(!face)throw Error('문양판을 놓을 장갑 면이 없습니다.');
 const profile=[[-.85,1],[.85,1],[1.15,.6],[1,-.68],[0,-1.18],[-1,-.68],[-1.15,.6]];
 for(const [layer,k,z,tone] of [['Bezel',1.14,.62,'ivory'],['Enamel',1,.86,'steel']]){
  const path=profile.map(([a,b])=>{
   const u=x+a*k*r,v=y+b*k*r;
   return restore(u,v,face.depth(u,v)+z);
  });
  parts.push({...template,name:'Badge'+layer+side,tone,sourceTone:'ivory',
   ...plate(path,restore(0,0,z+.55),.06)});
 }
}

// Both badge styles are convex plates made by plate(). Its first face
// is the enamel, before the bevel. Keep rotated digits inside that face.
function fitBadge(tris,plateMesh,project,center){
 const {positions:p,normals:n}=plateMesh,outline=[];
 for(let i=0;i<p.length&&n[i]===n[0]&&n[i+1]===n[1]&&n[i+2]===n[2];i+=3){
  outline.push(project(p[i],p[i+1],p[i+2]));
 }
 let fit=1;
 for(const [i,a] of outline.entries()){
  const b=outline[(i+1)%outline.length],start=area(a,b,center);
  for(const tri of tris)for(const point of tri){
   const end=area(a,b,point);
   if(end<.04*start)fit=Math.min(fit,.96*start/(start-end));
  }
 }
 if(fit<1)for(const tri of tris)for(const point of tri){
  for(let k=0;k<2;k++)point[k]=center[k]+fit*(point[k]-center[k]);
 }
}

// Place the chest insignia on the broad breast opposite the central lamp,
// or above it when the design has a continuous centre panel. These values
// are local to the donor; a frame swap scales the ink with the same shell.
const chestSeats={
 'heron-d':[/^Chest_Trim\b/,-9.6,14.9,5.25],
 light:[/^Breast$/,-10,12.8,5.7],
 standard:[/^(Breast|Trim)$/,-10.5,12.6,6.2],
 heavy:[/^(Breast|Catch)$/,-13.5,12.6,7.3],
 falcon:[/^Mantle_Gorget$/,-11.2,14.7,5.9],
 regulus:[/^regulus_Armor_ChestRidge$/,0,15.7,4.3],
 fenrir:[/^fenrir_Pectoral$/,0,14.4,7.2],
 paladin:[/^paladin_Body_Centre$/,0,13.9,5.8],
 rampart:[/^rampart_Pectoral$/,-15,15.7,5.2],
 flint:[/^Plus_Collar$/,-10.8,15.5,5.7],
 crag:[/^Plus_(Lock|Pivot)(\.|$)/,-16,12.6,6.6],
 swift:[/^Plus_Foil$/,-11.6,13.2,6.5],
 spire:[/^Body_Lobe$/,-16.1,15.3,5.1],
 '37-flint':[/^Body_Lobe$/,-12.2,14.6,6.1],
 '38-crag':[/^Body_Shelf$/,-10.8,14,8.4],
 '39-swift':[/^Body_Lobe$/,-11.4,11.5,7.4],
 '40-spire':[/^Body_Lobe$/,-12.2,14.6,6.1]
};
const chestGraphics={'heron-d':'Chest_Slots',falcon:'Mantle_Chevron',flint:'Plus_Chevron',swift:'Plus_Flash',crag:'Plus_Boss'};
export function chestFinish(items,donor,ivory,mark){
 const m=markFor(mark,'chest');
 if(m.id==='none')return items;
 const [mesh,x,y,size]=chestSeats[donor.frameBase??donor.id];
 const parts=items.filter(p=>p.name.split('.')[0]!==chestGraphics[donor.id]||p.positions[0]>0);
 return applyStamp(parts,parts.filter(p=>mesh.test(p.name)),{x,y,width:size,height:size},
  'chest',m,{...ivory,parent:'waist'});
}

// Remove factory graphics only on the shield being painted. On removal
// or weapon swap the next build starts from untouched kit geometry.
export function shieldFinish(items,weapon,ivory,mark){
 const twin=weapon==='twinShields';
 if(!twin&&weapon!=='shield')return items;
 let parts=items;
 for(const target of twin?['shieldL','shieldR']:['shield']){
  const m=markFor(mark,target);
  if(m.id==='none')continue;
  const parent=twin?target:'shieldPlate';
  const original=twin?/^Arsenal_Rook/:/^Shield_Bars/;
  parts=parts.filter(p=>p.parent!==parent||!original.test(p.name));
  const shell=parts.find(p=>p.parent===parent&&(twin?/^Arsenal_Face(\.004)?$/.test(p.name):p.name==='Shield_Plate.002'));
  const field=parts.some(p=>p.name==='Shield_Keel');
  const seat=twin?{x:2,y:18,width:10,height:9.6}:field?{x:-.8,y:18,width:18.5,height:17.5}:{x:0,y:20,width:19,height:19};
  applyStamp(parts,[shell],seat,target,m,{...ivory,parent});
 }
 return parts;
}

// D06 has a complete removable side plate. Project onto its enamel in
// the plate's own 12° plane, so even small lettering keeps its aspect.
const heronMount=/^(Backing|Badge_Rim|Badge_Enamel|Bolt(_Base|_Drive)?|Mount|Shoulder_Hinge|Shoulder_Lock)\b/;
const toeIn=12*Math.PI/180;
const heronPlate={mesh:/^Badge_Enamel/,flank:true,builtIn:true,tilt:toeIn,
 x:8.8*Math.sin(toeIn),y:2.5,width:32*.267,height:32*.267};
export function shoulderFinish(items,donor,side,ivory,mark){
 const m=markFor(mark,side);
 const heron=donor.id==='heron-d';
 const plaque=m.mode==='plate'&&m.id!=='none';
 const parts=items.filter(p=>!/^Paul_Bars/.test(p.name)
  &&(m.mode!=='plate'||!p.name.startsWith('VK_Flank'))
  &&(!heron||m.mode==='plate'||!heronMount.test(p.name))
  &&!(donor.frameBase&&/^(Stripe|Chevron|Signal)/.test(p.name))
  &&(plaque||!/_(Socket|Bezel|Enamel)[LR]$/.test(p.name)));
 if(heron&&m.mode==='plate'){
  const idx=parts.findIndex(p=>heronPlate.mesh.test(p.name));
  if(idx<0)throw Error('D06 국장판 누락');
  parts[idx]={...parts[idx],name:'Badge_Enamel'+side};
 }
 if(m.id==='none')return parts;
 const seat=heron&&plaque?heronPlate:parts.some(p=>p.name.startsWith('VK_Flank'))?
  {mesh:/^VK_Flank/,flank:true,x:0,y:3.6,width:10,height:8.4}:seatFor(donor);
 const shells=parts.filter(p=>seat.mesh.test(p.name.replace(/^(regulus|fenrir|paladin|rampart)_/,'')));
 return applyStamp(parts,shells,seat,side,m,{...ivory,parent:'pauldron'+side},donor.badge);
}

function applyStamp(parts,shells,seat,side,m,template,badge){
 if(!shells.length||!shells.every(Boolean))throw Error('문양을 넣을 장갑이 없습니다. '+side);
 const s=side.endsWith('L')?-1:1;
 const plaque=m.mode==='plate';
 const identity=(x,y,z)=>[x,y,z];
 const cos=Math.cos(seat.tilt??0),sin=Math.sin(seat.tilt??0);
 const project=seat.flank?(x,y,z)=>[x*sin-s*z*cos,y,s*x*cos+z*sin]:identity;
 const restore=seat.flank?(u,v,d)=>[u*sin+s*d*cos,v,-s*u*cos+d*sin]:identity;
 let cx=s*seat.x,cy=seat.y,w=seat.width/2,h=seat.height/2;
 let faces=shells.flatMap(p=>planes(p,project)),enamel;
 if(plaque&&!seat.builtIn){
  if(badge){
   const [x,y,,size]=badge;
   cx=s*x;cy=y;w=h=size*.85;
  }else{
   const r=Math.min(w,h)*1.06;
   mountPlate(parts,template,faces,restore,cx,cy,r,side);
   w=h=r*.72;
  }
  enamel=parts.find(p=>p.name.endsWith('Enamel'+side));
  faces=planes(enamel,project);
 }
 const theta=-s*m.rotation*Math.PI/180,c=Math.cos(theta),t=Math.sin(theta);
 const travel=plaque ? .32 : .52;
 const dx=s*m.x*travel*w,dy=m.y*travel*h;
 const tris=symbolTriangles({badge:true,direct:true},s<0?'L':'R',m).map(tri=>tri.map(([x,y])=>
  [cx+dx+w*m.scale*(c*x-t*y),cy+dy+h*m.scale*(t*x+c*y)]));
 if(enamel)fitBadge(tris,enamel,project,[cx+dx,cy+dy]);
 const wingFit=seat.builtIn&&fitHeronInk(tris,s,cx,cy,dx,dy);
 const substrate=enamel??shells[0];
 const ink=stamp({...template,name:'Insignia_'+side,imprint:true,undercoat:substrate.tone},tris,faces,restore);
 if(wingFit)ink.wingFit=wingFit;
 parts.push(ink);
 return parts;
}
