import {plate} from '../plate.mjs';

// One field pattern. All dimensions are local to shieldPlate, 5 U ahead
// of the grip. The central boss and keel meet the 19 U strike plane.
export function fieldShield(donor,striped,frame='standard'){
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
 // A high crown, folded shoulders and a long, tapered lower keel.
 const w={light:.9,standard:1,heavy:1.08}[frame];
 const kite=[[0,38],[19,29],[20,13],[15,-13],[0,-38],[-15,-13],[-20,13],[-19,29]];
 const profile=(sx,sy)=>kite.map(([x,y])=>[x*w*sx,y*sy]);
 panel('Keel','joint',profile(1,1),7,5,.045);
 panel('Rim','steel',profile(.99,.98),9,3,.05);
 panel('Rebate','mask',profile(.89,.9),10,2,.04);
 // Flat upper field for the interchangeable national insignia.
 panel('Plate.002','crimson',profile(.84,.86),11.95,2.6,.045);
 for(const s of [-1,1]){
  const tag=s>0?'R':'L';
  const fold=(name,tone,outline,z,d)=>{
   const pts=outline.map(([x,y])=>[s*x*w,y,z-.34*x]);
   parts.push({...stock,name:'Shield_'+name+tag,tone,sourceTone:stock.tone,...plate(pts,[0,0,d],.06)});
  };
  fold('Mantle','steel',[[0,38],[12,35],[22,26],[19,19],[0,32]],15,5);
  fold('Brow','ivory',[[1,36],[12,33],[20,26],[18,24],[1,33]],15.4,1.4);
  fold('Wing','crimson',[[14,27],[22,25],[21,9],[15,-13],[11,-15]],15.9,5);
  fold('Lock','joint',[[15,22],[21,20],[20,13],[14,15]],16.4,1.6);
  fold('Pin','ivory',[[16,20],[19,19],[19,16],[16,17]],16.85,1);
  fold('Guard','steel',[[12,-6],[19,6],[15,-14],[2,-35],[3,-22]],15.7,4.5);
  fold('Trim','ivory',[[2,-30],[14,-10],[16,-10],[2,-34]],16.1,1);
  panel('Chevron'+tag,'steel',[[1,-5],[15,4],[13,-3],[1,-11]].map(([x,y])=>[s*x*w,y]),12.6,2);
  box('Link'+tag,'steel',0,s*9,23,4,2.5,2);
  for(const h of [-1,1]){
   const tie=[[2,9],[5,7],[12,15],[10,18]];
   panel('RearTie'+tag+h,'steel',tie.map(([x,y])=>[s*x*w,h*y]),2.6,3.1);
   box('Stud', 'joint',s*9*w,h*9,3,5,1.6,2);
  }
 }
 panel('Spine','joint',[[0,7],[5,1],[3,-23],[0,-37],[-3,-23],[-5,1]],13.3,5);
 panel('Boss','steel',[[0,6],[4,1],[0,-8],[-4,1]],14,1.2);
 panel('Ion','ion',[[0,3],[1.8,0],[0,-4],[-1.8,0]],14.3,1.2);
 panel('Blade','ivory',[[0,-9],[2,-12],[0,-32],[-2,-12]],14,2);
 if(striped)for(const x of [-8,-2])
  panel('Bars','ivory',[[x-2,12],[x+2,12],[x+7,23],[x+3,23]],12.08,.24,.01);
 return parts;
}
