import {presets} from './warden-presets.mjs';
import * as T from '../../assets/three/three.module.min.js';
import {group,plate as box,ivory,white,rose,steel,dark,joint,black} from '../../web/src/mechs/lancer-model.mjs';

const V=T.Vector3,down=new V(0,-1,0);
const light=color=>new T.MeshBasicMaterial({color});
const blue=light(0x26baff),rim=light(0x216dd1),ice=light(0xe3ffff);
function plume(parent,color,length,radius){
 const m=new T.Mesh(new T.ConeGeometry(radius,length,5),color);
 m.rotation.x=Math.PI/2;
 m.position.z=length/2;
 parent.add(m);
 return m;
}

// Local +Z points down the barrel. Both wrists are solved in chest space.
export function makeWarden(refined=false){
 const root=new T.Group(),hips=group(root,'Pelvis'),chest=group(hips,'Hull',0,.87,0);
 box(hips,joint,0,.08,0,1.42,.77,1.03,.16);
 box(hips,ivory,0,-.05,.48,.87,.73,.53,.13,.68,-.15);
 box(chest,dark,0,-.24,0,1.74,1.03,1.28,.2,.7);
 box(chest,ivory,0,.17,.18,1.98,1.12,1.61,.25,.81,-.14);
 box(chest,joint,0,-.2,.91,1.08,.5,.37,.09,.74,-.05);
 box(chest,rim,0,-.12,1.11,.58,.14,.05);
 box(chest,dark,0,.48,-.85,1.56,1.41,.6,.14);
 const head=group(chest,'Visor',0,1.03,.49);
 box(head,joint,0,0,0,1.08,.75,1.12,.17,.8,-.08);
 box(head,black,0,.01,.62,1.01,.55,.22,.09,.88);
 box(head,blue,0,-.025,.755,.84,.32,.07,.04,.88);
 box(head,white,0,.42,.04,1.21,.49,1.42,.12,.81,-.10);
 const crest=box(head,ivory,0,.85,-.32,.19,1.11,.27,.04,.67);
 crest.name='Center crest';
 crest.rotation.x=-.18;
 const limbs=[];
 for(const side of [-1,1]){
  const pod=group(chest,'Vector pod',side*.94,1,-.81);
  box(pod,dark,0,0,0,1.06,.96,1.41,.2);
  box(pod,steel,0,.19,0,1.09,.69,1.45,.16);
  for(const sign of [-1,1]){
   box(pod,black,0,0,sign*.735,.83,.69,.14,.13);
   box(pod,blue,0,0,sign*.82,.56,.35,.06,.06);
  }
  const jet=group(pod,'Jet',0,0,-.85);
  jet.rotation.y=Math.PI;
  plume(jet,rim,2.25,.32);plume(jet,blue,1.51,.37);plume(jet,ice,.91,.38);
  const thigh=group(hips,'Thigh',side*.61,-.32,0);
  box(thigh,joint,0,-.53,0,.59,1.2,.66,.12);
  box(thigh,ivory,0,-.36,.11,.93,.97,1.06,.18,.78,-.18);
  const shin=group(thigh,'Shin',0,-1.05,.04);
  box(shin,joint,0,0,.04,.56,.61,.72,.12);
  box(shin,ivory,0,-.61,-.03,.79,1.12,.94,.14,.83,.11);
  box(shin,steel,0,-1.29,.04,.62,.83,.75,.11,.79,-.13);
  box(shin,dark,0,-1.63,.09,.53,.27,.56,.08);
  const shoulder=group(chest,'Pauldron',side*1.36,.32,0);
  box(shoulder,ivory,0,0,0,1.28,1.06,1.38,.22,.87,-.09);
  box(shoulder,rose,0,-.42,0,1.07,.31,1.2,.1);
  if(side<0){
   const badge=group(shoulder,'Insignia',-.54,0,.52);
   badge.rotation.y=-.78;
   box(badge,rim,0,0,0,.46,.46,.25,.02);
   box(badge,ivory,0,0,.14,.23,.21,.03);
  }
  const upper=group(chest,'Upper arm'),arm=group(chest,'Forearm'),hand=group(chest,'Grip');
  box(upper,joint,0,-.52,0,.54,1.16,.63,.13);
  box(upper,steel,0,-.8,.16,.41,.48,.56,.09);
  box(arm,ivory,0,-.4,0,.75,.86,.81,.16,.89);
  box(arm,dark,0,-.86,0,.51,.3,.55);
  box(hand,joint,0,0,0,.56,.51,.57,.1);
  for(const z of [-.16,.04,.24])box(hand,dark,side*.21,0,z,.22,.36,.16,.04);
  limbs.push({side,thigh,shin,shoulder,upper,arm,hand,pod,jet});
 }
 const gun=group(chest,'Carbine');
 box(gun,black,0,.02,0,.29,.81,.37);
 box(gun,dark,0,.51,.55,.64,.65,2.13,.1);
 box(gun,steel,0,.78,.56,.66,.23,1.84,.06);
 box(gun,black,0,.49,1.64,.47,.47,.07,.04);
 for(const s of [-1,1])for(const z of [.77,1.15])box(gun,blue,s*(refined ? .37 : .331),.49,z,.04,.37,.26,.03);
 const flash=group(gun,'Muzzle',0,.49,refined?1.84:1.69);
 plume(flash,light(0xff7c18),1.24,.31);
 plume(flash,light(0xffdf65),.84,.39);
 plume(flash,ice,.61,.41);
 for(let i=0;i<6;i++){
  const spark=group(flash,'Spark',0,0,.19);
  spark.rotation.set(0,.93,i*Math.PI/3,'ZXY');
  plume(spark,light(0xffae28),.63,.11);
 }
 const model={root,hips,chest,head,limbs,gun,flash,refined};
 if(refined)refine(model);
 return model;
}

function link(part,a,b){
 const axis=b.clone().sub(a);
 part.position.copy(a);
 part.scale.y=axis.length();
 part.quaternion.setFromUnitVectors(down,axis.normalize());
}
export function poseWarden(m,{boost,aim,kick,fire},t){
 const {hips,chest,gun,flash,refined,lean,study}=m;
 const fit=study&&study!=='J';
 hips.position.set(0,.11+Math.sin(t*2.6)*.088,boost*.59-kick*.16);
 hips.rotation.x=boost*.61-kick*.27;
 chest.rotation.x=.08+boost*.28+aim*.065-kick*.14;
 m.head.rotation.x=-.09-boost*.85+kick*.21;
 m.head.position.z=.49+boost*.35;
 gun.position.set(1.53-.98*aim,-1.64+aim*1.72+boost*1.09,.98+aim*.57+boost*.85-kick*.24);
 if(refined){gun.position.z+=.18;gun.position.y-=.15*aim}
 gun.rotation.x=.29*(1-aim)-chest.rotation.x-hips.rotation.x-kick*.23;
 if(lean){
  hips.position.y+=.14;
  m.head.position.z+=.25;
  gun.position.x+=.22-.17*aim;
  gun.position.y-=.22-.08*aim;
  gun.position.z+=.23-.16*aim+.34*boost;
 }
 if(study){
  const idle=1-aim;
  gun.position.x+=.13*idle;
  gun.position.z+=.16*idle;
  gun.rotation.x+=.10*idle;
  if(fit){
   hips.position.y+=.14;
   m.head.position.z+=.18;
   gun.position.y+=.29*idle;
   gun.rotation.x-=.15*idle;
  }
 }
 const tune=m.tune;
 if(tune){
  const idle=(1-aim)*(1-boost);
  gun.position.x+=tune.gunX*idle;
  gun.position.y+=tune.gunY*idle;
  gun.rotation.x+=tune.barrel*idle;
  gun.rotation.y=tune.yaw*idle;
  chest.rotation.x+=tune.lean*idle;
  hips.rotation.z=tune.roll*idle;
  m.head.position.z+=tune.face;
  if(study==='O'){
   chest.rotation.y=.05*idle;
   m.head.rotation.y=.16*idle;
   gun.position.z-=.16*idle;
  }
 }
 flash.visible=fire>.01;
 flash.scale.setScalar(fire*(1+.09*Math.sin(t*24)));
 if(lean)flash.scale.z*=.74;
 for(const {side,thigh,shin,shoulder,upper,arm,hand,pod,jet} of m.limbs){
  thigh.rotation.set(-.35+side*.16+boost*.59-kick*.45,0,side*(refined ? .19:.25));
  shin.rotation.x=.94-boost*.79-kick*.28;
  if(refined){
   thigh.rotation.x+=.14-.13*boost;
   shin.rotation.x-=.26*(1-boost);
   pod.position.z=-.97-.14*boost;
  }
  pod.position.y=1-boost*.49;
  pod.rotation.x=-.23-boost*.73;
  jet.scale.setScalar((.22+boost*.86)*(.95+.08*Math.sin(t*22+side)));
  shoulder.rotation.z=side*(.21-.12*aim);
  if(lean){
   thigh.rotation.x+=.17-.14*boost-side*.23;
   thigh.rotation.z=side*(.26-.12*boost);
   shin.rotation.x-=.19*(1-boost);
   pod.position.y+=.14;
   pod.position.z-=.09;
  }
  if(study){
   thigh.rotation.x+=(.23-side*.22)*(1-boost);
   thigh.rotation.z+=side*.065*(1-boost);
   shin.rotation.x-=.27*(1-boost);
   shoulder.rotation.z-=side*.12;
   if(fit){
    thigh.rotation.x-=(.23+side*.07)*(1-boost);
    shin.rotation.x+=.28*(1-boost);
    thigh.rotation.z-=side*.015;
    shin.rotation.x+=(.14+side*.18)*(1-boost);
   }
   if(fit)pod.position.y+=.08;
  }
  if(study==='O')thigh.rotation.z-=.088*(1-boost);
  if(tune){
   pod.position.y+=tune.podY;
   pod.position.z+=tune.podZ;
   shin.rotation.z=side*tune.ankle;
   thigh.position.z=side*tune.stride;
   shoulder.position.y=.37+tune.shoulderY;
   shoulder.rotation.z+=side*tune.slope;
   thigh.rotation.x+=(tune.hip+side*tune.stagger)*(1-boost);
   shin.rotation.x+=tune.knee*(1-boost);
   thigh.rotation.z+=side*tune.spread;
  }
  const wrist=new V(0,0,0);
  if(side<0)wrist.set(-.22,.035,.79);
  wrist.multiply(gun.scale).applyQuaternion(gun.quaternion).add(gun.position);
  if(side<0)wrist.lerp(new V(lean?-2.25:-1.88,lean?-2.06:-1.78,(lean ? .03:.31)-boost*.45),1-aim);
  if(study&&side<0)wrist.addScaledVector(new V(fit?-.22:-.38,fit ? .32:0,fit?-.12:-.37),1-aim);
  if(tune&&side<0)wrist.addScaledVector(new V(-tune.armX,tune.armY,0),1-aim);
  // Swing the support elbow forward as the wrist reaches the foregrip.
  const elbow=new V(side*(1.65-.52*aim),-.91+.74*aim+.14*boost,.14+.51*aim+.58*boost);
  if(side<0)elbow.lerp(new V(-.82,-.23,1.32-kick*.15),aim);
  if(lean)elbow.add(new V(side*.24,-.14,.03+.28*aim));
  if(study)elbow.x+=side*.23*(1-aim);
  if(study==='O'){
   const rest=(1-aim)*(1-boost);
   elbow.lerp(new V(side*1.79,-.96,side>0?.34:.15),rest);
   if(side<0)wrist.z+=.32*rest;
   hand.rotation.y=side>0?gun.rotation.y:-.45*rest;
   hand.rotation.z=side<0?.20*rest:0;
  }
  link(upper,shoulder.position,elbow);
  link(arm,elbow,wrist);
  hand.position.copy(wrist);
  hand.rotation.x=gun.rotation.x*(side<0?aim:1);
 }
}

// Cut the silhouette in local coordinates before building the ink shell.
function bevelPlate(mesh,cut){
 const geometry=mesh.geometry,points=geometry.attributes.position;
 for(let i=0;i<points.count;i++)points.setXYZ(i,...cut(points.getX(i),points.getY(i),points.getZ(i)));
 geometry.computeVertexNormals();
 for(const line of mesh.children.filter(c=>c.isLineSegments)){
  line.geometry.dispose();
  line.geometry=new T.EdgesGeometry(geometry,38);
 }
}
function refine({hips,chest,head,limbs,gun}){
 const armor=node=>node.children.filter(c=>c.isMesh);
 const [,breast]=armor(chest);
 bevelPlate(breast,(x,y,z)=>[x*(y<0 ? .84:1),y+(z<0 ? .09:0),z+(z>0&&y>0 ? .18:0)]);
 chest.position.y+=.10;
 box(chest,joint,0,-.55,.13,1.1,.46,1.04,.12);
 box(chest,steel,0,-.49,.64,.77,.13,.08,.03);
 box(hips,dark,0,0,-.58,1.1,.48,.38,.09);
 const [,mask,lens,helm]=armor(head);
 head.position.y+=.09;
 mask.scale.x=1.09;
 lens.scale.set(1.08,1.18,1);
 bevelPlate(helm,(x,y,z)=>[x*(z>0 ? .92:1.04),y+(z<0 ? .1:0),z+(y<0&&z>0 ? .09:0)]);
 box(head,dark,0,-.23,.59,.62,.19,.37,.05,.77);
 for(const {side,thigh,shin,arm,shoulder,pod} of limbs){
  box(head,steel,side*.55,-.03,-.08,.15,.46,.59,.06);
  box(chest,steel,side*.65,.57,-.94,.44,.54,.85,.08);
  box(pod,rose,0,.42,-.02,.79,.2,1.14,.09);
  box(pod,joint,0,-.38,-.48,.84,.32,.49,.08);
  shoulder.position.x=side*1.49;
  shoulder.position.y+=.05;
  bevelPlate(armor(shoulder)[0],(x,y,z)=>[x*1.09,y+(y>0 ? .12:0)-side*x*.20,z*(y>0 ? .84:1.05)]);
  const badge=shoulder.getObjectByName('Insignia');
  if(badge){badge.position.set(-.55,.02,.53);badge.scale.set(1.06,1.06,1)}
  box(shoulder,dark,0,-.55,.01,.83,.25,.98,.06);
  box(arm,rose,0,-.66,-.11,.78,.29,.73,.09);
  bevelPlate(armor(thigh)[1],(x,y,z)=>[x*(y<0 ? .77:1),y,z]);
  box(shin,black,0,.04,.34,.47,.48,.27,.09,.85);
  box(shin,steel,side*.31,.01,0,.14,.4,.46,.09);
  bevelPlate(armor(shin)[1],(x,y,z)=>[x*(y<0 ? .82:1.08),y+(z>0 ? .08:0),z+(y>0 ? .1:0)]);
  box(shin,dark,0,-1.12,.27,.46,.27,.27,.06);
  box(gun,joint,side*.34,.49,.96,.04,.54,1.05,.03);
 }
 box(gun,steel,0,.91,.12,.46,.21,.61,.04);
 box(gun,joint,0,.52,-.6,.52,.47,.38,.07);
 box(gun,black,0,.49,1.72,.57,.57,.18,.05);
 box(gun,dark,0,.49,1.82,.34,.34,.03,.02);
}
// Study I inherits B's armor cuts, with separate geometry and joint offsets.
export function makeLongFrame(){
 const m=makeWarden(true);
 m.lean=true;
 const {chest,hips,head,limbs,gun}=m;
 const plates=node=>node.children.filter(o=>o.isMesh);
 const [core,breast,vent,slot,pack,waist,belt]=plates(chest);
 for(const p of [waist,belt,core,...plates(hips)])p.scale.x=.85;
 chest.position.y+=.16;
 core.scale.y=.87;
 breast.scale.y=.94;
 vent.scale.x=.82;
 slot.scale.x=.88;
 pack.scale.x=.86;
 const [,mask,lens,helm]=plates(head);
 mask.scale.x=1.13;
 lens.scale.set(1.15,1.28,1);
 helm.scale.set(1.04,1,1.08);
 gun.scale.set(1.14,1.13,1.23);
 for(const {side,thigh,shin,shoulder,pod,arm} of limbs){
  thigh.position.set(side*.68,-.36,side*.22);
  thigh.scale.y=1.17;
  thigh.scale.x=.93;
  shin.position.y=-1.09;
  shoulder.position.set(side*1.61,.37,-.08);
  shoulder.scale.set(.95,1,1.01);
  pod.scale.set(.93,.94,1);
  // One continuous cuff and a clear recess above the ankle.
  plates(arm).at(-1).visible=false;
  plates(shin).at(-1).visible=false;
 }
 return m;
}

export const frameDefaults={legs:112,waist:90,shoulders:102,helmet:95,grip:100,weapon:107};
export function makeFrameStudy(key){
 const m=makeWarden(true);
 m.study=key;
 if(key==='J')return m;
 m.root.scale.set(.89,1,.81);
 const {chest,hips,head,limbs,gun}=m;
 const plates=node=>node.children.filter(o=>o.isMesh);
 const [core,breast,vent,slot,pack,waist,belt]=plates(chest);
 chest.position.y+=.025;
 for(const {shoulder,side} of limbs)shoulder.position.x=side*1.40;
 core.scale.y=.91;
 breast.scale.y=.93;
 pack.scale.x=.92;
 bevelPlate(breast,(x,y,z)=>[x*(y<0 ? .89:1),y,z]);
 if(key==='L'){
  const [,mask,lens,cap]=plates(head);
  mask.scale.x=1.15;
  lens.scale.set(1.22,1.22,1);
  cap.scale.z=1.08;
  bevelPlate(cap,(x,y,z)=>[x*(z>0 ? .94:1),y-(z>0 ? .045:0),z]);
  for(const {hand,shin} of limbs){
   const [,calf,ankle,toe]=plates(shin);
   bevelPlate(calf,(x,y,z)=>[x*(y<0 ? .86:1),y,z]);
   for(const p of [ankle,toe])bevelPlate(p,(x,y,z)=>[x*(y<0 ? .65:.93),y,z+y*.18]);
   toe.position.y-=.045;
   toe.scale.y=1.28;
   plates(hand)[0].scale.set(.94,1.08,.95);
   for(const finger of plates(hand).slice(1))finger.scale.y=1.14;
  }
  box(gun,steel,0,.49,1.84,.54,.59,.09,.04);
  box(gun,black,0,.49,1.9,.27,.39,.04,.02);
  m.flash.position.z=1.93;
  for(const s of [-1,1])for(const z of [.77,1.15])box(gun,blue,s*.398,.5,z,.04,.41,.29,.02);
 }
 m.resize=(v=frameDefaults)=>{
  for(const part of [core,vent,slot,waist,belt,...plates(hips)])part.scale.x=v.waist/100;
  for(const {shin,shoulder,hand} of limbs){
   shin.scale.y=1+(v.legs-100)*.016;
   shoulder.scale.x=v.shoulders/100;
   hand.scale.setScalar(v.grip/100);
  }
  head.scale.setScalar(v.helmet/100);
  gun.scale.set(1,1,v.weapon/100);
 };
 m.resize();
 if(key==='M'||key==='N'||key==='O'){
  m.adjust=values=>{
   const p=m.tune={width:.89,depth:.81,head:95,legs:112,shoulders:102,waist:90,weapon:107,
    gunX:0,gunY:0,barrel:0,face:0,podY:0,slope:0,hip:0,stagger:0,knee:0,spread:0,
    armX:0,armY:0,pods:.94,span:1.4,neck:1.12,torso:.995,thigh:1,yaw:0,lean:0,roll:0,podZ:0,ankle:0,stride:0,shoulderY:0,...values};
   m.resize({...frameDefaults,...p,helmet:p.head});
   m.root.scale.set(p.width,1,p.depth);
   head.position.y=p.neck;
   chest.position.y=p.torso;
   for(const {side,pod,shoulder,thigh} of limbs){
    pod.position.x=side*p.pods;
    shoulder.position.x=side*p.span;
    thigh.scale.y=p.thigh;
   }
  };
  m.adjust(key==='O'?{...presets.N,waist:80,span:1.28,roll:-.044,shoulders:94,
   shoulderY:.02,slope:.02,armY:-.45,armX:-.015,gunX:.14,gunY:-.055,yaw:.03,
   barrel:.01,weapon:108,spread:-.015,hip:-.22,stagger:.09,knee:.028,ankle:-.06}:presets[key]);
  if(key==='O')sculptO(m,plates);
 }
 return m;
}

// O retains N's rig. Narrow individual armor plates without pulling in the arm sockets.
function sculptO({chest,limbs,gun},plates){
 // Lift the warm plates locally, keeping the ink and the recessed joints dark.
 const enamel=plates(chest)[1].material.clone();
 enamel.emissive.setHex(0xecd6cf);
 enamel.emissiveIntensity=.29;
 const [,breast,,,pack]=plates(chest);
 breast.scale.set(.83,.89,.93);
 breast.rotation.x=-.20;
 pack.scale.x=.81;
 for(const {side,hand,upper,arm,thigh,shin} of limbs){
  box(upper,rose,0,-.60,.12,.52,.32,.52,.07);
  const [palm,...digits]=plates(hand);
  if(side<0)hand.scale.setScalar(1.09);
  const metal=plates(shin)[2].material;
  palm.material=metal;
  for(const [i,finger] of digits.entries()){
   if(i===1)finger.material=metal;
   finger.position.set(side*.22,-.04,.23-i*.18);
   finger.scale.set(1.12,1.09,1);
  }
  box(hand,rose,-side*.14,.07,.23,.27,.25,.24,.06);
  box(arm,white,-side*.13,-.43,.32,.4,.62,.19,.07,.88);
  const [,quad]=plates(thigh);
  quad.position.z+=.12;
  thigh.position.y=-.38;
  quad.rotation.x=-.09;
  quad.scale.set(.91,1.1,1);
  const [,calf,ankle,toe,knee]=plates(shin);
  knee.material=toe.material;
  knee.scale.set(.83,.86,1);
  knee.position.z+=.12;
  bevelPlate(calf,(x,y,z)=>[x*(y<0?.80:1.08),y,z]);
  calf.rotation.x=-.13;
  ankle.scale.set(.9,1,1);
  toe.scale.set(.72,1.31,.88);
  toe.position.y-=.04;
  box(shin,ivory,0,-1.06,.11,.82,.38,.87,.08,.93);
  box(shin,rose,0,-1.38,.38,.42,.33,.21,.055,.75);
 }
 const receiver=plates(gun);
 receiver[2].material=plates(limbs[0].shin)[2].material.clone();
 receiver[2].material.emissive.setHex(0x624659);
 for(const p of receiver.filter(o=>o.material===blue))p.scale.y=1.22;
 const paint=breast.material;
 chest.parent.traverse(o=>{if(o.material===paint)o.material=enamel});
 box(gun,rose,0,.49,1.78,.56,.57,.09,.05);
 box(gun,black,0,.49,1.83,.32,.39,.045,.02);
}
