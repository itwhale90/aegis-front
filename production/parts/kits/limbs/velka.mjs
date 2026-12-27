// Authoring only. Each upgrade follows its donor's local joint coordinates.
// The original rail, grip axis, moving knee and ground contacts stay intact.
import {readFileSync} from 'node:fs';
import {unpack} from '../../../../tools/foundry/glb.mjs';
import {plate} from '../plate.mjs';

const sources=new Map([['flint','37-flint@V04'],['crag','38-crag@V04'],
 ['swift','39-swift@V05'],['spire','40-spire@V04']]);
const slots=['upperL','upperR','forearmL','forearmR','handL','handR','waist','thigh','shin','feet'];
const red='crimson', iron='steel', dark='mask', pale='ivory', light='ion';
const nut=(x,y,r,n=8)=>Array.from({length:n},(_,i)=>{
 const a=(i+.5)*Math.PI*2/n;
 return [x+r*Math.cos(a),y+r*Math.sin(a)];
});

export function velka(id){
 const source=sources.get(id);
 if(!source)throw Error('벨카 부품 원본 없음 '+id);
 const read=slot=>unpack(readFileSync(new URL('../../library/'+source+'/'+slot+'.glb',import.meta.url))).parts;
 const parts=slots.flatMap(read);
 const colors=new Map([...parts,...read('head'),...read('shoulderL')].map(p=>[p.tone,p.material]));
 const heavy=id==='crag',fast=id==='swift',gun=id==='spire';
 // On the flank the first profile coordinate is forward, not outboard.
 // Reflection and winding correction both happen before the geometry is baked.
 function layer(parent,s,axis='front'){
  const xyz=(x,y,d)=>axis==='side'?[s*d,y,x]:[s*x,y,axis==='back'?-d:d];
  return (label,tone,path,d,depth,slope=0)=>{
   if(!colors.has(tone))throw Error('도색 누락 '+tone);
   const name=(parent==='Hull'||label.startsWith('Skirt')?'Belt_':'')+
    id+'_'+parent+'_'+label;
   const outline=path.map(([x,y])=>xyz(x,y,d+y*slope));
   parts.push({parent,name,tone,material:colors.get(tone),...plate(outline,xyz(0,0,depth),.12)});
  };
 }

 const buckle=layer('Hull',1),rear=layer('Hull',1,'back');
 buckle('Keel',iron,[[-5,57],[5,57],[4,50],[0,47],[-4,50]],17.3,5);
 if(heavy){
  buckle('Catch',dark,nut(0,53,4.2),18,2);
  buckle('Boss',pale,nut(0,53,2.6,6),18.6,1.5);
 }else if(gun){
  buckle('Port',dark,[[-3,56],[3,56],[2.4,50],[-2.4,50]],18,2);
  for(let i=0;i<2;i++){
   const y=51.5+2.3*i;
   buckle('Charge'+i,light,[[-2,y],[2,y],[2,y+1.15],[-2,y+1.15]],18.4,1);
  }
 }else{
  buckle('Buckle',fast?pale:red,[[-3.8,56],[3.8,56],[2.5,52],[0,49],[-2.5,52]],18,1.8);
  buckle('Catch',fast?red:pale,[[-2.7,55.5],[2.7,55.5],[1.5,53],[-1.5,53]],18.6,1.2);
 }
 rear('Latch',iron,[[-9,60],[9,60],[7,51],[0,49],[-7,51]],12,4);
 rear('Plug',dark,[[-6,58],[6,58],[5,53],[-5,53]],12.8,1.8);
 rear('Pin',red,[[-4,57],[4,57],[4,54],[-4,54]],13.4,1.4);

 for(const [s,side] of [[-1,'L'],[1,'R']]){
  const arm=layer('shoulder'+side,s,'side');
  arm('Yoke',heavy?red:iron,[[-7,-3],[-3,-1],[1,-3],[0,-9],[-4,-11],[-7,-8]],8.15,4);
  arm('Axle',dark,nut(-3,-6,3.25),8.7,1.6);
  arm('Nut',gun?light:heavy?pale:red,nut(-3,-6,1.95,6),9.2,1.2);

  const fore=layer('elbow'+side,s),outside=layer('elbow'+side,s,'side');
  const fist=layer('grip'+side,s,'side');
  const big=heavy&&side==='L';
  if(heavy){
   // The striking gauntlet and shield arm are intentionally asymmetric.
   const z=big?13.2:11.2;
   fore('Guard',iron,[[-4,-5],[1,-2],[8,-4],[10,-10],[7,-14],[-2,-13]],z,6);
   fore('Face',red,[[-2,-5],[2,-3.6],[7,-5],[8.5,-10],[6,-12.5],[0,-12]],z+.85,2);
   fore('Socket',dark,nut(3,-8.5,3.2),z+1.4,1.6);
   fore('Stud',pale,nut(3,-8.5,1.8,6),z+2,1.4);
   if(big){
    outside('Bumper',iron,[[-8,-6],[-4,-2],[6,-3],[10,-9],[6,-14],[-5,-13]],13.2,5);
    outside('Bolt',dark,nut(1,-8.5,4.5),14,2.5);
    outside('Head',red,nut(1,-8.5,3,6),14.7,1.6);
   }
  }else if(fast){
   // Leave the outside rail and the two blade channels clear.
   fore('Vambrace',iron,[[-3,-4],[1,-2],[7,-6],[4,-14],[-1,-10]],8.25,4);
   fore('Sweep',pale,[[-2,-4],[1,-3],[5.8,-6.4],[4.2,-9.3]],8.85,1.3);
   fore('SweepTip',red,[[0,-7],[4.5,-10.5],[3.9,-13],[1,-10]],8.8,1.2);
  }else{
   outside('Panel',iron,[[-6,-6],[-3,-2],[6,-4],[8,-11],[5,-14],[-4,-13]],9.95,4);
   outside('Pocket',dark,[[-4,-6],[4,-5],[6,-11],[-3,-12]],10.7,1.8);
   if(gun){
    for(let j=0;j<3;j++){
     const y=-7-1.85*j;
     outside('Channel'+j,j===0?light:red,[[-2.6,y],[3.4,y+.5],[3.6,y-.5],[-2.3,y-1]],11.2,1.1);
    }
    fore('Module',iron,[[-2,-4],[4,-3],[7,-7],[5,-13],[-1,-12]],9.3,4);
    fore('Window',light,[[1,-5],[4,-5],[4,-9],[1,-10]],10,1.5);
   }else{
    outside('Flange',red,[[-3,-7],[3,-6],[5,-10],[-2,-11]],11.35,1.6);
    outside('Stripe',pale,[[-2,-8],[3,-7],[3.5,-8.5],[-1.5,-9.5]],11.8,1.1);
    fore('Cuff',iron,[[-1,-9],[7,-8],[6,-13],[0,-14]],9.45,4);
   }
  }
  // Finger guards stay outside the palm. Nothing enters the handle channel.
  const k=big?1.55:1;
  const at=path=>path.map(([x,y])=>[x*k,y*k]);
  fist('Dorsal',iron,at([[-4,2],[-2,4],[3,3],[4,-2],[2,-4],[-4,-3]]),6.2*k,2*k);
  fist('Knuckle',fast?pale:red,at([[-3,1],[-1,3],[2.4,2],[3,-.8],[-2.8,-1]]),6.75*k,1.2*k);
  for(let i=0;i<3;i++){
   const x=i*2.4-2.4;
   fist('Digit'+i,heavy?pale:iron,at([[x-.95,-1.5],[x+.95,-1.5],[x+.82,-4.4],[x-.8,-4.4]]),6.95*k,2.5*k);
  }

  const leg=layer('hip'+side,s),hip=layer('hip'+side,s,'side');
  const shin=layer('knee'+side,s),calf=layer('knee'+side,s,'side');
  const toe=layer('ankle'+side,s),boot=layer('ankle'+side,s,'side');
  leg('SkirtGuard',heavy?red:iron,[[-4,1],[5,3],[7,-2],[2,-5],[-3,-6]],13.7,4,-.31);
  leg('SkirtStripe',fast?pale:gun?light:heavy?iron:red,
   [[-2,.2],[4,1.8],[5,-.8],[-1.7,-3]],14.25,1.6,-.31);
  if(heavy){
   hip('ThighCap',iron,[[-8,-13],[0,-10],[9,-13],[9,-22],[1,-26],[-8,-21]],14.3,6);
   hip('Joint',dark,nut(1,-18,6),15,2.5);
   hip('Hub',red,nut(1,-18,4.6,6),15.8,2);
   hip('Pin',iron,nut(1,-18,2.3,6),16.35,1.4);
   leg('Bastion',iron,[[-5,-20],[9,-20],[11,-25],[8,-31],[0,-33],[-5,-28]],14.3,6,.015);
   leg('Buffer',red,[[-3,-21.5],[8,-21.5],[9,-26],[6,-30],[0,-30],[-3,-27]],14.8,2);
   for(const [i,x] of [0,6].entries())leg('Stud'+i,pale,nut(x,-25,1.65,6),15.6,1.8);
   shin('Brow',iron,[[-9,3],[8,4],[10,-3],[5,-9],[-6,-9]],14.6,7,.21);
   shin('Kicker',red,[[-7,2],[6,2],[8,-3],[4,-7],[-5,-7]],15.5,2.7,.21);
   shin('Rib',dark,[[-4,-1],[5,-1],[4,-3.5],[-3,-3.5]],16.05,1.2,.21);
   toe('Toe',iron,[[-7,-3],[7,-3],[8,-8],[6,-10],[-6,-10],[-8,-8]],14,6,-.55);
   toe('Bumper',red,[[-6,-4],[6,-4],[5,-8],[-5,-8]],14.8,2,-.55);
  }else if(fast){
   hip('Feather',iron,[[5,-12],[-2,-11],[-16,-20],[-3,-19],[5,-16]],10.2,5,-.02);
   hip('Edge',pale,[[2,-12],[-2,-12],[-14,-19],[-4,-16]],11,1.8);
   leg('Kite',red,[[-3,-22],[4,-18],[9,-21],[3,-33],[-2,-28]],16.7,4,.13);
   leg('Spike',iron,[[-1,-22],[4,-20],[7,-22],[3,-31]],17.45,1.7,.13);
   leg('Indicator',light,[[1,-23],[4,-21],[5,-23],[3,-28]],17.95,1.15,.13);
   shin('Foil',iron,[[-6,2],[4,4],[7,1],[2,-11],[-4,-6]],11.3,5,.27);
   shin('Flash',pale,[[-4,1],[4,3],[3.5,-1],[0,-7]],11.95,1.65,.27);
   toe('Pike',iron,[[-4,-2],[4,-2],[1,-10],[-1,-10]],10,6,-.94);
   toe('Spike',red,[[-2.8,-3],[2.8,-3],[0,-9]],10.7,2,-.94);
  }else{
   hip('Thigh',iron,[[7,-12],[9,-19],[2,-25],[-7,-20],[-6,-12]],11.9,6);
   hip('Vent',dark,[[5,-13],[7,-18],[2,-22],[-5,-19],[-4,-13]],12.6,2.1);
   for(let j=0;j<2;j++){
    const y=-15-2.7*j;
    hip('Fin'+j,gun&&j===0?light:red,[[-3,y],[4,y+.5],[4.5,y-1],[-3,y-1.5]],13.25,1.4);
   }
   // Keep the original luminous knee insert visible inside the new frame.
   leg('Rim',iron,[[-4,-18],[7,-16],[10,-18],[7,-21],[-3,-22]],14.6,5);
   leg('Line',pale,[[-2,-19],[7,-17.5],[6,-19.3],[0,-20.5]],15.25,1.5);
   leg('Chin',red,[[-3,-29],[8,-29],[5,-33],[1,-33]],12.65,4);
   if(gun){
    shin('Caliper',iron,[[-6,3],[6,3],[7,-4],[3,-9],[-4,-9]],12.45,5,.25);
    shin('Intake',dark,[[-4,2],[4,2],[4,-5],[0,-7],[-4,-5]],13.2,2,.25);
    for(let j=0;j<2;j++){
     const y=-j*2.6;
     shin('Port'+j,light,[[-3,y],[3,y],[2.5,y-1.5],[-2.5,y-1.5]],13.75,1.1,.25);
    }
   }else{
    shin('Kicker',iron,[[-7,2],[6,3],[8,-1],[3,-9],[-4,-8]],12.6,5,.26);
    shin('Pad',red,[[-5,1],[5,2],[6,-1],[2,-7],[-3,-6]],13.3,2,.26);
   }
   toe('Toe',gun?iron:red,[[-5,0],[4,0],[5,-5],[2,-10],[-3,-10],[-5,-6]],11,5,-.41);
   toe('Rim',gun?light:iron,[[-4,-3],[4,-3],[3,-5],[-4,-5]],11.75,1.7,-.41);
  }
  const radius=heavy?11.5:fast?8.2:9.35;
  calf('Bezel',dark,nut(1,-3,5.2),radius,4);
  calf('Rotor',iron,nut(1,-3,4),radius+.7,1.8);
  calf('Notch',gun?light:heavy?pale:red,nut(1,-3,2.25,6),radius+1.35,1.6);
  const width=heavy?8.8:fast?5.1:6.6;
  boot('Heel',iron,[[-6,1],[0,2],[2,-4],[-4,-6],[-7,-3]],width+.3,4);
  boot('Cap',red,nut(-2.5,-1.8,2.65,6),width+1,1.6);
 }
 return parts;
}
