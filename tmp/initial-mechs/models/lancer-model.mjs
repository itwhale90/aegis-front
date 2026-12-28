import * as T from '../../../assets/three/three.module.min.js';

const ivory=0xf4d5c9, white=0xffe9dc, rose=0xc198a2, steel=0x97768c, dark=0x584259, joint=0x352838, black=0x170f20, gold=0xffa011;
const materials=new Map();
function material(color){
 if(typeof color==='object')return color;
 if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,flatShading:true,roughness:.78}));
 return materials.get(color);
}
function group(parent,name,x=0,y=0,z=0){
 const node=new T.Group();
 node.name=name;
 node.position.set(x,y,z);
 parent.add(node);
 return node;
}
const border=new T.MeshBasicMaterial({color:0x170f20,side:T.BackSide});
const ink=new T.LineBasicMaterial({color:0x211526});
function mesh(parent,geometry,color,x,y,z,edges=true){
 const obj=new T.Mesh(geometry,material(color));
 obj.position.set(x,y,z);
 parent.add(obj);
 if(edges&&typeof color==='number'){
  geometry.computeBoundingBox();
  const size=geometry.boundingBox.getSize(new T.Vector3());
  if(Math.min(...size.toArray())>.24){
   const shell=new T.Mesh(geometry,border);
   shell.scale.set(1+.066/size.x,1+.066/size.y,1+.066/size.z);
   shell.name='Ink';
   obj.add(shell);
  }
 }
 if(edges)obj.add(new T.LineSegments(new T.EdgesGeometry(geometry,38),ink));
 return obj;
}
// Eight-sided armor cross section, independently tapered at the forward end.
function plate(parent,color,x,y,z,w,h,d,bevel=.08,taper=1,drop=0){
 const a=w/2,b=h/2,c=Math.min(bevel,a*.85,b*.85);
 const rim=[[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]];
 const verts=[],faces=[];
 for(const [u,v] of rim)verts.push(u,v,-d/2);
 for(const [u,v] of rim)verts.push(u*taper,v*taper+drop,d/2);
 for(let i=0;i<8;i++){
  const j=(i+1)%8;
  faces.push(i,j,j+8,i,j+8,i+8);
  if(i>0&&i<7)faces.push(0,i+1,i,8,i+8,i+9);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 g.setIndex(faces);
 g.computeVertexNormals();
 return mesh(parent,g,color,x,y,z);
}
function piston(parent,color,start,end,r){
 const from=new T.Vector3(...start),to=new T.Vector3(...end),v=to.clone().sub(from);
 const mid=from.lerp(to,.5);
 const obj=mesh(parent,new T.CylinderGeometry(r,r,v.length(),10),color,...mid.toArray(),false);
 obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
 return obj;
}
export function makeLancer({retro=false}={}){
 const root=new T.Group();
 root.name='Lancer';
 const glow=new T.MeshStandardMaterial({color:0xd263ff,emissive:0x7400ff,emissiveIntensity:1.4});
 const core=new T.MeshBasicMaterial({color:0xf5aaff});
 const hips=group(root,'Pelvis',0,1.13,0);
 plate(hips,dark,0,0,0,1.75,.76,1.27,.24,.78,-.06);
 const chest=group(hips,'Chest',0,.2,0);
 plate(chest,joint,0,.34,-.1,1.92,.97,1.62,.22);
 plate(chest,ivory,0,.3,.52,1.84,.79,1.34,.21,.63,-.17);
 plate(chest,steel,0,-.05,.68,1.36,.36,.82,.11,.68,-.09);
 plate(chest,black,0,.79,.77,1.02,.59,.87,.13,.8,-.12);
 plate(chest,glow,0,.68,1.216,.67,.31,.045,.07);
 plate(chest,core,0,.72,1.244,.44,.11,.015,.02);
 plate(chest,ivory,0,1.04,.49,1.24,.56,1.44,.15,.71,-.21);
 plate(chest,white,0,1.29,.43,.7,.1,1.14,.04,.84,-.16);
 const legs=[];
 for(const side of [-1,1]){
  const sign=side<0?'L':'R';
  const shoulder=group(chest,'Shoulder_'+sign,side*1.24,.63,-.05);
  shoulder.rotation.z=side*.25;
  plate(shoulder,ivory,0,0,0,1.03,.93,1.18,.2,.79,-.1).userData.shoulder=true;
  plate(shoulder,rose,0,-.35,-.03,.92,.38,1.02,.13,.82);
  for(const k of [-1,1])plate(shoulder,gold,side*.519,.05,k*.1,.024,.28,.117,.005).rotation.x=-.43;
  plate(chest,steel,side*.62,.94,.44,.23,.32,.78,.06,.85,-.17);
  const pack=group(chest,'Booster_'+sign,side*.89,.58,-1.03);
  plate(pack,dark,0,0,0,.88,1.16,.91,.13);
  plate(pack,ivory,0,.29,-.05,1.02,.81,1.09,.15,.9,.08).userData.paintLevel=1;
  plate(pack,black,0,-.12,-.51,.72,.61,.16,.12);
  plate(pack,glow,0,-.12,-.61,.53,.38,.07,.09);
  for(let i=-1;i<=1;i++)plate(pack,dark,0,i*.12-.12,-.66,.54,.045,.05,.01);
  const hip=group(hips,'Hip_'+sign,side*1.01,.14,0);
  piston(hip,joint,[0,0,0],[side*.66,-.51,.1],.37);
  piston(hip,retro?glow:gold,[side*.35,.39,.26],[side*.83,-.49,.41],retro ? .16 : .131);
  const shin=group(hip,'Shin_'+sign,side*.68,-.51,.07);
  shin.rotation.z=side*.23;
  plate(shin,ivory,0,-.07,0,1.06,.81,1.13,.16,.89,-.13);
  plate(shin,white,side*.47,0,-.07,.29,.76,.89,.1,.76,-.14);
  plate(shin,joint,0,-.49,.03,.66,.45,.73,.12);
  const foot=group(shin,'Foot_'+sign,0,-.55,0);
  foot.rotation.z=-side*.23;
  foot.rotation.y=side*.94;
  plate(foot,steel,0,.015,.27,1.08,.56,1.39,.12,.82,-.12);
  plate(foot,joint,0,-.245,.25,1.12,.19,1.43,.06,.82,-.04);
  plate(foot,dark,0,-.05,-.57,.77,.37,.52,.09);
  plate(foot,rose,0,.19,.53,.72,.13,.6,.035,.84,-.15);
  legs.push({hip,shin,foot,side});
 }
 const mountX=retro ? 1.12 : 0;
 plate(chest,dark,mountX,retro ? 1.4 : 1.2,-.76,1.39,retro ? .9 : .5,1.22,.14);
 const turret=group(chest,'TurretYaw',mountX,retro ? 2.21 : 1.81,-.79);
 turret.rotation.y=.52;
 const gun=group(turret,'GunPitch');
 gun.rotation.x=-.082;
 plate(gun,steel,0,0,-.08,1.39,1.01,1.36,.19);
 plate(gun,dark,0,0,-.86,1.16,.83,.39,.14);
 for(let i=-1;i<=1;i++)plate(gun,black,0,i*.16,-1.063,.76,.09,.02,.02);
 for(const side of [-1,1]){
  piston(turret,dark,[side*.54,0,0],[side*.79,0,0],.32);
  piston(turret,rose,[side*.79,0,0],[side*.83,0,0],.21);
  plate(turret,steel,side*.71,-.25,0,.18,.66,.27,.055);
 }
 const slide=group(gun,'BarrelSlide',0,0,.36);
 if(retro)slide.scale.z=1.29;
 plate(slide,dark,0,0,.46,.98,.85,1.14,.12);
 plate(slide,ivory,0,.31,.58,1.04,.31,.92,.07).userData.paintLevel=1;
 plate(slide,joint,0,0,2.31,.68,.68,2.93,.08);
 for(const side of [-1,1]){
  plate(slide,glow,side*.35,0,2.33,.045,retro ? .285 : .21,2.62,.012);
  plate(slide,core,side*.375,0,2.33,.012,retro ? .16 : .103,2.53,.004);
 }
 for(const y of [-1,1]){
  plate(slide,y>0?ivory:steel,0,y*.264,2.32,.8,.206,2.77,.048);
  if(!retro)for(let k=0;k<3;k++)plate(slide,y>0?white:steel,0,y*.357,1.46+k*.82,.81,.137,.46,.033);
 }
 plate(slide,steel,0,0,3.77,.83,.83,.31,.09);
 plate(slide,black,0,0,3.933,.63,.67,.035,.075);
 plate(slide,glow,0,0,3.96,.47,.56,.023,.045);
 plate(slide,black,0,0,3.98,.34,.44,.025,.023);
 const muzzle=group(slide,'Muzzle',0,0,4);
 return {retro,root,hips,chest,legs,turret,gun,slide,muzzle,glow};
}

export const durations=[3.2,2.8,3,1.65];


const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
export function animateLancer(model,clip,t){
 const {root,hips,chest,legs,gun,slide}=model;
 const phase=t*Math.PI*2;
 const drive=clip===1?Math.sin(Math.PI*t)**2:0;
 const fire=clip===2, recoil=clip===3;
 const stamp=fire ? .41 : .22;
 const age=t-stamp;
 const charge=fire?smooth(.03,.39,t)*(1-smooth(.41,.59,t)):0;
 const kick=fire||recoil?smooth(0,.055,age)*(1-smooth(.055,.37,age)):0;
 const drift=Math.sin(phase);
 root.position.set(0,.46+.07*drift+.19*drive-.1*charge,-.22*kick+.64*drive);
 hips.rotation.x=drive*.16-.105*kick;
 chest.rotation.x=-.07*kick;
 gun.rotation.x=-.082-.045*kick+.028*charge-.13*drive;
 slide.position.z=.36-.48*kick;
 for(const {hip,shin,foot,side} of legs){
  if(model.retro){
   // Suspend the shins below the hip, with toes trailing behind the torso.
   hip.position.set(side*.91,.21,-.26);
   hip.rotation.z=-side*(.49+.12*drive);
   hip.rotation.x=-.23+.26*drive-.09*kick;
   shin.rotation.z=side*.55;
   shin.rotation.x=.51+.23*drive;
   foot.rotation.y=side*.16;
   foot.rotation.x=1.69;
   foot.scale.set(.74,.95,.85);
   continue;
  }
  hip.rotation.x=drive*(.57+side*.22*drift)-.09*kick;
  hip.rotation.z=side*(.08*drive-.08*charge);
  shin.rotation.x=.21*drive;
  foot.rotation.x=drive*.22;
 }
 return {phase,drive,fire,age,charge,drift};
}
export {group,plate,piston,ivory,white,rose,steel,dark,joint,black,gold};
