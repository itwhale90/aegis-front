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

export function makeLighting(source){
 const size=96, canvas=document.createElement('canvas');
 canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d');ctx.drawImage(source,0,0,size,size);
 const base=ctx.getImageData(0,0,size,size);
 const heights=Float32Array.from({length:size*size},(_,i)=>{
  const k=i*4;
  return base.data[k+3]<96?0:(base.data[k]*.3+base.data[k+1]*.59+base.data[k+2]*.11)/255;
 });
 const normals=new Float32Array(size*size*3);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x;
  const dx=(heights[y*size+Math.max(0,x-1)]-heights[y*size+Math.min(size-1,x+1)])*2.6;
  const dy=(heights[Math.max(0,y-1)*size+x]-heights[Math.min(size-1,y+1)*size+x])*2.6;
  const length=Math.hypot(dx,dy,1);
  normals.set([dx/length,dy/length,1/length],i*3);
 }
 return (output,lx,ly,amber,{alpha,amount=1}={})=>{
  const target=output.getContext('2d'),frame=target.createImageData(size,size);
  const length=Math.hypot(lx,ly,.75);
  for(let i=0;i<heights.length;i++){
   const k=i*4,n=i*3;
   const diffuse=Math.max(0,(normals[n]*lx+normals[n+1]*ly+normals[n+2]*.75)/length);
   const opacity=alpha?alpha[k+3]:base.data[k+3];
   if(!opacity)continue;
   const strength=1+amount*(-.35+diffuse*.55);
   frame.data[k]=base.data[k]*strength+amount*diffuse*(amber?72:6);
   frame.data[k+1]=base.data[k+1]*strength+amount*diffuse*(amber?32:43);
   frame.data[k+2]=base.data[k+2]*strength+amount*diffuse*(amber?8:68);
   frame.data[k+3]=opacity;
  }
  target.putImageData(frame,0,0);
 };
}
