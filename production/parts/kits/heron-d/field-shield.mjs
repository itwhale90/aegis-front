import {plate} from '../plate.mjs';

// One field pattern. All dimensions are local to shieldPlate, 5 U ahead
// of the grip. The two locking dogs and nose strip meet the 19 U strike plane.
export function fieldShield(donor,striped){
 const parts=donor.filter(p=>p.parent!=='shieldPlate');
 const stock=donor.find(p=>p.name==='Shield_Plate.002');
 function panel(name,tone,outline,z,depth,bevel=.08){
  parts.push({...stock,name:'Shield_'+name,tone,sourceTone:stock.tone,
   ...plate(outline.map(([x,y])=>[x,y,z]),[0,0,depth],bevel)});
 }
 function box(name,tone,x,y,w,h,z,d,c=.6){
  const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2;
  panel(name,tone,[[l+c,t],[r-c,t],[r,t-c],[r,b+c],[r-c,b],[l+c,b],[l,b+c],[l,t-c]],z,d);
 }
 function rivet(x,y,z){
  box('Socket','mask',x,y,3.7,3.7,z,1,.99);
  box('Pin','ivory',x,y,2.35,2.35,z+.37,.57,.72);
 }
 // The inner steel spar is visible from both the grip and the edge.
 box('Keel','joint',0,0,42,76,8.6,6.8,5);
 box('Spine','steel',-17,0,8,69,11.1,12,2.6);
 box('Rebate','mask',2,0,38,66,10,2.2,4);
 box('Rim','steel',19,0,5.5,67,12.8,10,1.9);
 box('Plate.002','crimson',1,0,32,58,11.95,2.5,3.2);
 box('Rail','joint',11,-4,12,29,12.35,1.8,2.5);
 box('LampFrame','steel',11,-4,10,27,13.1,1.6,1.65);
 box('Gasket','mask',11,-4,6.8,23,13.36,.66,1.1);
 box('Ion','ion',11,-4,3.55,19.5,13.58,.48,.65);
 for(const s of [-1,1]){
  const reflect=points=>points.map(([x,y])=>[s*x,s*y]);
  panel('Bumper','steel',reflect([[-17,30],[-12,39],[16,39],[22,33],[22,28],[8,28]]),13.4,12,.065);
  panel('Corner','steel',reflect([[8,29],[22,29],[22,23],[14,23]]),13.05,4,.055);
  panel('Shoe','joint',reflect([[-21,27],[-21,32],[-15,38],[-10,38],[-15,30]]),11.25,8);
  box('Lip','joint',2*s,37.5*s,22,2.8,14,4);
  box('Vent','joint',2*s,33.9*s,10,2.6,13.82,1.3);
  for(const x of [-8,13])rivet(s*x,s*33.9,13.51);
  // Wrap each hinge around the rail and pin it through the front leaf.
  box('Hinge','joint',-19,9*s,6,8,11.45,13.4,1.2);
  box('Dog','ivory',-14,9*s,16,6.6,14,4.6,1.4);
  box('Barrel','steel',-20,9*s,3.7,8.5,13.45,13,1);
  rivet(-10,9*s,14.04);
  box('Strut','steel',0,19*s,6,17,2.4,2.65,1.4);
  box('Link','steel',0,9*s,24,4.2,2.4,1.3);
  for(const x of [-11,11])box('Stud','joint',x,9*s,3,5,2,2.2,1);
 }
 if(striped)for(const x of [-8,-2])
  panel('Bars','ivory',[[x-2,12],[x+2,12],[x+7,23],[x+3,23]],12.08,.24,.01);
 return parts;
}
