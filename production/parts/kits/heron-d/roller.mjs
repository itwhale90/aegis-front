import {plate} from '../plate.mjs';

export const rollerKey='heron-d@RD01';
export const wheelScale={light:.92,standard:1,heavy:1.16};
// Paired tires on each axle. Two radii, common contact plane. Positive Z is the front of the vehicle.
export const wheels=[
 {id:'rollerDrive',radius:6,z:-6.4},
 {id:'rollerGuide',radius:5,z:9.8}
];

export const rollers=[
 {id:'roller',key:rollerKey,label:'RD-01 롤러',axles:wheels},
 {id:'roller2',key:'heron-d@RD02',label:'RD-02 후륜형',axles:[
  {id:'rollerDrive',radius:6,z:-23.5},
  {id:'rollerGuide',radius:2.5,z:11.2}
 ]}
];

// A low wedge boot carries a recessed forefoot roller. The main wheel sits
// between two trailing arms, with its axle behind the ankle, not beside it.
function heelBoot({shoe,panel,circle,addWheel,axles}){
 const [rear,front]=axles;
 const tire=(axle,width)=>{
  const parent=addWheel(axle,0),r=axle.radius;
  panel(parent,axle.id+'Tread','mask',circle(r,24),width,2*width,.07);
  for(const s of [-1,1]){
   const rim=(name,tone,size,x,d,n=16)=>panel(parent,axle.id+name+(s>0?'Out':'In'),tone,
    circle(size*r,n),s*(width+x),s*d,.07);
   if(axle===front){
    rim('Pin','joint',.64,.12,.36);
    continue;
   }
   rim('Hub','steel',.78,.18,.46);
   rim('Brake','joint',.62,.36,.4);
   for(let i=0;i<5;i++){
    const a=i*2*Math.PI/5,c=Math.cos(a),sn=Math.sin(a);
    const spoke=[[1.2,-.46],[4.35,-.9],[4.2,.32],[1.3,.58]].map(([z,y])=>[z*c-y*sn,z*sn+y*c]);
    panel(parent,'Blade'+i+(s>0?'Out':'In'),i===0?'ivory':'steel',spoke,s*(width+.49),s*.22);
   }
  }
 };
 tire(rear,2.85);
 tire(front,2.35);
 // Keep light beneath the toe and the swingarms, even when braking.
 shoe('Heel','joint',[[-6,3],[-6,8],[-3.5,11.8],[3,11.8],[7,5.3],[5.5,2]],4.1,8.2);
 shoe('Midsole','mask',[[-5.5,1.3],[-6.5,3],[5,4.2],[8,1.5]],3.95,7.9);
 shoe('Ball','joint',[[4.3,5.4],[9.3,7.2],[12.5,5.5],[12.4,5.2],[5.5,5.1]],3.62,7.24);
 shoe('Toe','ivory',[[12.1,5.2],[14.4,5.6],[18.8,4],[19.2,1.55],[14.35,1.55]],3.62,7.24,.12);
 for(const s of [-1,1]){
  shoe('Sole'+(s>0?'Out':'In'),'ivory',[[4.9,6.3],[9.6,6.8],[17,3.6],[16,1.6],[5.8,1.7]],s*3.7,s*1.12);
 }
 shoe('GuideAxle','steel',circle(.91,8).map(([u,v])=>[u+front.z,v+front.radius]),3.81,7.62);
 shoe('Flex','joint',[[2.5,8],[4,10.8],[14.2,6.4],[13.65,5.25],[7,5.3]],4.1,8.2);
 shoe('Vamp','ivory',[[2.4,10.5],[4.7,12.6],[14.4,7.65],[13.8,6.5],[10.2,6.55],[4.5,8.8]],4.34,8.68,.11);
 shoe('Cuff','ivory',[[-6,3.8],[-6.1,9.2],[-2.4,11.5],[3.9,9.8],[5.8,3],[1.4,2.1]],4.7,9.4,.11);
 shoe('Hinge','joint',circle(2.45,12).map(([z,y])=>[z-2.6,y+6.4]),5,10);
 shoe('Hub','crimson',circle(1.62,8).map(([z,y])=>[z-2.6,y+6.4]),5.23,10.46);
 const atWheel=profile=>profile.map(([z,y])=>[rear.z+z,y]);
 shoe('Bridge','joint',[[rear.z+6.4,8],[-9,9.4],[-5,8.9],[-4,4.1],[rear.z+6.4,4.1]],2.75,5.5);
 shoe('Cowl','ivory',atWheel([[-4.7,12.1],[-2.4,14.2],[3.4,14.2],[6.5,12.1]]),3.82,7.64,.12);
 shoe('Riser','ivory',atWheel([[3.2,12.45],[6.8,12.7],[10.5,8.1],[8.2,5.5],[6.25,7.4]]),3.95,7.9);
 for(const s of [-1,1]){
  const arm=(name,tone,path,x,d)=>shoe(name+(s===1?'Out':'In'),tone,path,s*x,s*d);
  arm('Clevis','steel',[[-10,7.7],[-5,9.1],[-2.8,7.3],[-4,4.4],[-8.6,4.2]],5.02,1.25);
  arm('Pivot','joint',circle(1.38,12).map(([z,y])=>[z-5.7,y+6.6]),5.25,.8);
  arm('Bolt','ivory',circle(.73,6).map(([z,y])=>[z-5.7,y+6.6]),5.42,.4);
  arm('Beam','ivory',[[rear.z-4.5,6.1],[rear.z,8.5],[-7,7.55],[-5,4],[rear.z-.9,3.5]],4.7,1.23);
  arm('Rail','crimson',[[rear.z+2,7.2],[-7.8,6.85],[-8.6,5.25],[rear.z+3.1,5.25]],4.89,.42);
  arm('Strip','ion',[[rear.z+4,6.48],[-10.2,6.36],[-10.6,5.8],[rear.z+4.6,5.8]],5,.26);
  arm('Bearing','joint',circle(1.96,12).map(([z,y])=>[z+rear.z,y+rear.radius]),4.9,2.5);
  arm('Lock','steel',circle(1.26,8).map(([z,y])=>[z+rear.z,y+rear.radius]),5.06,.41);
 }
}

export function rollerBoots(rig,links,frame,items,templates,variant){
 const {axles}=variant;
 const parts=items.filter(p=>p.name.startsWith('Ankle_'));
 const scale=wheelScale[frame];
 const material=Object.fromEntries(templates.map(p=>[p.tone,p.material]));
 for(const side of ['L','R']){
  const s=side==='L'?-1:1,ankle='ankle'+side;
  const joint=rig.nodes.find(n=>n.name===ankle);
  const height=links['hip'+side][1]+links['knee'+side][1]+links[ankle][1];
  // Side profiles use forward / height above the road / outboard depth.
  const panel=(parent,name,tone,profile,x,depth,bevel=.08)=>{
   const y0=parent===ankle?-height:0;
   const mesh=plate(profile.map(([z,y])=>[s*x*scale,y0+y*scale,z*scale]),[s*depth*scale,0,0],bevel);
   parts.push({parent,name:'RD_'+name+'_'+side,tone,material:material[tone],...mesh});
  };
  const shoe=(...args)=>panel(ankle,...args);
  const circle=(radius,n=20)=>Array.from({length:n},(_,i)=>
   [radius*Math.cos(i*Math.PI*2/n),radius*Math.sin(i*Math.PI*2/n)]);
  const addWheel=({id,radius,z},x)=>{
   const parent=id+side,translation=[s*x*scale,radius*scale-height,z*scale];
   (joint.children??=[]).push(rig.nodes.length);
   rig.nodes.push({name:parent,translation});
   return parent;
  };
  if(variant.id==='roller2'){
   heelBoot({shoe,panel,circle,addWheel,axles});
   continue;
  }
  // Mirror the axle carrier between the paired tires.
  for(const sign of [-1,1]){
   const tag=sign>0?'Out':'In';
   shoe('Stay'+tag,'steel',[[-7.8,7],[-3,10.7],[3,10.7],[11,6.1],[10,4.1],[-7.7,5]],sign*3.68,sign*1.34);
   shoe('Brace'+tag,'ivory',[[-2,8.2],[2.1,9.5],[6.5,6.8],[2.8,5.3]],sign*4.15,sign*.84);
  }
  shoe('Chassis','joint',[[-10,8],[-5,11.8],[4,11.8],[15.8,7.5],[13.5,3],[-7,3]],3.6,7.3);
  shoe('Skid','mask',[[-10,5],[14,5],[13,2.2],[-8,2.2]],3.8,7.7);
  shoe('Toe','ivory',[[1.7,11.25],[5.8,11.25],[16,7.4],[15.2,5.6],[5,6.65]],3.9,8,.15);
  shoe('Bumper','crimson',[[10,6.35],[16,7.45],[16,4.55],[11.5,4.4]],3.95,8);
  shoe('Motor','steel',[[-11,8.3],[-11,12.5],[-6.8,15],[-1,12.6],[-2.2,7.5]],4.2,7.65);
  shoe('RearGuard','crimson',[[-13.5,11.8],[-7,15.7],[-1,13.5],[-2.5,11],[-8.5,10.9]],6.8,10,.12);
  shoe('Fork','ivory',[[-4.5,11.8],[.5,12],[6,6],[3,3.3],[-1.6,4.8]],5.85,2.55);
  shoe('Intake','mask',[[-2.9,10.8],[.35,10],[3.4,6.2],[.2,6.1]],6,.6);
  shoe('Cell','ion',[[-1.65,9.8],[0,9.3],[1.95,6.8],[.4,6.8]],6.16,.35);
  for(const axle of axles){
   const {id,radius:r,z}=axle,parent=addWheel(axle,6.08);
   shoe(id+'Axle','steel',circle(1.86,12).map(([u,v])=>[u+z,v+r]),5.4,10.8);
   // The inboard rim shares the axle; its mounting bolts face inward.
   const disk=(name,tone,size,x,d,n=20)=>{
    const shape=circle(size*r,n);
    panel(parent,id+name,tone,shape,x,d,.09);
    panel(parent,id+'Inner'+name,tone,shape,-12.16-x,-d,.09);
   };
   disk('Tire','mask',1,2.35,4.7,24);
   disk('Rim','steel',.79,2.61,.62);
   disk('Rotor','joint',.655,2.75,.58);
   disk('Bearing','crimson',.47,2.98,.58,12);
   disk('Pin','ion',.245,3.17,.35,8);
   for(let i=0;i<3;i++){
    const a=i*2*Math.PI/3;
    const spoke=[[.32,-.04],[.66,-.19],[.63,.04],[.34,.16]].map(([u,v])=>
     [r*(u*Math.cos(a)+v*Math.sin(a)),r*(v*Math.cos(a)-u*Math.sin(a))]);
    panel(parent,id+'Spoke'+i,i===0?'ivory':'steel',spoke,3.04,.44);
    panel(parent,id+'InnerSpoke'+i,i===0?'ivory':'steel',spoke,-15.2,-.44);
   }
  }
 }
 return parts;
}
