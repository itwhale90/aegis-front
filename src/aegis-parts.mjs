import {loadAegisSource} from './aegis-source.mjs';
import {paintAegisSocket} from './shield-damage-preview.mjs';

const {crop,layers}=await loadAegisSource();
function surface(width=crop.width,height=crop.height){
 const canvas=document.createElement('canvas');
 canvas.width=width;
 canvas.height=height;
 return canvas;
}
const originals=Object.fromEntries(Object.entries(layers).map(([id,pixels])=>{
 const canvas=surface();
 canvas.getContext('2d').putImageData(pixels,0,0);
 return [id,canvas];
}));

const socket=surface();
paintAegisSocket(socket.getContext('2d'));
const exposedTorso=surface();
const torsoContext=exposedTorso.getContext('2d');
torsoContext.drawImage(originals.hull,0,0);
torsoContext.drawImage(socket,0,0);

// Reuse the painted armor from the opposite arm to reconstruct the hidden
// side. Mirror the local art and shorten its reach to fit the near shoulder.
const nearArm=surface();
const nearContext=nearArm.getContext('2d');
nearContext.translate(472,37);
nearContext.scale(-.78,.94);
nearContext.drawImage(originals.shoulder,0,0);

const anchors={
 torso:{part:'root',body:[260,236],rearShoulder:[139,129],shieldShoulder:[354,151],hips:[258,247]},
 rearArm:{part:'rearShoulder',joint:[139,129]},
 nearArm:{part:'shieldShoulder',joint:[354,151],hand:[418,312]},
 legs:{part:'hips',joint:[258,247]},
 shield:{part:'hand',joint:[418,312]}
};
const parts=[
 ['torso','몸통 · 어깨 소켓',exposedTorso],
 ['rearArm','반대편 팔 · 원본',originals.shoulder],
 ['nearArm','방패 쪽 팔 · 원본 기반 보완',nearArm],
 ['legs','다리 · 원본',originals.legs],
 ['shield','방패 · 원본',originals.shield]
];
const metadata={unit:'Aegis',facing:'east',sourceSize:[crop.width,crop.height],parts:{}};
function trim(canvas){
 const {width,height}=canvas;
 const data=canvas.getContext('2d').getImageData(0,0,width,height).data;
 let left=width,right=0,top=height,bottom=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  if(!data[(y*width+x)*4+3])continue;
  left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
 }
 const result=surface(right-left+1,bottom-top+1);
 result.getContext('2d').drawImage(canvas,left,top,result.width,result.height,0,0,result.width,result.height);
 return {canvas:result,offset:[left,top]};
}
const partGrid=document.getElementById('parts');
for(const [id,label,canvas] of parts){
 const trimmed=trim(canvas);
 const article=document.createElement('article');
 article.className='card';
 const heading=document.createElement('h3');
 heading.textContent=label;
 const frame=document.createElement('div');
 frame.className='art';
 const img=new Image();
 img.alt=label;
 img.src=trimmed.canvas.toDataURL();
 const link=document.createElement('a');
 link.className='asset-link';
 link.href=img.src;
 link.download=id+'.png';
 link.textContent='PNG 저장';
 frame.append(img);
 article.append(heading,frame,link);
 partGrid.append(article);
 const {part,...points}=anchors[id];
 metadata.parts[id]={mount:part,offset:trimmed.offset,size:[trimmed.canvas.width,trimmed.canvas.height],
  anchors:Object.fromEntries(Object.entries(points).map(([name,[x,y]])=>[name,[x-trimmed.offset[0],y-trimmed.offset[1]]]))};
}
const anchorLink=document.getElementById('anchor-download');
anchorLink.href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(metadata,null,2));

const states=[
 ['intact','전체 조립'],
 ['shield','방패 분리'],
 ['arm','팔 분리']
];
const gallery=document.getElementById('assemblies');
for(const [state,label] of states){
 const article=document.createElement('article');
 article.className='card';
 const heading=document.createElement('h2');
 heading.textContent=label;
 const frame=document.createElement('div');
 frame.className='art';
 const canvas=surface();
 canvas.dataset.state=state;
 canvas.setAttribute('role','img');
 canvas.setAttribute('aria-label',label+' 아이기스');
 const ctx=canvas.getContext('2d');
 for(const layer of [originals.legs,state==='intact'?originals.hull:exposedTorso,originals.shoulder]){
  ctx.drawImage(layer,0,0);
 }
 if(state==='intact')ctx.drawImage(originals.shield,0,0);
 if(state==='shield')ctx.drawImage(nearArm,0,0);
 frame.append(canvas);
 article.append(heading,frame);
 gallery.append(article);
}
