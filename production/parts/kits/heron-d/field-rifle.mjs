import {plate} from '../plate.mjs';

// Local +Z is the bore. The trigger grip and the 48 U muzzle stay registered.
export function fieldRifle(parts,frame){
 const source=parts.find(p=>p.name==='Rifle_Receiver');
 const out=parts.filter(p=>!/^Rifle_(Magazine|Sight|Optic|Jacket|Vent|Barrel|Muzzle)/.test(p.name));
 const w={light:.91,standard:1,heavy:1.13}[frame];
 function add(name,tone,face,offset){
  out.push({...source,name:'Rifle_'+name,tone,sourceTone:tone,...plate(face,offset,.09)});
 }
 function side(name,tone,path,x,d){
  add(name,tone,path.map(([z,y])=>[x*w,y,z]),[d*w,0,0]);
 }
 function ring(name,tone,z,depth,a,b,y=6){
  const c=Math.min(a,b)*.46;
  const face=[[-a+c,b],[a-c,b],[a,b-c],[a,c-b],[a-c,-b],[c-a,-b],[-a,c-b],[-a,b-c]];
  add(name,tone,face.map(([u,v])=>[u*w,y+v,z]),[0,0,depth]);
 }
 side('Magazine','steel',[[5,3],[16,3],[18,-11],[8,-12]],3.15,6.3);
 side('Floorplate','mask',[[7,-10],[18,-9],[19,-12],[8,-13]],3.6,7.2);
 side('Jacket','crimson',[[4,9],[9,13],[32,13],[40,10],[39,4],[14,4],[4,6]],5.4,10.8);
 side('Sight','steel',[[6,12],[9,17],[19,17],[22,14],[20,12]],3.2,6.4);
 ring('Optic','ion',21.8,1.8,2,.94,14.5);
 ring('Barrel','steel',46,8,3.4,3.45);
 ring('Collar','steel',41.4,2.8,4.25,4.25);
 ring('Brake','joint',47.7,5,4.2,4.2);
 ring('Muzzle','mask',48,.55,3,3);
 ring('Bore','ion',48.12,.3,1.32,1.32);
 for(const s of [-1,1]){
  const tag=s>0?'R':'L';
  side('Rail'+tag,'ivory',[[17,10],[21,13],[35,13],[39,10]],s*5.7,s*1.1);
  side('Inset'+tag,'joint',[[17,5],[20,10],[37,10],[34,5]],s*5.6,s*.65);
  for(let i=0;i<3;i++){
   const z=21+4*i;
   side('Vent'+tag+i,'steel',[[z,5],[z+2,5],[z+4,10],[z+2,10]],s*5.95,s*.6);
  }
  side('Magwell'+tag,'joint',[[7,-3],[15,-2],[16,-7],[9,-8]],s*3.55,s*.8);
  side('Indicator'+tag,'ion',[[8,7],[9,9],[15,9],[14,7]],s*5.68,s*.54);
 }
 // Palm rail at the support-hand seat, forward of the trigger fingers.
 const z=frame==='heavy'?15:11;
 side('PalmRail','joint',[[z-4,4],[z+4,4],[z+3,-2],[z-3,-2]],5.35,3);
 return out;
}
