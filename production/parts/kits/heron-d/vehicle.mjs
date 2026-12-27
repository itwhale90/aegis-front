import {plate} from '../plate.mjs';

// Display chassis share the D06 hip socket. X across, Y up, Z forward.
// Keep the road contact at y=15 across frame sizes, and clear the hanging hands.
// Stretch the mounting collar for hip height, not the wheels or their tracks.
const fit={light:[.91,.97,59],standard:[1,1,57],heavy:[1.14,.96,51]};
const circle=(r,n=16)=>Array.from({length:n},(_,i)=>{
 const a=2*Math.PI*i/n;
 return [r*Math.cos(a),r*Math.sin(a)];
});
const bevelRect=(a,b,c,d,k)=>[[a+k,b],[c-k,b],[c,b+k],[c,d-k],[c-k,d],[a+k,d],[a,d-k],[a,b+k]];

export function vehicleParts(kind,frame,templates){
 const [width,scale,hip]=fit[frame];
 const materials=new Map(templates.map(p=>[p.tone,p.material]));
 const parts=[];
 const add=(name,tone,profile,depth,bevel=.08)=>{
  const mesh=plate(profile.map(([x,y,z])=>[x*width,15+(y-15)*scale,z*scale]),
   [depth[0]*width,depth[1]*scale,depth[2]*scale],bevel);
  parts.push({parent:'Hull',name:'Chassis_'+name,tone,material:materials.get(tone),...mesh});
 };
 const top=(name,tone,shape,y,h,b)=>add(name,tone,shape.map(([x,z])=>[x,y,z]),[0,h,0],b);
 const face=(name,tone,shape,z,d,b)=>add(name,tone,shape.map(([x,y])=>[x,y,z]),[0,0,d],b);

 // Stepped slew bearing above a swept glacis. The rear deck reaches higher
 // than the front, leaving room for the rifle and both hands.
 const seat=15+(hip+.8-15)/scale;
 top('Socket','joint',circle(11,12),seat,seat-49);
 top('Bearing','steel',circle(13.7,12),Math.min(53.8,seat-1),3.8);
 top('Seal','mask',circle(14.3,12),Math.min(51.6,seat-2),4.2);
 top('Turret','crimson',bevelRect(-16,-17,16,17,7),49.8,10,.19);
 top('Belly','mask',bevelRect(-21,-29,21,31,6),36,11,.13);
 top('Pan','steel',bevelRect(-22,-32,22,33,7),38.4,7,.1);
 face('Prow','joint',[[-12,38],[12,38],[8,28],[-8,28]],35,9,.15);
 face('Grille','mask',[[-7,36],[7,36],[5,30],[-5,30]],35.4,1);
 for(let i=0;i<3;i++){
  const w=5.6-i*.55,y=35-i*1.8;
  face('Louver'+i,'steel',[[-w,y],[w,y],[w-.3,y-.8],[.3-w,y-.8]],35.65,.67);
 }
 for(const s of [-1,1]){
  const tag=s<0?'_L':'_R';
  const side=(name,tone,shape,x,d,b)=>add(name+tag,tone,shape.map(([z,y])=>[s*x,y,z]),[s*d,0,0],b);
  const disc=(name,tone,z,y,r,x,d,n)=>side(name,tone,circle(r,n).map(([u,v])=>[z+u,y+v]),x,d);
  const lamp=(name,tone,shape,z,d)=>face(name+tag,tone,shape.map(([x,y])=>[s*x,y]),z,d);
  side('Slope','joint',[[-31,34],[-30,41],[-16,47],[16,47],[34,38],[34,34]],17,17,.13);
  side('Hood','ivory',[[8,47],[16,48],[35,38.5],[33,35],[14,40]],12,11.65,.09);
  side('Keel','crimson',[[11,48],[16,49],[35,39.5],[35,37],[15,42]],5.4,5.4);
  side('Battery','ivory',[[-33,35],[-32,43],[-22,47],[-14,44],[-14,37]],16,13);
  lamp('Tail','mask',bevelRect(6,37,14,42,.8),-33.15,-2);
  for(let i=0;i<3;i++){
   const x=7+i*2.3;
   lamp('RearFin'+i,'steel',[[x,38],[x+1,38],[x+1,41],[x,41]],-33.45,-1);
  }

  if(kind==='wheels'){
   // Six independent wheels, with three separated fenders and recessed hubs.
   for(const [i,z] of [-25,0,25].entries()){
    const y=26.5;
    disc('Axle'+i,'joint',z,y,5,28,16,10);
    disc('Tire'+i,'mask',z,y,11.5,34,13,24);
    disc('Rim'+i,'steel',z,y,8.3,34.4,1.6);
    disc('Rotor'+i,'joint',z,y,6.7,34.75,1.3);
    disc('Hub'+i,'crimson',z,y,4.2,35.3,1.5,8);
    disc('Cap'+i,'ivory',z,y,2.6,35.75,1.2,8);
    for(let j=0;j<5;j++){
     const a=2*Math.PI*j/5,c=Math.cos(a),t=Math.sin(a);
     side('Spoke'+i+'_'+j,'steel',[[3,-.9],[6.9,-.5],[6.4,1.5],[3.2,.8]].map(([u,v])=>
       [z+c*u-t*v,y+c*v+t*u]),35.05,1.2);
    }
    const arch=[[-13,36],[-8,42],[4,42],[13,37],[13,34],[5,38],[-6,38],[-13,34]];
    const panel=(name,tone,points,x,d)=>side(name+i,tone,points.map(([u,v])=>[z+u,v]),x,d);
    panel('Fender',i===1?'crimson':'ivory',[arch[1],arch[2],arch[5],arch[6]],34.6,21);
    panel('Nose',i===1?'crimson':'ivory',[arch[2],arch[3],arch[4],arch[5]],34.6,21);
    panel('Heel','joint',[arch[0],arch[1],arch[6],arch[7]],34.4,20);
   }
   lamp('Headlight','mask',bevelRect(19,34,32,38,.9),38.2,2.9);
   lamp('Lens','ion',bevelRect(21,35,30,37,.45),38.6,.8);
  }else if(kind==='tracks'){
   const belt=[[-39,29],[-33,37],[33,37],[39,29],[29,16],[-29,16]];
   side('Belt','mask',belt,37,17,.03);
   // Cleat spacing follows each slope rather than clipping a row at the corners.
   belt.forEach(([z,y],i)=>{
    const [u,v]=belt[(i+1)%belt.length],a=u-z,b=v-y,l=Math.hypot(a,b);
    const n=Math.round(l/5.1);
    for(let j=0;j<n;j++){
     const cleat=[[.09,-.8],[.91,-.8],[.91,1],[.09,1]].map(([t,h])=>
      [z+a*(j+t)/n-b*h/l,y+b*(j+t)/n+a*h/l]);
     side('Tread'+i+'_'+j,'joint',cleat,37.4,18,.04);
    }
   });
   for(const [i,z] of [-30,-15,0,15,30].entries()){
    const y=Math.abs(z)===30?28.8:24.5;
    disc('Roller'+i,'steel',z,y,6.85,37.3,2,12);
    disc('Drive'+i,'joint',z,y,5.1,37.6,1,12);
    disc('Nut'+i,'steel',z,y,2.7,38,1,6);
   }
   side('Skirt','joint',[[-37,34],[-27,44],[21,44],[38,36],[30,31],[-28,31]],38,24);
   for(let i=0;i<3;i++){
    const z=-25+i*16;
    side('Apron'+i,i===1?'crimson':'ivory',[[z,42],[z+15,42],[z+18,30],[z+14,27],[z+4,27]],39.2,10,.12);
   }
   side('Stem','ivory',[[21,44],[27,43],[40,36],[38,32],[26,33]],38.6,24);
   side('Stern','crimson',[[-40,35],[-33,44],[-26,44],[-23,33],[-36,32]],38.5,23);
   lamp('Headlight','mask',bevelRect(19,33,35,37,.8),40.25,3.2);
   lamp('Lens','ion',bevelRect(21,34,31,36,.45),40.6,.7);
  }else if(kind==='hovercraft'){
   // Four lift nacelles, a tapered forward splitter and twin aft jet outlets.
   for(const z of [-22,22]){
    const nozzle=(name,tone,r,y,h)=>top(name+tag+z,tone,circle(r,12).map(([x,u])=>[s*25+x,z+u]),y,h);
    nozzle('Duct','joint',10.7,32,7);
    nozzle('Ring','steel',9.2,26,3);
    nozzle('Glow','ion',7.6,23.8,2.8);
    nozzle('Throat','mask',5.7,21.8,1.4);
    nozzle('Jet','ion',3.8,20.7,2.9);
   }
   side('Rail','joint',[[-36,31],[-33,40],[10,40],[38,32],[28,27],[-29,27]],35,22);
   side('Sill','crimson',[[-37,30],[-31,40],[7,39],[40,31],[28,28],[-35,28]],37,14,.12);
   side('Wing','ivory',[[-10,38],[2,43],[22,39],[40,32],[19,32],[-2,34]],38,19,.12);
   side('Blade','mask',[[-28,34],[12,33],[29,30],[-30,30]],37.4,2);
   side('RunningLight','ion',[[-25,32.6],[10,32],[19,30.9],[-26,30.9]],37.7,.8,.04);
   side('Fin','ivory',[[-37,49],[-25,46],[-9,37],[-33,36]],32,12,.16);
   side('Flap','crimson',[[-35,47],[-26,44],[-17,39],[-30,39]],32.35,1);
   for(const [name,tone,r,z,d] of [['Skirt','steel',8,-37,-8],['Port','mask',6.6,-38,-2],['Drive','ion',4.9,-38.5,-1]]){
    lamp(name,tone,circle(r,12).map(([x,y])=>[s*24+x,35+y]),z,d);
   }
   lamp('Lamp','ion',bevelRect(21,30,32,32,.45),39.3,3);
  }else throw Error('Unknown chassis '+kind);
 }
 return parts;
}
