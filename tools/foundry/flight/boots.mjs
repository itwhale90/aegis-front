import {Vector3} from '../../../assets/three/three.module.min.js';
import {plate} from '../../../production/parts/kits/plate.mjs';

// Half width, length in multiples of the ankle-to-toe reach, and nose width.
// Keep the same contact height and centreline as the neutral SD-02 blueprint.
const profiles={
 light:    {width:5.35,reach:1.46,nose:.22,heel:.31},
 standard: {width:6.35,reach:1.43,nose:.33,heel:.35},
 heavy:   {width:9.15,reach:1.51,nose:.54,heel:.41}
};

// Sweep faceted cross sections from heel to tip. Each station describes
// [forward, half width, lower edge, crown] in the boot's normalised space.
function shell(stations,point,mirror){
 const rings=stations.map(([z,w,low,high])=>{
  const section=(x,y)=>point(x*w,low+y*(high-low),z);
  return [section(-.62,.88),section(0,1),section(.62,.88),section(1,.57),
   section(.87,0),section(-.87,0),section(-1,.57)];
 });
 const positions=[],normals=[],indices=[];
 function triangle(a,b,c){
  if(mirror)[b,c]=[c,b];
  const normal=new Vector3().subVectors(b,a).cross(new Vector3().subVectors(c,a)).normalize();
  const start=positions.length/3;
  for(const p of [a,b,c]){
   positions.push(p.x,p.y,p.z);
   normals.push(normal.x,normal.y,normal.z);
  }
  indices.push(start,start+1,start+2);
 }
 const rear=rings[0],front=rings.at(-1);
 for(let i=2;i<rear.length;i++){
  triangle(rear[0],rear[i-1],rear[i]);
  triangle(front[0],front[i],front[i-1]);
 }
 for(let n=1;n<rings.length;n++){
  const a=rings[n-1],b=rings[n];
  for(let i=0;i<a.length;i++){
   const j=(i+1)%a.length;
   triangle(a[i],b[i],b[j]);
   triangle(a[i],b[j],a[j]);
  }
 }
 return {positions:new Float32Array(positions),normals:new Float32Array(normals),indices:new Uint16Array(indices)};
}

// Geometry only. The ankle joint and all tracks are shared with the B pose.
export function fitBoots(pieces,frame,joints){
 const {width,reach,nose,heel}=profiles[frame];
 const heavy=frame==='heavy',light=frame==='light';
 const parts=pieces.filter(p=>!/^ankle[LR]$/.test(p.parent));
 const materials=new Map(pieces.filter(p=>!p.imprint).map(p=>[p.tone,p.material]));
 for(const side of ['L','R']){
  const parent='ankle'+side,sign=side==='L'?-1:1;
  const ankle=joints[parent],toe=joints['toe'+side];
  const height=ankle[1]-toe[1],depth=(toe[2]-ankle[2])*reach;
  const point=(x,y,z)=>new Vector3(sign*x*width+z*reach*(toe[0]-ankle[0]),(y-1)*height,z*depth);
  function add(label,tone,geometry){
   const sourceTone=materials.has(tone)?tone:'steel';
   parts.push({name:'Boot_'+label+'_'+side,parent,tone,sourceTone,material:materials.get(sourceTone),...geometry});
  }
  const form=(name,tone,sections)=>add(name,tone,shell(sections,point,sign<0));

  // The narrow hinge is visible between the greave and the overlapping sabaton.
  form('Socket','joint',[[-.20,.42,.44,1.14],[0,.64,.31,1.33],[.22,.48,.46,1.13]]);
  form('Keel','mask',[[-heel,.57,.23,.56],[-.19,.83,.065,.64],[.31,.88,.065,.57],
   [.79,nose+.22,.065,.32],[.96,nose,.10,.24]]);
  form('Heel','steel',[[-heel,.52,.29,.74],[-.12,.91,.16,.86],[.29,.84,.16,.66]]);

  // A long pointed leading edge on the light frame and a broader, stepped
  // bumper on the heavy. Both maintain a flat load surface beneath the toe.
  form('Toe','crimson',[[.16,.72,.24,.71],[.43,1,.16,.81],[.78,nose+.31,.14,heavy?.58:.49],
   [1,nose,.18,heavy?.43:.28]]);
  form('Instep',heavy?'crimson':'steel',[[.015,.75,.50,.87],[.22,.98,.37,1.02],
   [.48,.86,.44,.88],[.58,light?.36:.59,.48,.77]]);
  if(heavy){
   form('Bumper','steel',[[.76,.8,.10,.46],[.93,.71,.09,.47],[1.02,.53,.16,.36]]);
  }
  // Raised ridge on top and a swept outboard cheek. The inner face stays
  // plain to leave clearance when the legs pass one another during flight.
  const ridge=heavy?.48:light?.18:.31;
  const crest=[[0,.12],[-ridge,.26],[-ridge*.78,.41],[0,.55],[ridge*.78,.41],[ridge,.26]];
  add('Crest','ivory',plate(crest.map(([x,z])=>point(x,1.16-.58*z,z).toArray()),[0,height*.23,0],.13));
  // Recess the dark keel between the raised heel and forefoot pads.
  for(const [name,back,front,w] of [['HeelPad',-.19,.08,.57],['Tread',.25,.66,nose+.11]]){
   const outline=[[-w,back],[w,back],[w*.86,front],[0,front+.08],[-w*.86,front]];
   add(name,'joint',plate(outline.map(([x,z])=>point(x,0,z).toArray()),[0,-height*.15,0],.16));
  }
  const cheek=heavy?[[-.36,.76],[-.12,.85],[.22,.65],[.17,.31],[-.16,.24]]:
   [[-heel-.07,.94],[-.10,.83],[.24,.54],[.18,.27],[-.12,.34]];
  add('Spur',heavy?'steel':'crimson',plate(cheek.map(([z,y])=>point(1.02,y,z).toArray()),
   [sign*width*.56,0,0],.16));
 }
 return parts;
}
