import {palette as basePalette} from '../../web/src/mechs/velka-palette.mjs';
import {ShapeUtils,Vector2} from '../../assets/three/three.module.min.js';
import {heraldry,roenHeraldry} from './heraldry.mjs';
import {slotOf} from './slots.mjs';
import {armorTones,ceramic} from './paint-schemes.mjs';
import {paints,liveries} from '../../web/src/mechs/liveries.mjs';
export {basePalette,paints,liveries};
export const marks=[{id:'bars',label:'사선 두 줄'},{id:'chevron',label:'갈매기'},{id:'star',label:'별'},
 ...roenHeraldry,...heraldry,
 ...['01','02','03','04'].map(n=>({id:'unit-'+n,label:'기체 번호 '+n})),{id:'none',label:'없음'}];
const digits=[[7,5,5,5,7],[2,6,2,2,7],[7,1,7,4,7],[7,1,7,1,7],[5,5,7,1,1]];
const defaults=liveries[0].colors;
// The sword inside E and the centre star inside L expose the undercoat.
// Give earcut an inner contour rather than drawing a second solid decal.
const vertices=path=>path.map(([x,y])=>new Vector2(x/16-1,1-y/16));
const triangulate=({paths,hole})=>paths.flatMap((path,i)=>{
 if(i===hole)return [];
 const outer=vertices(path),inner=i+1===hole?[vertices(paths[hole])]:[];
 const points=outer.concat(...inner);
 return ShapeUtils.triangulateShape(outer,inner).map(face=>face.map(j=>points[j]));
});
const crests=new Map(marks.filter(m=>m.paths).map(m=>[m.id,triangulate(m)]));
export const markZones=['chest','shield','shieldL','shieldR'];
export function initialRecipe(unit,slots){
 return {schema:1,base:unit.id,parts:Object.fromEntries(slots.map(({id})=>[id,unit.key])),
  colors:{...defaults},mark:{id:'bars',side:'both',color:defaults.ivory,scale:1}};
}
const rgb=hex=>hex.slice(1).match(/../g).map(c=>parseInt(c,16));
const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const integer=values=>values.reduce((a,v)=>a*256+Math.round(v),0);
function ramp(hex,light=false){
 const c=rgb(hex);
 return (light?[.32,.60,.86,1,1.56]:[.32,.59,.86,1.12,1.46]).map(f=>integer(c.map(v=>f<=1?v*f:v+(255-v)*(f-1))));
}
// Keep the single-mark format readable until the first per-shoulder edit.
export function markFor(mark,side){
 if(markZones.includes(side))return mark.zones?.[side]??{
  id:'none',mode:'surface',color:null,scale:1,x:0,y:0,rotation:0
 };
 return mark.sides?.[side]??{
  id:mark.side==='both'||mark.side===side?mark.id:'none',
  mode:'surface',color:null,scale:mark.scale,x:0,y:0,rotation:0
 };
}
export function editMark(mark,side,patch){
 if(side==='shieldBoth'){
  for(const target of ['shieldL','shieldR'])editMark(mark,target,patch);
  return;
 }
 if(markZones.includes(side)){
  mark.zones??={};
  mark.zones[side]={...markFor(mark,side),...patch};
  return;
 }
 mark.sides??={L:markFor(mark,'L'),R:markFor(mark,'R')};
 if(side==='both'){
  if(patch.id){mark.id=patch.id;mark.side='both'}
  if(patch.scale)mark.scale=patch.scale;
  if(patch.color){mark.color=patch.color;patch={...patch,color:null}}
  for(const m of Object.values(mark.sides))Object.assign(m,patch);
 }else Object.assign(mark.sides[side],patch);
}
const luminance=hex=>rgb(hex).reduce((sum,c,i)=>sum+linear(c/255)*[.2126,.7152,.0722][i],0);
function inkColor({mark,colors,assignments},part){
 const key=part.name.slice('Insignia_'.length);
 const manual=markFor(mark,key).color;
 if(manual)return manual;
 if(!markZones.includes(key))return mark.color;
 // Chest ridges may already be painted in the accent colour. Keep the
 // shared ink where legible; use the frame's dark/light paint otherwise.
 const base=assignments?.[slotOf(part)]?.[part.undercoat]??part.undercoat;
 const paint=base==='ceramic'?ceramic:colors[base];
 const bg=luminance(paint);
 const fg=luminance(mark.color);
 if((Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)>=2)return mark.color;
 return bg>.24?colors.mask:colors.ivory;
}
export function paletteFor({colors,mark,schema},parts=[]){
 const palette={...basePalette};
 palette.ceramic=ramp(ceramic);
 for(const {id} of paints)if(colors[id]!==defaults[id])
  palette[id]=id==='core'?Array(5).fill(integer(rgb(colors[id]))):ramp(colors[id],id==='ion');
 palette.gold=mark.color===defaults.ivory?basePalette.ivory:ramp(mark.color);
 if(schema===2){
  const keys=['L','R',...markZones.filter(zone=>mark.zones?.[zone])];
  palette.badgeMeshes=keys.map(k=>'Insignia_'+k);
  const ink=new Map(parts.filter(p=>p.imprint).map(p=>[p.name,p.ink]));
  palette.badge=palette.badgeMeshes.map(name=>integer(rgb(ink.get(name)??mark.color)));
 }
 return palette;
}
const stripe=p=>p.name.startsWith('Paul_Bars');
export function paint(part,recipe,regions){
 const {colors,assignments}=recipe;
 const emblem=stripe(part)||part.name.startsWith('Insignia_');
 const ink=emblem&&inkColor(recipe,part);
 if(part.imprint)part={...part,ink};
 let tone=emblem&&ink!==colors.ivory?'gold':part.tone;
 if(!emblem&&(regions||assignments)&&armorTones.includes(tone)){
  const slot=slotOf(part);
  if(regions)(regions[slot]??=new Set()).add(tone);
  tone=assignments?.[slot]?.[tone]??tone;
 }
 const hex=emblem?ink:tone==='ceramic'?ceramic:colors[tone];
 if(!hex)throw Error('도색 영역 없음 '+tone);
 if(tone===(part.sourceTone??part.tone)&&hex===defaults[tone])return {...part,tone};
 const material=structuredClone(part.material);
 material.name=tone;
 material.pbrMetallicRoughness.baseColorFactor=[...rgb(hex).map(n=>linear(n/255)),1];
 return {...part,tone,material};
}

// Shoulder slope and roof are separate planes. Project onto each in local
// coordinates so a crest stays seated while the shoulder folds and rolls.
export function symbolTriangles(unit,side,mark){
 const s=side==='L'?-1:1;
 const tris=[];
 if(crests.has(mark.id)){
  // Front badges use world X. Flank markings use the same local Z on both sides.
  const mirror=unit.badge&&(mark.id==='feather'||mark.id==='crest-roen-white-wing')?-s:1;
  // Inset the quill to clear the tapered bottom of the badge at 115%.
  const size=unit.direct ? 1 : unit.badge ? .79 : mark.id==='feather' ? .91 : .9;
  for(const face of crests.get(mark.id))tris.push(face.map(({x,y})=>[mirror*x*size,y*size]));
 }else if(mark.id.startsWith('unit-')){
  // Viewed from either flank the number must read from left to right.
  [...mark.id.slice(-2)].forEach((n,i)=>digits[n].forEach((mask,j)=>{
   for(let k=0;k<3;k++)if(mask&(4>>k)){
    const x=4*i+k-3.5,y=2.5-j;
    const quad=[[x,y],[x+1,y],[x+1,y-1],[x,y-1]].map(([u,v])=>[(unit.badge?1:-s)*u*.27,v*.34]);
    tris.push(quad.slice(0,3),[quad[0],quad[2],quad[3]]);
   }
  }));
 }else if(mark.id==='bars'){
  for(const k of [-.35,.35]){
   const u=[k+.04,.82],v=[k+.51,.82],w=[k-.04,-.82],z=[k-.51,-.82];
   tris.push([u,v,w],[u,w,z]);
  }
 }else if(mark.id==='star'){
  const points=Array.from({length:10},(_,i)=>{
   const angle=i*Math.PI/5,r=i%2?.46:1;
   return [Math.sin(angle)*r,Math.cos(angle)*r];
  });
  points.forEach((p,i)=>tris.push([[0,0],p,points[(i+1)%10]]));
 }else{
  for(const k of [-1,1]){
   const u=[0,.94],v=[k,-.18],w=[k,-.88],z=[0,.12];
   tris.push([u,v,w],[u,w,z]);
  }
 }
 return tris;
}
function emblem(unit,side,template,mark){
 const s=side==='L'?-1:1;
 const kind=unit.markKind??unit.kind;
 const a=kind==='shield'?1.23:kind==='scout'?.88:1;
 const outer=kind==='scout'?18:15;
 const tris=symbolTriangles(unit,side,mark);
 const positions=[],normals=[],indices=[];
 if(unit.badge){
  const [cx,cy,z,size]=unit.badge;
  for(const [x,y] of tris.flat()){
   positions.push(s*cx+x*size*mark.scale,cy+y*size*mark.scale,z);
   normals.push(0,0,1);
   indices.push(indices.length);
  }
 }else for(const roof of [false,true]){
  if(roof&&crests.has(mark.id))continue;
  const slope=(outer-8)/10;
  const q=1/Math.hypot(1,slope);
  for(const tri of tris)for(const [x,y] of tri){
   const t=.5+.39*y*mark.scale,z=4.35*x*mark.scale;
   const point=roof?[s*(2-4*y*mark.scale),13.23,z]:[s*(outer+(8-outer)*t+.19),2+t*10,z];
   positions.push(...point.map(v=>a*v));
   normals.push(...(roof?[0,1,0]:[s*q,slope*q,0]));
   indices.push(indices.length);
  }
 }
 // Both sides of these small plates use the donor's double-sided material.
 for(let i=0;i<indices.length;i+=3){
  const [a,b,c]=[0,1,2].map(n=>positions.slice(3*(i+n),3*(i+n+1)));
  const [x,y,z]=b.map((v,k)=>v-a[k]),[u,v,w]=c.map((n,k)=>n-a[k]);
  if((y*w-z*v)*normals[3*i]+(z*u-x*w)*normals[3*i+1]+(x*v-y*u)*normals[3*i+2]<0)[indices[i+1],indices[i+2]]=[i+2,i+1];
 }
 return {...template,name:'Insignia_'+side,positions:new Float32Array(positions),normals:new Float32Array(normals),indices:new Uint16Array(indices)};
}
export function decorate(parts,unit,side,mark){
 const plain=parts.filter(p=>!stripe(p));
 if(mark.id==='none'||(mark.side!=='both'&&mark.side!==side))return plain;
 const template=unit.badge?parts.find(p=>p.tone==='ivory'):parts.find(stripe);
 if(unit.badge||mark.id!=='bars')return [...plain,emblem(unit,side,template,mark)];
 if(mark.scale===1)return parts;
 // Change the stripe width and gap together, including the wrap over the rim.
 return parts.map(p=>stripe(p)?{...p,positions:p.positions.map((v,i)=>i%3===2?v*mark.scale:v)}:p);
}
