import {plate} from '../plate.mjs';

// Weapon local coordinates in U. Two outboard grips leave the recoil
// channel free between the hands. The front of the recessed bore is +Z.
export const bore=[0,3,88];
export const handle=[17,0,12];
export function heavyCannon(samples,frame='standard'){
 const materials=new Map(samples.map(p=>[p.tone,p.material]));
 const parts=[];
 function add(name,tone,points,depth,bevel=.08){
  if(!materials.has(tone))throw Error('Missing cannon material '+tone);
  parts.push({name:'Siege_'+name,parent:'weapon',tone,material:materials.get(tone),...plate(points,depth,bevel)});
 }
 function sleeve(name,tone,z0,z1,w,h,cut=2,y=3,x=0){
  const shape=[[-w,-h+cut],[-w+cut,-h],[w-cut,-h],[w,-h+cut],[w,h-cut],[w-cut,h],[-w+cut,h],[-w,h-cut]];
  add(name,tone,shape.map(([u,v])=>[x+u,y+v,z1]),[0,0,z1-z0],.055);
 }
 const cheek=(name,tone,x,d,shape)=>add(name,tone,shape.map(([z,y])=>[x,y,z]),[d,0,0]);
 // Rear grip, enclosed return spring and forward outrigger. The saddle
 // sits above the trigger fist, with a side handle in the support palm.
 sleeve('Breech','joint',1,12,3.5,2,1,6);
 sleeve('Trigger','mask',-2,2,2,6,1,1);
 cheek('Crossbar','steel',19,18,[[8,4],[8,6],[14,6],[16,2],[15,0],[11,0]]);
 sleeve('Grip','mask',10,14,2,6,1,0,17);
 sleeve('GripCap','steel',9,15,3,1.4,.6,-5,17);
 sleeve('Cylinder','joint',5,42,7.8,8,3);
 sleeve('RearRing','steel',6,10,8.3,8.3,3);
 sleeve('PowerCell','crimson',11,35,8.2,8.4,2.5);
 sleeve('Receiver','steel',33,41,7.6,7.6,2.3);
 sleeve('Recoil','mask',40,72,5.2,5.2,2.6);
 sleeve('Piston','steel',43,50,5.7,5.8,2);
 sleeve('TipBand','joint',67,78,5.8,5.8,1.6);
 const flare={light:.9,standard:1,heavy:1.13}[frame];
 sleeve('Brake','steel',73,87,8.1*flare,7.9*flare,2.4);
 sleeve('Bore','mask',86.9,87.8,6.8,6.6,2.4);
 sleeve('Emitter','ion',87.7,bore[2],3.5,3.5,1.45);
 for(const s of [-1,1]){
  const side=s<0?'L':'R';
  cheek('Mantle'+side,'crimson',s*9,s*2,[[13,1],[17,9],[32,9],[39,4],[35,-2],[17,-2]]);
  for(let i=0;i<3;i++){
   const z=20+4*i;
   cheek('Vent'+side+i,'mask',s*9.3,s*.6,[[z,0],[z+1.8,0],[z+4,6],[z+2.2,6]]);
  }
  cheek('Rail'+side,'steel',s*5.9,s*2,[[46,0],[50,6],[69,6],[73,2],[70,-.5],[49,-.5]]);
  cheek('Strip'+side,'ion',s*6.15,s*.55,[[51,2],[52,4],[67,4],[66,2]]);
  cheek('Choke'+side,'crimson',s*8.6*flare,s*2,[[75,-1],[78,8],[86,8],[86,-1]]);
  for(const z of [79,82])cheek('Port'+side+z,'mask',s*8.9*flare,s*.6,[[z,1],[z+1.6,1],[z+1.6,6],[z,6]]);
 }
 sleeve('Fin','ivory',13,24,6.2,1.5,.75,11);
 sleeve('Sight','mask',14,28,3.4,1.9,.7,13.5);
 sleeve('Sensor','ion',27.9,28.3,2.2,1.1,.5,13.5);
 sleeve('Capacitor','joint',17,30,5,3.3,1.4,-7);
 sleeve('Lock','steel',27,30,5.3,2.3,1,-7);
 return parts;
}
