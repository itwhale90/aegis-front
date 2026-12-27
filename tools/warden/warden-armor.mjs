import {segmentOf} from '../frame/humanoid-frame.mjs';
import * as T from '../../assets/three/three.module.min.js';
import {group,plate,ivory,white,rose,steel,dark,joint,black} from '../../web/src/mechs/lancer-model.mjs';

const blue=new T.MeshBasicMaterial({color:0x128aff});
const ice=new T.MeshBasicMaterial({color:0x68edff});
const enamel=new T.MeshStandardMaterial({color:ivory,emissive:0x6b4840,flatShading:true});
function cut(mesh,shape){
 const g=mesh.geometry,points=g.attributes.position;
 for(let i=0;i<points.count;i++)points.setXYZ(i,...shape(points.getX(i),points.getY(i),points.getZ(i)));
 g.computeVertexNormals();
 for(const line of mesh.children.filter(o=>o.isLineSegments)){
  line.geometry.dispose();
  line.geometry=new T.EdgesGeometry(g,40);
 }
 return mesh;
}

// Attach shells in joint space. Segment groups inherit only the editable length.
export function mountWarden(m,detailed=false){
 const {head,hips,trunk,waist,gun,base}=m;
 const shells=[],covered=[];
 function shell(parent,name,replace=false){
  if(replace)covered.push(...parent.children.filter(o=>o.isMesh));
  const node=group(parent,name);
  shells.push(node);
  return node;
 }
 const helmet=shell(head,'Warden helmet',true);
 plate(helmet,joint,0,-.02,.07,1.02,.73,1.1,.14,.83,-.08);
 plate(helmet,black,0,0,.61,.94,.46,.24,.08,.84,-.03);
 plate(helmet,blue,0,-.03,.745,.72,.28,.046,.035,.84);
 plate(helmet,ice,0,.015,.774,.57,.086,.022,.015);
 cut(plate(helmet,white,0,.42,.08,1.14,.45,1.44,.12,.85,-.095),
  (x,y,z)=>[x,y+Math.max(0,-z)*.14,z+(y<0?.03:0)]);
 plate(helmet,ivory,0,.77,-.34,.18,1.02,.33,.05,.73).rotation.x=-.18;
 plate(helmet,dark,0,-.24,.52,.62,.19,.36,.06,.72);
 const hull=shell(trunk,'Warden cuirass',true);
 const w=base.core,b=base.bulk;
 plate(hull,joint,0,-.05,0,1.69*w,1.04,1.18,.18,.72);
 cut(plate(hull,ivory,0,.17,.08,1.92*w,1.12,1.57,.2,.86,-.12),
  (x,y,z)=>[x*(y<0?.78:1),y+(z<0?.08:0),z+(y>0&&z>0?.12:0)]);
 plate(hull,dark,0,-.17,.81,.99*w,.51,.31,.08,.68,-.09);
 plate(hull,black,0,-.045,.96,.83*w,.16,.08,.02);
 plate(hull,blue,0,-.04,1.01,.66*w,.085,.04,.015);
 plate(hull,dark,0,.44,-.81,1.47*w,1.43,.62,.13);
 for(let i=0;i<3;i++)plate(hull,black,0,.77-i*.22,-1.13,.64*w,.12,.07,.02);
 const belt=shell(waist,'Warden belt');
 plate(belt,dark,0,.46,.13,1,.49,.87,.09,.85);
 const pelvis=shell(hips,'Warden pelvis');
 plate(pelvis,ivory,0,-.04,.42,.81*w,.73,.58,.13,.71,-.12);
 const rifle=shell(gun,'Warden carbine');
 plate(rifle,dark,0,.31,.47,.61,.65,2.02,.09);
 plate(rifle,steel,0,.59,.43,.64,.22,1.9,.05);
 plate(rifle,rose,0,.31,1.51,.59,.62,.21,.07);
 plate(rifle,black,0,.31,1.62,.34,.41,.05,.025);
 for(const {s,shoulder,upper,fore,thigh,shin,foot,hand} of m.limbs){
  plate(helmet,steel,s*.50,0,-.04,.14,.45,.58,.06);
  const pod=group(hull,'Vector pod',s*.88*w,1.22,-.87);
  pod.rotation.x=-.17;
  plate(pod,dark,0,0,0,.98,.87,1.35,.16);
  plate(pod,steel,0,.14,0,1,.65,1.38,.15);
  plate(pod,rose,0,.39,-.05,.72,.2,1.1,.075);
  for(const end of [-1,1]){
   plate(pod,black,0,0,end*.70,.79,.58,.15,.10);
   plate(pod,blue,0,0,end*.79,.49,.29,.05,.045);
   plate(pod,ice,0,.04,end*.82,.38,.11,.025,.025);
  }
  const pad=shell(shoulder,'Warden pauldron',true);
  pad.rotation.z=-s*.20;
  pad.scale.set(b,b,b);
  plate(pad,joint,0,-.31,0,1.08,.51,1.11,.14);
  cut(plate(pad,ivory,0,.03,0,1.36,1.12,1.47,.19,.91,-.10),
   (x,y,z)=>[x*(y>0?.9:1.03),y-s*x*.06,z*(y>0?.86:1)]);
  const badge=group(pad,'Unit marking',s*.69,0,.05);
  badge.rotation.y=s*Math.PI/2;
  plate(badge,blue,0,0,0,.47,.47,.15,.02);
  plate(badge,white,0,0,.09,.23,.23,.02,.01);
  const segment=(node,name)=>shell(segmentOf(node),name,true);
  const sleeve=segment(upper,'Warden upper arm');
  plate(sleeve,dark,0,-.65*base.arm,0,.54*b,1.14*base.arm,.61*b,.10);
  plate(sleeve,steel,0,-.78*base.arm,.14*b,.47*b,.42,.53*b,.08);
  const cuff=segment(fore,'Warden bracer');
  plate(cuff,joint,0,-.59*base.arm,0,.54*b,1.13*base.arm,.58*b,.09);
  plate(cuff,ivory,0,-.54*base.arm,0,.83*b,.87*base.arm,.86*b,.14,.88);
  const glove=shell(hand,'Warden knuckles');
  plate(glove,steel,s*.13*b,.02,0,.43*b,.42*b,.62*b,.08);
  const quad=segment(thigh,'Warden thigh');
  plate(quad,joint,0,-.67*base.leg,0,.6*b,1.23*base.leg,.64*b,.11);
  cut(plate(quad,ivory,0,-.51*base.leg,.06,.99*b,1.01*base.leg,1.03*b,.18,.78,-.18),
   (x,y,z)=>[x*(y<0?.78:1),y,z]);
  const calf=segment(shin,'Warden greave');
  plate(calf,dark,0,-.72*base.leg,0,.54*b,1.39*base.leg,.61*b,.11);
  cut(plate(calf,ivory,0,-.68*base.leg,-.03,.94*b,1.04*base.leg,.98*b,.15,.85,.11),
   (x,y,z)=>[x*(y<0?.72:1),y+Math.abs(x)*.28,z]);
  plate(calf,ivory,0,-1.22*base.leg,.045,.81*b,.38*base.leg,.84*b,.085,.86);
  const boot=shell(foot,'Warden boot',true);
  plate(boot,steel,0,-.19,.10,.56*b,.57,.71,.105,.79,-.1);
  plate(boot,dark,0,-.33,.44,.47*b,.34,.43,.075,.69,-.065);
  for(const z of [.77,1.11])plate(rifle,blue,s*.314,.33,z,.04,.39,.245,.025);
 }
 if(detailed)machinePanels(shells);
 // Only tint the outer plates. Keep ink shells and the shared chassis untouched.
 for(const node of shells)node.traverse(o=>{
  if(o.isMesh&&o.material.color.getHex()===ivory)o.material=enamel;
 });
 return visible=>{
  for(const o of shells)o.visible=visible;
  for(const o of covered)o.visible=!visible;
 };
}

// Q: compound bevels, recessed sensors and separate sliding guards.
function machinePanels(shells){
 for(const part of shells){
  const pivot=part.parent.parent;
  const side=Math.sign(part.name==='Warden greave'?pivot.parent.position.x:pivot.position.x);
  const objects=part.children.filter(o=>o.isMesh);
  switch(part.name){
   case 'Warden helmet':
    cut(objects[4],(x,y,z)=>[x*(z>0?.86:1),y+(z<0?.09:0),z+(y<0?.08:0)]);
    plate(part,joint,0,.14,.81,.84,.084,.11,.018);
    plate(part,steel,0,-.26,.68,.52,.17,.17,.04,.68);
    for(const s of [-1,1])plate(part,rose,s*.48,.02,.15,.17,.39,.53,.06,.66,-.05);
    break;
   case 'Warden cuirass':
    cut(objects[1],(x,y,z)=>[x*(y<0?.85:1),y+(z<0?.12:0),z+(y>0?.08:0)]);
    for(const s of [-1,1]){
     const collar=plate(part,white,s*.52,.63,.11,.35,.19,1.05,.05,.65,-.13);
     collar.rotation.z=-s*.23;
     const guard=plate(part,rose,s*.71,.06,.55,.30,.59,.59,.09,.68,-.07);
     guard.rotation.z=-s*.29;
     for(let j=0;j<2;j++)plate(part,joint,s*.72,.12-j*.12,.83,.13,.055,.04,.012);
    }
    break;
   case 'Warden pauldron':{
    const s=Math.sign(part.parent.position.x);
    cut(objects[1],(x,y,z)=>[x*(z>0?.90:1),y-s*x*.08,z]);
    plate(part,white,0,.54,-.03,.91,.22,1.02,.09,.86,-.065);
    plate(part,rose,0,-.36,.18,1.11,.22,1.03,.065,.89,-.04);
    for(let i=0;i<2;i++)plate(part,steel,s*(.25+i*.116),.18,.66,.065,.23,.06,.02);
    break;
   }
   case 'Warden bracer':
    plate(part,rose,0,-.92,.02,.76,.18,.77,.055);
    plate(part,white,0,-.51,.38,.52,.63,.19,.085,.8,-.055);
    break;
   case 'Warden thigh':
    cut(objects[1],(x,y,z)=>[x*(z>0?.92:1),y,z+(y>0?.07:0)]);
    plate(part,rose,side*.31,-.46,-.1,.33,.63,.79,.11,.78,-.14);
    plate(part,ivory,0,-.67,.42,.61,.81,.38,.12,.82,-.08);
    break;
   case 'Warden greave':
    cut(objects[1],(x,y,z)=>[x*(y<0?.88:1),y,z+(y>0?.09:0)]);
    plate(part,ivory,side*.28,-.49,-.23,.34,.71,.69,.10,.65,-.11);
    plate(part,white,0,-.72,.39,.43,.76,.19,.06,.78,-.07);
    break;
   case 'Warden boot':
    plate(part,rose,0,-.16,.38,.45,.25,.36,.055,.74,-.09);
    break;
   case 'Warden carbine':
    plate(part,joint,0,.72,-.12,.35,.18,.51,.045);
    for(let j=0;j<3;j++)plate(part,dark,0,.702,.35+j*.16,.41,.07,.085,.01);
    break;
  }
 }
}
