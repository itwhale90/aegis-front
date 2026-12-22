const metal='#a89599', edge='#685967', bright='#ead3c4', glow='#78e8dd';

// Each cuboid contributes a horizontal cross-section at every occupied height.
const volumes=[
 [-7,-4,4,5,0,8,edge],[1,-4,4,5,0,8,edge],
 [-8,-5,6,7,7,13,metal],[0,-5,6,7,7,13,metal],
 [-8,-6,15,11,12,22,metal],[-8,2,15,3,14,21,bright],
 [-10,-5,5,11,17,23,bright],[5,-4,5,10,17,23,bright],
 [-4,-4,8,7,22,28,bright],[-3,2,6,2,23,25,glow],
 [-6,-8,4,4,19,26,edge],[2,-8,4,4,19,26,edge]
];

export function drawStack(canvas, yaw, extension){
 const ctx=canvas.getContext('2d');
 ctx.clearRect(0,0,canvas.width,canvas.height);
 const project=(x,y,z)=>[
  40+(x*Math.cos(yaw)-y*Math.sin(yaw))*1.45,
  58+(x*Math.sin(yaw)+y*Math.cos(yaw))*.52-z*1.65
 ];
 for(let z=0;z<28;z++){
  const shieldX=9+extension;
  const slices=[...volumes,[shieldX,-1,4,9,6,23,edge],[shieldX,-1,4,9,22,24,bright],[shieldX+1,7,2,2,10,19,glow]];
  for(const [x,y,w,d,bottom,top,color] of slices){
   if(z<bottom||z>=top)continue;
   const corners=[[x,y],[x+w,y],[x+w,y+d],[x,y+d]].map(([u,v])=>project(u,v,z));
   ctx.beginPath();
   corners.forEach(([u,v],i)=>i?ctx.lineTo(u,v):ctx.moveTo(u,v));
   ctx.closePath();
   ctx.fillStyle=color;ctx.fill();
   ctx.strokeStyle='#1a182344';ctx.lineWidth=.65;ctx.stroke();
  }
 }
}

// Coordinates are measured on the 520 × 512 Aegis crop. Broad plates have
// constant normals, with separate directions for their beveled edges.
export const aegisFaces=[
 {points:'35,119 78,86 102,80 83,131 57,159 34,150',normal:[-.68,-.25,.69]},
 {points:'78,86 102,80 133,94 176,101 195,119 151,130 83,131',normal:[-.12,-.84,.53]},
 {points:'83,131 151,130 195,119 195,154 176,191 105,178 57,159',normal:[-.34,-.15,.93]},
 {points:'339,154 371,129 414,119 443,125 453,148 393,162 362,191 359,218 343,222',normal:[-.58,-.53,.62]},
 {points:'393,178 439,162 456,199 484,314 498,390 453,423 416,375 393,282 375,229',normal:[.42,-.16,.89]},
 {points:'341,231 373,223 395,278 416,375 407,387 377,365 356,294',normal:[-.62,.02,.78]},
 {points:'415,389 451,426 497,397 507,434 484,461 426,479 411,445',normal:[.08,.68,.73]}
];

export function makeLighting(source,{faces=[]}={}){
 const size=96, canvas=document.createElement('canvas');
 canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d');ctx.drawImage(source,0,0,size,size);
 const base=ctx.getImageData(0,0,size,size);
 const heights=Float32Array.from({length:size*size},(_,i)=>{
  const k=i*4;
  return base.data[k+3]<96?0:(base.data[k]*.3+base.data[k+1]*.59+base.data[k+2]*.11)/255;
 });
 const normals=new Float32Array(size*size*3);
 const plates=faces.map(({points,normal})=>({path:new Path2D('M'+points.replaceAll(' ','L')+'Z'),normal}));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x;
  const plate=plates.find(({path})=>ctx.isPointInPath(path,(x+.5)*520/size,(y+.5)*512/size));
  if(plate){normals.set(plate.normal,i*3);continue;}
  const dx=(heights[y*size+Math.max(0,x-1)]-heights[y*size+Math.min(size-1,x+1)])*2.6;
  const dy=(heights[Math.max(0,y-1)*size+x]-heights[Math.min(size-1,y+1)*size+x])*2.6;
  const length=Math.hypot(dx,dy,1);
  normals.set([dx/length,dy/length,1/length],i*3);
 }
 return (output,lx,ly,amber,{alpha,amount=1,contact=0}={})=>{
  const target=output.getContext('2d',{willReadFrequently:true}),frame=target.createImageData(size,size);
  const length=Math.hypot(lx,ly,.75);
  for(let i=0;i<heights.length;i++){
   const k=i*4,n=i*3;
   const diffuse=Math.max(0,(normals[n]*lx+normals[n+1]*ly+normals[n+2]*.75)/length);
   const opacity=alpha?alpha[k+3]:base.data[k+3];
   if(!opacity)continue;
   const strength=1+amount*(-.35+diffuse*.55);
   const distance=contact?Math.hypot((i%size+.5)*520/size-467,(Math.floor(i/size)+.5)*512/size-250):Infinity;
   const flash=contact*Math.max(0,1-distance/66)**2;
   frame.data[k]=base.data[k]*strength+amount*diffuse*(amber?105:6)+flash*125;
   frame.data[k+1]=base.data[k+1]*strength+amount*diffuse*(amber?49:43)+flash*190;
   frame.data[k+2]=base.data[k+2]*strength+amount*diffuse*(amber?5:68)+flash*220;
   frame.data[k+3]=opacity;
  }
  target.putImageData(frame,0,0);
 };
}
