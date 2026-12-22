import {icon} from './sprites.mjs';
import {drawStack,makeLighting} from './shield-depth-preview.mjs';

const unit = {type:'shield',team:'ally',hp:6,facing:'E',spriteSide:'E'};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const panels = ['original','rig','stack','lit','rig-lit'].map(id => {
 const panel = document.getElementById(id);
 panel.innerHTML = '<div class="zoom"><div class="shadow"></div><div class="body"></div><div class="cue"></div></div>';
 return panel;
});
const [original, rig] = panels.map(panel => panel.querySelector('.body'));

// Masks follow the original armor seams in crop-local pixels.
const crop = {x:77,y:63,width:520,height:512};
const atlas = new Image();
atlas.src = new URL('../assets/mechs-retro-boost.png',import.meta.url).href;
await atlas.decode();
const source = document.createElement('canvas');
source.width=crop.width;
source.height=crop.height;
const ctx=source.getContext('2d');
ctx.drawImage(atlas,crop.x,crop.y,crop.width,crop.height,0,0,crop.width,crop.height);
const pixels=ctx.getImageData(0,0,crop.width,crop.height);
const paintLight=makeLighting(source);
function previewCanvas(panel,width,height,cssWidth,cssHeight,top){
 const canvas=document.createElement('canvas');
 canvas.width=width;
 canvas.height=height;
 canvas.className='part';
 Object.assign(canvas.style,{width:cssWidth+'px',height:cssHeight+'px',left:-cssWidth/2+'px',top:top+'px'});
 panel.querySelector('.body').append(canvas);
 return canvas;
}
const stackCanvas=previewCanvas(panels[2],80,64,80,64,-58);
const lightCanvas=previewCanvas(panels[3],96,96,53*crop.width/crop.height,53,-53);

function mask(points){
 return new Path2D('M'+points.map(point=>point.join(',')).join('L')+'Z');
}
const masks = [
 ['shield',mask([[380,114],[446,110],[519,253],[520,512],[406,512],[368,377],[353,320],[338,260],[335,225],[326,181],[328,150]])],
 ['shoulder',mask([[37,72],[92,68],[131,84],[174,97],[199,120],[200,155],[183,195],[162,224],[119,247],[92,310],[0,354],[0,135]])],
 ['hull',mask([[0,0],[520,0],[520,226],[335,226],[322,251],[283,257],[244,249],[210,239],[177,243],[0,252]])]
];
const names=['legs','hull','shoulder','shield'];
const layers=Object.fromEntries(names.map(name=>[name,ctx.createImageData(crop.width,crop.height)]));
for(let y=0;y<crop.height;y++){
 for(let x=0;x<crop.width;x++){
  const i=(y*crop.width+x)*4;
  if(!pixels.data[i+3])continue;
  const name=masks.find(([,path])=>ctx.isPointInPath(path,x+.5,y+.5))?.[0] || 'legs';
  layers[name].data.set(pixels.data.subarray(i,i+4),i);
 }
}
const height=53,width=height*crop.width/crop.height;
const rigParts={}, litParts={};
for(const name of names){
 const canvas=document.createElement('canvas');
 canvas.width=crop.width;
 canvas.height=crop.height;
 canvas.className='part';
 canvas.dataset.part=name;
 Object.assign(canvas.style,{width:width+'px',height:height+'px',left:-width/2+'px',top:-53+'px'});
 canvas.getContext('2d').putImageData(layers[name],0,0);
 rig.append(canvas);
 rigParts[name]=canvas;
 const lit=previewCanvas(panels[4],96,96,width,height,-53);
 lit.dataset.part=name;
 const context=lit.getContext('2d');
 context.drawImage(canvas,0,0,96,96);
 litParts[name]={canvas:lit,alpha:context.getImageData(0,0,96,96).data};
}
for(const parts of [rigParts,Object.fromEntries(names.map(name=>[name,litParts[name].canvas]))]){
 parts.shield.style.transformOrigin='66% 34%';
 parts.shoulder.style.transformOrigin='33% 29%';
}
function angleAt(angles, progress){
 if(!angles.length)return 0;
 const index=progress*(angles.length-1);
 const low=Math.floor(index);
 return angles[low]+((angles[low+1]??angles[low])-angles[low])*(index-low);
}

const motions = {
 idle:{duration:1500, body:[[0,0],[0,-2],[0,0]], hull:[[0,0],[0,-1],[0,0]], shield:[[0,0],[1,0],[0,0]]},
 bash:{duration:530, body:[[0,0],[-6,1],[15,0],[15,0],[0,0]], hull:[[0,0],[-1,1],[2,0],[2,0],[0,0]], shield:[[0,0],[-2,1],[10,-2],[10,-2],[0,0]]},
 hit:{duration:330, body:[[0,0],[0,0],[-6,1],[2,0],[0,0]], hull:[[0,0],[0,0],[-2,1],[1,0],[0,0]], shield:[[0,0],[0,0],[-6,1],[2,0],[0,0]]}
};
let action='idle', scale=1, frozen=false, animations=[];
let depthFrame;
function replay() {
 cancelAnimationFrame(depthFrame);
 animations.forEach(animation => animation.cancel());
 animations=[];
 const m=motions[action], start=document.timeline.currentTime;
 const sprite = (pose, name) => '<svg class="'+name+'" width="76" height="68" viewBox="-38 -42 76 68" style="position:absolute;left:-38px;top:-60px" aria-hidden="true">'+icon(unit,[],null,'E',pose)+'</svg>';
 original.innerHTML=sprite('boost','rest-pose')+(action==='bash'?sprite('attack','attack-pose'):'');
 const options={duration:m.duration,iterations:action==='idle'?Infinity:1,fill:'both'};
 const held=frozen || reduced.matches;
 function move(node, positions, angles=[]) {
  const frames=positions.map(([x,y],i)=>({transform:`translate(${x}px,${y}px) rotate(${angles[i]||0}deg)`}));
  play(node,frames);
 }
 function play(node,frames){
  const animation=node.animate(frames,options);
  if(held){animation.pause();animation.currentTime=action==='idle'?0:m.duration*.5;}
  else animation.startTime=start;
  animations.push(animation);
 }
 if(action==='bash'){
  const poseFrames = visible => [
   {opacity:1-visible,offset:0,easing:'steps(1,end)'},
   {opacity:visible,offset:.26,easing:'steps(1,end)'},
   {opacity:1-visible,offset:.85},
   {opacity:1-visible,offset:1}
  ];
  play(original.querySelector('.attack-pose'),poseFrames(1));
  play(original.querySelector('.rest-pose'),poseFrames(0));
 }
 for(const panel of panels){
  panel.querySelector('.zoom').style.transform=`scale(${scale})`;
  move(panel.querySelector('.body'),m.body);
  if(action!=='idle')play(panel.querySelector('.cue'),[{opacity:0},{opacity:0,offset:.44},{opacity:.85,offset:.5},{opacity:0,offset:.7},{opacity:0}]);
 }
 const shoulderAngles=action==='bash'?[0,-8,12,12,0]:[];
 const shieldAngles=action==='bash'?[0,-8,-12,-12,0]:action==='hit'?[0,0,16,-6,0]:[];
 for(const parts of [rigParts,Object.fromEntries(names.map(name=>[name,litParts[name].canvas]))]){
  move(parts.hull,m.hull);
  move(parts.shoulder,m.hull,shoulderAngles);
  move(parts.shield,m.shield,shieldAngles);
  if(action!=='idle')play(parts.shield,[
   {filter:'none',offset:0},
   {filter:'drop-shadow(2px 0 0 #70e3cf)',offset:.5},
   {filter:'none',offset:1}
  ]);
 }
 function paintDepth(now){
  const elapsed=Math.max(0,now-start)/m.duration;
  const progress=held?(action==='idle'?0:.5):action==='idle'?elapsed%1:Math.min(elapsed,1);
  const impulse=Math.max(0,1-Math.abs(progress-.5)*4);
  const yaw=action==='idle'?.4+Math.sin(progress*Math.PI*2)*.24:.4+(action==='bash'?.34:-.25)*impulse;
  drawStack(stackCanvas,yaw,action==='bash'?5*impulse:action==='hit'?-2*impulse:0);
  const phase=progress*Math.PI*2;
  paintLight(lightCanvas,action==='idle'?Math.sin(phase)*.95:.2+impulse*1.2,-.6,action==='hit'&&impulse>.3);
  const lightX=.45+(action==='idle'?Math.sin(phase)*.55:impulse*.75), lightY=-.6;
  for(const name of names){
   // The light is in scene space; rotate it back into each armor piece's local axes.
   const angle=angleAt(name==='shield'?shieldAngles:name==='shoulder'?shoulderAngles:[],progress)*Math.PI/180;
   const cos=Math.cos(angle),sin=Math.sin(angle);
   const part=litParts[name];
   paintLight(part.canvas,lightX*cos+lightY*sin,-lightX*sin+lightY*cos,action==='hit'&&impulse>.3,{
    alpha:part.alpha,amount:.3+impulse*.2
   });
  }
  if(!held&&(action==='idle'||elapsed<1))depthFrame=requestAnimationFrame(paintDepth);
 }
 paintDepth(start);
}
function select(attribute, value) {
 document.querySelectorAll(`[data-${attribute}]`).forEach(button => button.setAttribute('aria-pressed',String(button.dataset[attribute]===value)));
}
document.querySelectorAll('[data-action]').forEach(button=>button.addEventListener('click',()=>{
 action=button.dataset.action;
 select('action',action);
 replay();
}));
document.querySelectorAll('[data-scale]').forEach(button=>button.addEventListener('click',()=>{
 scale=Number(button.dataset.scale);
 select('scale',button.dataset.scale);
 panels.forEach(panel=>panel.querySelector('.zoom').style.transform=`scale(${scale})`);
}));
document.getElementById('replay').addEventListener('click',replay);
document.getElementById('pose').addEventListener('click',event=>{
 frozen=!frozen;
 event.currentTarget.setAttribute('aria-pressed',String(frozen));
 replay();
});
reduced.addEventListener('change',replay);
replay();
