import {plate} from '../plate.mjs';

// Static Heron study. A forward knee and a high rear hock carry the load
// down to the forked toe. The toes and rear spur share the ground plane.
const dimensions={
 light:{hip:8,height:59,width:.90,spread:6},
 standard:{hip:8.5,height:57,width:1,spread:7},
 heavy:{hip:13.5,height:51,width:1.16,spread:7.5}
};

export function strutParts(frame,templates){
 const {hip,height,width,spread}=dimensions[frame];
 const parts=[],materials=Object.fromEntries(templates.map(p=>[p.tone,p.material]));
 for(const side of ['L','R']){
  const sign=side==='L'?-1:1;
  // Affine mapping keeps the top socket at the D06 hip while splaying the foot.
  const delta=([x,y,z])=>[sign*(width*x-spread*y/57),height*y/57,width*z];
  const point=p=>{
   const [x,y,z]=delta(p);
   return [sign*(hip+spread)+x,y,z];
  };
  function add(name,tone,path,offset,bevel=.1){
   const mesh=plate(path.map(point),delta(offset),bevel);
   parts.push({name:'Strut_'+name+'_'+side,parent:'Hull',tone,material:materials[tone],...mesh});
  }
  const flank=(name,tone,x,d,zy,b)=>add(name,tone,zy.map(([z,y])=>[x,y,z]),[d,0,0],b);
  const front=(name,tone,z,d,xy,b)=>add(name,tone,xy.map(([x,y])=>[x,y,z]),[0,0,d],b);
  function bearing(name,z,y,r,w){
   function disk(id,tone,x,d,radius,n=12){
    const path=Array.from({length:n},(_,i)=>{
     const a=(i+.5)*Math.PI*2/n;
     return [z+radius*Math.cos(a),y+radius*Math.sin(a)];
    });
    flank(name+id,tone,x,d,path);
   }
   disk('Axle','mask',w,2*w,r);
   disk('Ring','steel',w+.52,.8,r*.8);
   disk('Seal','joint',w+.8,.53,r*.59);
   disk('Cap','crimson',w+1.15,.5,r*.43,8);
   disk('Pin','ion',w+1.29,.28,r*.21,6);
  }
  // Octagonal hydraulic cylinder in the sagittal plane.
  function rod(name,tone,x,a,b,r){
   const dz=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dz,dy);
   const path=Array.from({length:8},(_,i)=>{
    const theta=(i+.5)*Math.PI/4,t=Math.sin(theta)*r/length;
    return [x+r*Math.cos(theta),b[1]+dz*t,b[0]-dy*t];
   });
   add(name,tone,path,[0,dy,dz],.04);
  }

  // Forward-swept haunch, projecting patella and side trunnion.
  bearing('Hip',0,56,3.85,4.35);
  flank('Femur','joint',4.2,8.4,[[-5,55],[2,58],[15,43],[12,37],[6,38],[-5,50]]);
  flank('Haunch','ivory',5.8,11.6,[[-5,52],[-1,55],[7,54],[15,47],[12,42],[4,42],[-5,48]],.2);
  flank('HipFlute','steel',6.04,.65,[[-4,51],[1,52],[8,46],[5,45]],.12);
  flank('PatellaShell','mask',5.4,10.8,[[6,44],[11,47],[17,45],[17,39],[12,35],[6,37]]);
  front('Patella','crimson',18,6,[[-5,44],[-3.5,46.5],[3.5,46.5],[5,44],[3.7,38],[0,35],[-3.7,38]],.23);
  front('KneeVent','mask',18.18,.42,[[-2.5,43],[2.5,43],[2,41.3],[-2,41.3]]);
  front('KneeLight','ion',18.35,.3,[[-2,42.8],[2,42.8],[1.7,42],[-1.7,42]]);
  bearing('Knee',10.5,41,3.75,5.95);

  // Broad diagonal shank. Leave daylight between the spar and piston.
  flank('Spar','joint',3.55,7.1,[[10,44],[12,39],[-10,20],[-15,25]]);
  flank('Mantle','ivory',4.65,9.3,[[8,43],[6,37],[-10,25],[-15,29],[-4,39]],.18);
  flank('Stripe','crimson',4.9,.75,[[3,39],[-6,31],[-12,29],[-5,36]]);
  for(const x of [-2.2,2.2]){
   const id=x<0?'Inner':'Outer';
   rod(id+'Piston','steel',x,[12,38],[-9,20],1.04);
   rod(id+'Sleeve','mask',x,[-9,20],[1.5,29],1.66);
   rod(id+'Collar','ivory',x,[.3,27.97],[1.8,29.26],1.78);
  }
  flank('HockCowl','crimson',4.8,9.6,[[-19,30],[-10,29],[-6,23],[-9,19],[-16,22]],.17);
  bearing('Hock',-11.5,24,4.4,5.1);

  // Narrow forward return, with a long inset on the shin.
  flank('Metatarsal','joint',3.1,6.2,[[-16,24],[-10,26],[4,8],[0,4],[-5,7]]);
  flank('Greave','ivory',4,8,[[-12,19],[-6,21],[4,10],[2,6],[-4,8]],.15);
  flank('Recess','mask',4.21,.6,[[-9,18],[-6,18.8],[1.6,10],[-2,11]]);
  flank('Charge','ion',4.38,.35,[[-7.8,17.3],[-6,17.6],[-1,12.2],[-2.3,12.6]]);
  flank('Instep','joint',4.54,9.08,[[-5,7],[-2,10],[4,9],[9,5],[7,2],[-4,3]]);
  bearing('Ankle',0,6.5,3.34,4.7);
  flank('Spur','steel',2.1,4.2,[[-11,0],[-8,5],[-3,7],[0,3],[-7,0]]);
  for(const toe of [-1,1]){
   const name=toe<0?'Inside':'Outside';
   // Offset the two claw tips laterally as they extend beyond the foot.
   const claw=(id,tone,zy,d,b)=>{
    const path=zy.map(([z,y])=>[toe*(2.55+.13*(z-5)+d/2),y,z]);
    add(name+id,tone,path,[toe*d,0,0],b);
   };
   claw('Knuckle','crimson',[[3,7],[7,8],[12,4],[10,1],[5,1]],4.75,.2);
   claw('Talon','ivory',[[8,5.5],[11,5.7],[16,2],[17,0],[10,0],[8,2]],3.65,.27);
  }
 }
 return parts;
}