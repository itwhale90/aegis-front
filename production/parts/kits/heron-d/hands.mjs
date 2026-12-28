import {plate} from '../plate.mjs';

export const styles={A:'군용 표준',B:'기사형',C:'중장갑'};
export const handKey=style=>'heron-d@H3-'+style;
const deg=Math.PI/180;
const curls={
 H01:[37,85,127], H02:[61,110,174], H03:null,
 H04:[20,49,78], H05:null
};
export function handParts(style,pose,side,clearance=pose==='H03'?2.5:1.9){
 if(!Object.hasOwn(styles,style)||!Object.hasOwn(curls,pose)||!['L','R'].includes(side))throw Error('손 규격 확인');
 const s=side==='L'?-1:1,parts=[],heavy=style==='C',slim=style==='B';
 const holding=pose==='H03'||pose==='H05';
 const gap=holding?clearance+.06:0;
 const width=heavy?1.14:slim?.91:1;
 function add(id,tone,path,offset,angle=0){
  const points=path.map(([x,y,z])=>[s*x,y,z]);
  parts.push({name:'Hand3_'+id,parent:'grip'+side,tone,angle:-s*angle,
   ...plate(points,[s*offset[0],offset[1],offset[2]],.16)});
 }
 function horizontal(id,tone,path,y,h,angle){
  add(id,tone,path.map(([x,z])=>[x,y,z]),[0,h,0],angle);
 }
 function collar(id,tone,y,r,h){
  horizontal(id,tone,Array.from({length:10},(_,i)=>[.3+r*Math.cos(i*Math.PI/5),-1.1+r*Math.sin(i*Math.PI/5)]),y,h);
 }
 collar('Swivel','mask',5,1.94,2.8);
 collar('Lock','steel',3.85,2.26,.72);
 horizontal('Palm','joint',holding?[[gap,-3.55],[3.24,-3.55],[4,-2],[3.8,gap+.65],[gap,gap+.65]]:[[.48,-3.55],[2.5,-3.5],[3.52,-2],[3.45,1.84],[1.45,2.53],[.42,1.14]],3.16,6.42);
 // The heel and inner pad tie the little finger and thumb base into the palm.
 if(!holding){
  horizontal('Heel','joint',[[.8,-3.15],[2.9,-2.8],[2.85,1.38],[.46,1.62],[-.78,.16],[-.94,-2.1]],-.15,2.81);
  horizontal('PalmPad','mask',[[-.76,-2.52],[.69,-2.9],[.78,.91],[-.42,.6]],.72,1.38);
 }
 function shield(id,tone,path,x,d){
  add(id,tone,path.map(([z,y])=>[x+.09*y-.06*z,y,z]),[d,0,0]);
 }
 const face=slim?[[-3,1.4],[-1.8,3.2],[1,2.75],[2.28,1.5],[.4,-3.6],[-2.3,-1.9]]:
  [[-3,1.69],[-1.86,2.96],[1.51,2.76],[2.26,1.38],[1.6,-2.45],[-1.38,-2.8],[-2.92,-1.5]];
 shield('Rim','mask',face,3.86,1.4);
 shield('Dorsal','ivory',face.map(([z,y])=>[z*.91,y*.88]),heavy?4.73:4.16,heavy?1.35:.85);
 if(!heavy&&!slim)shield('Inset','steel',[[-1.85,1.48],[.9,1.48],[.66,.99],[-1.85,.99]],4.28,.36);
 if(slim)shield('Spine','crimson',[[-1,2.3],[.65,1.91],[.3,-2.32],[-.53,-1.1]],4.41,.42);
 if(heavy)for(let i=0;i<3;i++)shield('Rail'+i,'steel',[[-1.87,2-i*1.6],[1.3,1.9-i*1.6],[1.2,1-i*1.6],[-1.86,.95-i*1.6]],5.1,.7);
 // A rounded chain in the XZ plane, tapering toward the little finger.
 for(let i=0;i<4;i++){
  const index=pose==='H03'&&!i,length=[.97,1,.92,.77][i]*(slim?1.05:1);
  const y=2.34-i*1.53+(index?.32:0);
  if(holding){
   // Wrap the inside surfaces around the measured handle, leaving the bore clear.
   const r=(.77-i*.034)*width,reach=gap+r;
   const lift=index?.5:[.07,.19,.04,-.13][i];
   const x0=reach+.4-i*.125;
   const points=[[x0+.1,gap-1.31],[x0-.4,reach+lift],[-reach+.46,reach+lift-.09],[-reach-.24,-gap+[.88,.1,.37,1.14][i]]];
   for(let j=0;j<3;j++){
    const [x,z]=points[j],[a,b]=points[j+1],dx=a-x,dz=b-z,len=Math.hypot(dx,dz);
    const w=r*(1-j*.042);
    const cut=j===1?.84:.28;
    const path=[[-.44,-.38],[cut,-1],[len-cut,-1],[len+.45,-.47],[len+.45,.44],[len-cut,.95],[cut,.95],[-.44,.45]]
     .map(([u,v])=>[x+(dx*u+dz*v*w)/len,z+(dz*u-dx*v*w)/len]);
    horizontal('Digit'+i+j,j===0?'joint':'steel',path,y+.68-j*.047-i*.019,1.41-j*.063-i*.048,Math.atan2(-dx,dz));
   }
   continue;
  }
  let x=2.45-.09*i,z=1.64-[.05,0,.16,.38][i];
  for(let j=0;j<3;j++){
   const angle=(curls[pose][j]+[0,1,4,9][i])*deg;
   
   const lengths=pose==='H02'?[2.38,2.5,1.94]:[2.25,2.04,1.78];
   const dx=-Math.sin(angle),dz=Math.cos(angle),len=lengths[j]*length;
   const r=(.96-.11*j-.033*i)*width;
   const path=[[-.48,-.55],[-.22,-1],[len-.1,-1],[len+.34,-.53],[len+.34,.5],[len-.1,1],[-.22,1],[-.48,.55]]
    .map(([u,v])=>[x+dx*u+dz*v*r,z+dz*u-dx*v*r]);
   horizontal('Digit'+i+j,j===1?'joint':'steel',path,y+.71-.07*j+(pose==='H04'?(1.5-i)*.15*j:0),1.46-.09*j-.042*i,angle);
   x+=dx*len;z+=dz*len;
  }
 }
 if(holding){
  horizontal('Thenar','joint',[[gap+.9,-gap-.9],[gap+.9,-gap],[-gap-.5,-gap],[-gap-.15,-gap-1.35],[gap-.4,-gap-1.66]],3.12,3.3);
  add('Thumb','steel',[[-gap+.9,3.04],[-gap-.47,3.11],[-gap-1.84,1.46],[-gap-1.61,.18],[-gap-.4,.22],[-gap+.8,1.6]].map(([x,y])=>[x,y,-gap]),[0,0,1.64]);
  add('Tip','joint',[[-gap-.42,1.9],[-gap+1.1,1.66],[.55,.65],[.28,-.54],[-gap+.5,-.35],[-gap-.53,.5]].map(([z,y])=>[-gap-1.87,y,z]),[-1.42,0,0]);
  return parts;
 }
 const open=pose==='H01'||pose==='H04';
 horizontal('Thenar','joint',[[1,-3.5],[1,-1.7],[-1.4,-.95],[-3.2,-1.5],[-2,-3.56]],3.08,3.38);
 const t=pose==='H04'?-1.24:open?-.65:.31;
 add('Thumb','steel',[[-1.3+t,2.97],[-2.52+t,3.28],[-4.04+t,1.7],[-3.89+t,.28],[-2.51+t,.03],[-1.1+t,1.6]].map(([x,y])=>[x,y,-.53]),[0,0,2.19]);
 add('Tip','joint',[[-1.9,1.83],[.18,1.65],[open?1.13:2.62,.56],[open?.9:2.28,-.81],[-.32,-.95],[-1.74,.02]].map(([z,y])=>[-4.16+t+.24*z,y,z]),[-1.61,0,0]);
 return parts;
}
