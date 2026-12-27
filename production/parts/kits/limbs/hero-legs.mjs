// Authoring space is Flint V04. +Y up, +Z forward, right shell at +X.
// Copy just the neutral armour surfaces. The receiving rig owns every track.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {unpack} from '../../../../tools/foundry/glb.mjs';
import {plate} from '../plate.mjs';

const read=path=>readFileSync(new URL('../../../../mechs/'+path,import.meta.url));
const standard=unpack(read('37-flint/04-model/model.glb'));
const materials=new Map(standard.parts.map(p=>[p.tone,p.material]));
const joint=(model,id)=>model.nodes.find(n=>n.name===id).translation;
const sources={
 regulus:['05-regulus','R15','Regulus_R1'],
 fenrir:['09-fenrir','F23','Hull'],
 paladin:['10-paladin','P05','Hull'],
 rampart:['18-rampart','R21','Hull']
};

// The hip-knee and knee-ankle axes are not parallel across models. Derive
// both shear terms from the distal pivot, keeping the proximal pivot fixed.
function segment(from,to,width,depth){
 return [width,to[1]/from[1],depth,(to[0]-width*from[0])/from[1],(to[2]-depth*from[2])/from[1],0];
}
function reshape(p,[sx,sy,sz,xy,zy,dy],side){
 const positions=new Float32Array(p.positions.length),normals=new Float32Array(p.normals.length);
 const indices=p.indices.slice();
 for(let i=0;i<positions.length;i+=3){
  const y=p.positions[i+1];
  positions[i]=side*(p.positions[i]*sx+y*xy);
  positions[i+1]=y*sy+dy;
  positions[i+2]=p.positions[i+2]*sz+y*zy;
  const u=p.normals[i]/sx,w=p.normals[i+2]/sz;
  const v=(p.normals[i+1]-u*xy-w*zy)/sy;
  const length=Math.hypot(u,v,w);
  assert(length>0);
  normals[i]=side*u/length;normals[i+1]=v/length;normals[i+2]=w/length;
 }
 if(side<0)for(let i=0;i<indices.length;i+=3)[indices[i],indices[i+1]]=[indices[i+1],indices[i]];
 return {positions,normals,indices};
}
function paint(id,p){
 const part=p.name.split('.')[0];
 if(p.tone==='amber')return 'ion';
 if(p.tone==='gold')return 'ivory';
 if(id==='regulus'&&part==='Armor_GreaveFin')return 'crimson';
 if(id==='fenrir'&&['HipCap','Guard','KneeShell','ToeFacet'].includes(part))return 'crimson';
 if(id==='paladin'&&['Belt_Skirt','Leg_Greave','Leg_Cuissard','Boot_Band'].includes(part))return 'crimson';
 if(id==='rampart'&&part==='KneeHood'&&p.positions.every((v,i)=>i%3!==1||v<0))return 'ivory';
 if(id==='rampart'&&['HipCap','Cuisses','KneeHood','Instep','RearSkirt'].includes(part))return 'crimson';
 return p.tone;
}

export function heroLegs(id){
 assert(Object.hasOwn(sources,id),'Unknown leg family '+id);
 const [folder,version,root]=sources[id];
 const manifest=JSON.parse(read(folder+'/mech.json'));
 assert.equal(manifest.version,version);
 const model=unpack(read(folder+'/'+manifest.model));
 const tank=id==='rampart',lion=id==='regulus',wolf=id==='fenrir';
 const hipY=joint(standard,'hipR')[1],waistScale=tank?.86:1;
 const floor=Math.min(...model.parts.filter(p=>p.parent==='ankleR').map(p=>
  Math.min(...p.positions.filter((_,i)=>i%3===1))));
 const shape={
  Hull:[tank?.79:1,waistScale,tank?.82:1,0,0,hipY-waistScale*joint(model,'hipR')[1]],
  hip:segment(joint(model,'kneeR'),joint(standard,'kneeR'),tank?.8:lion?1.13:1,tank?.9:1),
  knee:segment(joint(model,'ankleR'),joint(standard,'ankleR'),tank?.78:lion?1.15:1,tank?.85:1),
  ankle:[tank?.83:lion?1.2:1,-11/floor,tank?.75:lion?1.26:wolf?.84:1,0,0,0]
 };
 const out=[];
 function add(parent,label,tone,mesh){
  assert(materials.has(tone),tone);
  const name=id+'_Leg_'+parent+'_'+label.replaceAll('.','_');
  out.push({name,parent,tone,material:materials.get(tone),...mesh});
 }
 // Paladin's floating hip skirts follow the thigh. The central belt belongs
 // to Hull. Do not inherit its source's Belt_ prefix on the moving skirts.
 for(const p of model.parts){
  if(p.parent===root)add('Hull',p.name,paint(id,p),reshape(p,shape.Hull,1));
  if(!/^(hip|knee|ankle)R$/.test(p.parent))continue;
  const jointName=p.parent.slice(0,-1);
  for(const s of [-1,1])add(jointName+(s<0?'L':'R'),p.name,paint(id,p),reshape(p,shape[jointName],s));
 }

 // The bevels are geometry rather than view-facing highlights. Keep the
 // buried lip deep enough to seat even at the facet changes on both shins.
 for(const s of [-1,1]){
  const side=s<0?'L':'R';
  function shell(j,label,tone,points,z,depth,dx=0,dy=0){
   const poly=points.map(([x,y])=>[x*s,y,z+x*dx+y*dy]);
   add(j==='Hull'?j:j+side,label+side,tone,plate(poly,[0,0,depth],.13));
  }
  function flank(j,label,tone,points,x,depth){
   add(j+side,label+side,tone,plate(points.map(([z,y])=>[x*s,y,z]),[s*depth,0,0],.14));
  }
  if(lion){
   shell('Hull','Vamplate','steel',[[2,62],[7,64],[6,59],[3,55]],17,6,-.55);
   shell('hip','Fauld','crimson',[[-2,-6],[6,-3],[11,-12],[6,-16],[2,-12]],9,6,-.25);
   shell('hip','FauldTip','ivory',[[4,-11],[10,-11],[7,-15],[5,-14]],9.7,2,-.25);
   shell('knee','Bevor','crimson',[[-4,3],[.5,6],[5,2],[3,-3],[0,-5],[-3,-2]],10.6,6,0,-.18);
   shell('knee','Shield','steel',[[-2,2],[.5,4],[3,2],[1,-2],[0,-2]],11.4,2,0,-.18);
   shell('ankle','Sabatons','crimson',[[-3,-2],[1,1],[5,-2],[2,-10.8],[0,-10.8]],9,6,0,-.42);
   shell('ankle','ToeLine','ivory',[[0,-2],[1,-.6],[2,-2],[1,-8]],9.7,2,0,-.42);
  }else if(wolf){
   shell('Hull','Hook','steel',[[4,59],[10,62],[15,59],[10,55],[5,54]],14.2,8,-.35);
   shell('hip','Patella','steel',[[7,-19],[11,-14],[12,-20],[9,-29],[7,-28]],17,8,-.47,.05);
   shell('hip','Claw','ivory',[[8,-19],[10,-17],[10,-21],[8,-26]],17.7,2,-.47,.05);
   shell('knee','Spur','crimson',[[4,-3],[9,1],[9,-6],[6,-12],[4,-10]],17.5,8,-.78);
   shell('ankle','Toe','steel',[[-3,-4],[2,-2],[5,-6],[2,-10.8],[-1,-10]],13,6,0,-.36);
   shell('ankle','Claw','crimson',[[-1,-5],[2,-4],[3,-6],[1,-10]],13.8,2,0,-.36);
  }else if(tank){
   shell('Hull','Buckle','steel',[[.2,63],[4,63],[3,59],[.2,58]],17.6,4);
   shell('hip','Lamella','joint',[[-5,-12],[5,-11],[8,-17],[4,-23],[-4,-21]],11.2,7,0,.09);
   shell('hip','Piston','steel',[[-4,-13],[4,-12],[6,-16],[3,-20],[-3,-19]],12,2,0,.09);
   shell('hip','Bar','ivory',[[-3,-15],[4,-14],[4,-16],[-3,-17]],12.6,2,0,.09);
   flank('hip','Tasset','steel',[[-9,-16],[-2,-12],[5,-13],[8,-20],[2,-25],[-7,-24]],11.2,7);
   flank('hip','TassetLock','joint',[[-6,-17],[2,-16],[5,-20],[1,-23],[-5,-22]],12.2,2);
   flank('hip','TassetKey','ivory',[[-4,-18],[1,-17.5],[2,-19.5],[-3,-20]],12.8,2);
   shell('knee','Hinge','steel',[[4,5],[8,4],[9,1],[7,-4],[4,-4]],12.7,6,-.23);
   shell('ankle','HeelGuard','steel',[[-5,-5],[4,-5],[5,-8],[-4,-9]],16.8,6,0,-.06);
   shell('ankle','ToeLock','crimson',[[-2,-5],[2,-5],[2,-8],[-2,-8]],17.5,2,0,-.06);
  }else{
   shell('Hull','Chevron','steel',[[.1,58],[5,61],[4,57],[.1,54]],17,5,-.28);
   shell('hip','FauldRim','ivory',[[0,2],[5,2],[7,-6],[5,-8],[2,-5]],14.6,4,-.22);
   shell('hip','Star','ion',[[1,-23],[2.5,-21],[4,-23],[2.5,-27]],18.2,4,0,.13);
   shell('knee','Crest','ivory',[[-4,2],[1,4],[5,2],[3,-4],[0,-9],[-3,-4]],12.6,6,0,.18);
   shell('knee','Inlay','steel',[[-2,1],[1,2],[3,1],[0,-5]],13.4,2,0,.18);
   flank('knee','Pinion','ivory',[[-9,-11],[-4,-4],[2,-2],[0,-5]],10.6,4);
   shell('ankle','Greave','crimson',[[-4,0],[1,2],[5,-1],[4,-4],[0,-7],[-4,-4]],11,6,0,-.44);
   shell('ankle','Tip','ivory',[[-2,-3],[0,-1],[2,-3],[0,-5]],11.8,2,0,-.44);
  }
 }
 return out;
}
