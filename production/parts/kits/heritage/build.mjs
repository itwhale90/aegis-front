// Rebuild from the released models, without copying any hero animation or weapon rig.
import {readFileSync,writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {pack,unpack} from '../../../../tools/foundry/glb.mjs';
import {plate} from '../plate.mjs';
import {slotOf} from '../../../../tools/foundry/slots.mjs';

const here=import.meta.url;
const read=path=>readFileSync(new URL(path,here));
const base=unpack(read('../../../../mechs/37-flint/04-model/model.glb')).parts;
const materials=new Map(base.map(p=>[p.tone,p.material]));
const mounts={
 '05-regulus':['R15',[.78,.81,.88],[2,3.5,18.9,3.55]],
 '09-fenrir':['F23',[.92,.97,.9],[8,2.7,14.65,3.25]],
 '10-paladin':['P05',[.8,.84,.84],[4,6.8,13.85,3.8]],
 '18-rampart':['R21',[.79,.95,.83],[1,-.5,18.15,3.35]]
};
const one=[1,1,1];
const zero=[0,0,0];
const sideOf=s=>s<0?'L':'R';
function refit(p,scale,offset){
 const positions=p.positions.map((v,i)=>v*scale[i%3]+offset[i%3]);
 const normals=p.normals.map((v,i)=>v/scale[i%3]);
 for(let i=0;i<normals.length;i+=3){
  const n=Math.hypot(normals[i],normals[i+1],normals[i+2]);
  assert(n>0);
  for(let j=0;j<3;j++)normals[i+j]/=n;
 }
 return {positions,normals,indices:p.indices};
}

export function forge(source){
 const [version,head,badge]=mounts[source];
 const id=source.slice(3),dir='../../../../mechs/'+source+'/';
 const meta=JSON.parse(read(dir+'mech.json'));
 assert.equal(meta.version,version);
 const model=unpack(read(dir+meta.model));
 const parts=[];
 const lion=id==='regulus',wolf=id==='fenrir',knight=id==='paladin',tank=id==='rampart';
 function add(parent,name,tone,mesh){
  assert(materials.has(tone),tone);
  const prefix=parent==='waist'&&name.startsWith('Pack_')?'Pack_':'';
  parts.push({name:prefix+id+'_'+name,parent,tone,material:materials.get(tone),...mesh});
 }
 for(const p of model.parts){
  let {parent,name,tone}=p,scale=one,offset=zero;
  const s=parent.endsWith('L')?-1:1;
  if(parent==='neck')scale=head;
  else if(parent==='waist'){
   // R15's shoulder shells were built in the torso's local coordinates.
   if(lion&&/^Armor_(Mantle|Escutcheon|RimGuard)/.test(name)){
    const sign=Math.sign(p.positions[0]);
    parent='pauldron'+sideOf(sign);
    offset=[-24.11765*sign,-13.82353,3.4538];
   }else{
    if(wolf&&/^(PackSupport|BackLatch)/.test(name))name='Pack_'+name;
    if(tank){
     if(/^(DuctRim|ReturnDuct|Scanner|SensorBase)/.test(name))continue;
     if(/^(Anchor|Backplane|Slat)/.test(name))name='Pack_'+name;
     scale=[.81,.87,.77];
    }
   }
  }else if(/^(mantle|pauldron)[LR]$/.test(parent)){
   parent='pauldron'+sideOf(s);
  }else if(parent.startsWith('booster')){
   if(lion)scale=[.85,.9,.94];
   if(tank)scale=[.8,.84,.84];
  }else if(parent.startsWith('jetMount')){
   // Translate the entire short R21 turbine to the longer common nozzle axis.
   if(tank)offset=[s*2,-8.9,-3.4];
  }else continue;
  if(tone==='gold')tone='ivory';
  if(tone==='amber')tone='ion';
  if(wolf&&/^(Skull|Jaw|PodHood|Snout|Sleeve|Shoulder|Pauldron|Pectoral)/.test(name))tone='crimson';
  if(knight&&/^(Helm_(Brow|Temple)|Paul_Shell|Body_(Breast|Centre)|Cloak_Mantle|Jetpack_Casing)/.test(name))tone='crimson';
  if(tank&&/^(Brow$|Crest|Shoulder|Battery|Pectoral|Tank|Lug)/.test(name))tone='crimson';
  if(lion&&/^(Armor_WingPanel|Armor_MantleCap)/.test(name))tone='steel';
  add(parent,name,tone,refit(p,scale,offset));
 }
 // The game toggles Jet_* at the nozzle pivot. Keep a single emitter per leg.
 parts.push(...base.filter(p=>p.parent.startsWith('nozzle')));
 for(const s of [-1,1]){
  const side=sideOf(s);
  const stamp=(parent,name,tone,path,z,depth,dx=0,dy=0)=>
   add(parent,name+side,tone,plate(path.map(([x,y])=>[s*x,y,z+dx*x+dy*y]),[0,0,depth],.1));
  const shoulder='pauldron'+side;
  const [x,y,z,r]=badge;
  const panel=(k,b)=>[[-1,b],[1,b],[1.42,.42],[1.25,-.85],[0,-1.56],[-1.25,-.85],[-1.42,.42]]
   .map(([u,v])=>[x+u*r*k,y+v*r*k]);
  stamp(shoulder,'Socket','joint',panel(1.15,1.24),z-.82,6.4);
  stamp(shoulder,'Bezel','ivory',panel(1.08,1.24),z-.48,1.35);
  stamp(shoulder,'Enamel','steel',panel(.97,1.24),z-.14,1);
  // Individual silhouette details. All edges are faceted solids, not decals.
  if(lion){
   stamp('neck','BladeGuard','crimson',[[5,7],[6,11],[12,14],[8,8]],12,4,-.48);
   stamp('waist','Gorget','steel',[[5,13],[15,17],[11,11],[6,8]],18,7,-.3);
   stamp('waist','Chevron','ivory',[[6,13],[14,16],[11,13],[6,11]],18.6,1.7,-.3);
   stamp('booster'+side,'WingRail','crimson',[[9,-8],[24,-17],[24,-23],[10,-14]],10,9,-.42);
  }else if(wolf){
   stamp('neck','EarGuard','steel',[[5,6],[10,10],[13,12],[10,5],[7,3]],13,7,-.64);
   stamp('neck','EarLight','ion',[[7,6],[11,10],[10,7],[7,4.6]],13.5,1.8,-.64);
   stamp('waist','Fang','ivory',[[7,18],[15,17],[13,13],[9,9]],23,6,-.44);
   stamp('booster'+side,'Chine','crimson',[[3,4],[7,8],[10,10],[8,0],[5,-4]],19,17,-.89);
  }else if(knight){
   stamp('neck','Diadem','steel',[[1,11],[4,14.5],[8,17],[5,10],[3,9]],12,4,-.33);
   stamp('waist','Ribbon','ivory',[[3,14],[14,18],[12,15],[4,11]],19.8,4,-.24);
   stamp('waist','Tassel','steel',[[4,6],[9,11],[7,4],[4,1]],19,5,-.32);
   stamp('booster'+side,'Clasp','ivory',[[-6,-9],[1,-2],[5,-10],[0,-15]],6,11,0,.4);
  }else{
   stamp('neck','Guard','steel',[[6,4],[7,8],[12,9],[11,5],[8,3]],14,6,-.45);
   stamp('waist','Apron','steel',[[9,7],[18,8],[16,4],[9,3]],21,7,-.27);
   for(let i=0;i<3;i++){
    const a=10+2*i;
    stamp('waist','Slit'+i,'mask',[[a,4.6],[a+.8,6.9],[a+2,7],[a+1.1,4.7]],21.5,1.5,-.27);
   }
   stamp('jetMount'+side,'Coupler','steel',[[-4,1],[5,2],[8,-9],[4,-12],[-4,-9]],2,9);
   stamp('jetMount'+side,'Fin','crimson',[[1,0],[7,-2],[11,-12],[4,-8]],3,5);
  }
 }
 const nodes=[...new Set(parts.map(p=>p.parent))].map(name=>({name}));
 const bytes=pack({nodes,parts},{merge:false});
 assert.deepEqual(new Set(parts.map(slotOf)),new Set(['head','chest','shoulderL','shoulderR','back','jets']));
 writeFileSync(new URL(id+'.glb',here),bytes);
 return {id,badge,version};
}
export const sources=Object.keys(mounts);
