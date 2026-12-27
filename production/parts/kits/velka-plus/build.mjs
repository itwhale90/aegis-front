// Run with Node. Joint-local U, +Y up, +Z forward. Retain the source surfaces
// verbatim, including the six Paul_Bars panels and animated nozzle contents.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {strict as assert} from 'node:assert';
import {pack,unpack} from '../../../../tools/foundry/glb.mjs';
import {slotOf} from '../../../../tools/foundry/slots.mjs';
import {plate} from '../plate.mjs';

const slots=['head','chest','shoulderL','shoulderR','back','jets'];
const [red,steel,dark,white,mint]=['crimson','steel','mask','ivory','ion'];
const ring=(x,y,r,n=8)=>Array.from({length:n},(_,i)=>{
 const a=(i+.5)*2*Math.PI/n;
 return [x+r*Math.cos(a),y+r*Math.sin(a)];
});

for(const source of ['37-flint@V04','38-crag@V04','39-swift@V05','40-spire@V04']){
 const id=source.split(/[-@]/)[1];
 const heavy=id==='crag',fast=id==='swift',gun=id==='spire';
 const original=slots.flatMap(slot=>unpack(readFileSync(new URL('../../library/'+source+'/'+slot+'.glb',import.meta.url))).parts);
 const materials=new Map(original.map(p=>[p.tone,p.material]));
 const parts=original.slice();
 const counts=new Map();
 // Project a profile onto a sloping front, rear or outboard plane.
 function plane(parent,side,axis='front',scale=1){
  const map=(x,y,z)=>(axis==='side'?[side*z,y,x]:[side*x,y,axis==='rear'?-z:z]).map(v=>v*scale);
  return (label,tone,path,z,depth,dx=0,dy=0,bevel=.13)=>{
   const prefix=(parent==='waist'&&axis==='rear'?'Pack_':'Plus_')+label;
   const index=counts.get(prefix)??0;
   counts.set(prefix,index+1);
   const name=index?prefix+'.'+String(index).padStart(3,'0'):prefix;
   const outline=path.map(([x,y])=>map(x,y,z+dx*x+dy*y));
   assert(materials.has(tone));
   parts.push({name,parent,tone,material:materials.get(tone),...plate(outline,map(0,0,depth),bevel)});
  };
 }
 const head=plane('neck',1),body=plane('waist',1);
 if(heavy){
  head('Salet',steel,[[-5,14],[5,14],[4,10.1],[0,8.2],[-4,10.1]],20,4,0,-.51);
  head('Keystone',white,[[-1.8,13],[1.8,13],[1.3,10.3],[0,9.7],[-1.3,10.3]],20.5,1,0,-.51);
  body('Bulwark',steel,[[-9,17],[9,17],[8,10],[4,6],[-4,6],[-8,10]],19.4,5,0,.1);
  body('Radiator',dark,[[-6,15],[6,15],[5,9],[-5,9]],20.1,2,0,.1);
  for(const y of [10.6,13.2])body('Shutter',steel,[[-4.8,y],[4.8,y],[4.8,y+1.2],[-4.8,y+1.2]],20.9,1.4,0,.1);
 }else if(fast){
  head('Prow',steel,[[-1,7],[1,7],[2.5,4],[0,.1],[-2.5,4]],12.6,3,0,.34);
  head('Pilot',white,[[-1.4,10],[1.4,10],[.7,15.2],[-.7,15.2]],31.7,3,0,-1.49);
 }else if(gun){
  head('Hood',red,[[-4.6,17.2],[-3,18.4],[3,18.4],[4.6,17.2],[3.6,16.5],[-3.6,16.5]],17,6);
  head('Filter',steel,[[-4,4.6],[4,4.6],[2,.5],[-2,.5]],12,3,0,.4);
  body('Baffle',steel,[[-6,17.7],[6,17.7],[4,14],[-4,14]],18.5,5);
  body('Index',white,[[-3,17],[3,17],[2.4,15.5],[-2.4,15.5]],19,1);
 }else{
  head('Dorsal',steel,[[-2.7,11],[2.7,11],[2,17.6],[-2,17.6]],26.5,3.7,0,-1);
  head('Beacon',mint,[[-1.5,12],[1.5,12],[1.2,14],[-1.2,14]],27,1.2,0,-1);
  head('Bridge',red,[[-1.1,9.4],[1.1,9.4],[.65,5.1],[0,4.1],[-.65,5.1]],14.8,3);
 }
 for(const [s,side] of [[-1,'L'],[1,'R']]){
  const h=plane('neck',s),ear=plane('neck',s,'side'),b=plane('waist',s);
  h('Brow',heavy?steel:red,[[.12,8.1],[9.6,fast?11.8:10.5],[8,12.7],[.12,10.5]],fast?16.4:15.2,3.5,-.45);
  h('Mandible',heavy?red:steel,[[2.4,5.4],[8,6.5],[10,4.8],[6.3,.45],[4,.9]],14.2,4,-.53);
  if(fast){
   ear('Feather',white,[[2,10.6],[-2,13.5],[-19,19],[-10,14.2]],10.7,2,-.24);
  }else if(heavy){
   ear('Cheek',steel,[[6,9],[3,11],[-5,10],[-6,2],[3,.6],[6,4]],11.75,3);
   ear('Disc',dark,ring(.5,6,3.1),12.2,1.4);
   ear('Boss',red,ring(.5,6,2.1),12.7,1.2);
  }else if(gun){
   h('Guard',red,[[4,11],[8.5,11],[7,14],[4.2,16.5]],16.6,5,-.54);
   ear('Pickup',steel,[[5,9],[4,11],[-6,9],[-7,4],[5,6]],11.5,3.3);
   ear('Scope',mint,[[3,7.3],[3,9],[-4,7.8],[-4,6.2]],11.85,1.2);
  }else if(s===1){
   ear('Receiver',dark,ring(0,7.5,4.35),11.7,3);
   ear('Disc',steel,ring(0,7.5,3.5),12.4,1.5);
   ear('Hub',white,ring(0,7.5,1.7,6),12.9,1.3);
  }
  if(heavy){
   b('Bastion',red,[[6,8],[9,18.6],[21,18.8],[26,13],[23,6.8],[11,4]],23,8,-.24);
   b('Lock',steel,[[10,9],[12,16.5],[20,16.5],[22.5,13],[20,9]],23.9,3,-.24);
   b('Pivot',dark,ring(16,12.8,3.4),24.6,2,-.24);
   b('Boss',white,ring(16,12.8,2.1,6),25.2,1.8,-.24);
  }else if(fast){
   b('Blade',steel,[[3,12],[18,18],[20,13],[7,4],[4.8,5]],21.4,6,-.43);
   b('Foil',red,[[3.6,11],[15,18.5],[21,18],[17,13],[5,8]],22.6,5,-.43);
   b('Flash',white,[[5,10],[17,16.5],[13.5,13],[5,9]],23.1,1.7,-.43);
  }else if(gun){
   b('Manifold',steel,[[5,4],[6,15],[10,18],[14,15],[13,6],[8,2]],20.9,6,-.27);
   b('Duct',dark,[[7,6],[7,14],[10,16],[12,14],[11,5]],21.7,2,-.27);
   for(const y of [7,10,13])b('Cell',mint,[[8,y],[11,y-.5],[11,y+.75],[8,y+1.35]],22.1,1,-.27);
  }else{
   b('Inlet',dark,[[5,6],[6,13],[13,15],[14,8],[10,5]],20.8,5,-.29);
   for(const y of [7.4,10])b('Fin',steel,[[7,y],[12.4,y+1.6],[12.4,y+2.9],[7,y+1.3]],21.5,1.9,-.29);
   b('Collar',red,[[.2,14],[14,19],[21,16.5],[20,13],[5,12]],21.8,7,-.3);
   b('Chevron',white,[[2.3,14.1],[14,17.7],[16,16.5],[5,13.6]],22.25,1.5,-.3);
  }
  const cap='pauldron'+side,scale=heavy?1.23:fast?.88:1;
  const p=plane(cap,s,'front',scale),aft=plane(cap,s,'rear',scale);
  if(heavy){
   p('Shield',steel,[[-4,7],[5,9],[15,0],[14,-6],[1,-5],[-4,-1]],15.6,6,0,-.1);
   p('Pad',red,[[-2,6],[5,7],[12,0],[11,-4],[1,-3],[-2,0]],16.8,4,0,-.1);
   p('Lock',dark,ring(4,1.6,4),17.7,2.7);
   p('Boss',steel,ring(4,1.6,3,6),18.3,1.7);
   p('Stud',white,ring(4,1.6,1.55,6),18.8,1.3);
  }else if(fast){
   p('Feather',steel,[[-4,5],[4,7],[18,-3],[16,-6],[1,-2]],15.2,5,0,-.12);
   p('Edge',red,[[-3,6],[4,8],[19,-4],[9,-1],[-2,3]],16,4,0,-.12);
   p('Flash',mint,[[0,5],[4,5.5],[12,0],[4,3]],16.5,1.3,0,-.12);
  }else if(gun){
   p('Optic',steel,[[-5,6],[4,9],[10,3],[10,-3],[-2,-4],[-5,-1]],15,5);
   p('Socket',dark,ring(2,2.4,5.2,12),16,3);
   p('Iris',red,ring(2,2.4,4.2,12),16.8,2);
   p('Aperture',dark,ring(2,2.4,3.2,12),17.3,1.6);
   p('Lens',mint,ring(2,2.4,2.45,12),17.8,1.2);
  }else{
   p('Intake',dark,[[-4,6],[5,8],[11,1],[-3,0]],15.1,5,0,-.15);
   p('Signal',mint,[[-2,5],[5,6],[7,4],[-2,3]],15.7,1.6,0,-.15);
   p('Skirt',steel,[[-4,1],[10,3],[16,-4],[9,-5],[-3,-3]],15.9,6,0,-.12);
   p('Rim',red,[[-4,2],[9,3.5],[14,-3],[-3,-.6]],16.7,3,0,-.12);
  }
  aft('Shroud',steel,[[-4,7],[5,8],[heavy?15:12,0],[11,-5],[-3,-2]],15,6,0,-.15);
  aft('Exit',dark,[[-2,5],[5,6],[9,0],[-1,.2]],15.6,2,0,-.15);
  aft('Rail',red,[[-1,3],[6,4],[7,2],[-1,1.5]],16.15,1.5,0,-.15);
  // Service rails frame the original spine grille and keep the elevation
  // mechanism clear. Jet covers attach to the mount, never to the plume.
  const pack=plane('waist',s,'rear'),jet=plane('jetMount'+side,s,'side');
  const tip=heavy?12:fast?11:10;
  pack('Fairing',heavy?steel:red,[[4.8,18],[tip,22],[12,17],[11,3],[7,.5],[5,5]],24,8,-.14);
  pack('Channel',dark,[[6,16],[9.7,18.5],[9.7,6],[6,4]],24.7,2,-.14);
  for(let i=0;i<(gun?3:heavy?2:1);i++){
   const y=6+i*3.6;
   pack('Marker',i===0?mint:steel,[[6.5,y],[9.1,y+1],[9.1,y+3],[6.5,y+2]],25.1,1,-.14);
  }
  jet('Vane',heavy?steel:red,[[1,-2],[-4,0],[-10,-6],[-11,fast?-16:-12],[-4,-11],[0,-7]],6.9,5,0,-.39);
  jet('Inset',dark,[[-1,-4],[-4,-2],[-8,-6],[-8,-10],[-4,-8]],7.6,2,0,-.39);
  jet('Light',gun?mint:white,[[-3,-5],[-4,-4],[-7,-7],[-7,-8.8]],8.1,1.6,0,-.39);
 }
 const nodes=[...new Set(parts.map(p=>p.parent))].map(name=>({name}));
 const bytes=pack({nodes,parts},{merge:false});
 const built=unpack(bytes);
 assert.deepEqual(built.parts.slice(0,original.length),original);
 assert.deepEqual(new Set(built.parts.slice(original.length).map(slotOf)),new Set(slots));
 assert.equal(built.animations.length,0);
 writeFileSync(new URL(id+'.glb',import.meta.url),bytes);
 console.log(id,original.length,'+',parts.length-original.length,bytes.length,createHash('sha256').update(bytes).digest('hex'));
}
