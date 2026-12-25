import {Vector3} from '../../assets/three/three.module.min.js';
import {frameDefaults} from './warden-study.mjs';

const $=s=>document.querySelector(s);
const size=480;
export function layer(){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 ctx.imageSmoothingEnabled=false;
 return ctx;
}
function bounds(data,n){
 let x0=n,x1=0,y0=n,y1=0;
 for(let i=0;i<n*n;i++)if(data[4*i+3]>127){
  const x=i%n,y=Math.floor(i/n);
  x0=Math.min(x0,x);x1=Math.max(x1,x);
  y0=Math.min(y0,y);y1=Math.max(y1,y);
 }
 const scale=410/(y1-y0+1);
 return {scale,x:240-(x0+x1+1)*scale/2,y:35-y0*scale};
}
export function aligned(ctx,src){
 const n=src.canvas.width;
 const fit=bounds(src.getImageData(0,0,n,n).data,n);
 ctx.clearRect(0,0,size,size);
 ctx.drawImage(src.canvas,fit.x,fit.y,n*fit.scale,n*fit.scale);
 return fit;
}
export const directions=[
 {label:'사선',x:1150,angle:36},{label:'정면',x:48,angle:0},
 {label:'측면',x:407,angle:90},{label:'후면',x:750,angle:180}
];
export function reference(image,ctx,dir=directions[0]){
 const src=layer();
 src.drawImage(image,dir.x,75,360,450,0,0,360,450);
 const pixels=src.getImageData(0,0,size,size),d=pixels.data;
 for(let i=0;i<d.length;i+=4){
  if(d[i]<32&&d[i+1]>=d[i]&&d[i+2]-d[i]>9&&d[i+2]<58)d[i+3]=0;
 }
 src.putImageData(pixels,0,0);
 return aligned(ctx,src);
}
// Hand-read landmarks in 01-model.png. Hidden pivots are approximate.
export const marks=[[1284,100],[1364,176],[1238,193],[1408,199],[1320,283],[1204,340],[1471,329],[1270,361],[1354,365],[1233,506],[1327,494],[1248,141],[1382,142],[1212,259],[1418,258],[1341,230]];
export function points({head,hips,limbs,flash}){
 const [a,b]=limbs;
 return [[head.getObjectByName('Center crest'),0,.55],[head,0,0,.76],
 [a.shoulder],[b.shoulder],[hips],[a.hand],[flash],[a.shin],[b.shin],
 [a.shin,0,-1.73],[b.shin,0,-1.73],[a.pod,0,0,.82],[b.pod,0,0,.82],[a.arm],[b.arm],[head.parent,0,0,1.08]];
}

export function setupFit(render,refresh){
 const dialog=$('#fit'),ctx=$('#trace').getContext('2d'),ref=layer(),model=layer(),src=layer();
 const image=new Image(),dims={...frameDefaults},fade=$('#fade');
 let dir=directions[0],variant='O',diff=false,joints=false,refFit;
 const knobs=[];
 for(const [k,label] of Object.entries({legs:'다리 길이',waist:'허리 폭',shoulders:'어깨 폭',helmet:'머리 크기',grip:'손 크기',weapon:'총기 길이'})){
  const row=document.createElement('label');
  row.innerHTML=label+'<input type="range" min="75" max="130" value="'+dims[k]+'"><output>'+dims[k]+'%</output>';
  const el=row.querySelector('input');
  el.oninput=()=>{dims[k]=+el.value;el.nextElementSibling.textContent=el.value+'%';draw()};
  knobs.push(el);$('#dims').append(row);
 }
 const reset=document.createElement('button');
 reset.textContent='기본값 복원';
 reset.onclick=()=>{for(const e of knobs){e.value=e.defaultValue;e.nextElementSibling.textContent=e.value+'%'}Object.assign(dims,frameDefaults);draw()};
 $('#dims').append(reset);
 function draw(){
  if(!dialog.open||!refFit)return;
  const {camera,active}=render(src.canvas,{type:'study',look:'detail',detailSize:144,yaw:-dir.angle*Math.PI/180,pitch:.16,aligned:true,
   clip:{variant,weights:{boost:0,aim:0,fire:0,kick:0},ink:true,dimensions:dims},t:0});
  const fit=aligned(model,src);
  const opacity=1-fade.value/100;
  fade.nextElementSibling.textContent=fade.value+'%';
  ctx.clearRect(0,0,size,size);
  ctx.drawImage(model.canvas,0,0);
  ctx.globalAlpha=opacity;ctx.drawImage(ref.canvas,0,0);ctx.globalAlpha=1;
  {
   const a=ref.getImageData(0,0,size,size).data,b=model.getImageData(0,0,size,size).data;
   const view=ctx.getImageData(0,0,size,size);
   let intersection=0,union=0;
   for(let i=0;i<a.length;i+=4){
    if(a[i+3]>127||b[i+3]>127)union++;
    if(a[i+3]>127&&b[i+3]>127)intersection++;
    if(!diff)continue;
    if((a[i+3]>127)!==(b[i+3]>127))view.data.set(a[i+3]>127?[255,194,117,255]:[112,223,255,255],i);
    else view.data[i+3]*=.55;
   }
   $('#overlap').textContent='윤곽 겹침 '+(100*intersection/union).toFixed(1)+'%';
   if(diff)ctx.putImageData(view,0,0);
  }
  if(joints&&dir===directions[0])points(active).forEach(([node,x=0,y=0,z=0],i)=>{
   const p=node.localToWorld(new Vector3(x,y,z)).project(camera);
   const a=fit.x+(p.x+1)*72*fit.scale,b=fit.y+(1-p.y)*72*fit.scale;
   const u=refFit.x+(marks[i][0]-1150)*refFit.scale,v=refFit.y+(marks[i][1]-75)*refFit.scale;
   ctx.strokeStyle='#fff';ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(u,v);ctx.stroke();
   ctx.strokeStyle='#091420';ctx.fillStyle='#ffc275';ctx.beginPath();ctx.arc(u,v,5,0,7);ctx.fill();ctx.stroke();
   ctx.save();ctx.translate(a,b);ctx.rotate(.785);ctx.fillStyle='#70dfff';ctx.fillRect(-4,-4,8,8);ctx.strokeRect(-4,-4,8,8);ctx.restore();
  });
 }
 function select(key){
  variant=key;
  for(const b of dialog.querySelectorAll('#fit-tabs button'))b.setAttribute('aria-pressed',b.textContent===key);
  $('#dims').hidden=key!=='L';$('#fit-note').hidden=key==='L';
  draw();
 }
 for(const b of dialog.querySelectorAll('#fit-tabs button'))b.onclick=()=>select(b.textContent);
 fade.oninput=draw;
 $('#diff').onclick=e=>{diff=!diff;e.target.setAttribute('aria-pressed',diff);draw()};
 $('#joints').onclick=e=>{joints=!joints;e.target.setAttribute('aria-pressed',joints);draw()};
 function direction(d){
  dir=d;
  if(image.naturalWidth)refFit=reference(image,ref,dir);
  $('#joints').hidden=dir!==directions[0];
  for(const b of $('#fit-directions').children)b.setAttribute('aria-pressed',b.textContent===dir.label);
  $('#fit-label').textContent='부유 · '+dir.label;
  draw();
 }
 for(const d of directions){
  const button=document.createElement('button');
  button.textContent=d.label;button.onclick=()=>direction(d);
  $('#fit-directions').append(button);
 }
 image.onload=()=>direction(dir);
 image.onerror=()=>dialog.querySelector('.key').textContent='원화 파일을 불러올 수 없습니다.';
 $('#fit-open').onclick=()=>{
  dialog.showModal();
  direction(directions.find(d=>d.angle===Number($('.ref').dataset.angle))??directions[0]);
  if(!image.src)image.src='art/warden/01-model.png';
  select(variant);
 };
 $('#fit-close').onclick=()=>dialog.close();
 dialog.onclose=refresh;
 return dims;
}
